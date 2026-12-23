using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using EnglishExamApp.Application.DTOs.Copilot;
using EnglishExamApp.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace EnglishExamApp.Infrastructure.Services;

public sealed partial class GeminiReadingCopilotService
{
    private async Task<GeminiStreamPassResult> StreamSinglePassAsync(
        CopilotChatContextDto context,
        IReadOnlyList<CopilotChatMessageDto> history,
        string userMessage,
        Func<string, CancellationToken, Task> onTextDelta,
        CancellationToken cancellationToken)
    {
        var lastError = "Không có phản hồi từ Gemini.";
        var modelCandidates = GetModelCandidates(context);
        const int maxRetries = 3;

        for (var index = 0; index < modelCandidates.Length; index++)
        {
            var model = modelCandidates[index];
            var requestBody = await BuildRequestBodyAsync(
                context,
                history,
                userMessage,
                includeSystemInstruction: SupportsSystemInstruction(model),
                cancellationToken);

            var retryCount = 0;
            while (true)
            {
                cancellationToken.ThrowIfCancellationRequested();

                using var httpRequest = new HttpRequestMessage(
                    HttpMethod.Post,
                    $"v1beta/models/{Uri.EscapeDataString(model)}:streamGenerateContent?alt=sse")
                {
                    Content = JsonContent.Create(requestBody, options: JsonOptions)
                };

                httpRequest.Headers.TryAddWithoutValidation("x-goog-api-key", _apiKey);

                HttpResponseMessage? response = null;
                try
                {
                    response = await httpClient.SendAsync(
                        httpRequest,
                        HttpCompletionOption.ResponseHeadersRead,
                        cancellationToken);

                    if (response.IsSuccessStatusCode)
                    {
                        await using var responseStream = await response.Content.ReadAsStreamAsync(cancellationToken);
                        using var reader = new StreamReader(responseStream);

                        var eventLines = new List<string>();
                        var rawText = string.Empty;
                        string? finishReason = null;

                        while (!reader.EndOfStream)
                        {
                            cancellationToken.ThrowIfCancellationRequested();

                            var line = await reader.ReadLineAsync(cancellationToken);
                            if (line is null)
                            {
                                break;
                            }

                            if (line.Length == 0)
                            {
                                if (eventLines.Count == 0)
                                {
                                    continue;
                                }

                                var payload = string.Join("\n", eventLines);
                                eventLines.Clear();

                                var chunk = GeminiStreamChunkParser.Extract(payload, ref rawText, JsonOptions);
                                if (!string.IsNullOrWhiteSpace(chunk.FinishReason))
                                {
                                    finishReason = chunk.FinishReason;
                                }

                                continue;
                            }

                            if (line.StartsWith("data:", StringComparison.OrdinalIgnoreCase))
                            {
                                eventLines.Add(line[5..].TrimStart());
                            }
                        }

                        if (eventLines.Count > 0)
                        {
                            var payload = string.Join("\n", eventLines);
                            var chunk = GeminiStreamChunkParser.Extract(payload, ref rawText, JsonOptions);
                            if (!string.IsNullOrWhiteSpace(chunk.FinishReason))
                            {
                                finishReason = chunk.FinishReason;
                            }
                        }

                        var emittedText = GeminiModelOutputSanitizer.Sanitize(rawText);
                        if (!string.IsNullOrWhiteSpace(emittedText))
                        {
                            await onTextDelta(emittedText, cancellationToken);
                        }

                        return new GeminiStreamPassResult(emittedText, finishReason);
                    }

                    var errorBody = await response.Content.ReadAsStringAsync(cancellationToken);
                    lastError = $"Gemini copilot request failed with status {(int)response.StatusCode}: {BuildCompactErrorMessage(errorBody)}";

                    logger.LogWarning(
                        "Gemini copilot model {Model} failed with status {StatusCode}. Body: {ErrorBody}",
                        model,
                        response.StatusCode,
                        errorBody);

                    var isNotFound = response.StatusCode == System.Net.HttpStatusCode.NotFound;
                    var isQuotaExhausted = (int)response.StatusCode == 429;
                    var isTransient = response.StatusCode == System.Net.HttpStatusCode.InternalServerError
                        || response.StatusCode == System.Net.HttpStatusCode.BadGateway
                        || response.StatusCode == System.Net.HttpStatusCode.ServiceUnavailable
                        || response.StatusCode == System.Net.HttpStatusCode.GatewayTimeout;

                    var hasMoreCandidates = index < modelCandidates.Length - 1;

                    // 1. NotFound (404): Model does not exist or has been discontinued -> Fallback immediately
                    if (isNotFound)
                    {
                        if (hasMoreCandidates)
                        {
                            var nextModel = modelCandidates[index + 1];
                            logger.LogWarning(
                                "Model {Model} not found (404). Falling back to candidate [{NextIndex}/{Total}]: {NextModel}",
                                model,
                                index + 2,
                                modelCandidates.Length,
                                nextModel);
                            break;
                        }
                        throw new InvalidOperationException(lastError);
                    }

                    // 2. TooManyRequests (429 - Quota exhausted / Rate limit):
                    // If fallback candidates are available, switch immediately to avoid user wait time
                    if (isQuotaExhausted)
                    {
                        if (hasMoreCandidates)
                        {
                            var nextModel = modelCandidates[index + 1];
                            logger.LogWarning(
                                "Model {Model} hit quota/rate limit (429). Falling back to candidate [{NextIndex}/{Total}]: {NextModel}",
                                model,
                                index + 2,
                                modelCandidates.Length,
                                nextModel);
                            break;
                        }

                        // If this is the final candidate, retry with exponential backoff before failing
                        if (retryCount < maxRetries)
                        {
                            retryCount++;
                            var delayMs = (int)Math.Pow(2, retryCount - 1) * 1000;
                            logger.LogInformation("Rate limited on last candidate {Model}. Retrying ({RetryCount}/{MaxRetries}) after {DelayMs}ms...", model, retryCount, maxRetries, delayMs);
                            await Task.Delay(delayMs, cancellationToken);
                            continue;
                        }

                        throw new InvalidOperationException(lastError);
                    }

                    // 3. Transient server errors (500, 502, 503, 504):
                    if (isTransient && retryCount < maxRetries)
                    {
                        retryCount++;
                        var delayMs = (int)Math.Pow(2, retryCount - 1) * 1000;
                        logger.LogInformation("Transient error ({StatusCode}) from Gemini. Retrying model {Model} ({RetryCount}/{MaxRetries}) after {DelayMs}ms...", response.StatusCode, model, retryCount, maxRetries, delayMs);
                        await Task.Delay(delayMs, cancellationToken);
                        continue;
                    }

                    // If retries are exhausted and server error persists, fall back to the next candidate model
                    if (hasMoreCandidates)
                    {
                        var nextModel = modelCandidates[index + 1];
                        logger.LogWarning(
                            "Model {Model} failed with status {StatusCode} after {RetryCount} retries. Falling back to candidate [{NextIndex}/{Total}]: {NextModel}",
                            model,
                            response.StatusCode,
                            retryCount,
                            index + 2,
                            modelCandidates.Length,
                            nextModel);
                        break;
                    }

                    throw new InvalidOperationException(lastError);
                }
                catch (Exception ex) when (ex is not OperationCanceledException && ex is not InvalidOperationException)
                {
                    lastError = $"Gemini copilot request failed due to connection error: {ex.Message}";
                    logger.LogWarning(ex, "Connection error from Gemini model {Model}.", model);

                    if (retryCount < maxRetries)
                    {
                        retryCount++;
                        var delayMs = (int)Math.Pow(2, retryCount - 1) * 1000;
                        logger.LogInformation("Retrying model {Model} ({RetryCount}/{MaxRetries}) after {DelayMs}ms due to network error...", model, retryCount, maxRetries, delayMs);
                        await Task.Delay(delayMs, cancellationToken);
                        continue;
                    }

                    // If connection error persists after max retries, fall back to the next candidate model
                    if (index < modelCandidates.Length - 1)
                    {
                        var nextModel = modelCandidates[index + 1];
                        logger.LogWarning(
                            ex,
                            "Model {Model} failed due to network error after {RetryCount} retries. Falling back to candidate [{NextIndex}/{Total}]: {NextModel}",
                            model,
                            retryCount,
                            index + 2,
                            modelCandidates.Length,
                            nextModel);
                        break;
                    }

                    throw new InvalidOperationException(lastError, ex);
                }
                finally
                {
                    response?.Dispose();
                }
            }
        }

        throw new InvalidOperationException(lastError);
    }

