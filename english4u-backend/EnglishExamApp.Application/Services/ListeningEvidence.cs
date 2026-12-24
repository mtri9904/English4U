using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using EnglishExamApp.Application.DTOs.Copilot;
using EnglishExamApp.Application.DTOs.ExamExecution;
using EnglishExamApp.Application.Interfaces;

namespace EnglishExamApp.Application.Services;

public sealed record ListeningClip(int QuestionNumber, Guid PartId, int[] SegmentIds,
    double Start, double End, string Text);

public static class ListeningEvidence
{
    private sealed record Segment(double? StartTime, double? EndTime, string Text);
    private sealed record Transcript(Segment[] Segments);
    private sealed record Source(Guid PartId, string Answer, Segment[] Segments, int First, int Last);
    private sealed record Citation(int QuestionNumber, int[] SegmentIds, string Answer, string Quote);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private const string Marker = "[EVIDENCE]";

    public static int[] Requested(CopilotChatRequestDto request)
    {
        var message = request.UserMessage.Split("Câu hỏi của tôi: ").Last();
        var numbers = new List<int>();
        foreach (Match match in Regex.Matches(message,
            @"(?i)\b(?:câu|cau|questions?|q)\s*(?:số\s*)?#?(\d{1,3})(?:\s*(?:,|và|va|and|&|/)\s*(\d{1,3}))*\b"))
        {
            var prefix = message[..match.Index].Split(',', '.', ';', '\n').Last();
            if (Regex.IsMatch(prefix, @"(?i)\b(đừng|bỏ qua|không cần|don't|skip)\b")) continue;
            numbers.Add(int.Parse(match.Groups[1].Value));
            foreach (Capture extra in match.Groups[2].Captures) numbers.Add(int.Parse(extra.Value));
        }
        if (numbers.Count == 0 && request.Context.FocusedQuestionNumber is int focus &&
            !Regex.IsMatch(message, @"(?i)\b(đừng|bỏ qua|không cần|don't|skip)\b")) numbers.Add(focus);
        return numbers.Distinct().ToArray();
    }

    private static (int First, int Last) Bounds(Segment[] segments, int question)
    {
        var first = 1;
        var last = segments.Length;
        var found = false;
        for (var i = 0; i < segments.Length; i++)
        {
            var line = segments[i]?.Text ?? "";
            var match = Regex.Match(line, @"(?i)\bquestions?\s+(\d{1,2})\s*(?:to|through|[-–])\s*(\d{1,2})\b");
            if (!match.Success) continue;
            if (int.Parse(match.Groups[1].Value) <= question && question <= int.Parse(match.Groups[2].Value))
            {
                first = i + 1;
                found = true;
            }
            else if (found)
            {
                last = i;
                break;
            }
        }
        return (first, last);
    }

    private static Dictionary<int, Source> Sources(PracticeSessionDto session, int[] requested, StringBuilder prompt)
    {
        var sources = new Dictionary<int, Source>();
        foreach (var part in session.Exam.Sections.SelectMany(s => s.ListeningParts))
        {
            if (string.IsNullOrWhiteSpace(part.TranscriptData)) continue;
            var questions = part.QuestionGroups.SelectMany(g => g.Questions)
                .Where(q => q.QuestionNumber is int n && requested.Contains(n)).ToList();
            if (questions.Count == 0) continue;
            Segment[] segments;
            try { segments = JsonSerializer.Deserialize<Transcript>(part.TranscriptData, Json)?.Segments ?? []; }
            catch (JsonException) { continue; }
            if (segments.Length == 0) continue;
            prompt.AppendLine($"Part {part.PartNumber}");
            foreach (var q in questions)
            {
                var n = q.QuestionNumber!.Value;
                var answer = session.Answers.FirstOrDefault(a => a.QuestionId == q.Id)?.CorrectAnswer ?? q.CorrectAnswer;
                if (string.IsNullOrWhiteSpace(answer)) continue;
                var (first, last) = Bounds(segments, n);
                sources[n] = new(part.Id, answer, segments, first, last);
                var options = string.Join(" | ", q.Options.Select((o,i) => $"{(char)('A'+i)}. {o.OptionText}"));
                prompt.AppendLine($"Q{n} {q.Content} {options} KEY={answer} ID={first}..{last}");
            }
            for (int i = 0; i < segments.Length; i++)
                prompt.AppendLine($"{i+1}: {segments[i]?.Text}");
        }
        return sources;
    }

