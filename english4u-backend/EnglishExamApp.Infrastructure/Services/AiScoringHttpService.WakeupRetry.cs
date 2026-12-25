using System.Net;
using Microsoft.Extensions.Logging;

namespace EnglishExamApp.Infrastructure.Services;

public sealed partial class AiScoringHttpService
{
    private async Task<HttpResponseMessage> SendWithWakeupRetryAsync(
        Func<Task<HttpResponseMessage>> sendFunc,
        CancellationToken cancellationToken = default)
    {
        HttpResponseMessage? response = null;
        try
        {
            response = await sendFunc();
            if (response.IsSuccessStatusCode)
            {
                return response;
            }

            if (response.StatusCode != HttpStatusCode.ServiceUnavailable
                && response.StatusCode != HttpStatusCode.BadGateway
                && response.StatusCode != HttpStatusCode.GatewayTimeout)
            {
                return response;
            }
        }
        catch (OperationCanceledException ex) when (!cancellationToken.IsCancellationRequested && httpClient.BaseAddress?.Host.EndsWith(".hf.space", StringComparison.OrdinalIgnoreCase) == true)
        {
            logger.LogWarning(ex, "AI service request timed out. Checking readiness before retry.");
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "AI Service HTTP request threw HttpRequestException. Space may be sleeping or cold starting.");
        }

        var baseHost = httpClient.BaseAddress?.Host ?? string.Empty;
        var isHfSpace = baseHost.EndsWith(".hf.space", StringComparison.OrdinalIgnoreCase);
        if (!isHfSpace)
        {
            if (response is not null)
            {
                return response;
            }

            throw new InvalidOperationException("Failed to connect to AI Service.");
        }

        if (readiness == null || !await readiness.WaitAsync(cancellationToken, refresh: true))
        {
            if (response != null) return response;
            throw new HttpRequestException("AI service is not ready.");
        }
        response?.Dispose();
        return await sendFunc();
    }
}
