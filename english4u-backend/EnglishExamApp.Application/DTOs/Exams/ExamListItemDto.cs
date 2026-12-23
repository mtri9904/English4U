namespace EnglishExamApp.Application.DTOs.Exams;

public sealed record ExamListItemDto(
    Guid Id,
    string Title,
    string? Description,
    int? DurationMinutes,
    double? TotalPoints,
    string? ExamType,
    bool IsPublished,
    Guid? CreatedBy,
    DateTime CreatedAt,
    List<string> SkillTypes,
    int VersionNumber = 1,
    List<ExamVersionDto>? Versions = null);

public sealed record ExamVersionDto(Guid Id, Guid? PreviousVersionId, string Title,
    int VersionNumber, bool IsPublished, bool IsArchived, DateTime CreatedAt,
    DateTime? PublishedAt, int Attempts, int ActiveAttempts);
