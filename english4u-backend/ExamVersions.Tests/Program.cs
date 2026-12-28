using EnglishExamApp.Application.DTOs.Exams;
using EnglishExamApp.Application.Services;
using EnglishExamApp.Domain.Entities;
using EnglishExamApp.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

await using var db = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>()
    .UseSqlite("Data Source=:memory:").Options);
await db.Database.OpenConnectionAsync();
await db.Database.ExecuteSqlRawAsync("CREATE TABLE exams (id TEXT PRIMARY KEY)");
await db.Database.ExecuteSqlRawAsync("INSERT INTO exams VALUES ('legacy')");
await DatabaseInitializer.EnsureExamVersionsAsync(db, true);
await DatabaseInitializer.EnsureExamVersionsAsync(db, true);
await using (var cmd = db.Database.GetDbConnection().CreateCommand())
{
    cmd.CommandText = "SELECT VersionNumber FROM exams WHERE ExamGroupId = id AND IsArchived = 0";
    Check(Convert.ToInt32(await cmd.ExecuteScalarAsync()) == 1, "upgrade legacy exams twice");
}
await db.Database.ExecuteSqlRawAsync("DROP TABLE exams");
await db.Database.EnsureCreatedAsync();
var exams = new ExamService(db, null!, NullLogger<ExamService>.Instance);
var runner = new ExamExecutionService(db, null!, null!, NullLogger<ExamExecutionService>.Instance);
var user = new User { Id = Guid.NewGuid(), Email = "test@example.org" };
db.Users.Add(user);
await db.SaveChangesAsync();

static CreateExamDto Reading(string key) => new("Test " + key, null, 60, 40, "IELTS", false,
    [new("Reading", "Reading", 0, [new(1, "Passage", "[]", null,
        [new("Completion", "Read", null, null, 1, 40, null, Enumerable.Range(1, 40)
            .Select(i => new CreateQuestionDto(i, "Q" + i, key, null, 1, [])).ToList())])], null, null, null)]);

static void Check(bool condition, string scenario)
{
    if (!condition) throw new Exception(scenario);
    Console.WriteLine("PASS " + scenario);
}

var original = await exams.CreateExamAsync(Reading("A"), user.Id);
await exams.UpdateStatusAsync(original, true);
var other = new User { Id = Guid.NewGuid(), Email = "completed@example.org" };
db.Users.Add(other);
await db.SaveChangesAsync();
var done = await runner.StartPracticeSessionAsync(other.Id, original);
var question = await db.Questions.FirstAsync();
await runner.UpdatePracticeSessionAnswersAsync(other.Id, done.SessionId, new(300, [new(question.Id, null, null, "A")]));
// Existing databases may predate the unique index.
await db.Database.ExecuteSqlRawAsync("DROP INDEX UX_user_answers_session_question");
db.UserAnswers.Add(new UserAnswer {
    Id = Guid.NewGuid(), SessionId = done.SessionId, QuestionId = question.Id,
    AnswerText = "B", SubmittedAt = DateTime.UtcNow.AddMinutes(-1)
});
await db.SaveChangesAsync();
db.ChangeTracker.Clear();
var recovered = await runner.GetPracticeSessionAsync(other.Id, done.SessionId);
Check(recovered!.Answers.Single().AnswerText == "A", "recover latest duplicate answer");
await runner.UpdatePracticeSessionAnswersAsync(other.Id, done.SessionId, new(299, [new(question.Id, null, null, null)]));
Check((await runner.GetPracticeSessionAsync(other.Id, done.SessionId))!.Answers.Single().AnswerText == null,
    "cleared answer stays cleared");
