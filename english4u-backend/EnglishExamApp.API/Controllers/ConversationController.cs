using EnglishExamApp.Application.Interfaces;
using EnglishExamApp.Infrastructure.Services;
using System.Text.Json;
using EnglishExamApp.API.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace EnglishExamApp.API.Controllers;

[ApiController, Authorize]
[Route("api/practice/conversation")]
public class ConversationController(ICurrentUserService user, IConfiguration config,
    IAiModelConfigService models, IHttpClientFactory clients, IMemoryCache cache) : ControllerBase
{
    private static readonly object Gate = new();

    [HttpPost("token")]
    [ResponseCache(NoStore = true)]
    public async Task<IActionResult> Token(CancellationToken ct, [FromQuery] int start = 0)
    {
        if (!user.TryGetUserId(out var uid)) return Unauthorized();
        var key = config["Gemini:ApiKey"];
        if (string.IsNullOrWhiteSpace(key)) return StatusCode(503);
        var candidates = models.GetModelCandidates(AiModelConfigService.Conversation)
            .Where(AiModelConfigService.IsConversationModel).ToArray();
        if (start < 0 || start >= candidates.Length) return BadRequest();
        lock (Gate)
        {
            var id = $"conversation:{uid}";
            var count = cache.Get<int>(id);
            if (count >= 5) return StatusCode(429);
            cache.Set(id, count + 1, TimeSpan.FromMinutes(1));
        }

        for (var i = start; i < candidates.Length; i++)
        {
            var result = await IssueToken(key, candidates[i], i + 1 < candidates.Length ? i + 1 : null, ct);
            if (result is OkObjectResult || i == candidates.Length - 1) return result;
        }
        return StatusCode(503);
    }

    private async Task<IActionResult> IssueToken(string key, string modelId, int? next, CancellationToken ct)
    {
        var setup = new
        {
            model = "models/" + modelId,
            generationConfig = new
            {
                responseModalities = new[] { "AUDIO" },
                speechConfig = new { voiceConfig = new { prebuiltVoiceConfig = new { voiceName = "Charon" } } }
            },
            sessionResumption = new { },
            contextWindowCompression = new { slidingWindow = new { } },
            inputAudioTranscription = new { },
            outputAudioTranscription = new { },
            systemInstruction = new { parts = new[] { new { text = """
                You are James, a friendly English conversation partner for Vietnamese learners.
                Stay in the chosen role. Start with one natural question. Listen and react to what the learner says.
                Keep each reply under 35 words in English, with at most one follow-up question. Never supply both sides.
                If audio is unclear, ask them to repeat. When asked for feedback, switch to Vietnamese.
                Give one strength and one correction using their actual words plus a natural English alternative.
                If they have not spoken or typed a response yet, invite them to try first. Never invent their words.
                """ } } }
        };
        using var request = new HttpRequestMessage(HttpMethod.Post,
            "https://generativelanguage.googleapis.com/v1alpha/auth_tokens");
        request.Headers.Add("x-goog-api-key", key);
        request.Content = JsonContent.Create(new { uses = 1, bidiGenerateContentSetup = setup });
        using var client = clients.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        try
        {
            using var response = await client.SendAsync(request, ct);
            if (!response.IsSuccessStatusCode) return StatusCode((int)response.StatusCode == 429 ? 429 : 502);
            var data = await response.Content.ReadFromJsonAsync<JsonElement>(ct);
            if (!data.TryGetProperty("name", out var token)) return StatusCode(502);
            return Ok(new { token = token.GetString(), model = setup.model, next });
        }
        catch (HttpRequestException) { return StatusCode(502); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return StatusCode(504); }
    }
}
