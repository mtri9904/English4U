using EnglishExamApp.Application.DTOs.Dictation;
using EnglishExamApp.API.Authentication;
using EnglishExamApp.Domain.Entities;
using EnglishExamApp.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using EnglishExamApp.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnglishExamApp.API.Controllers;

[ApiController]
[Route("api/practice/dictation")]
public class DictationController(
    ApplicationDbContext db, ICurrentUserService user,
    IDictationService dictationService,
    ITtsService ttsService) : ControllerBase
{
    [HttpPost("generate")]
    [Authorize]
    public async Task<IResult> GenerateExercise(
        [FromBody] DictationGenerateRequestDto request,
        CancellationToken cancellationToken)
    {
        if (!user.TryGetUserId(out var uid)) return TypedResults.Unauthorized();
        if (request.Level is not ("easy" or "medium" or "hard") ||
            request.Format is not ("paragraph" or "cloze" or "sentences") || request.Topic?.Length > 500)
            return TypedResults.BadRequest();
        var result = await dictationService.GenerateExerciseAsync(request, cancellationToken);
        if (result.Items.Count is < 1 or > 10 || result.Items.Any(i => i.Sentence.Length > 1000))
            return TypedResults.BadRequest();
        var cutoff = DateTime.UtcNow.AddDays(-7);
        await db.DictationAttempts.Where(a => a.UserId == uid && a.FinishedAt == null && a.CreatedAt < cutoff)
            .ExecuteDeleteAsync(cancellationToken);
        var attempt = new DictationAttempt { UserId = uid, Exercise = JsonSerializer.Serialize(result) };
        db.DictationAttempts.Add(attempt);
        await db.SaveChangesAsync(cancellationToken);
        return TypedResults.Ok(result with { AttemptId = attempt.Id });
    }

    [HttpGet("audio")]
    [AllowAnonymous]
    public async Task<IActionResult> GetAudio(
        [FromQuery] string text,
        [FromQuery] string? voice = "en-US-JennyNeural",
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return BadRequest("Text is required.");
        }

        Response.Headers.CacheControl = "no-store";
        var selectedVoice = string.IsNullOrWhiteSpace(voice) ? "en-US-JennyNeural" : voice.Trim();

        var audioBytes = await ttsService.SynthesizeSpeechAsync(text, selectedVoice, cancellationToken);
        if (audioBytes == null || audioBytes.Length == 0)
        {
            return NotFound("Audio synthesis failed.");
        }

        return File(audioBytes, "audio/mpeg");
    }
}
