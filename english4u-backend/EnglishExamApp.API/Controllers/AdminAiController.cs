using EnglishExamApp.Infrastructure.Services;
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
    NewsTranslationQueue queue,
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

    private AiFeaturesConfigurationDto IncludeReviewUsage(AiFeaturesConfigurationDto data) => data with
    {
        Features = data.Features.Select(f => f.Key == AiModelConfigService.NewsReview
            ? f with { ReviewUsageToday = queue.ReadReviewUsage() } : f).ToList()
    };

    [HttpGet("features-config")]
    public IResult GetFeaturesConfiguration()
    {
        var result = IncludeReviewUsage(aiModelConfigService.GetAllConfigurations());
        return TypedResults.Ok(result);
    }

    [HttpPut("features-config")]
    public async Task<IResult> UpdateFeaturesConfiguration(
        [FromBody] AiFeaturesConfigurationUpdateDto updateDto,
        CancellationToken cancellationToken)
    {
        foreach (var feature in updateDto.Features.Where(f =>
            string.Equals(f.Key?.Trim(), AiModelConfigService.Conversation, StringComparison.OrdinalIgnoreCase)))
        {
            if (!AiModelConfigService.IsConversationModel(feature.PrimaryModel?.Trim()) ||
                feature.FallbackModels?.Any(m => !AiModelConfigService.IsConversationModel(m?.Trim())) == true)
                return TypedResults.BadRequest(new { message = "Hội thoại với James cần model Gemini Live hỗ trợ âm thanh." });
        }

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

        return TypedResults.Ok(IncludeReviewUsage(updated));
    }
}
