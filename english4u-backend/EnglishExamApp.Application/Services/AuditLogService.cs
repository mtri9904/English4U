using EnglishExamApp.Application.DTOs.AuditLogs;
using EnglishExamApp.Application.DTOs.Common;
using EnglishExamApp.Application.Interfaces;
using EnglishExamApp.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace EnglishExamApp.Application.Services;

public sealed class AuditLogService(
    IApplicationDbContext dbContext,
    ILogger<AuditLogService> logger) : IAuditLogService
{
    public async Task<PagedResult<AuditLogListItemDto>> GetPagedAsync(
        AuditLogPagedRequest request,
        CancellationToken cancellationToken = default)
    {
        var pageNumber = Math.Max(1, request.PageNumber);
        var pageSize = Math.Clamp(request.PageSize, 1, 100);

        var query = dbContext.AuditLogs
            .AsNoTracking()
            .Where(l => l.UserRole == "Admin" || l.UserRole == "System" || l.UserName == "Hệ thống" || l.UserId == null)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var search = request.Search.Trim().ToLower();
            query = query.Where(l =>
                l.Description.ToLower().Contains(search) ||
                l.UserName.ToLower().Contains(search) ||
                (l.UserEmail != null && l.UserEmail.ToLower().Contains(search)) ||
                l.TargetName.ToLower().Contains(search) ||
                (l.TargetId != null && l.TargetId.ToLower().Contains(search)) ||
                l.Subsystem.ToLower().Contains(search)
            );
        }

        if (!string.IsNullOrWhiteSpace(request.Subsystem) && !request.Subsystem.Equals("ALL", StringComparison.OrdinalIgnoreCase))
        {
            var subsystem = request.Subsystem.Trim();
            query = query.Where(l => l.Subsystem.ToLower().Contains(subsystem.ToLower()));
        }

        if (!string.IsNullOrWhiteSpace(request.Action) && !request.Action.Equals("ALL", StringComparison.OrdinalIgnoreCase))
        {
            var action = request.Action.Trim();
            query = query.Where(l => l.Action.ToLower().Contains(action.ToLower()));
        }

        if (request.UserId.HasValue)
        {
            query = query.Where(l => l.UserId == request.UserId.Value);
        }

        if (!string.IsNullOrWhiteSpace(request.FromDate) && DateTime.TryParse(request.FromDate, out var fromDate))
        {
            var fromUtc = fromDate.ToUniversalTime();
            query = query.Where(l => l.CreatedAt >= fromUtc);
        }

        if (!string.IsNullOrWhiteSpace(request.ToDate) && DateTime.TryParse(request.ToDate, out var toDate))
        {
            var toUtc = toDate.Date.AddDays(1).AddTicks(-1).ToUniversalTime();
            query = query.Where(l => l.CreatedAt <= toUtc);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(l => l.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(l => new AuditLogListItemDto(
                l.Id,
                l.CreatedAt.ToString("o"),
                l.UserId,
                l.UserName,
                l.UserRole == "System" ? null : dbContext.Users
                    .Where(u => u.Id == l.UserId).Select(u => u.AvatarUrl).FirstOrDefault(),
                l.UserEmail,
                l.UserRole,
                l.Subsystem,
                l.Action,
                l.TargetId,
                l.TargetName,
                l.ChangedProperties,
                l.Description,
                l.ChangesCount
            ))
            .ToListAsync(cancellationToken);

        return new PagedResult<AuditLogListItemDto>(items, totalCount, pageNumber, pageSize);
    }

    public async Task<AuditLogStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var baseQuery = dbContext.AuditLogs
            .AsNoTracking()
            .Where(l => l.UserRole == "Admin" || l.UserRole == "System" || l.UserName == "Hệ thống" || l.UserId == null);

        var totalLogs = await baseQuery.CountAsync(cancellationToken);

        var todayUtc = DateTime.UtcNow.Date;
        var todayLogs = await baseQuery
            .CountAsync(l => l.CreatedAt >= todayUtc, cancellationToken);

        var adminActions = await baseQuery
            .CountAsync(l => l.UserRole == "Admin", cancellationToken);

        var systemActions = await baseQuery
            .CountAsync(l => l.UserRole == "System" || l.UserName == "Hệ thống" || l.UserId == null, cancellationToken);

        var subsystemBreakdown = await baseQuery
            .GroupBy(l => l.Subsystem)
            .Select(g => new { Subsystem = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Subsystem, x => x.Count, cancellationToken);

        return new AuditLogStatsDto(
            totalLogs,
            todayLogs,
            adminActions,
            systemActions,
            subsystemBreakdown
        );
    }

    public async Task<AuditLogDetailDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var log = await dbContext.AuditLogs
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == id, cancellationToken);

        if (log == null)
        {
            return null;
        }

        return new AuditLogDetailDto(
            log.Id,
            log.CreatedAt.ToString("o"),
            log.UserId,
            log.UserName,
            log.UserEmail,
            log.UserRole,
            log.Subsystem,
            log.Action,
            log.TargetId,
            log.TargetName,
            log.ChangedProperties,
            log.Description,
            log.ChangesCount,
            log.OldValuesJson,
            log.NewValuesJson,
            log.IpAddress,
            log.UserAgent,
            log.AdditionalMetadataJson
        );
    }

    public async Task<Guid> LogAsync(CreateAuditLogRequestDto dto, CancellationToken cancellationToken = default)
    {
        try
        {
            var auditLog = new AuditLog
            {
                Id = Guid.NewGuid(),
                CreatedAt = DateTime.UtcNow,
                UserId = dto.UserId,
                UserName = string.IsNullOrWhiteSpace(dto.UserName) ? "Hệ thống" : dto.UserName,
                UserEmail = dto.UserEmail,
                UserRole = dto.UserRole,
                Subsystem = dto.Subsystem,
                Action = dto.Action,
                TargetId = dto.TargetId,
                TargetName = dto.TargetName,
                ChangedProperties = dto.ChangedProperties,
                Description = dto.Description,
                ChangesCount = Math.Max(1, dto.ChangesCount),
                OldValuesJson = dto.OldValuesJson,
                NewValuesJson = dto.NewValuesJson,
                IpAddress = dto.IpAddress,
                UserAgent = dto.UserAgent,
                AdditionalMetadataJson = dto.AdditionalMetadataJson
            };

            await dbContext.AuditLogs.AddAsync(auditLog, cancellationToken);
            await dbContext.SaveChangesAsync(cancellationToken);

            return auditLog.Id;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "[!] Failed to record audit log: {Message}", ex.Message);
            return Guid.Empty;
        }
    }

    public async Task<Guid> LogActionAsync(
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
        CancellationToken cancellationToken = default)
    {
        if (userId.HasValue && (string.IsNullOrWhiteSpace(userName) || string.IsNullOrWhiteSpace(userEmail)))
        {
            try
            {
                var user = await dbContext.Users.FindAsync([userId.Value], cancellationToken);
                if (user != null)
                {
                    userName ??= user.DisplayName;
                    userEmail ??= user.Email;
                    userRole ??= user.Email?.Contains("admin", StringComparison.OrdinalIgnoreCase) == true ? "Admin" : "Student";
                }
            }
            catch { }
        }

        return await LogAsync(new CreateAuditLogRequestDto(
            userId,
            string.IsNullOrWhiteSpace(userName) ? (userId.HasValue ? "Người dùng" : "Hệ thống") : userName,
            userEmail,
            userRole ?? (userId.HasValue ? "User" : "System"),
            subsystem,
            action,
            targetId,
            targetName,
            changedProperties,
            description,
            changesCount,
            oldValuesJson,
            newValuesJson,
            ipAddress,
            userAgent,
            null
        ), cancellationToken);
    }
}
