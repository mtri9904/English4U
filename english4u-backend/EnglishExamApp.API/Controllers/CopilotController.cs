using EnglishExamApp.Application.Services;
using System.Text.Json;
using EnglishExamApp.API.Authentication;
using EnglishExamApp.Application.DTOs.Copilot;
using EnglishExamApp.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnglishExamApp.API.Controllers;

[ApiController]
[Route("api/copilot")]
[Authorize]
public class CopilotController(
    IReadingCopilotService readingCopilotService,
    ILogger<CopilotController> logger,
    IExamExecutionService exams,
    ICurrentUserService currentUser) : ControllerBase
{
    [HttpPost("chat")]
    public async Task Chat(
        [FromBody] CopilotChatRequestDto request,
        CancellationToken cancellationToken)
    {
        if (!currentUser.TryGetUserId(out var userId))
        {
            Response.StatusCode = StatusCodes.Status401Unauthorized;
            await Response.WriteAsJsonAsync(new { message = "Unauthorized." }, cancellationToken);
            return;
        }

        if (request?.Context is null)
        {
            Response.StatusCode = StatusCodes.Status400BadRequest;
            await Response.WriteAsJsonAsync(new { message = "Copilot context is required." }, cancellationToken);
            return;
        }

        Response.StatusCode = StatusCodes.Status200OK;
        Response.ContentType = "text/event-stream";
        Response.Headers.CacheControl = "no-cache";
        Response.Headers.Append("Connection", "keep-alive");
        Response.Headers.Append("X-Accel-Buffering", "no");

        await Response.StartAsync(cancellationToken);
        await WriteSseEventAsync("ready", new { message = "Copilot context prepared." }, cancellationToken);

        try
        {
            Task Send(string text, CancellationToken ct) => WriteSseEventAsync("chunk", new { text }, ct);
            if (request.Context.SessionId is Guid id &&
                string.Equals(request.Context.SkillType, "Listening", StringComparison.OrdinalIgnoreCase))
            {
                var session = await exams.GetPracticeSessionAsync(userId, id, cancellationToken);
                if (session is not { Status: "Completed" })
                    throw new InvalidOperationException("Chỉ hỗ trợ nghe lại bài đã hoàn thành.");
                var evidence = await ListeningEvidence.StreamAsync(session, request, readingCopilotService, Send,
                    cancellationToken, error => logger.LogWarning("Listening evidence repair failed: {Failure}", error));
                var unavailable = ListeningEvidence.Requested(request).Except(evidence.Select(c => c.QuestionNumber)).ToArray();
                if (unavailable.Length > 0)
                    await Send($"\n\nChưa xác minh được đoạn nghe cho câu {string.Join(", ", unavailable)}.", cancellationToken);
                await WriteSseEventAsync("done", new { evidence }, cancellationToken);
                return;
            }
            await readingCopilotService.StreamChatAsync(request, Send, cancellationToken);
            await WriteSseEventAsync("done", new { }, cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
        }
        catch (InvalidOperationException ex)
        {
            logger.LogWarning(ex, "Copilot request rejected.");
            await WriteSseEventAsync("error", new { message = ex.Message }, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unexpected copilot streaming error.");
            await WriteSseEventAsync("error", new { message = "Không thể kết nối AI Copilot lúc này." }, cancellationToken);
        }
    }

    private async Task WriteSseEventAsync(string eventName, object payload, CancellationToken cancellationToken)
    {
        var json = JsonSerializer.Serialize(payload);
        await Response.WriteAsync($"event: {eventName}\n", cancellationToken);
        await Response.WriteAsync($"data: {json}\n\n", cancellationToken);
        await Response.Body.FlushAsync(cancellationToken);
    }
}
