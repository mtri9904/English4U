using EnglishExamApp.Application.Utilities;

namespace EnglishExamApp.Infrastructure.Services;

internal static class AiScoreResponseNormalizer
{
    public static bool HasWritingRubrics(AiScoreResponse? score) =>
        score?.Rubrics is { Count: 4 } rows && rows.All(r => r is not null) &&
        WritingBands.Complete(rows.Select(r => (r.Criteria, r.Band)));

    public static AiScoreResponse NormalizeWriting(Guid sessionId, Guid answerId, AiScoreResponse result)
    {
        if (!HasWritingRubrics(result))
            throw new InvalidOperationException("Expected four distinct Writing criteria with valid scores.");

        var rubrics = result.Rubrics.Select(r => r with
        {
            Criteria = WritingBands.Criterion(r.Criteria)!,
            Band = IeltsScoringCalculator.RoundBand(r.Band)
        }).ToList();
        return result with
        {
            SessionId = sessionId.ToString(),
            AnswerId = answerId.ToString(),
            OverallBand = WritingBands.Average(rubrics.Select(r => r.Band)),
            Rubrics = rubrics
        };
    }

    public static AiScoreResponse MergeWritingTranslation(AiScoreResponse original, AiScoreResponse translated)
    {
        if (!HasWritingRubrics(translated)) return original;
        var byName = translated.Rubrics.ToDictionary(r => WritingBands.Criterion(r.Criteria)!);
        static string Text(string? translatedText, string originalText) =>
            string.IsNullOrWhiteSpace(translatedText) ? originalText : translatedText;
        return original with
        {
            OverallFeedback = string.IsNullOrWhiteSpace(translated.OverallFeedback)
                ? original.OverallFeedback : translated.OverallFeedback,
            Rubrics = original.Rubrics.Select(r =>
            {
                var text = byName[WritingBands.Criterion(r.Criteria)!];
                return r with { Comment = Text(text.Comment, r.Comment), Improvements = Text(text.Improvements, r.Improvements) };
            }).ToList(),
            DetailedCorrections = original.DetailedCorrections?.Select(c =>
            {
                var match = translated.DetailedCorrections?.FirstOrDefault(t =>
                    t.StartIndex == c.StartIndex && t.EndIndex == c.EndIndex &&
                    t.OriginalText == c.OriginalText && t.CorrectedText == c.CorrectedText);
                return string.IsNullOrWhiteSpace(match?.Explanation) ? c : c with { Explanation = match.Explanation };
            }).ToList()
        };
    }

    public static AiScoreResponse NormalizeSpeaking(Guid sessionId, Guid answerId, AiScoreResponse result)
    {
        var rubricLookup = (result.Rubrics ?? [])
            .Where(rubric => !string.IsNullOrWhiteSpace(rubric.Criteria))
            .GroupBy(rubric => rubric.Criteria.Trim(), StringComparer.OrdinalIgnoreCase)
            .ToDictionary(
                group => group.Key,
                group => group
                    .Select(rubric => rubric with { Band = IeltsScoringCalculator.RoundBand(rubric.Band) })
                    .First(),
                StringComparer.OrdinalIgnoreCase);

        var rubrics = new List<AiRubricScore>(SpeakingScoreSummaryBuilder.Criteria.Count);
        foreach (var criteria in SpeakingScoreSummaryBuilder.Criteria)
        {
            if (rubricLookup.TryGetValue(criteria, out var rubric))
            {
                rubrics.Add(rubric with { Criteria = criteria });
                continue;
            }

            rubrics.Add(new AiRubricScore(
                criteria,
                0,
                "AI chưa trả về nhận xét cho tiêu chí này.",
                "Cần chấm lại để có nhận xét đầy đủ hơn."));
        }

        var overallBand = rubrics.Count > 0
            ? IeltsScoringCalculator.RoundBand(rubrics.Average(rubric => rubric.Band))
            : IeltsScoringCalculator.RoundBand(result.OverallBand);

        return result with
        {
            SessionId = string.IsNullOrWhiteSpace(result.SessionId) ? sessionId.ToString() : result.SessionId,
            AnswerId = string.IsNullOrWhiteSpace(result.AnswerId) ? answerId.ToString() : result.AnswerId,
            OverallBand = overallBand,
            Rubrics = rubrics
        };
    }
}
