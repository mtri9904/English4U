using System.Text.Json;
using EnglishExamApp.Application.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EnglishExamApp.Application.Services;

public record DictationGoal(string Id, string Title, int Target, int Reward, int Current, string Unit = "câu")
{
    public bool Completed => Current >= Target;
}

public record DictationFacts(int Count, int Perfect, int BestRun, bool NoMissing, bool Hard,
    int Accuracy, string[] Voices)
{
    public static DictationFacts From(PracticeResult result)
    {
        int run = 0, best = 0;
        foreach (var line in result.Lines)
        {
            run = line.Accuracy == 100 ? run + 1 : 0;
            best = Math.Max(run, best);
        }
        var attempted = result.Lines.Where(l => l.Words.Any(w => w.Typed.Length > 0)).ToList();
        return new(attempted.Count, attempted.Count(l => l.Accuracy == 100), best,
            result.Lines.Length >= 10 && result.Lines.All(l => l.Words.All(w => w.Typed.Length > 0)),
            result.Level == "hard", result.Accuracy,
            attempted.Select(l => l.Voice).Where(v => v != "").Distinct().ToArray());
    }
}

public record DictationEntry(DateTime At, DictationFacts Facts, int BaseXp, int Bonus)
{
    public DateTime Day => At.AddHours(7).Date;
}

public class DictationProgress(List<DictationEntry> entries, DateTime now)
{
    public const int DailyLimit = 150;
    public static DateTime Monday(DateTime localDay) => localDay.Date.AddDays(-(((int)localDay.DayOfWeek + 6) % 7));
    public static IQueryable<EnglishExamApp.Domain.Entities.DictationAttempt> Finished(IApplicationDbContext db, Guid userId) =>
        db.DictationAttempts.AsNoTracking().Where(a => a.UserId == userId && a.FinishedAt != null);

    public static async Task<List<DictationEntry>> Load(IApplicationDbContext db, Guid userId, CancellationToken ct)
    {
        var rows = await Finished(db, userId).Select(a => new { a.FinishedAt, a.Facts, a.PracticeXp, a.BonusXp }).ToListAsync(ct);
        return rows.Select(a => new DictationEntry(a.FinishedAt!.Value, JsonSerializer.Deserialize<DictationFacts>(a.Facts)!, a.PracticeXp, a.BonusXp)).ToList();
    }

    private DateTime Today => now.AddHours(7).Date;
    private List<DictationEntry> Daily => entries.Where(r => r.Day == Today).ToList();
    public int TodayXp => Daily.Sum(r => r.BaseXp);
    public int Xp => entries.Sum(r => r.BaseXp + r.Bonus);
    public int Count => entries.Sum(r => r.Facts.Count);
    public DictationGoal[] DailyGoals =>
    [
        new("five", "Luyện 5 câu", 5, 10, Daily.Sum(r => r.Facts.Count)),
        new("accuracy", "Đạt 90% trong một bài", 90, 15, Daily.Select(r => r.Facts.Accuracy).DefaultIfEmpty().Max(), "%"),
        new("run", "Đúng tuyệt đối 3 câu liên tiếp trong một bài", 3, 15, Daily.Select(r => r.Facts.BestRun).DefaultIfEmpty().Max()),
        new("voices", "Luyện với 2 giọng đọc", 2, 10, Daily.SelectMany(r => r.Facts.Voices).Distinct().Count(), "giọng")
    ];

    public DictationGoal[] WeeklyGoals
    {
        get
        {
            var week = entries.Where(r => r.Day >= Monday(Today)).ToList();
            return [
                new("quest_dictation_30", "Chép chính tả 30 câu", 30, 60, week.Sum(r => r.Facts.Count)),
                new("quest_dictation_days", "Chép chính tả 5 ngày", 5, 80, week.Select(r => r.Day).Distinct().Count(), "ngày"),
                new("quest_dictation_hard", "Luyện 20 câu mức khó", 20, 100, week.Where(r => r.Facts.Hard).Sum(r => r.Facts.Count)),
                new("quest_dictation_perfect", "Chép đúng tuyệt đối 15 câu", 15, 75, week.Sum(r => r.Facts.Perfect))
            ];
        }
    }

    public DictationGoal[] Badges =>
    [
        new("dictation_first", "Khởi đầu", 1, 0, entries.Count, "bài"),
        new("dictation_ears", "Đôi tai nhạy bén · 10 câu đúng tuyệt đối", 10, 0, entries.Sum(r => r.Facts.Perfect)),
        new("dictation_full", "Không bỏ sót từ trong bài 10 câu", 1, 0, entries.Count(r => r.Facts.NoMissing), "bài"),
        new("dictation_accents", "Chinh phục 5 giọng đọc", 5, 0, entries.SelectMany(r => r.Facts.Voices).Distinct().Count(), "giọng"),
        new("dictation_master_100", "Dictation Master", 100, 120, Count),
        new("dictation_500", "Bậc thầy nghe hiểu", 500, 0, Count),
        new("dictation_perfect", "Perfect Listener · 10 câu mức khó đạt 100%", 1, 0,
            entries.Count(r => r.Facts.Hard && r.Facts.Count >= 10 && r.Facts.Accuracy == 100), "bài")
    ];
}
