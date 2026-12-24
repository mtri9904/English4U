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
var score = await runner.SubmitReadingListeningAsync(other.Id, done.SessionId);
Check(score.CorrectQuestions == 1, "score V1");
var active = await runner.StartPracticeSessionAsync(user.Id, original);
var duplicate = await runner.StartPracticeSessionAsync(user.Id, original, true);
Check(duplicate.SessionId == active.SessionId, "rapid double start reuses the same session");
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
