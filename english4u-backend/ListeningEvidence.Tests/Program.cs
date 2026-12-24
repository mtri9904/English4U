using EnglishExamApp.Application.DTOs.Copilot;
using EnglishExamApp.Application.DTOs.ExamExecution;
using EnglishExamApp.Application.Interfaces;
using EnglishExamApp.Application.Services;

const string transcript = """
    {"segments":[
      {"startTime":1.1,"endTime":3.2,"text":"Answer questions 1 to 2."},
      {"startTime":4.2,"endTime":6.4,"text":"A ticket is half price."},
      {"startTime":7.1,"endTime":9.8,"text":"Reserve a seat."},
      {"startTime":12,"endTime":16,"text":"Answer questions 3 to 4."}]}
    """;
PracticeSessionQuestionDto Question(int n, string answer) => new(Guid.NewGuid(), n, null, 1, answer, []);
var part = new PracticeSessionListeningPartDto(Guid.NewGuid(), 1, "test.mp3", null, transcript,
    [new(Guid.NewGuid(), null, null, null, null, 1, 2, null, [Question(1,"A"), Question(2,"B")])]);
var session = new PracticeSessionDto(Guid.NewGuid(), Guid.NewGuid(), "Test", null, null, "Listening",
    "Completed", DateTime.UtcNow, null, 30, 0, 2, 2, null,
    new(Guid.NewGuid(), "Test", null, 30, null,
        [new(Guid.NewGuid(), "Listening", null, 1, [], [part], [], [])]), [], null);
const string one = """{"questionNumber":1,"segmentIds":[2],"answer":"A","quote":"half price"}""";
const string two = """{"questionNumber":2,"segmentIds":[3],"answer":"B","quote":"reserve a seat"}""";

async Task<List<ListeningClip>> Run(string question, string citations, string repair, int calls)
{
    var model = new FakeChat(citations, repair);
    var text = "";
    var clips = await ListeningEvidence.StreamAsync(session,
        new(new("Test", "Test", "Listening"), question, []), model,
        (s, _) => { text += s; return Task.CompletedTask; }, default);
    if (text != "Explanation" || model.Calls != calls)
        throw new Exception($"Unexpected chat output or retry count for {question}: {text}, {model.Calls}");
    return clips;
}

var reverse = await Run("Câu 2 và 1", $"[{one},{two},{one}]", "", 1);
if (reverse is not [{ QuestionNumber: 2, Start: 7.1 }, { QuestionNumber: 1, End: 6.4 }])
    throw new Exception("Order, time or deduplication failed.");
var partial = await Run("Q1 and Q2", $"[{one}]", $"[{two}]", 2);
if (partial.Count != 2) throw new Exception("Lost a valid citation on repair.");
var ignored = await Run("Đừng giải thích câu 2, chỉ phát lại câu 1", $"[{two},{one}]", "", 1);
if (ignored is not [{ QuestionNumber: 1 }]) throw new Exception("Excluded question played.");
var multi = await Run("Q1", $"[{one},{two.Replace("Number\":2","Number\":1").Replace("\"B\"","\"A\"")}]", "", 1);
if (multi.Count != 2) throw new Exception("Separate evidence for one question was merged.");
var crossing = one.Replace("half price", "half price. Reserve a seat");
if (await Run("Q1", $"[{crossing}]", "", 1) is not [{ SegmentIds: [2,3] }])
    throw new Exception("Quote across subtitle lines was lost.");
foreach (var wrong in new[] { "[2]", "[0]", "[99]", "[1,3]", "[]", "null" })
{
    var citation = two.Replace("[3]", wrong);
    if (await Run("Q2", $"[{citation}]", "", 1) is not [{ SegmentIds: [3], Start: 7.1, End: 9.8 }])
        throw new Exception("Failed to recover unique quote: " + wrong);
}
if (await Run("Q1", $"[{crossing.Replace("[2]", "[99]")}]", "", 1) is not [{ SegmentIds: [2,3] }])
    throw new Exception("Failed to recover a multi-line quote.");
var original = session;
void SetTranscript(string value)
{
    var section = original.Exam.Sections.Single();
    session = original with { Exam = original.Exam with { Sections = [section with
        { ListeningParts = [part with { TranscriptData = value }] }] } };
}
var misplaced = two.Replace("[3]", "[1]");
foreach (var invalid in new[] {
    transcript.Replace("half price.", "half price. Reserve a seat."),
    transcript.Replace("Reserve a seat.", "Reserve a seat. Reserve a seat."),
    transcript.Replace("9.8", "6.1"), transcript.Replace("9.8", "80") })
{
    SetTranscript(invalid);
    if ((await Run("Q2", $"[{misplaced}]", "[]", 2)).Count != 0)
        throw new Exception("Ambiguous quote or invalid timing accepted.");
}
SetTranscript(transcript.Replace("Reserve a seat.", "I think the bedsit sounds the best option."));
var bedsit = misplaced.Replace("reserve a seat", "BEDSIT sounds the best option!");
if (await Run("Q2", $"[{bedsit}]", "", 1) is not [{ SegmentIds: [3] }])
    throw new Exception("Bedsit quote recovery failed.");
session = original;
foreach (var bad in new[] { "invalid", one.Replace("[2]", "[0]"), one.Replace("[2]", "[1,3]"),
    one.Replace("[2]", "[99]"), one.Replace("half price", "made up"),
    one.Replace("\"A\"", "\"B\""), one.Replace("[2]", "[4]").Replace("half price","questions 3 to 4") })
{
    if ((await Run("Q1", $"[{bad}]", "[]", 2)).Count != 0) throw new Exception(bad);
}
Console.WriteLine("Listening evidence checks passed.");

sealed class FakeChat(string first, string repair) : IReadingCopilotService
{
    public int Calls { get; private set; }
    public async Task StreamChatAsync(CopilotChatRequestDto request, Func<string,CancellationToken,Task> send,
        CancellationToken token = default)
    {
        Calls++;
        var output = request.Context.EvidenceOnly ? repair : "Explanation[EVIDENCE]" + first;
        foreach (var c in output) await send(c.ToString(), token);
    }
}
