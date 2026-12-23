using EnglishExamApp.Application.DTOs.Common;
using EnglishExamApp.Application.DTOs.Feedbacks;

namespace EnglishExamApp.Application.Interfaces;

public interface IFeedbackService
{
    Task<FeedbackDetailDto> CreateFeedbackAsync(Guid userId, CreateFeedbackRequestDto dto, CancellationToken cancellationToken = default);
    Task<PagedResult<FeedbackListItemDto>> GetRecentFeedbacksAsync(int pageNumber, int pageSize, CancellationToken cancellationToken = default);
    Task<PagedResult<FeedbackListItemDto>> GetMyFeedbacksAsync(Guid userId, int pageNumber, int pageSize, CancellationToken cancellationToken = default);
    Task<FeedbackDetailDto?> GetFeedbackDetailAsync(Guid id, CancellationToken cancellationToken = default);
    Task<PagedResult<FeedbackListItemDto>> GetAdminPagedFeedbacksAsync(FeedbackPagedRequest request, CancellationToken cancellationToken = default);
    Task<FeedbackDetailDto> UpdateFeedbackStatusAsync(Guid feedbackId, Guid adminId, UpdateFeedbackStatusRequestDto dto, CancellationToken cancellationToken = default);
    Task<FeedbackStatsDto> GetFeedbackStatsAsync(CancellationToken cancellationToken = default);
    Task<bool> DeleteFeedbackAsync(Guid id, CancellationToken cancellationToken = default);
}

