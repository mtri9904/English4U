using System.Net;
using System.Text.Json;
using EnglishExamApp.Application.DTOs.News;
using EnglishExamApp.Infrastructure.Services;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

static void Check(bool valid, string test)
{
    if (!valid) throw new Exception(test);
    Console.WriteLine("PASS " + test);
}

static void Reject(Action fn, string test)
{
    try { fn(); }
    catch (InvalidDataException) { Check(true, test); return; }
    throw new Exception(test);
}

var path = Path.Combine(Path.GetTempPath(), $"test-news-{Guid.NewGuid():N}.db");
var config = new ConfigurationManager();
config["NewsTranslation:Database"] = path;
config["NewsTranslation:BackgroundEnabled"] = "true";
var queue = new NewsTranslationQueue(config);
var article = new NewsArticleDto { Id = "test-one", Title = "Library news",
    BodyHtml = "<figure><p>Caption</p></figure><p>Tom &amp; <b>Anna</b>.</p><a href='/signup'>Sign up for the Breaking News Australia email</a><p>12:15 pm</p><blockquote><p>Room 25.</p></blockquote>" };
var first = new NewsTranslateRequestDto { ParagraphIndex = 1, Text = "Tom & Anna." };
var second = new NewsTranslateRequestDto { ParagraphIndex = 2, Text = "Room 25." };
void Wake()
{
    using var db = new SqliteConnection($"Data Source={path}");
    db.Open();
    using var cmd = db.CreateCommand();
    cmd.CommandText = "UPDATE Gates SET Available=0";
    cmd.ExecuteNonQuery();
}
try
{
    queue.Sync(article);
    var marked = article.BodyHtml!;
    queue.Sync(article);
    Check(marked == article.BodyHtml && marked.Split("data-translation-id=").Length == 3 &&
          marked.Contains("<p data-translation-id=\"1\">Tom") &&
          marked.Contains("<blockquote data-translation-id=\"2\">"),
          "stable IDs skip newsletter links, captions and timestamps");

    Check(queue.Request(article.Id, new() { ParagraphIndex = 1, Text = "wrong" }).Status == "stale", "reject wrong source");
    Parallel.For(0, 16, _ => {
        if (queue.Request(article.Id, second).Status != "pending") throw new Exception("wrong status");
    });
    var other = new NewsTranslationQueue(config);
    var job = queue.Claim(false)!;
    Check(job.Parts.Count == 2 && job.Parts[0].Id == 2, "split HTML and prioritize requested paragraph");
    Check(other.Claim(false) == null && queue.Claim(true) == null, "single lease and no premature review");
    Check(other.Request(article.Id, first).Status == "pending" && other.Claim(false) == null, "click during batch");
    Reject(() => TranslationProtocol.ParseGoogle("""[[["[2] Test"]]]""", job.Parts), "reject missing marker");
    var fake = new FakeHttp();
    using var services = new ServiceCollection().BuildServiceProvider();
    var worker = new NewsTranslationWorker(queue, fake, services.GetRequiredService<IServiceScopeFactory>(),
        config, NullLogger<NewsTranslationWorker>.Instance);
    await worker.Process(job, default);
    Check(fake.Calls == 1 && other.Request(article.Id, second).TranslatedText == "Phòng 25.", "GTX mapping persisted");
    var review = other.Claim(true)!;
    Check(other.Request(article.Id, first).TranslatedText == "Tom và Anna.", "draft available during review");
    string Json(string results) => "{\"articleId\":\"test-one\",\"version\":\"" + review.Document.Version + "\",\"results\":[" + results + "]}";
    const string approved = """{"id":1,"approved":true,"correctedText":null}""";
    const string edited = """{"id":2,"approved":false,"correctedText":"Phòng số 25."}""";
    Reject(() => TranslationProtocol.ParseReview(Json(approved + "," + approved), review), "reject duplicate AI IDs");
    Reject(() => TranslationProtocol.ParseReview(Json(approved), review), "reject missing AI IDs");
    Reject(() => TranslationProtocol.ParseReview(Json(edited.Replace("25","26") + "," + approved), review), "reject changed numbers");
    var verified = TranslationProtocol.ParseReview(Json(edited + "," + approved), review);
    var settings = new AiModelConfigService(config, NullLogger<AiModelConfigService>.Instance);
    var reviewModels = settings.GetModelCandidates(AiModelConfigService.NewsReview);
    Check(reviewModels.SequenceEqual(new[] { "gemma-4-31b-it", "gemma-4-26b-a4b-it", "gemini-3.1-flash-lite" }),
        "independent review defaults in admin config");
    var editor = new FakeReviewer(Json(edited + "," + approved));
    using var reviewServices = new ServiceCollection()
        .AddSingleton<EnglishExamApp.Application.Interfaces.IAiModelConfigService>(settings)
        .AddSingleton<IGemmaCompletionClient>(editor).BuildServiceProvider();
    var reviewWorker = new NewsTranslationWorker(queue, fake, reviewServices.GetRequiredService<IServiceScopeFactory>(),
        config, NullLogger<NewsTranslationWorker>.Instance);
    await reviewWorker.Process(review, default);
    Check(editor.Models.SequenceEqual(reviewModels), "503 then timeout then configured fallback");
    var usage = other.ReadReviewUsage().ToDictionary(r => r.Model);
    Check(usage.Count == 3 && usage[reviewModels[0]].LastStatus == "HTTP 503" &&
        usage[reviewModels[1]].LastStatus == "timeout" && usage[reviewModels[2]].Succeeded == 1,
        "record actual review attempts and valid results separately");
    var safe = await reviewWorker.Review(review, editor, ["wrong-id", "valid"], default);
    Check(safe[2] == verified[2] && other.ReadReviewUsage().Single(r => r.Model == "wrong-id").LastStatus == "invalid",
        "reject invalid paragraph ID before accepting fallback");
    using var cancelled = new CancellationTokenSource();
    cancelled.Cancel();
    try
    {
        await reviewWorker.Review(review, editor, ["cancelled"], cancelled.Token);
        throw new Exception("unexpected continuation");
    }
    catch (OperationCanceledException) { Check(!editor.Models.Contains("cancelled"), "shutdown stops fallback"); }

    Check(queue.Request(article.Id, second).TranslatedText == "Phòng số 25.", "reordered corrections mapped by ID");
    // Age the article in this temporary DB, then simulate another category refresh.
    using (var clockDb = new SqliteConnection($"Data Source={path}"))
    {
        clockDb.Open();
        using var age = clockDb.CreateCommand();
        age.CommandText = "UPDATE Documents SET Expires=unixepoch()+600 WHERE Article='test-one'";
        age.ExecuteNonQuery();
        var feed = new NewsListResponseDto { Category = "all", Items = [article], Total = 1 };
        queue.StorePage(feed, null, true);
        feed.Category = "travel";
        queue.StorePage(feed, null, true);
        age.CommandText = "SELECT Expires-unixepoch() FROM Documents WHERE Article='test-one'";
        Check((long)age.ExecuteScalar()! >= 86390, "successful resync extends lifetime for the same content");
        Wake();
        Check(other.Claim(false) == null && other.Claim(true) == null &&
            other.Request(article.Id, second).TranslatedText == "Phòng số 25.",
            "unchanged article retains AI result without retranslation or review");
        feed.Items.Clear();
        queue.StorePage(feed, null, true);
        Check(queue.ReadPage("travel", "Travel", 1, 10, null) == null &&
            queue.ReadPage("all", "All", 1, 10, null)?.Items.Count == 1,
            "removal from one category preserves the other");
        feed.Category = "all";
        queue.StorePage(feed, null, true);
        age.CommandText = "UPDATE Documents SET Expires=unixepoch()+600 WHERE Article='test-one'";
        age.ExecuteNonQuery();
        Check(other.ReadPage("all", "All", 1, 10, null) == null &&
            other.FindArticle(article.Id) != null &&
            other.Request(article.Id, second).TranslatedText == "Phòng số 25.",
            "removed article retains AI result until expiry");
        age.CommandText = "SELECT Expires-unixepoch() FROM Documents WHERE Article='test-one'";
        Check((long)age.ExecuteScalar()! <= 600, "viewing a translation does not extend retention");
        age.CommandText = "UPDATE Documents SET Expires=unixepoch()-1 WHERE Article='test-one'";
        age.ExecuteNonQuery();
        other.Purge();
        Check(queue.FindArticle(article.Id) == null &&
            queue.Status(article.Id, review.Document.Version, 2).Status == "stale",
            "expired AI result is unavailable even from another cache");
        queue.Sync(article);
        Wake();
        var fresh = queue.Claim(false)!;
        Check(fresh.Parts.Count == 2 && fresh.Parts.All(p => !p.Reviewed && p.Draft == null),
            "article returning after purge is translated from scratch");
        queue.Finish(fresh, TranslationProtocol.ParseGoogle("""[[["[1] Tom và Anna.\n\n[2] Phòng 25."]]]""", fresh.Parts), null);
    }
    article.BodyHtml += "<p>Added.</p>";
    queue.Sync(article);
    Wake();
    var changed = other.Claim(false)!;
    Check(changed.Parts.Single().Id == 3, "reuse unchanged drafts after edit");
    article.BodyHtml = article.BodyHtml.Replace("Added.", "Changed.");
    queue.Sync(article);
    queue.Finish(changed, new Dictionary<int,string?> { [3] = "obsolete" }, null);
    Wake();
    var current = queue.Claim(false)!;
    Check(current.Parts.Single().Text == "Changed.", "ignore obsolete result");
    Wake();
    var recovered = other.Claim(false)!;
    queue.Finish(current, new Dictionary<int,string?> { [3] = "stale" }, null);
    Check(recovered.Owner != current.Owner && queue.Claim(false) == null, "lease recovery and fencing");
    fake.Throttle = true;
    await worker.Process(recovered, default);
    article.Id = "test-two";
    queue.Sync(article);
    Check(other.Claim(false) == null, "429 pauses other articles");
    using var db = new SqliteConnection($"Data Source={path}");
    db.Open();
    using var query = db.CreateCommand();
    query.CommandText = "SELECT Available-unixepoch() FROM Gates WHERE Kind=0";
    Check((long)query.ExecuteScalar()! >= 115, "respect Retry-After across restart");
    config["NewsTranslation:BackgroundEnabled"] = "false";
    var manual = new NewsTranslationQueue(config);
    Wake();
    Check(manual.Claim(false) == null && manual.Claim(true) == null, "background disabled");
    manual.Request(article.Id, second);
    var request = manual.Claim(false)!;
    Check(request.Parts.Single().Id == 2, "manual only translates requested part");
    manual.Finish(request, new Dictionary<int,string?> { [2] = "Phòng 25." }, null);
    Check(manual.Status(article.Id, request.Document.Version, 2).Status == "ready" &&
          manual.Status(article.Id, "old", 2).Status == "stale", "versioned polling");
    var longText = string.Concat(Enumerable.Repeat("English lesson. ", 180)).Trim();
    article.Id = "long-test";
    article.BodyHtml = "<p>" + longText + "</p>";
    manual.Sync(article);
    manual.Request(article.Id, new() { ParagraphIndex = 1, Text = longText });
    Wake();
    var chunk = manual.Claim(false)!;
    var prefix = TranslationProtocol.Payload(chunk.Parts);
    manual.Finish(chunk, new Dictionary<int,string?> { [1] = "Phần đầu." }, null);
    Wake();
    var tail = manual.Claim(false)!;
    Check(prefix.Length <= 2000 && prefix + TranslationProtocol.Payload(tail.Parts) == longText,
        "split long paragraph without losing text");
    manual.Finish(tail, new Dictionary<int,string?> { [1] = "Phần sau." }, null);
    Check(manual.Status(article.Id, tail.Document.Version, 1).TranslatedText == "Phần đầu. Phần sau.",
        "reassemble chunks in order");

    var stored = new NewsArticleDto { Id = "storage-test", Title = "First", BodyHtml = "<p>Room 25.</p>" };
    var page = new NewsListResponseDto { Category = "all", PageSize = 100, Total = 1, Items = [stored] };
    manual.StorePage(page, null, true);
    manual.StorePage(page, "room", false);
    var button = new NewsTranslateRequestDto { ParagraphIndex = 1, Text = "Room 25." };
    manual.Request(stored.Id, button);
    Wake();
    var active = manual.Claim(false)!;
    manual.Finish(active, new Dictionary<int,string?> { [1] = "Phòng 25." }, null);
    using var restarted = new NewsTranslationQueue(config);
    Check(restarted.ReadPage("all", "All", 1, 10, null)?.Items.Single().BodyHtml == stored.BodyHtml &&
          restarted.FindArticle(stored.Id)?.Title == "First" &&
          restarted.Request(stored.Id, button).TranslatedText == "Phòng 25.", "restore list, details and translations after restart");
    manual.Sync(stored with { Link = "new-link" });
    Check(restarted.FindArticle(stored.Id)?.Link == "new-link" &&
          restarted.ReadPage("all", "All", 1, 100, "room")?.Items.Single().Link == "new-link",
          "invalidate cached details and search across instances");
    void RunSql(string sql)
    {
        using var command = db.CreateCommand();
        command.CommandText = sql;
        command.ExecuteNonQuery();
    }
    RunSql("""UPDATE Articles SET Payload=json_set(Payload,'$.BodyHtml','<p>Room 25.</p>') WHERE Article='storage-test'""");
    using (var legacy = new NewsTranslationQueue(config))
        Check(legacy.FindArticle(stored.Id)?.BodyHtml == stored.BodyHtml &&
              legacy.Request(stored.Id, button).TranslatedText == restarted.Request(stored.Id, button).TranslatedText,
              "legacy articles regain IDs without losing cached translations");
    RunSql("UPDATE FeedEntries SET Fetched=unixepoch()-1600");
    Check(restarted.ReadPage("all", "All", 1, 10, null) == null &&
        restarted.ReadPage("all", "All", 1, 10, null, true)?.Items.Count == 1, "offline fallback within article lifetime");
    RunSql("UPDATE Documents SET Expires=unixepoch()-1 WHERE Article='storage-test'");
    Check(restarted.FindArticle(stored.Id) == null &&
        restarted.ReadPage("all", "All", 1, 10, null, true) == null &&
        restarted.Request(stored.Id, button).Status == "stale", "expiry blocks warm RAM, fallback and translation immediately");
    restarted.Purge();
    query.CommandText = "SELECT (SELECT COUNT(*) FROM Articles WHERE Article='storage-test') + (SELECT COUNT(*) FROM FeedEntries)";
    Check((long)query.ExecuteScalar()! == 0 && restarted.Status(stored.Id, active.Document.Version, 1).Status == "stale",
        "purge cascades to article, feeds and translation");
    manual.Sync(stored);
    manual.Request(stored.Id, button);
    Wake();
    var obsolete = manual.Claim(false)!;
    RunSql("UPDATE Documents SET Expires=unixepoch()-1 WHERE Article='storage-test'");
    manual.Purge();
    manual.Sync(stored);
    manual.Finish(obsolete, new Dictionary<int,string?> { [1] = "obsolete" }, null);
    Check(manual.Status(stored.Id, obsolete.Document.Version, 1).Status == "pending",
        "old job cannot write after identical article is recreated");

    if (args.Contains("--live-gtx"))
    {
        Wake();
        var sample = new NewsArticleDto { Id = "sample", Title = "Practice",
            BodyHtml = "<p>The library opens at nine.</p><p>Students can borrow two books.</p>" };
        queue.Sync(sample);
        var input = new NewsTranslateRequestDto { ParagraphIndex = 1, Text = "The library opens at nine." };
        queue.Request(sample.Id, input);
        var batch = queue.Claim(false)!;
        Check(batch.Document.ArticleId == "sample", "only send synthetic text");
        using var scope = new ServiceCollection().AddHttpClient().BuildServiceProvider();
        var live = new NewsTranslationWorker(queue, scope.GetRequiredService<IHttpClientFactory>(),
            scope.GetRequiredService<IServiceScopeFactory>(), config, NullLogger<NewsTranslationWorker>.Instance);
        await live.Process(batch, default);
        var one = queue.Status(sample.Id, batch.Document.Version, 1);
        var two = queue.Status(sample.Id, batch.Document.Version, 2);
        Console.WriteLine($"Live GTX: {one.Status} {one.TranslatedText} | {two.Status} {two.TranslatedText}");
        Check(one.Status == "ready" && two.Status == "ready", "live GTX batch");
    }
}
finally
{
    SqliteConnection.ClearAllPools();
    File.Delete(path);
}

