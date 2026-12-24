using System.Threading.Channels;
using EnglishExamApp.Application.Services;
using EnglishExamApp.Infrastructure.Services;

public sealed record WritingStatus(string State, int Completed, int Version);

public sealed class WritingQueue(IServiceScopeFactory scopes, ILogger<WritingQueue> logger) : BackgroundService
{
    private sealed class Job(Guid user, Guid session)
    {
        public Guid User => user;
        public Guid Session => session;
        public WritingStatus Status = new("Pending", 0, 0);
        public TaskCompletionSource Changed = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public DateTime Expires = DateTime.MaxValue;
    }

    private readonly Channel<Job> queue = Channel.CreateBounded<Job>(64);
    private readonly Dictionary<(Guid, Guid), Job> jobs = [];

    public bool Enqueue(Guid user, Guid session)
    {
        lock (jobs)
        {
            foreach (var key in jobs.Where(x => x.Value.Expires < DateTime.UtcNow).Select(x => x.Key).ToArray())
                jobs.Remove(key);
            if (jobs.TryGetValue((user, session), out var existing) && existing.Status.State != "Failed")
                return true;
            var job = new Job(user, session);
            if (!queue.Writer.TryWrite(job)) return false;
            jobs[(user, session)] = job;
            return true;
        }
    }

    public async Task<WritingStatus> ReadAsync(Guid user, Guid session, int? version, CancellationToken ct)
    {
        Job job;
        Task wait;
        lock (jobs)
        {
            if (!jobs.TryGetValue((user, session), out var current)) return new("Inactive", 0, 0);
            job = current;
            if (job.Status.Version != version || job.Status.State is "Completed" or "Failed") return job.Status;
            wait = job.Changed.Task;
        }
        try { await wait.WaitAsync(TimeSpan.FromSeconds(25), ct); }
        catch (TimeoutException) { }
        lock (jobs) return job.Status;
    }

    private void Set(Job job, string state, int? completed = null)
    {
        lock (jobs)
        {
            job.Status = new(state, completed ?? job.Status.Completed, job.Status.Version + 1);
            if (state is "Completed" or "Failed") job.Expires = DateTime.UtcNow.AddMinutes(30);
            job.Changed.TrySetResult();
            job.Changed = new(TaskCreationOptions.RunContinuationsAsynchronously);
        }
    }

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Parallel.ForEachAsync(queue.Reader.ReadAllAsync(stoppingToken),
            new ParallelOptions { MaxDegreeOfParallelism = 2, CancellationToken = stoppingToken },
            async (job, ct) =>
            {
                try
                {
                    Set(job, "Processing");
                    await using var scope = scopes.CreateAsyncScope();
                    using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
                    timeout.CancelAfter(TimeSpan.FromMinutes(8));
                    var services = scope.ServiceProvider;
                    services.GetRequiredService<WritingProgress>().Report = count => Set(job, "Processing", count);
                    var result = await services.GetRequiredService<IExamExecutionService>()
                        .SubmitWritingAsync(job.User, job.Session, timeout.Token);
                    Set(job, result.WritingScore.HasValue ? "Completed" : "Failed");
                }
                catch (Exception ex)
                {
                    logger.LogError(ex, "Writing job failed for session {SessionId}", job.Session);
                    Set(job, "Failed");
                }
            });
}
