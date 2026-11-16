using EnglishExamApp.Application.DTOs.AuditLogs;
using EnglishExamApp.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnglishExamApp.API.Controllers;

[ApiController]
[Route("api/admin/audit-logs")]
[Authorize(Roles = "Admin")]
public class AdminAuditLogController(
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet]
    public async Task<IResult> GetPagedLogs(
        [FromQuery] AuditLogPagedRequest request,
        CancellationToken cancellationToken)
    {
        var result = await auditLogService.GetPagedAsync(request, cancellationToken);
        return TypedResults.Ok(result);
    }

    [HttpGet("stats")]
    public async Task<IResult> GetStats(CancellationToken cancellationToken)
    {
        var stats = await auditLogService.GetStatsAsync(cancellationToken);
        return TypedResults.Ok(stats);
    }

    [HttpGet("{id:guid}")]
    public async Task<IResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var detail = await auditLogService.GetByIdAsync(id, cancellationToken);
        if (detail == null)
        {
            return TypedResults.NotFound(new { message = "Không tìm thấy nhật ký hoạt động." });
        }

        return TypedResults.Ok(detail);
    }
}