sealed class FakeHttp : HttpMessageHandler, IHttpClientFactory
{
    public int Calls;
    public bool Throttle;
    public HttpClient CreateClient(string name) => new(this, false);
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token)
    {
        Calls++;
        var reply = new HttpResponseMessage(Throttle ? HttpStatusCode.TooManyRequests : HttpStatusCode.OK)
        {
            Content = new StringContent(JsonSerializer.Serialize(new[] { new[] { new[] { "[2] Phòng 25.\n\n[1] Tom và Anna." } } }))
        };
        if (Throttle) reply.Headers.RetryAfter = new(TimeSpan.FromSeconds(120));
        return Task.FromResult(reply);
    }
}

sealed class FakeReviewer(string valid) : IGemmaCompletionClient
{
    public List<string> Models { get; } = [];
    public Task<string> CompleteAsync(string prompt, CancellationToken token) => throw new NotSupportedException();
    public Task<string> CompleteWithModelAsync(string prompt, string model, CancellationToken token)
    {
        Models.Add(model);
        return model switch
        {
            "gemma-4-31b-it" => throw new CompletionHttpException(503, "busy"),
            "gemma-4-26b-a4b-it" => throw new TaskCanceledException(),
            "wrong-id" => Task.FromResult(valid.Replace("\"id\":2", "\"id\":99")),
            _ => Task.FromResult(valid)
        };
    }
}
