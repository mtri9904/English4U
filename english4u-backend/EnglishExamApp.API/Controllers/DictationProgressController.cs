using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using EnglishExamApp.API.Authentication;
using EnglishExamApp.Application.DTOs.Dictation;
using EnglishExamApp.Application.Services;
using EnglishExamApp.Application.Utilities;
using EnglishExamApp.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EnglishExamApp.API.Controllers;

[Authorize]
[ApiController]
[Route("api/practice/dictation")]
public class DictationProgressController(ApplicationDbContext db, ICurrentUserService user, IMemoryCache cache) : ControllerBase
{
    [HttpGet("progress")]
    public async Task<IActionResult> Progress(CancellationToken ct)
    {
        if (!user.TryGetUserId(out var uid)) return Unauthorized();
        var progress = new DictationProgress(await DictationProgress.Load(db, uid, ct), DateTime.UtcNow);
        return Ok(new { progress });
    }

    [HttpGet("history")]
    public async Task<IActionResult> History(CancellationToken ct, int pageNumber = 1, int pageSize = 30)
    {
        if (!user.TryGetUserId(out var uid)) return Unauthorized();
        pageSize = Math.Clamp(pageSize, 1, 100);
        pageNumber = Math.Max(1, pageNumber);
        var query = DictationProgress.Finished(db, uid);
        var totalCount = await query.CountAsync(ct);
        var offset = (int)Math.Min(totalCount, (pageNumber - 1L) * pageSize);
        var rows = await query.OrderByDescending(a => a.FinishedAt).ThenByDescending(a => a.Id)
            .Skip(offset).Take(pageSize)
            .Select(a => new { a.Id, a.FinishedAt, a.Results, a.PracticeXp, a.BonusXp }).ToListAsync(ct);
        var items = rows.Select(a => {
            var result = JsonSerializer.Deserialize<PracticeResult>(a.Results)!;
            return new {
                a.Id, at = DateTime.SpecifyKind(a.FinishedAt!.Value, DateTimeKind.Utc),
                result.Title, result.Accuracy, xp = a.PracticeXp + a.BonusXp
            };
        });
        return Ok(new { items, totalCount, pageNumber, pageSize });
    }

