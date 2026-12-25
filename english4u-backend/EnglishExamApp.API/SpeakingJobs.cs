using EnglishExamApp.Application.DTOs.ExamExecution;
using EnglishExamApp.Application.Services;

// A disconnected browser stops waiting, but cannot cancel a submitted recording.
public sealed class SpeakingJobs(IServiceScopeFactory scopes, IHostApplicationLifetime lifetime, ILogger<SpeakingJobs> logger)
{
    private readonly Dictionary<(Guid User, Guid Session), Task<PracticeSessionResultDto>> jobs = new();

    public Task<PracticeSessionResultDto> SubmitAsync(Guid user, Guid session, CancellationToken ct)
    {
        lock (jobs)
        {
            if (!jobs.TryGetValue((user, session), out var job))
                jobs[(user, session)] = job = RunAsync(user, session);
            return job.WaitAsync(ct);
        }
    }

    private async Task<PracticeSessionResultDto> RunAsync(Guid user, Guid session)
    {
        await Task.Yield();
        try
        {
            await using var scope = scopes.CreateAsyncScope();
            var service = scope.ServiceProvider.GetRequiredService<IExamExecutionService>();
            return await service.SubmitSpeakingAsync(user, session, lifetime.ApplicationStopping);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Speaking submission failed for {SessionId}", session);
            throw;
        }
        finally
        {
            lock (jobs) jobs.Remove((user, session));
        }
    }
}