    private static string Normalize(string text) =>
        Regex.Replace(text.ToLowerInvariant(), @"[^\p{L}\p{N}]+", " ").Trim();

    private static int[]? FindUniqueQuote(Source source, string quote)
    {
        var words = quote.Split(' ');
        if (words.Length < 3) return null;

        // Retain subtitle boundaries even when a phrase crosses multiple lines.
        var tokens = new List<(string Word, int Id)>();
        for (int id = source.First; id <= source.Last; id++)
            foreach (var word in Normalize(source.Segments[id - 1]?.Text ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries))
                tokens.Add((word, id));

        int[]? match = null;
        for (int i = 0; i <= tokens.Count - words.Length; i++)
        {
            int j = 0;
            while (j < words.Length && tokens[i + j].Word == words[j]) j++;
            if (j != words.Length) continue;
            if (match != null) return null;
            var first = tokens[i].Id;
            var count = tokens[i + j - 1].Id - first + 1;
            if (count > 8) return null;
            match = Enumerable.Range(first, count).ToArray();
        }
        return match;
    }

    private static IEnumerable<ListeningClip> Validate(string raw, Dictionary<int, Source> sources)
    {
        var start = raw.IndexOf('[');
        var end = raw.LastIndexOf(']');
        if (start < 0 || end <= start) yield break;
        Citation[] items;
        try { items = JsonSerializer.Deserialize<Citation[]>(raw[start..(end+1)], Json) ?? []; }
        catch (JsonException) { yield break; }
        foreach (var item in items)
        {
            if (item is not { Answer: not null, Quote: not null } ||
                !sources.TryGetValue(item.QuestionNumber, out var source)) continue;
            var quote = Normalize(item.Quote);
            var answer = Normalize(item.Answer);
            if (quote.Length < 3 || answer.Length == 0 ||
                !source.Answer.Split('|').Any(key => Normalize(key) == answer)) continue;

            var ids = item.SegmentIds;
            if (ids is not { Length: > 0 and <= 8 } ||
                ids[0] < source.First || ids[0] > source.Last || ids[^1] > source.Last ||
                !ids.SequenceEqual(Enumerable.Range(ids[0], ids.Length)) ||
                !(" " + Normalize(string.Join(" ", ids.Select(id => source.Segments[id - 1]?.Text))) + " ")
                    .Contains(" " + quote + " ", StringComparison.Ordinal))
            {
                ids = FindUniqueQuote(source, quote);
                if (ids == null) continue;
            }
            var lines = source.Segments[(ids[0] - 1)..ids[^1]];
            if (lines.Any(s => s is not { StartTime: >= 0, EndTime: > 0 } || s.EndTime <= s.StartTime ||
                string.IsNullOrWhiteSpace(s.Text))) continue;
            var from = lines[0].StartTime!.Value;
            var to = lines[^1].EndTime!.Value;
            if (to <= from || to - from > 60) continue;
            var text = string.Join(" ", lines.Select(s => s.Text));
            yield return new(item.QuestionNumber, source.PartId, ids, from, to, text);
        }
    }

