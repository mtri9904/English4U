using EnglishExamApp.Application.DTOs.AdminDashboard;
using EnglishExamApp.Application.DTOs.Common;
using EnglishExamApp.Application.DTOs.ExamExecution;

namespace EnglishExamApp.Application.Services;

public interface IExamExecutionService
{
    Task<PracticeSessionStartDto> StartPracticeSessionAsync(Guid userId, Guid examId, bool forceNewAttempt = false, CancellationToken cancellationToken = default);
    Task<PracticeSessionDto?> GetPracticeSessionAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PracticeSessionListItemDto>> GetPracticeSessionsAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<PagedResult<PracticeSessionListItemDto>> GetPagedPracticeSessionsAsync(Guid userId, PracticeSessionPagedRequest request, CancellationToken cancellationToken = default);
    Task UpdatePracticeSessionAnswersAsync(Guid userId, Guid sessionId, UpdatePracticeSessionAnswersDto dto, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PracticeSessionHighlightDto>> GetPracticeSessionHighlightsAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PracticeSessionHighlightDto>> UpdatePracticeSessionHighlightsAsync(Guid userId, Guid sessionId, UpdatePracticeSessionHighlightsDto dto, CancellationToken cancellationToken = default);
    Task<PracticeSessionSpeakingUploadResultDto> UploadSpeakingRecordingAsync(Guid userId, Guid sessionId, UploadPracticeSpeakingRecordingDto dto, Stream? audioStream = null, string? originalFileName = null, CancellationToken cancellationToken = default);
    Task<PracticeSessionResultDto> SubmitReadingListeningAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default);
    Task<PracticeSessionResultDto> SubmitWritingAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default, bool prepareOnly = false);
    Task<PracticeSessionResultDto> SubmitSpeakingAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default);
    Task<PracticeSessionResultDto> RescoreSpeakingAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AdminAttemptListItemDto>> GetAdminAttemptsAsync(AdminAttemptQueryDto query, CancellationToken cancellationToken = default);
    Task<PagedResult<AdminAttemptListItemDto>> GetPagedAdminAttemptsAsync(AdminAttemptQueryDto query, CancellationToken cancellationToken = default);
    Task<AdminAttemptDetailDto?> GetAdminAttemptDetailAsync(Guid sessionId, CancellationToken cancellationToken = default);
    Task<ClientDashboardDto> GetClientDashboardAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<ClientProgressDto> GetClientProgressAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<AdminDashboardDto> GetAdminDashboardAsync(CancellationToken cancellationToken = default);
    Task<AdminAttemptStatsDto> GetAdminAttemptStatsAsync(CancellationToken cancellationToken = default);
    Task<MyPracticeStatsDto> GetMyPracticeStatsAsync(Guid userId, CancellationToken cancellationToken = default);
}
