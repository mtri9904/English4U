using System.Security.Claims;
using EnglishExamApp.Application.Services;
using EnglishExamApp.Application.Utilities;
using EnglishExamApp.Domain.Entities;
using EnglishExamApp.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace EnglishExamApp.API.Controllers;

[ApiController, Authorize, Route("api/flashcard/library")]
public class VocabularyController(ApplicationDbContext db, IMemoryCache cache) : ControllerBase
{
    private const string CacheKey = "vocabulary-catalog";
    private record Catalog(List<VocabularyTopic> Topics, List<VocabularyWord> Words);
    private async Task<Catalog> Read(CancellationToken ct)
    {
        using var guard = await KeyedConcurrencyLock.AcquireAsync(CacheKey, ct);
        if (cache.TryGetValue<Catalog>(CacheKey, out var existing) && existing != null) return existing;
        var data = new Catalog(await db.VocabularyTopics.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct),
            await db.VocabularyWords.AsNoTracking().OrderBy(x => x.Id).ToListAsync(ct));
        return cache.Set(CacheKey, data, TimeSpan.FromMinutes(2));
    }

    [HttpGet]
    public async Task<IActionResult> Library(CancellationToken ct)
    {
        var data = await Read(ct);
        return Ok(from t in data.Topics where !t.Hidden
            join w in data.Words on t.Id equals w.TopicId where !w.Hidden
            select new { w.Id, Topic=t.Name, TopicImage=t.ImageUrl, w.Word, w.Meaning, w.Phonetic,
                w.Phrase, w.Translation, w.ImageUrl, w.ExampleSentence, w.ExampleSentenceVi,
                w.Level, w.PartOfSpeech, w.DefinitionEn });
    }

    [Authorize(Roles="Admin"), HttpGet("admin")]
    public async Task<IActionResult> Admin(CancellationToken ct) => Ok(await Read(ct));

    private static bool ValidImage(string? url) => string.IsNullOrEmpty(url) ||
        (url.Length <= 2048 && Uri.TryCreate(url, UriKind.Absolute, out var uri) &&
         uri.Scheme == "https" && uri.UserInfo.Length == 0);

    private async Task<IActionResult> Save(CancellationToken ct)
    {
        using var guard = await KeyedConcurrencyLock.AcquireAsync(CacheKey, ct);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException) { return Conflict(new { message="Không thể lưu. Kiểm tra lại dữ liệu trùng lặp." }); }
        cache.Remove(CacheKey);
        return Ok(new { saved=true });
    }

    [Authorize(Roles="Admin"), HttpPost("topics")]
    public async Task<IActionResult> Topic(VocabularyTopic input, CancellationToken ct)
    {
        input.Name = input.Name.Trim();
        // Keep intentionally empty covers distinct from legacy topics awaiting backfill.
        if (string.IsNullOrWhiteSpace(input.ImageUrl)) input.ImageSource = "none";
        if (input.Name.Length == 0 || !ValidImage(input.ImageUrl)) return BadRequest();
        if (await db.VocabularyTopics.AnyAsync(x => x.Id != input.Id && x.Name.ToLower() == input.Name.ToLower(),ct))
            return Conflict(new { message="Chủ đề đã tồn tại." });
        if (input.Id == 0) db.Add(input);
        else {
            var original = await db.VocabularyTopics.FindAsync([input.Id],ct);
            if (original == null) return NotFound();
            if (original.Name != input.Name)
                foreach (var deck in await db.FlashcardDecks.Where(d => d.Icon == "library:id:" + input.Id && d.Title == original.Name).ToListAsync(ct))
                    deck.Title = input.Name;
            db.Entry(original).CurrentValues.SetValues(input);
        }
        return await Save(ct);
    }

    [Authorize(Roles="Admin"), HttpPost("words")]
    public async Task<IActionResult> Words(VocabularyWord[] inputs, CancellationToken ct)
    {
        if (inputs.Length is 0 or > 500) return BadRequest();
        var topics = await db.VocabularyTopics.Select(x => x.Id).ToListAsync(ct);
        var seen = new HashSet<(int,string)>();
        foreach (var input in inputs)
        {
            input.Word = input.Word.Trim();
            input.Meaning = input.Meaning.Trim();
            if (input.Word.Length == 0 || input.Meaning.Length == 0 || !topics.Contains(input.TopicId)
                || !ValidImage(input.ImageUrl) || !seen.Add((input.TopicId,input.Word.ToLowerInvariant()))) return BadRequest();
            if (input.Id == 0) db.Add(input);
            else {
                var original = await db.VocabularyWords.FindAsync([input.Id],ct);
                if (original == null || original.TopicId != input.TopicId) return BadRequest();
                db.Entry(original).CurrentValues.SetValues(input);
            }
        }
        return await Save(ct);
    }

    private Guid UserId => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub")
        ?? User.FindFirstValue("id"), out var id) ? id : Guid.Empty;

    private async Task<List<VocabularyWord>> Pending(FlashcardDeck deck, CancellationToken ct)
    {
        if (deck.Icon?.StartsWith("library:id:") != true || !int.TryParse(deck.Icon[11..], out var topic)) return [];
        if (!await db.VocabularyTopics.AnyAsync(t => t.Id == topic && !t.Hidden,ct)) return [];
        var existing = db.VocabularyLinks.Where(x => x.DeckId == deck.Id);
        return await db.VocabularyWords.Where(w => w.TopicId == topic && !w.Hidden &&
            !existing.Any(x => x.WordId == w.Id) && !db.FlashcardItems.Any(i => i.DeckId == deck.Id && i.Word == w.Word))
            .OrderBy(w => w.Id).ToListAsync(ct);
    }

    [HttpGet("pending")]
    public async Task<IActionResult> Updates(CancellationToken ct)
    {
        if (UserId == Guid.Empty) return Unauthorized();
        var decks = await db.FlashcardDecks.Where(d => d.UserId == UserId && d.Icon != null && d.Icon.StartsWith("library:id:"))
            .Select(d => new { d.Id, d.Icon }).ToListAsync(ct);
        var links = await (from l in db.VocabularyLinks join d in db.FlashcardDecks on l.DeckId equals d.Id
            where d.UserId == UserId select new { l.DeckId,l.WordId }).ToListAsync(ct);
        var added = links.Select(l => (l.DeckId,l.WordId)).ToHashSet();
        var cards = await db.FlashcardItems.Where(i => i.UserId == UserId && i.Deck.Icon != null && i.Deck.Icon.StartsWith("library:id:"))
            .Select(i => new { i.DeckId,i.Word }).ToListAsync(ct);
        var known = cards.Select(i => (i.DeckId,i.Word.ToLowerInvariant())).ToHashSet();
        var data = await Read(ct);
        var visible = data.Topics.Where(t => !t.Hidden).Select(t => t.Id).ToHashSet();
        var groups = data.Words.Where(w => !w.Hidden && visible.Contains(w.TopicId)).ToLookup(w => "library:id:" + w.TopicId);
        return Ok(decks.ToDictionary(d => d.Id, d => groups[d.Icon!].Where(w => !added.Contains((d.Id,w.Id))
            && !known.Contains((d.Id,w.Word.ToLowerInvariant()))).Select(w => new { w.Id,w.Word,w.Meaning,w.ImageUrl })));
    }

    [HttpPost("sync/{deckId:guid}")]
    public async Task<IActionResult> Sync(Guid deckId, int[] ids, CancellationToken ct)
    {
        if (UserId == Guid.Empty) return Unauthorized();
        using var guard = await KeyedConcurrencyLock.AcquireAsync("sync:" + deckId, ct);
        var deck = await db.FlashcardDecks.FirstOrDefaultAsync(d => d.UserId == UserId && d.Id == deckId,ct);
        if (deck == null) return NotFound();
        var selected = ids.ToHashSet();
        var words = (await Pending(deck,ct)).Where(w => selected.Contains(w.Id)).ToList();
        foreach (var word in words) FlashcardService.LinkWord(db,deck,word);
        await db.SaveChangesAsync(ct);
        return Ok(new { count=words.Count });
    }
}
