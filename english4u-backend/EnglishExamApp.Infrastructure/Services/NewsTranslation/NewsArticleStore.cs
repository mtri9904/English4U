using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EnglishExamApp.Application.DTOs.News;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Caching.Memory;

namespace EnglishExamApp.Infrastructure.Services;

public sealed partial class NewsTranslationQueue
{
    // Only deserialized articles are cached. Feed membership and expiry always come from SQLite.
    private readonly MemoryCache articles = new(new MemoryCacheOptions { SizeLimit = 150 });
    private sealed record CachedArticle(long Revision, NewsArticleDto Article);
    public void Dispose() => articles.Dispose();

    private static void CreateArticleTables(SqliteConnection db)
    {
        using var cmd = db.CreateCommand();
        cmd.CommandText = """
            CREATE INDEX IF NOT EXISTS NewsExpiry ON Documents(Expires);
            CREATE TABLE IF NOT EXISTS Articles (
                Revision INTEGER PRIMARY KEY AUTOINCREMENT,
                Article TEXT NOT NULL UNIQUE REFERENCES Documents(Article) ON DELETE CASCADE,
                Payload TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS FeedEntries (
                Feed TEXT NOT NULL, Position INTEGER NOT NULL, Total INTEGER NOT NULL,
                Fetched INTEGER NOT NULL,
                Article TEXT NOT NULL REFERENCES Documents(Article) ON DELETE CASCADE,
                PRIMARY KEY(Feed, Position)
            );
            CREATE INDEX IF NOT EXISTS FeedArticle ON FeedEntries(Article);
            """;
        cmd.ExecuteNonQuery();
    }

    private static string FeedKey(string category, int page, int size, string? search)
    {
        var query = string.IsNullOrWhiteSpace(search) ? "" :
            Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(search.Trim().ToLowerInvariant())));
        return $"{category}:{page}:{size}:{query}";
    }

    internal void Sync(NewsArticleDto source) => Store([source], null, 1);

    internal void StorePage(NewsListResponseDto page, string? search, bool pool)
    {
        var key = pool && page.PageNumber == 1 && string.IsNullOrWhiteSpace(search)
            ? FeedKey(page.Category, 0, 0, null)
            : FeedKey(page.Category, page.PageNumber, page.PageSize, search);
        Store(page.Items, key, page.Total);
    }

    private void Store(List<NewsArticleDto> items, string? key, int total)
    {
        // Parse outside the write lock. Commit article, translation and feed in one transaction.
        var batch = items.Select(item => (Document: TranslationDocument.ParseAndMark(item),
            Payload: JsonSerializer.Serialize(item))).ToList();
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: false);
        if (key != null)
        {
            using var clear = Sql(tx, "DELETE FROM FeedEntries WHERE Feed=@feed", ("feed", key));
            clear.ExecuteNonQuery();
        }
        var fetched = Now;
        var index = 0;
        foreach (var (doc, payload) in batch)
        {
            // Remove expired memberships even if this ID returns before the next cleanup.
            using var expire = Sql(tx, "DELETE FROM Documents WHERE Article=@id AND Expires<=@time",
                ("id", doc.ArticleId), ("time", Now));
            expire.ExecuteNonQuery();
            SyncDocument(tx, doc);
            using var save = Sql(tx, "INSERT OR REPLACE INTO Articles(Article,Payload) VALUES(@id,@payload)",
                ("id", doc.ArticleId), ("payload", payload));
            save.ExecuteNonQuery();
            if (key == null) continue;
            using var link = Sql(tx, "INSERT INTO FeedEntries VALUES(@feed,@position,@total,@time,@id)",
                ("feed", key), ("position", index++), ("total", total), ("time", fetched), ("id", doc.ArticleId));
            link.ExecuteNonQuery();
        }
        tx.Commit();
        foreach (var (doc, _) in batch) articles.Remove(doc.ArticleId);
    }

    internal NewsArticleDto? FindArticle(string id)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: true);
        return Load(tx, id);
    }

    private NewsArticleDto? Load(SqliteTransaction tx, string id)
    {
        articles.TryGetValue<CachedArticle>(id, out var cached);
        using var cmd = Sql(tx, """
            SELECT a.Revision,d.Expires,CASE WHEN a.Revision<>@revision THEN a.Payload END
            FROM Articles a JOIN Documents d ON d.Article=a.Article
            WHERE a.Article=@id AND d.Expires>@now
            """, ("revision", cached?.Revision ?? -1), ("id", id), ("now", Now));
        using var row = cmd.ExecuteReader();
        if (!row.Read())
        {
            articles.Remove(id);
            return null;
        }
        var revision = row.GetInt64(0);
        if (cached?.Revision == revision) return cached.Article;
        var article = JsonSerializer.Deserialize<NewsArticleDto>(row.GetString(2))!;
        // Older payloads have no paragraph IDs. Annotate on cache miss without changing stored drafts.
        if (article.BodyHtml is { Length: > 0 } html && !html.Contains(TranslationDocument.ParagraphAttribute + "="))
            TranslationDocument.ParseAndMark(article);
        articles.Set(id, new CachedArticle(revision, article), new MemoryCacheEntryOptions
        {
            Size = 1, AbsoluteExpiration = DateTimeOffset.FromUnixTimeSeconds(row.GetInt64(1))
        });
        return article;
    }

    internal NewsListResponseDto? ReadPage(string category, string label, int page, int size,
        string? search, bool fallback = false)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: true);
        var keys = new List<(string Key, long Offset)>();
        if (string.IsNullOrWhiteSpace(search))
            keys.Add((FeedKey(category, 0, 0, null), (page - 1L) * size));
        keys.Add((FeedKey(category, page, size, search), 0));
        foreach (var (key, offset) in keys)
        {
            using var cmd = Sql(tx, """
                SELECT f.Article,f.Total FROM FeedEntries f JOIN Documents d ON d.Article=f.Article
                WHERE f.Feed=@key AND f.Fetched>@since AND d.Expires>@now
                ORDER BY f.Position LIMIT @size OFFSET @offset
                """, ("key", key), ("since", fallback ? 0 : Now - 25 * 60), ("now", Now),
                ("size", size), ("offset", offset));
            var list = new NewsListResponseDto { Category = category, PageNumber = page, PageSize = size, IsCached = true };
            var ids = new List<string>();
            using (var reader = cmd.ExecuteReader())
            {
                while (reader.Read())
                {
                    ids.Add(reader.GetString(0));
                    list.Total = reader.GetInt32(1);
                }
            }
            foreach (var id in ids)
            {
                var item = Load(tx, id);
                if (item != null) list.Items.Add(item with { Category = category, CategoryLabel = label });
            }
            if (list.Items.Count > 0) return list;
        }
        return null;
    }
}
