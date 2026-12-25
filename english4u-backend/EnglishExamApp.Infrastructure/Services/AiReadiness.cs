using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Logging;

namespace EnglishExamApp.Infrastructure.Services;

public sealed class AiReadiness(IHttpClientFactory clients, ILogger<AiReadiness> logger, CancellationToken shutdown)
{
    private readonly object gate = new();
    private Task<bool>? pending;
    private long readyUntil;

    public void WarmUp() => _ = SharedProbe(false);

    public Task<bool> WaitAsync(CancellationToken ct, bool refresh = false) =>
        SharedProbe(refresh).WaitAsync(ct);

    private Task<bool> SharedProbe(bool refresh)
    {
        lock (gate)
        {
            if (pending is { IsCompleted: false }) return pending;
            if (!refresh && Environment.TickCount64 < readyUntil) return Task.FromResult(true);
            readyUntil = 0;
            return pending = ProbeAsync();
        }
    }

    private async Task<bool> ProbeAsync()
    {
        await Task.Yield();
        try
        {
            using var client = clients.CreateClient("ai-health");
            if (client.BaseAddress?.Host.EndsWith(".hf.space", StringComparison.OrdinalIgnoreCase) != true)
                return true;

            using var deadline = CancellationTokenSource.CreateLinkedTokenSource(shutdown);
            deadline.CancelAfter(TimeSpan.FromMinutes(6));
            client.Timeout = TimeSpan.FromSeconds(25);
            for (var attempt = 1; ; attempt++)
            {
                try
                {
                    var health = await client.GetFromJsonAsync<JsonElement>("health", deadline.Token);
                    if (IsReady(health))
                    {
                        lock (gate) readyUntil = Environment.TickCount64 + 60000;
                        logger.LogInformation("Speaking service ready after {Attempts} probes", attempt);
                        return true;
                    }
                }
                catch (Exception ex) when (!deadline.IsCancellationRequested &&
                    ex is HttpRequestException or OperationCanceledException or JsonException)
                {
                    logger.LogDebug(ex, "AI health probe {Attempt} failed", attempt);
                }
                await Task.Delay(TimeSpan.FromSeconds(6), deadline.Token);
            }
        }
        catch (Exception ex)
        {
            if (!shutdown.IsCancellationRequested) logger.LogWarning(ex, "Speaking service did not become ready");
            return false;
        }
    }

    internal static bool IsReady(JsonElement health)
    {
        static bool Flag(JsonElement obj, string name) =>
            obj.ValueKind == JsonValueKind.Object && obj.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.True;
        return Flag(health, "speaking_whisper_loaded")
            && health.TryGetProperty("status", out var status) && status.ValueKind == JsonValueKind.String && status.GetString() == "ok"
            && health.TryGetProperty("speaking_audio", out var audio)
            && (!Flag(audio, "silero_vad_required") || Flag(audio, "silero_vad_ready"))
            && health.TryGetProperty("speaking_pronunciation", out var pronunciation)
            && (!Flag(pronunciation, "strict") || Flag(pronunciation, "required_ready"));
    }
}
