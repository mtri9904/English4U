using EnglishExamApp.Application.DTOs.AuditLogs;
using EnglishExamApp.Application.DTOs.Common;

namespace EnglishExamApp.Application.Interfaces;

public interface IAuditLogService
{
    Task<PagedResult<AuditLogListItemDto>> GetPagedAsync(AuditLogPagedRequest request, CancellationToken cancellationToken = default);
    Task<AuditLogStatsDto> GetStatsAsync(CancellationToken cancellationToken = default);
    Task<AuditLogDetailDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<Guid> LogAsync(CreateAuditLogRequestDto dto, CancellationToken cancellationToken = default);

    Task<Guid> LogActionAsync(
        string subsystem,
        string action,
        string targetName,
        string description,
        Guid? userId = null,
        string? userName = null,
        string? userEmail = null,
        string? userRole = null,
        string? targetId = null,
        string? changedProperties = null,
        int changesCount = 1,
        string? oldValuesJson = null,
        string? newValuesJson = null,
        string? ipAddress = null,
        string? userAgent = null,
        CancellationToken cancellationToken = default
    );
}
