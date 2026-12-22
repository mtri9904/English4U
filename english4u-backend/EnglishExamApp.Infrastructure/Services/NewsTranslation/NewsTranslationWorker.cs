using EnglishExamApp.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace EnglishExamApp.Infrastructure.Services;

public sealed class NewsTranslationWorker(
    NewsTranslationQueue queue, IHttpClientFactory clients, IServiceScopeFactory scopes,
    IConfiguration config, ILogger<NewsTranslationWorker> logger) : BackgroundService
{
    protected override Task ExecuteAsync(CancellationToken token) =>
        Task.WhenAll(Run(false, token), queue.ReviewEnabled ? Run(true, token) : Task.CompletedTask);

    private async Task Run(bool review, CancellationToken token)
    {
        long nextCleanup = 0;
        while (!token.IsCancellationRequested)
        {
            try
            {
                if (!review && NewsTranslationQueue.Now >= nextCleanup)
                {
                    queue.Purge();
                    nextCleanup = NewsTranslationQueue.Now + 300;
                }
                var job = queue.Claim(review);
                if (job != null) await Process(job, token);
            }
            catch (OperationCanceledException) when (token.IsCancellationRequested) { return; }
            catch (Exception ex)
            {
                logger.LogError("News translation queue unavailable ({Error})", ex.GetType().Name);
                await Task.Delay(5000, token);
            }
            await Task.Delay(review ? 2000 : 500, token);
        }
    }

    internal async Task Process(TranslationJob job, CancellationToken token)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(token);
        timeout.CancelAfter(TimeSpan.FromSeconds(job.Review ? 110 : 15));
        Dictionary<int, string?> result = new();
        TranslationFailure? error = null;
        try
        {
            if (job.Review)
            {
                using var scope = scopes.CreateScope();
                var ai = scope.ServiceProvider.GetRequiredService<IGemmaCompletionClient>();
                var settings = scope.ServiceProvider.GetRequiredService<IAiModelConfigService>();
                var models = settings.GetModelCandidates(AiModelConfigService.NewsReview);
                result = await Review(job, ai, models, timeout.Token);
            }
            else
            {
                using var client = clients.CreateClient("NewsGtx");
                var text = TranslationProtocol.Payload(job.Parts);
                using var response = await client.GetAsync(
                    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=" +
                    Uri.EscapeDataString(text), timeout.Token);
                if (!response.IsSuccessStatusCode)
                {
                    error = HttpFailure(response, job.Parts.Count);
                    logger.LogWarning("News GTX HTTP {Status}, retry delay {Seconds}s",
                        (int)response.StatusCode, error.DelaySeconds);
                }
                else
                {
                    var body = await response.Content.ReadAsStringAsync(timeout.Token);
                    result = TranslationProtocol.ParseGoogle(body, job.Parts);
                    if (result.Count != job.Parts.Count) error = new(5, Split: true);
                }
            }
        }
        catch (Exception ex) when (!token.IsCancellationRequested)
        {
            // Never log provider payloads, credentials or article text.
            logger.LogWarning("News {Stage} failed validation or request ({Error})",
                job.Review ? "review" : "translation", ex.GetType().Name);
            error = job.Review ? new(60, Pause: true) :
                ex is HttpRequestException or OperationCanceledException
                    ? new(15, Pause: true) : new(5, Split: true);
        }
        queue.Finish(job, result, error);
    }

    internal async Task<Dictionary<int, string?>> Review(TranslationJob job, IGemmaCompletionClient ai,
        IReadOnlyList<string> models, CancellationToken token)
    {
        var prompt = TranslationProtocol.Prompt(job);
        var seconds = Math.Clamp(config.GetValue("NewsTranslation:AttemptTimeoutSeconds", 30), 5, 60);
        foreach (var model in models)
        {
            token.ThrowIfCancellationRequested();
            using var attempt = CancellationTokenSource.CreateLinkedTokenSource(token);
            attempt.CancelAfter(TimeSpan.FromSeconds(seconds));
            var status = "ok";
            try
            {
                var answer = await ai.CompleteWithModelAsync(prompt, model, attempt.Token);
                return TranslationProtocol.ParseReview(answer, job);
            }
            catch (Exception ex)
            {
                status = ex switch
                {
                    CompletionHttpException http => $"HTTP {http.StatusCode}",
                    OperationCanceledException => "timeout",
                    InvalidDataException or System.Text.Json.JsonException or KeyNotFoundException => "invalid",
                    _ => "error"
                };
                token.ThrowIfCancellationRequested();
                logger.LogWarning("News review model {Model} failed ({Status})", model, status);
                if (ex is CompletionHttpException { StatusCode: 401 or 403 }) throw;
            }
            finally
            {
                try { queue.RecordReview(model, status); }
                catch (Microsoft.Data.Sqlite.SqliteException ex)
                {
                    logger.LogWarning("Cannot record review usage ({Code})", ex.SqliteErrorCode);
                }
            }
        }
        throw new InvalidOperationException("No review model produced a valid result.");
    }

    internal static TranslationFailure HttpFailure(HttpResponseMessage response, int count)
    {
        var retry = response.Headers.RetryAfter;
        var wait = retry?.Delta ?? retry?.Date - DateTimeOffset.UtcNow ?? TimeSpan.Zero;
        var seconds = (int)Math.Ceiling(wait.TotalSeconds);
        return (int)response.StatusCode switch
        {
            429 => new(Math.Max(60, seconds), Pause: true),
            401 or 403 => new(Math.Max(3600, seconds), Pause: true),
            400 or 413 or 414 => new(5, Split: true, Permanent: count == 1),
            >= 500 or 408 => new(Math.Max(30, seconds), Pause: true),
            _ => new(0, Permanent: true)
        };
    }
}