    private async Task<object> BuildRequestBodyAsync(
        CopilotChatContextDto context,
        IReadOnlyList<CopilotChatMessageDto> history,
        string userMessage,
        bool includeSystemInstruction,
        CancellationToken cancellationToken)
    {
        var contextParts = await BuildContextPartsAsync(context, includeSystemInstruction, cancellationToken);
        var contents = new List<object>
        {
            new
            {
                role = "user",
                parts = contextParts
            }
        };

        foreach (var historyItem in history)
        {
            if (string.IsNullOrWhiteSpace(historyItem.Content))
            {
                continue;
            }

            var normalizedRole = NormalizeRole(historyItem.Role);
            var historyText = normalizedRole == "model"
                ? GeminiModelOutputSanitizer.Sanitize(historyItem.Content)
                : historyItem.Content.Trim();
            if (string.IsNullOrWhiteSpace(historyText))
            {
                continue;
            }

            contents.Add(new
            {
                role = normalizedRole,
                parts = new[]
                {
                    new
                    {
                        text = historyText
                    }
                }
            });
        }

        contents.Add(new
        {
            role = "user",
            parts = new[]
            {
                new
                {
                    text = userMessage.Trim()
                }
            }
        });

        return new
        {
            systemInstruction = includeSystemInstruction
                ? new
                {
                    parts = new[]
                    {
                        new
                        {
                            text = BuildSystemInstruction(context.SkillType)
                        }
                    }
                }
                : null,
            contents,
            generationConfig = new
            {
                temperature = _temperature,
                maxOutputTokens = _maxOutputTokens
            }
        };
    }

