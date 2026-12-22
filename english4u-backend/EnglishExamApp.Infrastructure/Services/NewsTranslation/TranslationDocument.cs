using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using EnglishExamApp.Application.DTOs.News;
using HtmlAgilityPack;

namespace EnglishExamApp.Infrastructure.Services;

internal sealed class TranslationPart
{
    public required int Id { get; init; }
    public required string Text { get; init; }
    public int Offset { get; set; }
    public string? Partial { get; set; }
    public string NextChunk()
    {
        var remaining = Text.AsSpan(Offset);
        if (remaining.Length <= 2000) return remaining.ToString();
        var length = remaining[..2000].LastIndexOf(' ') + 1;
        if (length == 0) length = char.IsHighSurrogate(remaining[1999]) ? 1999 : 2000;
        return remaining[..length].ToString();
    }

    public string? Draft { get; set; }
    public string? Correction { get; set; }
    public bool Reviewed { get; set; }
    public bool Requested { get; set; }
    public bool Solo { get; set; }
    public int Attempts { get; set; }
    public long Due { get; set; }
}

internal sealed class TranslationDocument
{
    public Guid Generation { get; init; }
    public required string ArticleId { get; init; }
    public required string Version { get; init; }
    public required string Title { get; init; }
    public required List<TranslationPart> Parts { get; init; }
    public int ReviewAttempts { get; set; }
    public long ReviewDue { get; set; }

    public static string Normalize(string text) => Regex.Replace(text, @"\s+", " ").Trim();

    public const string ParagraphAttribute = "data-translation-id";

    public static TranslationDocument ParseAndMark(NewsArticleDto source)
    {
        var doc = new HtmlDocument();
        doc.LoadHtml(source.BodyHtml ?? "");
        var parts = new List<TranslationPart>();
        foreach (var node in doc.DocumentNode.Descendants().Where(n => n.Name is "p" or "blockquote"))
        {
            node.Attributes.Remove(ParagraphAttribute);
            if (node.Ancestors().Any(n => n.Name is "blockquote" or "figure" or "p") ||
                node.HasClass("block-time") || node.Descendants("time").Any()) continue;
            var value = Normalize(WebUtility.HtmlDecode(node.InnerText));
            if (value.Length == 0 || (value.Length <= 50 && Regex.IsMatch(value,
                @"^(?:(?:updated|published|posted)\s+at\s+)?\d{1,2}[:.]\d{2}\s*(?:am|pm)?(?:\s+[a-z]{2,5})?$|^\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}",
                RegexOptions.IgnoreCase))) continue;
            parts.Add(new() { Id = parts.Count + 1, Text = value });
            node.SetAttributeValue(ParagraphAttribute, parts.Count.ToString(System.Globalization.CultureInfo.InvariantCulture));
        }
        if (!string.IsNullOrEmpty(source.BodyHtml))
            source.BodyHtml = doc.DocumentNode.OuterHtml;
        if (parts.Count == 0 && !string.IsNullOrWhiteSpace(source.Description))
            parts.Add(new() { Id = 1, Text = Normalize(source.Description) });

        var bytes = Encoding.UTF8.GetBytes(source.Title + "\n" + string.Join('\n', parts.Select(p => p.Text)));
        return new() { Generation = Guid.NewGuid(), ArticleId = source.Id, Version = Convert.ToHexString(SHA256.HashData(bytes)),
            Title = source.Title, Parts = parts };
    }

    public List<TranslationPart> Batch(bool review, bool background, long now)
    {
        IEnumerable<TranslationPart> candidates = review
            ? Parts.Where(p => !p.Reviewed)
            : Parts.Where(p => p.Draft == null && (p.Requested || background) && p.Due <= now)
                   .OrderByDescending(p => p.Requested).ThenBy(p => p.Id);
        var result = new List<TranslationPart>();
        var size = 0;
        foreach (var part in candidates)
        {
            size += part.Text.Length + (part.Draft?.Length ?? 0) + 18;
            if (result.Count > 0 && (size > (review ? 4800 : 2000) || part.Solo && !review)) break;
            result.Add(part);
            if (result.Count >= (review ? 8 : 10) || !review && (part.Solo || size >= 2000)) break;
        }
        return result;
    }
}
