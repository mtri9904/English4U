using EnglishExamApp.Application.DTOs.Ai;
using System.Text.Json;
using EnglishExamApp.Application.DTOs.News;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;

namespace EnglishExamApp.Infrastructure.Services;

internal record TranslationJob(string Owner, TranslationDocument Document, List<TranslationPart> Parts, bool Review);
internal record TranslationFailure(int DelaySeconds, bool Split = false, bool Permanent = false, bool Pause = false);

public sealed partial class NewsTranslationQueue : IDisposable
{
    private readonly string connectionString;
    public bool BackgroundEnabled { get; }
    internal bool ReviewEnabled { get; }
    private const long Never = long.MaxValue;
    internal static long Now => DateTimeOffset.UtcNow.ToUnixTimeSeconds();

    public NewsTranslationQueue(IConfiguration config)
    {
        BackgroundEnabled = config.GetValue<bool>("NewsTranslation:BackgroundEnabled");
        ReviewEnabled = BackgroundEnabled && config.GetValue("NewsTranslation:ReviewEnabled", true);
        var path = Path.GetFullPath(config["NewsTranslation:Database"] ?? "App_Data/news-translations.db");
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        connectionString = new SqliteConnectionStringBuilder { DataSource = path, ForeignKeys = true, DefaultTimeout = 5 }.ToString();
        using var db = Open();
        using var cmd = db.CreateCommand();
        cmd.CommandText = """
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS Documents (
                Article TEXT PRIMARY KEY, Version TEXT NOT NULL, Body TEXT NOT NULL,
                Requested INTEGER, Pending INTEGER, Review INTEGER, Expires INTEGER
            );
            CREATE INDEX IF NOT EXISTS Requests ON Documents(Requested);
            CREATE INDEX IF NOT EXISTS PendingJobs ON Documents(Pending);
            CREATE INDEX IF NOT EXISTS Reviews ON Documents(Review);
            CREATE TABLE IF NOT EXISTS ReviewUsage (
                Day TEXT NOT NULL, Model TEXT NOT NULL, Attempts INTEGER NOT NULL,
                Succeeded INTEGER NOT NULL, LastStatus TEXT NOT NULL, PRIMARY KEY(Day, Model)
            );
            CREATE TABLE IF NOT EXISTS Gates (Kind INTEGER PRIMARY KEY, Owner TEXT, Available INTEGER);
            INSERT OR IGNORE INTO Gates VALUES (0,'',0),(1,'',0);
            """;
        cmd.ExecuteNonQuery();
        CreateArticleTables(db);
    }

    private SqliteConnection Open()
    {
        var db = new SqliteConnection(connectionString);
        db.Open();
        return db;
    }

    private static SqliteCommand Sql(SqliteTransaction tx, string sql, params (string Name, object Value)[] args)
    {
        var cmd = tx.Connection!.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = sql;
        foreach (var (name, value) in args) cmd.Parameters.AddWithValue("@" + name, value);
        return cmd;
    }

    private static TranslationDocument? Read(SqliteTransaction tx, string id)
    {
        using var cmd = Sql(tx, "SELECT Body FROM Documents WHERE Article=@id AND Expires>@now", ("id", id), ("now", Now));
        return cmd.ExecuteScalar() is string json ? JsonSerializer.Deserialize<TranslationDocument>(json) : null;
    }

    private static void Save(SqliteTransaction tx, TranslationDocument doc, bool refresh = false)
    {
        var missing = doc.Parts.Where(p => p.Draft == null).ToList();
        var review = missing.Count == 0 && doc.Parts.Any(p => !p.Reviewed) ? doc.ReviewDue : Never;
        using var cmd = Sql(tx, """
            INSERT INTO Documents VALUES (@id,@v,@body,@requested,@pending,@review,@expires)
            ON CONFLICT(Article) DO UPDATE SET Version=@v, Body=@body, Requested=@requested,
              Pending=@pending, Review=@review, Expires=CASE WHEN @refresh THEN @expires ELSE Expires END
            """, ("id", doc.ArticleId), ("v", doc.Version), ("body", JsonSerializer.Serialize(doc)),
            ("requested", missing.Where(p => p.Requested).Select(p => p.Due).DefaultIfEmpty(Never).Min()),
            ("pending", missing.Select(p => p.Due).DefaultIfEmpty(Never).Min()),
            ("review", review), ("expires", Now + 86400), ("refresh", refresh));
        cmd.ExecuteNonQuery();
    }

