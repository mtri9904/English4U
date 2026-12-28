using System.Text.RegularExpressions;
using EnglishExamApp.Domain.Entities;

namespace EnglishExamApp.Application.Utilities;

public static class SessionBands
{
    public static double? Average(IEnumerable<double?> bands) =>
        bands.Average() is double mean ? Math.Round(mean, 1) : null;

    public sealed class Row
    {
        public required ExamSession Session { get; init; }
        public double? Band { get; init; }
    }

    // Keep raw skill scores for answer review. Older objective results also stored their raw sum in TotalBandScore.
    public static IQueryable<Row> WithBands(this IQueryable<ExamSession> sessions) =>
        sessions.Select(s => new Row
        {
            Session = s,
            Band = Resolve(s.Status,
                s.ScoringResults.OrderByDescending(r => r.ScoredAt).ThenByDescending(r => r.Id)
                    .Select(r => new ScoringResult
                    {
                        ReadingScore = r.ReadingScore, ListeningScore = r.ListeningScore,
                        WritingScore = r.WritingScore, SpeakingScore = r.SpeakingScore,
                        TotalBandScore = r.TotalBandScore
                    }).FirstOrDefault(),
                s.Exam.ExamSections.SelectMany(e => e.ReadingPassages).SelectMany(p => p.QuestionGroups)
                    .SelectMany(g => g.Questions).Sum(q => q.Points),
                s.Exam.ExamSections.SelectMany(e => e.ListeningParts).SelectMany(p => p.QuestionGroups)
                    .SelectMany(g => g.Questions).Sum(q => q.Points),
                IsGeneralTrainingReadingExam(s.Exam.ExamType, s.Exam.Title, s.Exam.Description))
        });

    public static double? Resolve(string? status, ScoringResult? result, double readingMax, double listeningMax, bool general)
    {
        if (status is not ("Completed" or "Scored") || result is null) return null;

        var reading = result.ReadingScore is double r ? IeltsScoringCalculator.CalculateReadingBand(r, readingMax, general) : null;
        var listening = result.ListeningScore is double l ? IeltsScoringCalculator.CalculateListeningBand(l, listeningMax) : null;
        var band = IeltsScoringCalculator.CalculateOverallBand(reading, listening, result.WritingScore, result.SpeakingScore);
        return band ?? (readingMax == 0 && listeningMax == 0 && result.TotalBandScore is >= 0 and <= 9
            ? result.TotalBandScore : null);
    }

    public static bool IsGeneralTrainingReadingExam(string? examType, string? title, string? description)
    {
        var descriptor = $"{examType} {title} {description}".ToUpperInvariant();
        return descriptor.Contains("GENERAL TRAINING", StringComparison.Ordinal)
            || descriptor.Contains("IELTS GENERAL", StringComparison.Ordinal)
            || Regex.IsMatch(descriptor, @"\bGT\b");
    }
}