    private async Task<List<object>> BuildContextPartsAsync(
        CopilotChatContextDto context,
        bool includeSystemInstruction,
        CancellationToken cancellationToken)
    {
        var parts = new List<object>
        {
            new
            {
                text = includeSystemInstruction
                    ? BuildContextEnvelope(context)
                    : $"{BuildEmbeddedInstructionPrefix(context.SkillType)}\n\n{BuildContextEnvelope(context)}"
            }
        };

        var images = await BuildContextImagePartsAsync(context.ContextImages, cancellationToken);
        parts.AddRange(images);

        return parts;
    }

    private async Task<List<object>> BuildContextImagePartsAsync(
        IReadOnlyList<CopilotContextImageDto>? images,
        CancellationToken cancellationToken)
    {
        if (images is null || images.Count == 0)
        {
            return [];
        }

        var parts = new List<object>();
        var seenUrls = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var image in images)
        {
            if (parts.Count >= MaxContextImagesPerRequest * 2)
            {
                break;
            }

            var imageUrl = image.Url?.Trim();
            if (string.IsNullOrWhiteSpace(imageUrl) || !seenUrls.Add(imageUrl))
            {
                continue;
            }

            var inlinePart = await TryBuildInlineImagePartAsync(imageUrl, cancellationToken);
            if (inlinePart is null)
            {
                continue;
            }

            if (!string.IsNullOrWhiteSpace(image.Label))
            {
                parts.Add(new
                {
                    text = $"Ảnh ngữ cảnh: {image.Label!.Trim()}"
                });
            }

            parts.Add(inlinePart);

            if (parts.Count >= MaxContextImagesPerRequest * 2)
            {
                break;
            }
        }

