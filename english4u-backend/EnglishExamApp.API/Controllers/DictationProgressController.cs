using System.Text.Json;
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
public class DictationProgressController(ApplicationDbContext db, ICurrentUserService user) : ControllerBase
{
    [HttpGet("progress")]
    public async Task<IActionResult> Progress(CancellationToken ct)
    {
        if (!user.TryGetUserId(out var uid)) return Unauthorized();
        var progress = new DictationProgress(await DictationProgress.Load(db, uid, ct), DateTime.UtcNow);
        var recent = await DictationProgress.Finished(db, uid).OrderByDescending(a => a.FinishedAt)
            .Take(50).Select(a => new { a.FinishedAt, a.Results, a.PracticeXp, a.BonusXp }).ToListAsync(ct);
        var history = recent.Select(a => new {
            at = DateTime.SpecifyKind(a.FinishedAt!.Value, DateTimeKind.Utc),
            result = JsonSerializer.Deserialize<PracticeResult>(a.Results)!,
            xp = a.PracticeXp + a.BonusXp
        }).ToList();
        var mistakes = history.SelectMany(h => h.result.Lines).SelectMany(l => l.Words)
            .Where(w => w.Target.Length > 0).GroupBy(w => w.Target)
            .Select(g => new { word = g.Key, misses = g.Count(w => w.Typed != w.Target),
                last = g.First().Typed, example = g.FirstOrDefault(w => w.Typed != w.Target)?.Typed })
            .Where(g => g.misses > 0).OrderByDescending(g => g.misses).Take(100);
        return Ok(new {
            progress, mistakes,
            history = history.Select(h => new { h.at, h.result.Title, h.result.Accuracy, h.xp })
        });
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