    private static void SyncDocument(SqliteTransaction tx, TranslationDocument incoming)
    {
        var existing = Read(tx, incoming.ArticleId);
        if (existing?.Version == incoming.Version)
        {
            using var update = Sql(tx, "UPDATE Documents SET Expires=@until WHERE Article=@id",
                ("until", Now + 86400), ("id", incoming.ArticleId));
            update.ExecuteNonQuery();
            return;
        }

        if (existing != null)
        {
            var drafts = existing.Parts.Where(p => p.Draft != null).ToLookup(p => p.Text);
            foreach (var part in incoming.Parts)
                part.Draft = drafts[part.Text].FirstOrDefault()?.Draft;
        }
        Save(tx, incoming, true);
    }

    public NewsTranslateResponseDto Request(string articleId, NewsTranslateRequestDto request)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: false);
        var doc = Read(tx, articleId);
        var selected = doc?.Parts.FirstOrDefault(p => p.Id == request.ParagraphIndex);
        if (doc == null || selected == null || selected.Text != TranslationDocument.Normalize(request.Text))
            return new() { Status = "stale" };

        if (!selected.Requested && selected.Draft == null)
        {
            selected.Requested = true;
            Save(tx, doc);
        }
        tx.Commit();
        return Response(doc, selected);
    }

    public NewsTranslateResponseDto Status(string articleId, string version, int paragraphIndex)
    {
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: true);
        var doc = Read(tx, articleId);
        if (doc == null || doc.Version != version || paragraphIndex < 1 || paragraphIndex > doc.Parts.Count)
            return new() { Status = "stale" };
        return Response(doc, doc.Parts[paragraphIndex - 1]);
    }

    private static NewsTranslateResponseDto Response(TranslationDocument doc, TranslationPart selected)
    {
        return new()
        {
            Version = doc.Version,
            Status = selected.Draft != null ? "ready" : selected.Due == Never ? "failed" : "pending",
            TranslatedText = selected.Correction ?? selected.Draft ?? "",
            ModelUsed = selected.Correction != null ? "gemma" : selected.Draft != null ? "google" : "",
            IsCached = selected.Draft != null
        };
    }

    internal TranslationJob? Claim(bool review)
    {
        if (review && !ReviewEnabled) return null;
        var now = Now;
        using var db = Open();
        // BEGIN IMMEDIATE serializes claims across processes sharing this SQLite file.
        using var tx = db.BeginTransaction(deferred: false);
        using var gate = Sql(tx, "SELECT Available FROM Gates WHERE Kind=@k", ("k", review));
        if ((long)gate.ExecuteScalar()! > now) return null;
        using var cmd = Sql(tx, review
            ? "SELECT Body FROM Documents WHERE Review<=@now AND Expires>@now ORDER BY Review,rowid LIMIT 1"
            : """
              SELECT Body FROM Documents WHERE Expires>@now AND (Requested<=@now OR (@bg AND Pending<=@now))
              ORDER BY Requested<=@now DESC, Requested, Pending, rowid LIMIT 1
              """, ("now", now), ("bg", BackgroundEnabled));
        if (cmd.ExecuteScalar() is not string body) return null;
        var doc = JsonSerializer.Deserialize<TranslationDocument>(body)!;
        var owner = Guid.NewGuid().ToString("N");
        using var lease = Sql(tx, "UPDATE Gates SET Owner=@o, Available=@t WHERE Kind=@k",
            ("o", owner), ("t", now + (review ? 150 : 45)), ("k", review));
        lease.ExecuteNonQuery();
        tx.Commit();
        return new(owner, doc, doc.Batch(review, BackgroundEnabled, now), review);
    }

    internal void Finish(TranslationJob job, IReadOnlyDictionary<int, string?> results, TranslationFailure? error)
    {
        var now = Now;
        using var db = Open();
        using var tx = db.BeginTransaction(deferred: false);
        var delay = error?.Pause == true ? error.DelaySeconds : job.Review ? 1 : Random.Shared.Next(3, 5);
        using var release = Sql(tx, "UPDATE Gates SET Available=@t, Owner='' WHERE Kind=@k AND Owner=@o",
            ("t", now + delay), ("k", job.Review), ("o", job.Owner));
        if (release.ExecuteNonQuery() != 1) return;
        var doc = Read(tx, job.Document.ArticleId);
        if (doc != null && doc.Generation == job.Document.Generation && doc.Version == job.Document.Version)
        {
            foreach (var item in job.Parts)
            {
                var part = doc.Parts[item.Id - 1];
                if (results.TryGetValue(item.Id, out var value))
                {
                    if (job.Review) { part.Reviewed = true; part.Correction = value; }
                    else
                    {
                        part.Offset += part.NextChunk().Length;
                        part.Partial = string.IsNullOrEmpty(part.Partial) ? value : part.Partial + " " + value;
                        part.Attempts = 0;
                        part.Due = 0;
                        if (part.Offset >= part.Text.Length)
                        {
                            part.Draft = part.Partial;
                            part.Partial = null;
                        }
                    }
                }
                else if (!job.Review && error != null)
                {
                    part.Solo |= error.Split;
                    part.Due = Retry(++part.Attempts, error);
                }
            }
            if (job.Review)
            {
                if (error == null) { doc.ReviewAttempts = 0; doc.ReviewDue = 0; }
                else doc.ReviewDue = Retry(++doc.ReviewAttempts, error);
            }
            Save(tx, doc);
        }
        tx.Commit();
    }

    private static long Retry(int attempts, TranslationFailure failure)
    {
        if (failure.Permanent) return Never;
        int[] seconds = [5, 15, 60, 300, 900, 3600];
        return Now + Math.Max(failure.DelaySeconds, seconds[Math.Min(attempts - 1, seconds.Length - 1)])
            + Random.Shared.Next(4);
    }

    internal void RecordReview(string model, string status)
    {
        using var db = Open();
        using var cmd = db.CreateCommand();
        cmd.CommandText = """
            INSERT INTO ReviewUsage VALUES(date('now','+7 hours'),@model,1,@success,@status)
            ON CONFLICT(Day,Model) DO UPDATE SET Attempts=Attempts+1,
                Succeeded=Succeeded+@success, LastStatus=@status
            """;
        cmd.Parameters.AddWithValue("@model", model);
        cmd.Parameters.AddWithValue("@success", status == "ok" ? 1 : 0);
        cmd.Parameters.AddWithValue("@status", status);
        cmd.ExecuteNonQuery();
    }

    public IReadOnlyList<ReviewUsageDto> ReadReviewUsage()
    {
        using var db = Open();
        using var cmd = db.CreateCommand();
        cmd.CommandText = """
            SELECT Model,Attempts,Succeeded,LastStatus FROM ReviewUsage
            WHERE Day=date('now','+7 hours') ORDER BY Attempts DESC, Model
            """;
        using var rows = cmd.ExecuteReader();
        var usage = new List<ReviewUsageDto>();
        while (rows.Read())
            usage.Add(new(rows.GetString(0), rows.GetInt64(1), rows.GetInt64(2), rows.GetString(3)));
        return usage;
    }

    internal void Purge()
    {
        using var db = Open();
        using var cmd = db.CreateCommand();
        cmd.CommandText = """
            DELETE FROM ReviewUsage WHERE Day < date('now','+7 hours','-30 days');
            DELETE FROM Documents WHERE Expires<=unixepoch() RETURNING Article;
            """;
        using var removed = cmd.ExecuteReader();
        while (removed.Read()) articles.Remove(removed.GetString(0));
    }
}
