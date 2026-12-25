using System.Text.RegularExpressions;
using EnglishExamApp.Application.DTOs.Dictation;

namespace EnglishExamApp.Application.Services;

public record DictationAnswer(string[] Words, string Voice);
public record WordCheck(string Target, string Typed);
public record LineScore(int Correct, int Total, int Accuracy, string Voice, WordCheck[] Words);
public record PracticeResult(string Title, string Level, int Accuracy, LineScore[] Lines);

public static class DictationScoring
{
    public static string Clean(string s) =>
        Regex.Replace(s.ToLowerInvariant().Replace('’', '\'').Replace('‘', '\''), @"[^\p{L}\p{N}']", "").Trim('\'');

    static string[] Words(string text) => Regex.Split(text, @"\s+").Select(Clean).Where(w => w.Length > 0).ToArray();

    // Match the word alignment in dictationDiff.utils.ts, including adjacent swaps.
    static int Cost(string x, string y)
    {
        if (x == y) return 0;
        var length = Math.Max(x.Length, y.Length);
        if (length is < 4 or > 40 || Math.Abs(x.Length - y.Length) > 3) return 11;
        Span<int> row = stackalloc int[y.Length + 1];
        for (int j = 0; j <= y.Length; j++) row[j] = j;
        for (int i = 1; i <= x.Length; i++)
        {
            var previous = row[0];
            row[0] = i;
            for (int j = 1; j <= y.Length; j++)
            {
                var old = row[j];
                row[j] = x[i-1] == y[j-1] ? previous : 1 + Math.Min(previous, Math.Min(row[j-1], old));
                previous = old;
            }
        }
        return row[^1] <= (length + 2) / 3 ? 6 : 11;
    }

    static IEnumerable<WordCheck> Align(string[] a, string[] b)
    {
        int m = a.Length, n = b.Length;
        var d = new int[m+1,n+1];
        for (int i = m; i >= 0; i--)
        for (int j = n; j >= 0; j--)
        {
            if (i == m || j == n) { d[i,j] = 10 * (m-i+n-j); continue; }
            d[i,j] = Math.Min(d[i+1,j+1] + Cost(a[i], b[j]), 10 + Math.Min(d[i+1,j], d[i,j+1]));
            if (i+1 < m && j+1 < n && (a[i] == b[j+1] || a[i+1] == b[j]) &&
                Cost(a[i], b[j+1]) + Cost(a[i+1], b[j]) <= 6)
                d[i,j] = Math.Min(d[i,j], 14 + d[i+2,j+2]);
        }
        for (int i = 0, j = 0; i < m || j < n;)
        {
            if (i < m && j < n && d[i,j] == d[i+1,j+1] + Cost(a[i], b[j]))
                yield return new(b[j++], a[i++]);
            else if (i < m && d[i,j] == 10 + d[i+1,j]) yield return new("", a[i++]);
            else if (j < n && d[i,j] == 10 + d[i,j+1]) yield return new(b[j++], "");
            else
            {
                yield return new(b[j++], a[i++]);
                yield return new(b[j++], a[i++]);
            }
        }
    }

    static int Percent(int correct, int total) => total == 0 ? 0 : correct == total ? 100 :
        Math.Min(99, (int)Math.Round(100m * correct / total, MidpointRounding.AwayFromZero));

    public static PracticeResult Score(DictationExerciseDto exercise, Dictionary<int, DictationAnswer> answers)
    {
        var lines = exercise.Items.Select((item, index) =>
        {
            var answer = answers.GetValueOrDefault(index);
            var inputs = answer?.Words ?? [];
            var checks = exercise.Format == "cloze" && item.ClozeTokens != null
                ? item.ClozeTokens.Where(t => t.IsMasked).Select((t,k) =>
                    new WordCheck(Clean(t.Word), Clean(inputs.ElementAtOrDefault(k) ?? ""))).ToArray()
                : Align(Words(inputs.FirstOrDefault() ?? ""), Words(item.Sentence)).ToArray();
            int correct = checks.Count(c => c.Target != "" && c.Target == c.Typed);
            return new LineScore(correct, checks.Length, Percent(correct, checks.Length), answer?.Voice ?? "", checks);
        }).ToArray();
        return new(exercise.Title, exercise.Level, Percent(lines.Sum(l => l.Correct), lines.Sum(l => l.Total)), lines);
    }

    public static int Xp(PracticeResult result)
    {
        var points = result.Lines.Sum(l => l.Accuracy switch { 100 => 5, >= 85 => 3, >= 70 => 2, >= 50 => 1, _ => 0 });
        return (int)Math.Round(points * (result.Level switch { "hard" => 1.5m, "medium" => 1.25m, _ => 1m }),
            MidpointRounding.AwayFromZero);
    }
}