    [HttpGet("mistakes")]
    public async Task<IActionResult> Mistakes(CancellationToken ct, int pageNumber = 1, int pageSize = 20)
    {
        if (!user.TryGetUserId(out var uid)) return Unauthorized();
        pageSize = Math.Clamp(pageSize, 1, 100);
        pageNumber = Math.Max(1, pageNumber);
        // Finished attempts are immutable. A new completion changes the cache key.
        var count = await DictationProgress.Finished(db, uid).CountAsync(ct);
        var summary = await cache.GetOrCreateAsync(("dictation-mistakes", uid, count), entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(2);
            return SummarizeMistakes(uid, ct);
        });
        var totalCount = summary.Items.Count;
        var offset = (int)Math.Min(totalCount, (pageNumber - 1L) * pageSize);
        return Ok(new { items = summary.Items.Skip(offset).Take(pageSize), totalCount, summary.Corrected, pageNumber, pageSize });
    }

    private record Mistake(string Word, int Misses, string Last, string? Example);

    private async Task<(List<Mistake> Items, int Corrected)> SummarizeMistakes(Guid uid, CancellationToken ct)
    {
        var words = new Dictionary<string, (int Misses, string Last, string? Example)>();
        var results = DictationProgress.Finished(db, uid)
            .OrderByDescending(a => a.FinishedAt).ThenByDescending(a => a.Id)
            .Select(a => a.Results).AsAsyncEnumerable();
        await foreach (var json in results.WithCancellation(ct))
        {
            var result = JsonSerializer.Deserialize<PracticeResult>(json)!;
            foreach (var w in result.Lines.SelectMany(l => l.Words))
            {
                if (string.IsNullOrEmpty(w.Target)) continue;
                if (!words.TryGetValue(w.Target, out var stat)) stat = (0, w.Typed, null);
                if (w.Typed != w.Target)
                {
                    stat.Misses++;
                    stat.Example ??= w.Typed;
                }
                words[w.Target] = stat;
            }
        }
        var missed = words.Where(w => w.Value.Misses > 0)
            .OrderByDescending(w => w.Value.Misses).ThenBy(w => w.Key, StringComparer.Ordinal)
            .Select(w => new Mistake(w.Key, w.Value.Misses, w.Value.Last, w.Value.Example)).ToList();
        return (missed, missed.Count(w => w.Word == w.Last));
    }

    public record SaveRequest(Dictionary<int, DictationAnswer> Answers, bool Finish);

    [HttpPost("{id:guid}/answers")]
    [RequestSizeLimit(100000)]
    public async Task<IActionResult> Save(Guid id, SaveRequest request, CancellationToken ct)
    {
        if (!user.TryGetUserId(out var uid)) return Unauthorized();
        using var guard = await KeyedConcurrencyLock.AcquireAsync($"dictation:{uid}", ct);
        var attempt = await db.DictationAttempts.SingleOrDefaultAsync(a => a.UserId == uid && a.Id == id, ct);
        if (attempt == null) return NotFound();
        if (attempt.FinishedAt != null)
            return Ok(new { alreadySaved = true, xp = 0, accuracy = JsonSerializer.Deserialize<DictationFacts>(attempt.Facts)!.Accuracy });
        var exercise = JsonSerializer.Deserialize<DictationExerciseDto>(attempt.Exercise)!;
        var answers = JsonSerializer.Deserialize<Dictionary<int, DictationAnswer>>(attempt.Answers)!;
        foreach (var (index, answer) in request.Answers)
        {
            if (index < 0 || index >= exercise.Items.Count || answer?.Words == null ||
                answer.Words.Any(w => w == null) || answer.Words.Sum(w => w.Length) > 3000 ||
                answer.Voice == null || !System.Text.RegularExpressions.Regex.IsMatch(answer.Voice, @"^en-[A-Z]{2}-[a-zA-Z]{1,24}Neural$"))
                return BadRequest();
            var expected = exercise.Format == "cloze" ? exercise.Items[index].ClozeTokens?.Count(t => t.IsMasked) : 1;
            if (answer.Words.Length != expected) return BadRequest();
            answers.TryAdd(index, answer);
        }
        attempt.Revision++;
        if (!request.Finish)
        {
            attempt.Answers = JsonSerializer.Serialize(answers);
            await db.SaveChangesAsync(ct);
            return NoContent();
        }

        var result = DictationScoring.Score(exercise, answers);
        var facts = DictationFacts.From(result);
        if (facts.Count == 0) return Ok(new { empty = true, xp = 0, accuracy = 0 });
        var now = DateTime.UtcNow;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Serialize daily totals across replicas before calculating rewards.
        await db.Users.Where(u => u.Id == uid).ExecuteUpdateAsync(s => s.SetProperty(u => u.UpdatedAt, now), ct);
        var learner = await db.Users.SingleAsync(u => u.Id == uid, ct);
        UserGamificationCalculator.UpdateDailyStreak(learner, now);
        var entries = await DictationProgress.Load(db, uid, ct);
        var before = new DictationProgress(entries, now);
        var after = new DictationProgress([.. entries, new(now, facts, 0, 0)], now);
        var earned = after.DailyGoals.Concat(after.Badges).Where(g => g.Completed)
            .ExceptBy(before.DailyGoals.Concat(before.Badges).Where(g => g.Completed).Select(g => g.Id), g => g.Id).ToArray();
        attempt.PracticeXp = Math.Min(DictationScoring.Xp(result), Math.Max(0, DictationProgress.DailyLimit - before.TodayXp));
        attempt.BonusXp = earned.Sum(g => g.Reward);
        attempt.FinishedAt = now;
        attempt.Facts = JsonSerializer.Serialize(facts);
        attempt.Results = JsonSerializer.Serialize(result);
        attempt.Exercise = attempt.Answers = "";
        var xp = attempt.PracticeXp + attempt.BonusXp;
        await db.SaveChangesAsync(ct);
        await db.Users.Where(u => u.Id == uid).ExecuteUpdateAsync(s =>
            s.SetProperty(u => u.ExperiencePoints, u => u.ExperiencePoints + xp), ct);
        await tx.CommitAsync(ct);
        return Ok(new { xp, result.Accuracy, earned, attempt.PracticeXp, attempt.BonusXp });
    }
}
