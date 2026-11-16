using EnglishExamApp.Application.DTOs.Ai;
using EnglishExamApp.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EnglishExamApp.API.Controllers;

[ApiController]
[Route("api/admin/ai")]
[Authorize(Roles = "Admin")]
public class AdminAiController(
    IGeminiCatalogService geminiCatalogService,
    IAiModelConfigService aiModelConfigService,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet("gemini-models")]
    public async Task<IResult> GetGeminiModels(
        [FromQuery] GeminiModelCatalogRequestDto request,
        CancellationToken cancellationToken)
    {
        var result = await geminiCatalogService.GetModelCatalogAsync(request, cancellationToken);
        return TypedResults.Ok(result);
    }

    [HttpGet("features-config")]
    public IResult GetFeaturesConfiguration()
    {
        var result = aiModelConfigService.GetAllConfigurations();
        return TypedResults.Ok(result);
    }

    [HttpPut("features-config")]
    public async Task<IResult> UpdateFeaturesConfiguration(
        [FromBody] AiFeaturesConfigurationUpdateDto updateDto,
        CancellationToken cancellationToken)
    {
        var updated = await aiModelConfigService.UpdateConfigurationsAsync(updateDto, cancellationToken);

        _ = auditLogService.LogActionAsync(
            "Cấu hình AI",
            "Cập nhật",
            "Cấu hình mô hình AI",
            "Quản trị viên cập nhật cấu hình mô hình Gemini và tính năng AI",
            userRole: "Admin",
            changedProperties: "FeaturesMapping",
            changesCount: 1,
            cancellationToken: cancellationToken
        );

        return TypedResults.Ok(updated);
    }
}