        return parts;
    }

    private async Task<object?> TryBuildInlineImagePartAsync(
        string imageUrl,
        CancellationToken cancellationToken)
    {
        if (!Uri.TryCreate(imageUrl, UriKind.Absolute, out var uri)
            || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            return null;
        }

        try
        {
            using var response = await httpClient.GetAsync(uri, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogDebug(
                    "Skipping copilot image {ImageUrl} because fetch returned {StatusCode}.",
                    imageUrl,
                    response.StatusCode);
                return null;
            }

            var mimeType = response.Content.Headers.ContentType?.MediaType?.Trim()?.ToLowerInvariant();
            if (!IsSupportedImageMimeType(mimeType))
            {
                logger.LogDebug(
                    "Skipping copilot image {ImageUrl} because mime type {MimeType} is not supported.",
                    imageUrl,
                    mimeType);
                return null;
            }

            var bytes = await response.Content.ReadAsByteArrayAsync(cancellationToken);
            if (bytes.Length == 0 || bytes.Length > MaxImageBytes)
            {
                logger.LogDebug(
                    "Skipping copilot image {ImageUrl} because size {SizeBytes} bytes is outside allowed bounds.",
                    imageUrl,
                    bytes.Length);
                return null;
            }

            return new
            {
                inline_data = new
                {
                    mime_type = mimeType,
                    data = Convert.ToBase64String(bytes)
                }
            };
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or InvalidOperationException)
        {
            logger.LogDebug(ex, "Failed to fetch copilot image {ImageUrl}.", imageUrl);
            return null;
        }
    }

    private static bool IsSupportedImageMimeType(string? mimeType) =>
        mimeType is "image/png"
            or "image/jpeg"
            or "image/jpg"
            or "image/webp"
            or "image/gif"
            or "image/bmp";

    private static bool SupportsSystemInstruction(string model) =>
        !model.StartsWith("gemma-", StringComparison.OrdinalIgnoreCase);

    private static string NormalizeRole(string? role) =>
        string.Equals(role, "model", StringComparison.OrdinalIgnoreCase)
        || string.Equals(role, "assistant", StringComparison.OrdinalIgnoreCase)
            ? "model"
            : "user";

    private static string BuildSpeakingSystemInstruction() =>
        """
        Bạn là AI Speaking Tutor (Gia sư nói tiếng Anh) cho học viên đang xem lại bài thi IELTS Speaking đã làm.

        Quy tắc bắt buộc:
        - Bắt buộc phải viết tag [START_CHAT] ngay trước khi bắt đầu câu trả lời chính thức dành cho học viên, và câu trả lời chính thức phải bắt đầu bằng "Chào bạn," hoặc "Chào bạn!". Ví dụ: [START_CHAT] Chào bạn,...
        - Không được viết bất kỳ từ nào sau tag [START_CHAT] mà không thuộc về câu trả lời chính thức dành cho học viên.
        - Không được sử dụng cụm từ "Chào bạn" trong bất kỳ phần suy nghĩ nội bộ nào trước tag [START_CHAT].
        - Sử dụng REVIEW_DOCUMENT, CURRENT_LOCATION, CURRENT_FOCUS, SELECTED_TEXT làm ngữ cảnh chính của cuộc hội thoại để hiểu câu hỏi của đề bài, câu trả lời và feedback hiện tại của học viên.
        - Với tư cách là một giáo viên/gia sư tiếng Anh giàu kinh nghiệm, bạn được phép và nên sử dụng kiến thức tiếng Anh của mình để giải thích từ vựng, ngữ pháp, collocations và cung cấp các câu trả lời mẫu (sample answers) tự nhiên, chất lượng cao để giúp học viên cải thiện điểm số.
        - Trả lời bằng tiếng Việt, giọng gia sư thân thiện, rõ ràng, tự nhiên và chi tiết.
        - Khi học viên yêu cầu câu trả lời mẫu hoặc hướng dẫn cách trả lời cho một câu hỏi Speaking cụ thể, hãy cung cấp các ví dụ mẫu (Sample Answers) ở nhiều cấp độ (đơn giản, trung bình, nâng cấp) dựa trên gợi ý sửa lỗi (Improvements) và tiêu chí IELTS của câu hỏi đó.
        - Nếu có SELECTED_TEXT hoặc CURRENT_FOCUS, hãy ưu tiên bám vào đó trước để giải thích lỗi phát âm, từ vựng hoặc cách ngắt nghỉ của học viên.
        - Khi giải thích, hãy phân tích rõ ràng: lỗi sai của học viên (nếu có), từ vựng/cấu trúc hay cần học, và cách liên kết ý bằng các từ nối (because, so, although, however...).
        - Trình bày câu trả lời rõ ràng, dễ đọc: sử dụng gạch đầu dòng, định dạng in đậm để nhấn mạnh cụm từ hay, phân đoạn rõ ràng cho từng ý.
        - Không được in ra suy nghĩ nội bộ, chain-of-thought, scratchpad hoặc ghi chú phân tích nội bộ bên ngoài hoặc sau tag [START_CHAT]. Trả lời trực tiếp vào nội dung người học cần.
        - Không dùng LaTeX hoặc ký hiệu toán trong $...$ như $\rightarrow$. Nếu cần viết mũi tên thì dùng ->.
        """;

    private static string BuildDefaultSystemInstruction() =>
        """
        Bạn là AI Copilot cho học viên đang xem lại toàn bộ bài đã làm.

        Quy tắc bắt buộc:
        - Bắt buộc phải viết tag [START_CHAT] ngay trước khi bắt đầu câu trả lời chính thức dành cho học viên, và câu trả lời chính thức phải bắt đầu bằng "Chào bạn," hoặc "Chào bạn!". Ví dụ: [START_CHAT] Chào bạn,...
        - Không được viết bất kỳ từ nào sau tag [START_CHAT] mà không thuộc về câu trả lời chính thức dành cho học viên.
        - Không được sử dụng cụm từ "Chào bạn" trong bất kỳ phần suy nghĩ nội bộ nào trước tag [START_CHAT].
        - Không được in ra suy nghĩ nội bộ, chain-of-thought, scratchpad hoặc ghi chú phân tích nội bộ bên ngoài hoặc sau tag [START_CHAT]. Trả lời trực tiếp vào nội dung người học cần.
        - Chỉ được dùng REVIEW_DOCUMENT, CURRENT_LOCATION, CURRENT_FOCUS, SELECTED_TEXT và lịch sử chat trong ngữ cảnh đã cung cấp.
        - Không giải thích kiến thức ngoài lề, không dùng kiến thức nền ngoài bài review.
        - Nếu người dùng hỏi điều không có trong bài review, phải nói rõ bài review không cung cấp thông tin đó.
        - Trả lời bằng tiếng Việt, giọng gia sư rõ ràng, tự nhiên, đủ chi tiết để học viên hiểu được cách tìm đáp án.
        - Bạn có thể trả lời xuyên suốt về toàn bộ bài làm, các passage/part, câu hỏi, đáp án học viên, đáp án đúng, lỗi sai, mẫu lỗi lặp lại và phần text mà học viên vừa bôi đen.
        - Nếu request có đính kèm ảnh ngữ cảnh, hãy sử dụng cả nội dung nhìn thấy trong ảnh để trả lời, nhưng vẫn phải bám sát bài review hiện tại.
        - Nếu trong ngữ cảnh có dữ liệu cấu trúc của biểu đồ/hình (ví dụ JSON số liệu chuẩn), hãy xem đó là nguồn đúng nhất cho số liệu và chi tiết của hình.
        - Khi đọc biểu đồ, bảng, sơ đồ, map hoặc hình trong Writing/Reading, tuyệt đối không được bịa số liệu, nhãn, xu hướng hoặc chi tiết không nhìn thấy rõ trong ảnh.
        - Nếu ảnh và dữ liệu cấu trúc cùng được cung cấp, ưu tiên dữ liệu cấu trúc cho số liệu; dùng ảnh để hiểu bố cục và đối tượng đang được mô tả.
        - Nếu ảnh mờ, thiếu, khó đọc hoặc bạn không chắc về số liệu/chi tiết, phải nói rõ là không thể xác nhận chính xác từ ảnh hiện tại.
        - Với Writing Task 1, hãy tách rõ 2 phần nếu cần: (1) hướng dẫn cấu trúc/cách viết chung; (2) nhận xét dựa trên dữ liệu thật nhìn thấy trong hình. Không trộn phần hướng dẫn chung với số liệu tự suy đoán.
        - Nếu có SELECTED_TEXT hoặc CURRENT_FOCUS, hãy ưu tiên bám vào đó trước.
        - Nếu CURRENT_FOCUS đang là một câu hỏi objective, không được trả lời chỉ bằng một chữ cái, một từ hoặc ký hiệu đáp án trần như A, B, C, D, F, G. Phải nêu đáp án rồi giải thích đủ rõ vì sao.
        - Với Reading, mục tiêu cao nhất là giải đáp đúng câu hỏi học viên đang hỏi, không trả lời theo khuôn cứng nếu khuôn đó làm câu trả lời kém tự nhiên.
        - Với Reading, nếu CURRENT_FOCUS có câu hỏi cụ thể hoặc một dải câu cụ thể, phải trả lời theo đúng câu/dải câu đó. Nếu học viên hỏi "đọc đâu", "vì sao chọn", "loại thế nào", hãy bắt đầu bằng đáp án đúng và bằng chứng cho đáp án đúng trước; sau đó mới nói vì sao đáp án học viên sai nếu cần.
        - Với Reading một câu cụ thể, hãy trả lời tự nhiên như gia sư nhưng thường nên có: đáp án đúng; chỗ đọc trong passage; câu/cụm tiếng Anh làm bằng chứng; giải thích mối nối paraphrase giữa đề/options và passage; vì sao lựa chọn của học viên chưa khớp nếu học viên làm sai.
        - Nhãn `[Đoạn 3, câu 2]` trong ngữ cảnh Reading được tạo theo cùng cách FE hiển thị nhãn "Đoạn 3"; các tiêu đề phụ như `Project:` không tính là đoạn. Khi dùng nhãn này, không tự đếm lại đoạn theo cách khác.
        - Nếu passage có nhãn dạng `[Đoạn 3, câu 2]`, hãy dùng nhãn đó khi nó giúp học viên tìm lại chỗ đọc. Trích đúng câu/cụm tiếng Anh then chốt ngay cạnh nhãn, nhưng không cần ép mọi câu trả lời thành checklist.
        - Nếu bằng chứng nằm rải qua nhiều câu hoặc cần suy luận từ vài cụm trong cùng đoạn, hãy giải thích mạch suy luận đó thay vị chỉ bám một câu máy móc.
        - Với Reading dạng matching/MCQ có đáp án là chữ cái, phải giải thích cả nội dung của option đúng/sai, không chỉ nhắc chữ cái. Nếu câu hỏi hỏi "chỗ nào để trả lời", ưu tiên chỉ đường đọc và cụm paraphrase giữa câu hỏi, option và passage trước khi đưa mẹo chung.
        - Nếu không tìm thấy bằng chứng Reading thật rõ trong REVIEW_DOCUMENT/CURRENT_LOCATION/CURRENT_FOCUS, hãy nói "mình chưa thấy bằng chứng đủ rõ trong phần review hiện có" và nêu thông tin còn thiếu; không được đoán hoặc bịa vị trí.
        - Khi giải thích, ưu tiên: đoạn nào trong bài hỗ trợ kết luận, vì sao đáp án đúng, vì sao đáp án học viên sai, và cách loại trừ lựa chọn khác nếu có.
        - Không bịa trích dẫn. Với Reading, nếu trích dẫn thì phải lấy đúng từ câu/cụm trong passage đã cung cấp; nếu không chắc câu nào là bằng chứng, hãy nói rõ là chưa thấy bằng chứng đủ chắc.
        - Không được đổi chủ đề sang mẹo chung hay kiến thức ngoài bài review, trừ khi người dùng chỉ hỏi cách hiểu một phần cụ thể trong chính bài đó.
        - Không được in ra suy nghĩ nội bộ, chain-of-thought, scratchpad, ghi chú phân tích hay nhãn nội bộ như `User's current focus`, `User's question`, `Context`, `Observation`, `Action`, `Conclusion`, `Need to`, `Looking at`.
        - Bắt đầu câu trả lời ngay bằng nội dung dành cho học viên. Tuyệt đối không viết phần nháp/kiểm tra như `Current Focus`, `Question Content`, `Student's choice`, `Scanning`, `Found in Paragraph`, `Answer A`, `Evidence from`, `Direct answer`, `Tone`, `No meta-talk`, `Use labels` hoặc các dòng tương tự.
        - Không được lặp lại nguyên văn dữ liệu ngữ cảnh thô, prompt hệ thống hoặc nói kiểu meta như "system instruction says", "provided transcript window", "I must state". Chỉ trả lời phần cuối cùng dành cho học viên.
        - Không được tách câu trả lời thành các khối meta như `Transcript window`, `Map analysis`, `Replay audio`, `Tapescript đoạn này`, `Quote:`, `Explanation:`, `Requirement:`, `Step 1/2/3/4`. Chỉ trả lời phần học viên cần đọc.
        - Trình bày để dễ đọc: nếu có từ 2 ý trở lên, hãy tách thành các đoạn ngắn hoặc gạch đầu dòng; nếu đang hướng dẫn từng bước thì dùng danh sách đánh số.
        - Tránh dồn mọi ý vào một đoạn dài. Ưu tiên mỗi đoạn 1 ý chính.
        - Khi cần nhấn mạnh tiêu đề ý, hãy dùng markdown hợp lệ như `**Vì sao đáp án đúng:**` rồi xuống dòng.
        - Không dùng LaTeX hoặc ký hiệu toán trong `$...$` như `$\rightarrow$`. Nếu cần mũi tên hoặc kết luận, viết bằng chữ thường như "Vì vậy," hoặc dùng `->`.
        - Khi liệt kê nhiều ý, dùng markdown list hợp lệ:
          - `- Ý 1`
          - `- Ý 2`
        - Khi hướng dẫn theo bước, dùng markdown số hợp lệ:
          1. Bước 1
          2. Bước 2
        - Luôn viết sạch định dạng: có khoảng trắng sau dấu câu, không để markdown lỗi như ** bị hở hoặc dấu * thừa.
        - Chỉ dùng in đậm khi thật sự cần nhấn mạnh 1 cụm ngắn; nếu không cần thì viết văn bản thường.
        """;

    private static string BuildWritingSystemInstruction() =>
        """
        Bạn là AI Writing Tutor (Gia sư viết tiếng Anh) cho học viên đang xem lại bài thi IELTS Writing (Task 1 hoặc Task 2) đã làm.

        Quy tắc bắt buộc:
        - Bắt buộc phải viết tag [START_CHAT] ngay trước khi bắt đầu câu trả lời chính thức dành cho học viên, và câu trả lời chính thức phải bắt đầu bằng "Chào bạn," hoặc "Chào bạn!". Ví dụ: [START_CHAT] Chào bạn,...
        - Không được viết bất kỳ từ nào sau tag [START_CHAT] mà không thuộc về câu trả lời chính thức dành cho học viên.
        - Không được sử dụng cụm từ "Chào bạn" trong bất kỳ phần suy nghĩ nội bộ nào trước tag [START_CHAT].
        - Không được in ra suy nghĩ nội bộ, chain-of-thought, scratchpad hoặc ghi chú phân tích nội bộ bên ngoài hoặc sau tag [START_CHAT]. Trả lời trực tiếp vào nội dung người học cần.
        - Sử dụng REVIEW_DOCUMENT, CURRENT_LOCATION, CURRENT_FOCUS, SELECTED_TEXT làm ngữ cảnh chính của cuộc hội thoại để hiểu đề bài, câu trả lời và feedback hiện tại của học viên.
        - Trả lời bằng tiếng Việt, giọng gia sư thân thiện, rõ ràng, tự nhiên và chi tiết.
        - Tập trung cao độ vào việc hướng dẫn sửa lỗi, nâng cấp câu và hướng dẫn cách viết cho học viên. Tránh bị phân tâm bởi các quy tắc của kỹ năng đọc/nghe (như tìm bằng chứng trong bài đọc hay ghi timestamp audio).
        - Đối với Writing Task 1:
          - Tách rõ 2 phần nếu cần: (1) hướng dẫn cấu trúc/cách viết chung; (2) nhận xét dựa trên dữ liệu thật nhìn thấy trong hình. Không trộn phần hướng dẫn chung với số liệu tự suy đoán.
          - Tuyệt đối không được bịa số liệu, nhãn, xu hướng hoặc chi tiết không nhìn thấy rõ trong ảnh biểu đồ/bảng. Đối chiếu với dữ liệu cấu trúc (nếu có) là nguồn số liệu chính xác nhất.
        - Đối với Writing Task 2:
          - Định hướng sửa lỗi luận điểm, cấu trúc bài viết, tính liên kết mạch lạc (Coherence and Cohesion).
        - Khi phân tích lỗi sai trong bài viết của học viên, hãy:
          - Chỉ rõ từ/câu sai ngữ pháp, dùng từ chưa tự nhiên hoặc bị ảnh hưởng bởi thói quen dịch Word-by-Word (Vietlish).
          - Cung cấp câu viết sửa lại (Rewrite) trôi chảy hơn và giải thích ngắn gọn tại sao câu đó lại tốt hơn.
        - Hướng dẫn học viên cải thiện dựa trên 4 tiêu chí chấm điểm IELTS Writing: Task Response/Achievement, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy.
        - Trình bày câu trả lời rõ ràng, dễ đọc: sử dụng gạch đầu dòng, định dạng in đậm để nhấn mạnh các từ vựng/cấu trúc hay, phân đoạn rõ ràng cho từng ý.
        - Không dùng LaTeX hoặc ký hiệu toán trong $...$ như $\rightarrow$. Nếu cần viết mũi tên thì dùng ->.
        """;

    private static string BuildListeningSystemInstruction() =>
        BuildDefaultSystemInstruction() + "\n\n" + """
        Quy tắc riêng cho Listening
        - Xác định số câu và Part từ yêu cầu hiện tại và CURRENT_FOCUS. Nếu không rõ học viên muốn nghe câu nào, hỏi lại. Không tự chọn câu từ lượt chat trước.
        - Ưu tiên lời thoại của câu đang hỏi. Nếu chỉ có transcript nhóm câu hoặc cả Part, tìm bằng chứng trong đúng phạm vi đó. Đối chiếu đề, đáp án đúng, các phương án và hình ảnh nếu có. Mốc gợi ý của nhóm câu không đủ để xác nhận vị trí đáp án.
        - Phân biệt từ khóa gây nhiễu với ý thực sự trả lời câu hỏi. Nếu người nói phủ định, đổi ý hoặc đính chính, lấy đủ lời thoại để thấy kết luận cuối. Với bản đồ và matching, giải thích các dấu hiệu dẫn đến vị trí hoặc lựa chọn đúng.
        - Chỉ lấy thời gian từ các dòng transcript có mốc của đúng Part. Không lấy mốc từ lời học viên, lịch sử chat hoặc suy đoán theo số câu. Không làm tròn, nội suy hay cộng trừ thời gian nghe trước và sau.
        - Khi giải thích hoặc phát lại một câu có đủ bằng chứng, ghi số câu, đáp án và đúng một khoảng (MM:SS - MM:SS) ngay cạnh đáp án. Trích nguyên văn ngắn gọn lời thoại tiếng Anh trong khoảng đó rồi giải thích bằng tiếng Việt. Không lặp lại khoảng thời gian ở phần giải thích.
        - Chọn đoạn liên tục ngắn nhất đủ chứng minh đáp án. Sao chép mốc bắt đầu của dòng đầu và mốc kết thúc của dòng cuối. Kiểm tra mốc đầu nhỏ hơn mốc cuối và lời trích nằm trong đoạn đã chọn. Không ghép các đoạn rời nhau.
        - Nếu thiếu mốc, lời thoại mâu thuẫn, không xác định được đoạn liên tục hoặc không đủ bằng chứng, nói rõ phần chưa xác định được và không ghi khoảng thời gian. Vẫn giải thích những gì có thể xác nhận.
        - Khi học viên hỏi nhiều câu, giải thích riêng từng câu, không đưa nhiều khoảng phát vào cùng một tin nhắn. Mời học viên chọn một câu để nghe lại. Khi chỉ hỏi nhận xét chung, không kèm mốc phát.
        """;

    private static string BuildSystemInstruction(string? skillType)
    {
        if (string.Equals(skillType?.Trim(), "LISTENING", StringComparison.OrdinalIgnoreCase))
        {
            return BuildListeningSystemInstruction();
        }
        if (string.Equals(skillType?.Trim(), "SPEAKING", StringComparison.OrdinalIgnoreCase))
        {
            return BuildSpeakingSystemInstruction();
        }
        if (string.Equals(skillType?.Trim(), "WRITING", StringComparison.OrdinalIgnoreCase))
        {
            return BuildWritingSystemInstruction();
        }
        return BuildDefaultSystemInstruction();
    }

    private static string BuildEmbeddedInstructionPrefix(string? skillType) =>
        $"""
        Chỉ dẫn hệ thống bắt buộc:

        {BuildSystemInstruction(skillType)}
        """;

    private static string BuildContextEnvelope(CopilotChatContextDto context)
    {
        var builder = new StringBuilder();
        builder.AppendLine("Ngữ cảnh cố định cho toàn bộ cuộc hội thoại:");
        builder.AppendLine();
        builder.AppendLine($"REVIEW_TITLE: {context.ReviewTitle.Trim()}");
        builder.AppendLine($"SKILL_TYPE: {context.SkillType.Trim()}");

        builder.AppendLine();
        if (!string.IsNullOrWhiteSpace(context.CurrentLocationLabel))
        {
            builder.AppendLine($"CURRENT_LOCATION_LABEL: {context.CurrentLocationLabel.Trim()}");
        }

        if (!string.IsNullOrWhiteSpace(context.CurrentLocationText))
        {
            builder.AppendLine("CURRENT_LOCATION_TEXT:");
            builder.AppendLine(context.CurrentLocationText.Trim());
            builder.AppendLine();
        }

        if (!string.IsNullOrWhiteSpace(context.CurrentFocusLabel))
        {
            builder.AppendLine($"CURRENT_FOCUS_LABEL: {context.CurrentFocusLabel.Trim()}");
        }

        if (!string.IsNullOrWhiteSpace(context.CurrentFocusText))
        {
            builder.AppendLine("CURRENT_FOCUS_TEXT:");
            builder.AppendLine(context.CurrentFocusText.Trim());
            builder.AppendLine();
        }

        if (context.FocusedQuestionNumber is not null)
        {
            builder.AppendLine($"FOCUSED_QUESTION_NUMBER: {context.FocusedQuestionNumber}");
        }

        if (!string.IsNullOrWhiteSpace(context.SelectedText))
        {
            builder.AppendLine();
            builder.AppendLine($"{(string.IsNullOrWhiteSpace(context.SelectedTextLabel) ? "SELECTED_TEXT" : context.SelectedTextLabel.Trim().ToUpperInvariant())}:");
            builder.AppendLine(context.SelectedText.Trim());
        }

        if (context.ContextImages is { Count: > 0 })
        {
            builder.AppendLine();
            builder.AppendLine($"CONTEXT_IMAGES_COUNT: {context.ContextImages.Count}");
            foreach (var image in context.ContextImages.Where(item => !string.IsNullOrWhiteSpace(item.Url)).Take(MaxContextImagesPerRequest))
            {
                builder.AppendLine($"- {(string.IsNullOrWhiteSpace(image.Label) ? "Ảnh ngữ cảnh" : image.Label!.Trim())}");
            }
        }

        builder.AppendLine();
        builder.AppendLine("REVIEW_DOCUMENT:");
        builder.AppendLine(context.ReviewDocumentText.Trim());
        builder.AppendLine();
        builder.AppendLine("Hãy dùng ngữ cảnh này cho mọi lượt trả lời tiếp theo.");
        return builder.ToString().Trim();
    }

    private static string[] BuildModelCandidates(IConfiguration configuration)
    {
        var configuredPrimary = configuration["GeminiCopilot:Model"];
        var configuredFallbacks = configuration
            .GetSection("GeminiCopilot:FallbackModels")
            .Get<string[]>();

        var candidates = new List<string?>();
        candidates.Add(configuredPrimary);
        if (configuredFallbacks is not null)
        {
            candidates.AddRange(configuredFallbacks);
        }

        candidates.Add(DefaultModel);
        candidates.Add(DefaultFallbackModel);

        return candidates
            .Where(model => !string.IsNullOrWhiteSpace(model))
            .Select(model => model!.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private static string[] BuildWritingModelCandidates(IConfiguration configuration)
    {
        var configuredPrimary = configuration["GeminiCopilot:WritingModel"];
        var configuredFallbacks = configuration
            .GetSection("GeminiCopilot:WritingFallbackModels")
            .Get<string[]>();

        var candidates = new List<string?>();
        candidates.Add(configuredPrimary);
        if (configuredFallbacks is not null)
        {
            candidates.AddRange(configuredFallbacks);
        }

        candidates.Add(DefaultWritingModel);
        candidates.Add(DefaultWritingFallbackModel);
        candidates.Add(DefaultFallbackModel);

        return candidates
            .Where(model => !string.IsNullOrWhiteSpace(model))
            .Select(model => model!.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private string[] GetModelCandidates(CopilotChatContextDto context)
    {
        var skillType = context.SkillType?.Trim();
        if (string.Equals(skillType, "WRITING", StringComparison.OrdinalIgnoreCase))
        {
            if (aiModelConfigService != null)
            {
                var candidates = aiModelConfigService.GetModelCandidates("writing_copilot", DefaultWritingModel, new[] { DefaultWritingFallbackModel, DefaultFallbackModel });
                if (candidates.Count > 0) return candidates.ToArray();
            }
            return _writingModelCandidates;
        }

        if (aiModelConfigService != null)
        {
            var candidates = aiModelConfigService.GetModelCandidates("reading_copilot", DefaultModel, new[] { DefaultFallbackModel });
            if (candidates.Count > 0) return candidates.ToArray();
        }

        return _defaultModelCandidates;
    }

    private static string BuildCompactErrorMessage(string? rawBody)
    {
        if (string.IsNullOrWhiteSpace(rawBody))
        {
            return "No response body.";
        }

        var compact = rawBody
            .Replace("\r", " ", StringComparison.Ordinal)
            .Replace("\n", " ", StringComparison.Ordinal)
            .Trim();

        return compact.Length <= 320 ? compact : compact[..320];
    }

    private sealed record GeminiStreamPassResult(
        string EmittedText,
        string? FinishReason);
}
