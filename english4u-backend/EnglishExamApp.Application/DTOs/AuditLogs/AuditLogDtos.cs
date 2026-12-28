namespace EnglishExamApp.Application.DTOs.AuditLogs;

public sealed record AuditLogListItemDto(
    Guid Id,
    string CreatedAt,
    Guid? UserId,
    string UserName,
    string? UserAvatarUrl,
    string? UserEmail,
    string? UserRole,
    string Subsystem,
    string Action,
    string? TargetId,
    string TargetName,
    string? ChangedProperties,
    string Description,
    int ChangesCount
);

public sealed record AuditLogDetailDto(
    Guid Id,
    string CreatedAt,
    Guid? UserId,
    string UserName,
    string? UserEmail,
    string? UserRole,
    string Subsystem,
    string Action,
    string? TargetId,
    string TargetName,
    string? ChangedProperties,
    string Description,
    int ChangesCount,
    string? OldValuesJson,
    string? NewValuesJson,
    string? IpAddress,
    string? UserAgent,
    string? AdditionalMetadataJson
);

public sealed record AuditLogPagedRequest(
    int PageNumber = 1,
    int PageSize = 10,
    string? Search = null,
    string? Subsystem = null,
    string? Action = null,
    string? FromDate = null,
    string? ToDate = null,
    Guid? UserId = null
);

public sealed record AuditLogStatsDto(
    int TotalLogs,
    int TodayLogs,
    int AdminActions,
    int SystemActions,
    Dictionary<string, int> SubsystemBreakdown
);

public sealed record CreateAuditLogRequestDto(
    Guid? UserId,
    string UserName,
    string? UserEmail,
    string? UserRole,
    string Subsystem,
    string Action,
    string? TargetId,
    string TargetName,
    string? ChangedProperties,
    string Description,
    int ChangesCount = 1,
    string? OldValuesJson = null,
    string? NewValuesJson = null,
    string? IpAddress = null,
    string? UserAgent = null,
    string? AdditionalMetadataJson = null
);