    public static async Task<List<ListeningClip>> StreamAsync(PracticeSessionDto session, CopilotChatRequestDto request,
        IReadingCopilotService service, Func<string, CancellationToken, Task> send, CancellationToken ct, Action<string>? onWarning = null)
    {
        var requested = Requested(request);
        var index = new StringBuilder();
        var sources = Sources(session, requested, index);
        if (sources.Count == 0)
        {
            await service.StreamChatAsync(request, send, ct);
            return [];
        }
        var prompt = $"""
            {request.UserMessage}
            Cần bằng chứng riêng cho các câu {string.Join(", ", requested.Where(sources.ContainsKey))} theo thứ tự yêu cầu.
            Dùng chỉ mục sau, ID đánh lại từ 1 cho từng Part. Chọn đủ cả câu chứa từ khóa đáp án.
            {index}
            Cuối lời giải, bắt buộc xuất [EVIDENCE] rồi mảng JSON. Mỗi phần tử gồm questionNumber (số),
            segmentIds (mảng số nguyên liên tiếp trong đúng Part), answer (chuỗi chép chính xác một KEY,
            nếu có dấu | chỉ chọn một phương án), quote (3-6 từ tiếng Anh nguyên văn liên tiếp, không có dấu ba chấm, trong các dòng đã chọn).
            Mỗi đoạn rời là một phần tử riêng. Không xuất timestamp.
            """;
        // Keep a partial marker across SSE chunks so metadata never appears in the chat.
        var buffer = new StringBuilder();
        var metadata = false;
        await service.StreamChatAsync(request with { UserMessage = prompt, Context = request.Context with { IncludeEvidence = true } }, async (delta, token) =>
        {
            buffer.Append(delta);
            if (metadata) return;
            var pending = buffer.ToString();
            var at = pending.IndexOf(Marker, StringComparison.OrdinalIgnoreCase);
            metadata = at >= 0;
            var count = metadata ? at : Math.Max(0, pending.Length - Marker.Length + 1);
            if (count > 0) await send(pending[..count], token);
            buffer.Remove(0, count + (metadata ? Marker.Length : 0));
        }, ct);
        if (!metadata && buffer.Length > 0) await send(buffer.ToString(), ct);
        var clips = metadata ? Validate(buffer.ToString(), sources).ToList() : [];
        var missing = sources.Keys.Except(clips.Select(c => c.QuestionNumber)).ToArray();
        if (missing.Length > 0)
        {
            buffer.Clear();
            var repair = index.ToString() + "\nChỉ trả về mảng JSON bằng chứng cho câu " + string.Join(", ", missing) +
                ". Trả về [{\"questionNumber\":1,\"segmentIds\":[5],\"answer\":\"B\",\"quote\":\"verbatim English words\"}] theo dữ liệu thật, không sao chép ví dụ. " +
                "answer phải là KEY (một phương án trước hoặc sau dấu |), quote là 3-6 từ tiếng Anh liên tiếp nguyên văn, không thêm dấu ba chấm. Chọn đủ ID chứa bằng chứng. Không chào, không giải thích.";
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(20));
            try
            {
                await service.StreamChatAsync(request with { UserMessage = repair, ChatHistory = [], Context = request.Context with
                    {
                        EvidenceOnly = true, ContextImages = null,
                        ReviewDocumentText = "Use only the indexed transcript and KEY in the request.",
                        CurrentFocusText = null, CurrentLocationText = null, SelectedText = null
                    } },
                    (delta, _) => { buffer.Append(delta); return Task.CompletedTask; }, timeout.Token);
                clips.AddRange(Validate(buffer.ToString().Split(Marker).Last(), sources)
                    .Where(c => missing.Contains(c.QuestionNumber)));
            }
            catch (Exception ex) when (!ct.IsCancellationRequested &&
                ex is OperationCanceledException or InvalidOperationException or HttpRequestException or JsonException)
            {
                onWarning?.Invoke(ex.GetType().Name);
            }
        }
        ct.ThrowIfCancellationRequested();
        return clips.DistinctBy(c => (c.QuestionNumber, c.Start, c.End))
            .OrderBy(c => Array.IndexOf(requested, c.QuestionNumber)).ToList();
    }
}