await runner.UpdatePracticeSessionAnswersAsync(other.Id, done.SessionId, new(298, [new(question.Id, null, null, "A")]));
Check(await db.UserAnswers.CountAsync(x => x.SessionId == done.SessionId) == 2, "save reuses latest row");
var score = await runner.SubmitReadingListeningAsync(other.Id, done.SessionId);
Check(score.CorrectQuestions == 1, "score V1");
Check(score.ReadingScore == 1 && score.TotalBandScore == 2, "keep raw marks and save IELTS band separately");
await using (var tx = await db.Database.BeginTransactionAsync())
{
    var existing = await db.ScoringResults.SingleAsync(r => r.SessionId == done.SessionId);
    existing.TotalBandScore = 1; // Legacy raw mark.
    foreach (var status in new[] { "Scored", "Submitted", "InProgress", "Abandoned", "Completed" })
    {
        var session = new ExamSession { Id = Guid.NewGuid(), UserId = other.Id, ExamId = original, Status = status };
        db.ExamSessions.Add(session);
        if (status == "Completed") continue; // No score yet.
        var raw = status == "Scored" ? 0 : 40;
        session.ScoringResults.Add(new ScoringResult { Id = Guid.NewGuid(), ReadingScore = raw, TotalBandScore = raw });
    }
    await db.SaveChangesAsync();
    Check((await runner.GetAdminAttemptStatsAsync()).AverageScore == 1, "average only completed scores including zero");
    Check((await runner.GetMyPracticeStatsAsync(other.Id)).AverageScore == 1, "retakes keep previous completed scores");
    await tx.RollbackAsync();
    db.ChangeTracker.Clear();
}
var active = await runner.StartPracticeSessionAsync(user.Id, original);
var duplicate = await runner.StartPracticeSessionAsync(user.Id, original, true);
Check(duplicate.SessionId == active.SessionId, "rapid double start reuses the same session");
var concurrentOptions = new DbContextOptionsBuilder<ApplicationDbContext>()
    .UseSqlite(db.Database.GetDbConnection()).Options;
await Task.WhenAll(Enumerable.Range(0, 8).Select(i => Task.Run(async () =>
{
    await using var writerDb = new ApplicationDbContext(concurrentOptions);
    var writer = new ExamExecutionService(writerDb, null!, null!, NullLogger<ExamExecutionService>.Instance);
    await writer.UpdatePracticeSessionAnswersAsync(user.Id, active.SessionId,
        new(290, [new(question.Id, null, null, $"choice-{i}")]));
})));
Check(await db.UserAnswers.CountAsync(a => a.SessionId == active.SessionId && a.QuestionId == question.Id) == 1,
    "eight concurrent autosaves create one answer without unique index");
db.ChangeTracker.Clear();
await exams.UpdateExamAsync(original, Reading("B"));
var row = (await exams.GetAllAsync()).Single();
var draft = row.Versions!.Single(v => !v.IsPublished).Id;
Check(row.Id == original && draft != original, "draft alongside live V1");
Check((await exams.GetExamDetailAsync(original))?.DraftId == draft, "detail links to existing draft");
try
{
    await exams.UpdateExamAsync(original, Reading("D"));
    throw new Exception("duplicate draft accepted");
}
catch (InvalidOperationException) { Console.WriteLine("PASS duplicate draft rejected"); }
await exams.UpdateExamAsync(draft, Reading("C"));
Check(await db.Exams.CountAsync() == 2, "repeated saves reuse draft");
await exams.UpdateStatusAsync(draft, true);
db.ChangeTracker.Clear();
Check((await exams.GetAllAsync()).Single().Id == draft, "only V2 listed");
Check((await runner.GetPracticeSessionAsync(user.Id, active.SessionId))?.ExamId == original, "resume V1");
Check(await db.Questions.CountAsync(q => q.CorrectAnswer == "A") == 40, "preserved V1 answers");
Check(await db.Questions.CountAsync(q => q.CorrectAnswer == "C") == 40, "updated V2 answers");
Check((await exams.GetPublishedPracticeExamDetailAsync(original, user.Id))?.Id == draft, "old link resolves V2");
var retry = await runner.StartPracticeSessionAsync(user.Id, original, true);
Check(retry.ExamId == draft, "retake uses V2");
var review = await runner.SubmitReadingListeningAsync(other.Id, done.SessionId);
Check(review.CorrectQuestions == score.CorrectQuestions && review.TotalBandScore == score.TotalBandScore, "completed V1 score");
await exams.UpdateExamAsync(original, Reading("A"));
Check((await exams.GetAllAsync()).Single().Versions!.Single(v => !v.IsArchived && !v.IsPublished).PreviousVersionId == original, "restore V1 as draft");
await exams.DeleteAsync(draft);
db.ChangeTracker.Clear();
Check(!(await exams.GetAllAsync()).Any() && await db.ExamSessions.CountAsync() == 3, "archive retains attempts");
