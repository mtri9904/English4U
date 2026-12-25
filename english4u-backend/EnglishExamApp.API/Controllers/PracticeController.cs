using EnglishExamApp.Infrastructure.Services;
using EnglishExamApp.Application.DTOs.Exams;
using EnglishExamApp.API.Authentication;
using EnglishExamApp.Application.DTOs.ExamExecution;
using EnglishExamApp.Application.Interfaces;
using EnglishExamApp.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnglishExamApp.API.Controllers;

[ApiController]
[Route("api/practice")]
[Authorize]
public class PracticeController(
    IExamService examService,
    IExamExecutionService examExecutionService,
    WritingQueue writingQueue,
    SpeakingJobs speakingJobs,
    AiReadiness readiness,
    ICurrentUserService currentUser) : ControllerBase
{
    [HttpGet("exams")]
    [AllowAnonymous]
    public async Task<IResult> GetPublishedExams([FromQuery] PracticeExamPagedRequest request, CancellationToken cancellationToken)
    {
        Guid? currentUserId = currentUser.TryGetUserId(out var userId) ? userId : null;
        var result = await examService.GetPagedPublishedPracticeExamsAsync(request, currentUserId, cancellationToken);
        return TypedResults.Ok(result);
    }

    [HttpGet("exams/{examId:guid}")]
    [AllowAnonymous]
    public async Task<IResult> GetPublishedExamDetail(Guid examId, CancellationToken cancellationToken)
    {
        Guid? currentUserId = currentUser.TryGetUserId(out var userId) ? userId : null;
        var exam = await examService.GetPublishedPracticeExamDetailAsync(examId, currentUserId, cancellationToken);

        return exam is null
            ? TypedResults.NotFound(new { message = "Practice exam not found." })
            : TypedResults.Ok(exam);
    }

    [HttpPost("exams/{examId:guid}/start")]
    public async Task<IResult> StartPracticeExam(
        Guid examId,
        [FromQuery] bool forceNew,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        try
        {
            var session = await examExecutionService.StartPracticeSessionAsync(userId, examId, forceNew, cancellationToken);
            if (session is { SkillType: "SPEAKING", Status: "InProgress" }) readiness.WarmUp();
            return TypedResults.Ok(session);
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("my-exams")]
    public async Task<IResult> GetMyPracticeSessions(
        [FromQuery] PracticeSessionPagedRequest request,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        var sessions = await examExecutionService.GetPagedPracticeSessionsAsync(userId, request, cancellationToken);
        return TypedResults.Ok(sessions);
    }

    [HttpGet("my-exams/stats")]
    public async Task<IResult> GetMyPracticeStats(CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        var stats = await examExecutionService.GetMyPracticeStatsAsync(userId, cancellationToken);
        return TypedResults.Ok(stats);
    }

    [HttpGet("sessions/{sessionId:guid}")]
    public async Task<IResult> GetPracticeSession(
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        var session = await examExecutionService.GetPracticeSessionAsync(userId, sessionId, cancellationToken);
        if (session is { SkillType: "SPEAKING", Status: "InProgress" }) readiness.WarmUp();
        return session is null
            ? TypedResults.NotFound(new { message = "Practice session not found." })
            : TypedResults.Ok(session);
    }

    [HttpPatch("sessions/{sessionId:guid}/answers")]
    public async Task<IResult> UpdatePracticeSessionAnswers(
        Guid sessionId,
        [FromBody] UpdatePracticeSessionAnswersDto dto,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        try
        {
            await examExecutionService.UpdatePracticeSessionAnswersAsync(userId, sessionId, dto, cancellationToken);
            return TypedResults.Ok(new { message = "Answers saved." });
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("sessions/{sessionId:guid}/highlights")]
    public async Task<IResult> GetPracticeSessionHighlights(
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        try
        {
            var highlights = await examExecutionService.GetPracticeSessionHighlightsAsync(userId, sessionId, cancellationToken);
            return TypedResults.Ok(highlights);
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.NotFound(new { message = ex.Message });
        }
    }

    [HttpPatch("sessions/{sessionId:guid}/highlights")]
    public async Task<IResult> UpdatePracticeSessionHighlights(
        Guid sessionId,
        [FromBody] UpdatePracticeSessionHighlightsDto dto,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        try
        {
            var highlights = await examExecutionService.UpdatePracticeSessionHighlightsAsync(userId, sessionId, dto, cancellationToken);
            return TypedResults.Ok(highlights);
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("sessions/{sessionId:guid}/speaking-recordings")]
    [RequestFormLimits(MultipartBodyLengthLimit = 25 * 1024 * 1024)]
    public async Task<IResult> UploadSpeakingRecording(
        Guid sessionId,
        [FromForm] Guid speakingQuestionId,
        [FromForm] string? answerText,
        [FromForm] double? durationSeconds,
        [FromForm] string? audioUrl,
        [FromForm] int? fileSizeKB,
        [FromForm(Name = "audio")] IFormFile? audio,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        if (string.IsNullOrEmpty(audioUrl) && (audio is null || audio.Length == 0))
        {
            return TypedResults.BadRequest(new { message = "Audio file or audio URL is required." });
        }

        try
        {
            var dto = new UploadPracticeSpeakingRecordingDto(
                speakingQuestionId,
                answerText,
                durationSeconds,
                audioUrl,
                fileSizeKB);

            if (audio is not null && audio.Length > 0)
            {
                await using var stream = audio.OpenReadStream();
                var result = await examExecutionService.UploadSpeakingRecordingAsync(
                    userId,
                    sessionId,
                    dto,
                    stream,
                    audio.FileName,
                    cancellationToken);
                return TypedResults.Ok(result);
            }
            else
            {
                var result = await examExecutionService.UploadSpeakingRecordingAsync(
                    userId,
                    sessionId,
                    dto,
                    cancellationToken: cancellationToken);
                return TypedResults.Ok(result);
            }
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("sessions/{sessionId:guid}/submit-reading-listening")]
    public async Task<IResult> SubmitReadingListening(
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        try
        {
            var result = await examExecutionService.SubmitReadingListeningAsync(userId, sessionId, cancellationToken);
            return TypedResults.Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("sessions/{sessionId:guid}/writing-status")]
    [ResponseCache(NoStore = true)]
    public async Task<IResult> WritingStatus(Guid sessionId, int? version, CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId)) return TypedResults.Unauthorized();
        var status = await writingQueue.ReadAsync(userId, sessionId, version, cancellationToken);
        return TypedResults.Ok(status);
    }

    [HttpPost("sessions/{sessionId:guid}/submit-writing")]
    public async Task<IResult> SubmitWriting(
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        try
        {
            var active = await writingQueue.ReadAsync(userId, sessionId, null, cancellationToken);
            if (active.State is "Processing" or "Pending")
                return TypedResults.Accepted((string?)null, new { sessionId, status = "Submitted" });
            var result = await examExecutionService.SubmitWritingAsync(userId, sessionId, cancellationToken, prepareOnly: true);
            if (result.Status == "Submitted" && !writingQueue.Enqueue(userId, sessionId))
                return TypedResults.Json(new { message = "Bài đã lưu. Hàng chờ đang đầy, hãy thử chấm lại sau." }, statusCode: 503);
            return TypedResults.Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("sessions/{sessionId:guid}/submit-speaking")]
    public async Task<IResult> SubmitSpeaking(
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        try
        {
            var result = await speakingJobs.SubmitAsync(userId, sessionId, cancellationToken);
            return TypedResults.Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("sessions/{sessionId:guid}/rescore-speaking")]
    public async Task<IResult> RescoreSpeaking(
        Guid sessionId,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        try
        {
            var result = await examExecutionService.RescoreSpeakingAsync(userId, sessionId, cancellationToken);
            return TypedResults.Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return TypedResults.BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("dashboard")]
    public async Task<IResult> GetDashboard(CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        var result = await examExecutionService.GetClientDashboardAsync(userId, cancellationToken);
        return TypedResults.Ok(result);
    }

    [HttpGet("progress")]
    public async Task<IResult> GetProgress(CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            return TypedResults.Unauthorized();
        }

        var result = await examExecutionService.GetClientProgressAsync(userId, cancellationToken);
        return TypedResults.Ok(result);
    }
}
