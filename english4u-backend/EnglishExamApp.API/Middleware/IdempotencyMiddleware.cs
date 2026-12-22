using System.Security.Claims;
using EnglishExamApp.Application.Utilities;
using Microsoft.Extensions.Caching.Memory;

namespace EnglishExamApp.API.Middleware;

/// <summary>
/// Shared Idempotency-Key middleware for POST endpoints.
/// Serializes concurrent requests sharing the same (user, route, Idempotency-Key)
/// and replays cached 2xx responses without re-executing the controller.
/// </summary>
public sealed class IdempotencyMiddleware(
    RequestDelegate next,
    IMemoryCache cache,
    ILogger<IdempotencyMiddleware> logger)
{
    public const string HeaderName = "Idempotency-Key";
    public const string ReplayedHeaderName = "X-Idempotent-Replayed";

    private const int MaxKeyLength = 128;
    private const int MaxCacheableBodyBytes = 2 * 1024 * 1024; // 2 MB
    private static readonly TimeSpan CacheTtl = TimeSpan.FromMinutes(10);

    private static readonly string[] ExcludedPathPrefixes =
    [
        "/api/auth",
        "/api/news/translate", // the queue coalesces work, but status changes after HTTP 202
        "/ws"
    ];

    private sealed record CachedIdempotentResponse(
        int StatusCode,
        string? ContentType,
        string? Location,
        byte[] Body);

    public async Task InvokeAsync(HttpContext context)
    {
        if (!HttpMethods.IsPost(context.Request.Method) || IsExcludedPath(context.Request.Path))
        {
            await next(context);
            return;
        }

        if (!context.Request.Headers.TryGetValue(HeaderName, out var rawHeader) ||
            string.IsNullOrWhiteSpace(rawHeader))
        {
            await next(context);
            return;
        }

        var idempotencyKey = rawHeader.ToString().Trim();
        if (idempotencyKey.Length > MaxKeyLength)
        {
            idempotencyKey = idempotencyKey[..MaxKeyLength];
        }

        var userScope = ResolveUserScope(context.User);
        var normalizedPath = (context.Request.Path.Value ?? string.Empty).TrimEnd('/').ToLowerInvariant();
        var queryString = context.Request.QueryString.HasValue ? context.Request.QueryString.Value : string.Empty;
        var cacheKey = $"idem:{userScope}:{normalizedPath}{queryString}:{idempotencyKey}";

        if (cache.TryGetValue<CachedIdempotentResponse>(cacheKey, out var cachedResponse) && cachedResponse is not null)
        {
            logger.LogDebug("Replaying idempotent response for {Path} (Key: {Key})", normalizedPath, idempotencyKey);
            await WriteCachedResponseAsync(context, cachedResponse);
            return;
        }

        using var _ = await KeyedConcurrencyLock.AcquireAsync(cacheKey, context.RequestAborted);

        // Double-check after acquiring lock in case a concurrent duplicate just finished
        if (cache.TryGetValue<CachedIdempotentResponse>(cacheKey, out cachedResponse) && cachedResponse is not null)
        {
            logger.LogDebug("Replaying idempotent response after lock wait for {Path} (Key: {Key})", normalizedPath, idempotencyKey);
            await WriteCachedResponseAsync(context, cachedResponse);
            return;
        }

        var originalBody = context.Response.Body;
        await using var bufferStream = new MemoryStream();
        context.Response.Body = bufferStream;

        try
        {
            await next(context);

            bufferStream.Position = 0;
            var statusCode = context.Response.StatusCode;
            var contentType = context.Response.ContentType;

            if (ShouldCacheResponse(statusCode, contentType, bufferStream.Length))
            {
                var bodyBytes = bufferStream.ToArray();
                var location = context.Response.Headers.Location.FirstOrDefault();

                cache.Set(
                    cacheKey,
                    new CachedIdempotentResponse(statusCode, contentType, location, bodyBytes),
                    new MemoryCacheEntryOptions
                    {
                        AbsoluteExpirationRelativeToNow = CacheTtl
                    });
            }

            bufferStream.Position = 0;
            await bufferStream.CopyToAsync(originalBody, context.RequestAborted);
        }
        finally
        {
            context.Response.Body = originalBody;
        }
    }

    private static bool IsExcludedPath(PathString path)
    {
        foreach (var prefix in ExcludedPathPrefixes)
        {
            if (path.StartsWithSegments(prefix, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        return false;
    }

    private static string ResolveUserScope(ClaimsPrincipal user)
    {
        var userId = user.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? user.FindFirstValue("sub")
            ?? user.FindFirstValue("id");

        return string.IsNullOrWhiteSpace(userId) ? "anon" : userId.Trim().ToLowerInvariant();
    }

    private static bool ShouldCacheResponse(int statusCode, string? contentType, long bodyLength)
    {
        if (statusCode is < 200 or >= 300)
        {
            return false;
        }

        if (bodyLength > MaxCacheableBodyBytes)
        {
            return false;
        }

        if (!string.IsNullOrWhiteSpace(contentType) &&
            (contentType.StartsWith("audio/", StringComparison.OrdinalIgnoreCase)
             || contentType.StartsWith("video/", StringComparison.OrdinalIgnoreCase)
             || contentType.StartsWith("application/octet-stream", StringComparison.OrdinalIgnoreCase)
             || contentType.StartsWith("application/pdf", StringComparison.OrdinalIgnoreCase)))
        {
            return false;
        }

        return true;
    }

    private static async Task WriteCachedResponseAsync(HttpContext context, CachedIdempotentResponse cached)
    {
        context.Response.StatusCode = cached.StatusCode;
        context.Response.Headers[ReplayedHeaderName] = "true";

        if (!string.IsNullOrWhiteSpace(cached.Location))
        {
            context.Response.Headers.Location = cached.Location;
        }

        if (!string.IsNullOrWhiteSpace(cached.ContentType))
        {
            context.Response.ContentType = cached.ContentType;
        }

        if (cached.Body.Length > 0)
        {
            await context.Response.Body.WriteAsync(cached.Body, context.RequestAborted);
        }
    }
}
