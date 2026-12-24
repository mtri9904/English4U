using EnglishExamApp.Application.DTOs.ExamExecution;

namespace EnglishExamApp.Application.Utilities;

public static class WritingBands
{
    public static string? Criterion(string? value) => value?.Trim().ToUpperInvariant() switch
    {
        "TASK ACHIEVEMENT/RESPONSE" or "TASK ACHIEVEMENT" or "TASK RESPONSE" or "TA" or "TR" => "Task Achievement/Response",
        "COHERENCE AND COHESION" or "CC" => "Coherence and Cohesion",
        "LEXICAL RESOURCE" or "LR" => "Lexical Resource",
        "GRAMMATICAL RANGE AND ACCURACY" or "GRA" => "Grammatical Range and Accuracy",
        _ => null
    };

    public static bool Complete(IEnumerable<(string Name, double Band)> scores)
    {
        var names = new HashSet<string>();
        foreach (var (name, band) in scores)
            if (Criterion(name) is not string key || !names.Add(key) || !(band is >= 0 and <= 9))
                return false;
        return names.Count == 4;
    }

    public static double Average(IEnumerable<double> bands) =>
        IeltsScoringCalculator.RoundBand(bands.Average(IeltsScoringCalculator.RoundBand));

    public static double Weighted(IEnumerable<(double Band, int? TaskNumber)> tasks)
    {
        var scores = tasks.Select(t => (t.Band, Weight: t.TaskNumber == 2 ? 2 : 1)).ToArray();
        return IeltsScoringCalculator.RoundBand(scores.Sum(t => t.Band * t.Weight) / scores.Sum(t => t.Weight));
    }

    // Old normalizers appended a zero when a valid rubric used a different name.
    // Only repair an identifiable placeholder when four distinct scores remain.
    public static PracticeSessionAnswerDto RepairLegacy(PracticeSessionAnswerDto answer)
    {
        if (answer.Feedbacks is not { Count: > 4 } rows) return answer;
        var real = rows.Where(r => r.BandScore != 0 || r.Comment != "AI không trả rubric này.").ToArray();
        if (!Complete(real.Select(r => (r.Criteria, r.BandScore)))) return answer;
        return answer with { Feedbacks = real, ScoreEarned = Average(real.Select(r => r.BandScore)) };
    }
}
