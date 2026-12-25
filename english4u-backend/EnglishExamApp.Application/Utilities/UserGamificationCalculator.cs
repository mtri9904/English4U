using EnglishExamApp.Domain.Entities;

namespace EnglishExamApp.Application.Utilities;

public sealed record UserGamificationProgressSnapshot(
    int ExperiencePoints,
    int CurrentLevel,
    int CurrentLevelStartExperience,
    int NextLevelExperience,
    int ExperienceToNextLevel,
    double LevelProgressPercent);

public static class UserGamificationCalculator
{
    public static int CurrentStreak(int count, DateTime? lastActivityAt)
    {
        var today = VietnamDateTimeFormatter.ToVietnamDate(DateTime.UtcNow);
        return VietnamDateTimeFormatter.ToVietnamDate(lastActivityAt) >= today.AddDays(-1) ? count : 0;
    }

    public static void UpdateDailyStreak(User user, DateTime activityAtUtc)
    {
        var activityDate = VietnamDateTimeFormatter.ToVietnamDate(activityAtUtc);
        var lastActivityDate = VietnamDateTimeFormatter.ToVietnamDate(user.LastActivityAt);

        if (lastActivityDate == activityDate)
        {
            user.DailyStreakCount = Math.Max(1, user.DailyStreakCount);
        }
        else if (lastActivityDate.HasValue && lastActivityDate.Value.AddDays(1) == activityDate)
        {
            user.DailyStreakCount = Math.Max(1, user.DailyStreakCount) + 1;
        }
        else
        {
            user.DailyStreakCount = 1;
        }

        user.LongestStreakCount = Math.Max(user.LongestStreakCount, user.DailyStreakCount);
        user.LastActivityAt = activityAtUtc;
    }
    private const int ExperiencePerLevel = 150;
    private const int BaseExperienceReward = 30;
    private const int MaxPerformanceBonus = 70;

    public static UserGamificationProgressSnapshot BuildProgress(int experiencePoints)
    {
        var normalizedExperience = Math.Max(0, experiencePoints);
        var currentLevel = CalculateLevel(normalizedExperience);
        var currentLevelStartExperience = GetLevelStartExperience(currentLevel);
        var nextLevelExperience = GetLevelStartExperience(currentLevel + 1);
        var experienceToNextLevel = Math.Max(0, nextLevelExperience - normalizedExperience);
        var currentLevelSpan = Math.Max(1, nextLevelExperience - currentLevelStartExperience);
        var levelProgressPercent = Math.Round(
            Math.Clamp((normalizedExperience - currentLevelStartExperience) * 100d / currentLevelSpan, 0d, 100d),
            1);

        return new UserGamificationProgressSnapshot(
            normalizedExperience,
            currentLevel,
            currentLevelStartExperience,
            nextLevelExperience,
            experienceToNextLevel,
            levelProgressPercent);
    }

    public static int CalculateLevel(int experiencePoints) =>
        Math.Max(0, experiencePoints) / ExperiencePerLevel + 1;

    public static int GetLevelStartExperience(int level) =>
        (int)Math.Clamp(((long)level - 1) * ExperiencePerLevel, 0, int.MaxValue);

    public static int CalculateExperienceReward(double? totalBandScore, double accuracyPercent)
    {
        var performanceRatio = totalBandScore.HasValue
            ? Math.Clamp(totalBandScore.Value / 9d, 0d, 1d)
            : Math.Clamp(accuracyPercent / 100d, 0d, 1d);

        return BaseExperienceReward
            + (int)Math.Round(performanceRatio * MaxPerformanceBonus, MidpointRounding.AwayFromZero);
    }
}
