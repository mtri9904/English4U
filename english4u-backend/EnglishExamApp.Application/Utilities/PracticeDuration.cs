namespace EnglishExamApp.Application.Utilities;

public static class PracticeDuration
{
    // Legacy untimed attempts have no activity history. Use the existing leaderboard cap.
    private const int UntimedLimitMinutes = 180;

    public static int Minutes(DateTime startedAt, DateTime? endedAt, int? durationMinutes, int? remainingSeconds)
    {
        if (endedAt is null || endedAt.Value <= startedAt) return 0;

        var elapsed = (endedAt.Value - startedAt).TotalMinutes;
        var limit = durationMinutes is > 0 ? durationMinutes.Value : UntimedLimitMinutes;
        var minutes = Math.Min(elapsed, limit);
        if (durationMinutes is > 0 && remainingSeconds is >= 0 && remainingSeconds <= limit * 60L)
        {
            // The timer pauses between visits. Wall time also bounds stale or reset timers.
            minutes = Math.Min(minutes, (limit * 60L - remainingSeconds.Value) / 60d);
        }

        // A short attempt can finish before the first timer autosave.
        return Math.Max(1, (int)Math.Ceiling(minutes));
    }
}
