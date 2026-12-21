namespace EnglishExamApp.Application.Utilities;

/// <summary>
/// Thread-safe, reference-counted per-key async lock for single-instance concurrency control
/// and idempotent request serialization without memory leaks.
/// </summary>
public static class KeyedConcurrencyLock
{
    private static readonly object SyncRoot = new();
    private static readonly Dictionary<string, LockEntry> Locks = new(StringComparer.OrdinalIgnoreCase);

    private sealed class LockEntry
    {
        public SemaphoreSlim Semaphore { get; } = new(1, 1);
        public int RefCount;
    }

    public static async Task<IDisposable> AcquireAsync(string key, CancellationToken cancellationToken = default)
    {
        LockEntry entry;
        lock (SyncRoot)
        {
            if (!Locks.TryGetValue(key, out entry!))
            {
                entry = new LockEntry();
                Locks[key] = entry;
            }

            entry.RefCount++;
        }

        var acquired = false;
        try
        {
            await entry.Semaphore.WaitAsync(cancellationToken);
            acquired = true;
            return new Releaser(key, entry, releaseSemaphore: true);
        }
        finally
        {
            if (!acquired)
            {
                ReleaseEntry(key, entry, releaseSemaphore: false);
            }
        }
    }

    public static bool TryAcquire(string key, out IDisposable? releaser)
    {
        LockEntry entry;
        lock (SyncRoot)
        {
            if (!Locks.TryGetValue(key, out entry!))
            {
                entry = new LockEntry();
                Locks[key] = entry;
            }

            entry.RefCount++;
        }

        if (entry.Semaphore.Wait(0))
        {
            releaser = new Releaser(key, entry, releaseSemaphore: true);
            return true;
        }

        ReleaseEntry(key, entry, releaseSemaphore: false);
        releaser = null;
        return false;
    }

    private static void ReleaseEntry(string key, LockEntry entry, bool releaseSemaphore)
    {
        if (releaseSemaphore)
        {
            entry.Semaphore.Release();
        }

        lock (SyncRoot)
        {
            entry.RefCount--;
            if (entry.RefCount <= 0)
            {
                Locks.Remove(key);
            }
        }
    }

    private sealed class Releaser(string key, LockEntry entry, bool releaseSemaphore) : IDisposable
    {
        private int _disposed;

        public void Dispose()
        {
            if (Interlocked.Exchange(ref _disposed, 1) == 0)
            {
                ReleaseEntry(key, entry, releaseSemaphore);
            }
        }
    }
}
