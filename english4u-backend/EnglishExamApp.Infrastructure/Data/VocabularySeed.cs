using EnglishExamApp.Application.Services;
using EnglishExamApp.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace EnglishExamApp.Infrastructure.Data;

internal static class VocabularySeed
{
    internal static async Task InitializeAsync(ApplicationDbContext db)
    {
        // Existing installations use EnsureCreated, which skips new tables.
        var key = db.Database.IsSqlite() ? "INTEGER PRIMARY KEY" : "INT PRIMARY KEY AUTO_INCREMENT";
        var guid = db.Database.IsSqlite() ? "TEXT" : "CHAR(36)";
        var schema = new[] {
            "CREATE TABLE IF NOT EXISTS VocabularySeedVersions (VersionId INT PRIMARY KEY)",
            $@"CREATE TABLE IF NOT EXISTS VocabularyTopics (
                Id {key}, Name VARCHAR(120) NOT NULL UNIQUE, ImageUrl TEXT, ImageSource TEXT,
                SortOrder INT NOT NULL, Hidden BOOLEAN NOT NULL)",
            $@"CREATE TABLE IF NOT EXISTS VocabularyWords (
                Id {key}, TopicId INT NOT NULL, Word VARCHAR(180) NOT NULL, Meaning TEXT NOT NULL,
                Phonetic TEXT, Phrase TEXT, Translation TEXT, ExampleSentence TEXT, ExampleSentenceVi TEXT,
                PartOfSpeech TEXT, DefinitionEn TEXT, Level TEXT, ImageUrl TEXT, ImageSource TEXT,
                Hidden BOOLEAN NOT NULL, UNIQUE(TopicId, Word))",
            $@"CREATE TABLE IF NOT EXISTS VocabularyLinks (
                DeckId {guid} NOT NULL, WordId INT NOT NULL, ItemId {guid} NOT NULL UNIQUE,
                Edited BOOLEAN NOT NULL, PRIMARY KEY(DeckId, WordId))"
        };
        foreach (var sql in schema) await db.Database.ExecuteSqlRawAsync(sql);
        if (await db.VocabularyTopics.AnyAsync())
        {
            var missing = await db.VocabularyTopics
                .Where(t => (t.ImageUrl == null || t.ImageUrl == "") && t.ImageSource == null)
                .ToListAsync();
            ApplyTopicImages(missing);
            if (db.ChangeTracker.HasChanges()) await db.SaveChangesAsync();
            if (!await db.Database.SqlQueryRaw<int>("SELECT VersionId AS `Value` FROM VocabularySeedVersions WHERE VersionId = 1").AnyAsync())
            {
                await using var update = await db.Database.BeginTransactionAsync();
                foreach (var word in await db.VocabularyWords.ToListAsync())
                {
                    var source = FlashcardLibrary.FindEntry(word.Word, word.Meaning);
                    if (source == null) continue;
                    if (string.IsNullOrWhiteSpace(word.PartOfSpeech)) word.PartOfSpeech = source.PartOfSpeech;
                    if (string.IsNullOrWhiteSpace(word.DefinitionEn)) word.DefinitionEn = source.DefinitionEn;
                    if (string.IsNullOrWhiteSpace(word.Level)) word.Level = source.Level;
                    if (string.IsNullOrWhiteSpace(word.Phrase) && string.IsNullOrWhiteSpace(word.Translation))
                    {
                        word.Phrase = source.Phrase;
                        word.Translation = source.Translation;
                    }
                }
                await db.SaveChangesAsync();
                await db.Database.ExecuteSqlRawAsync("INSERT INTO VocabularySeedVersions (VersionId) VALUES (1)");
                await update.CommitAsync();
            }
            return;
        }

        await using var transaction = await db.Database.BeginTransactionAsync();
        var groups = FlashcardLibrary.Entries.GroupBy(x => x.Topic).ToArray();
        var topics = groups.Select((g,i) => new VocabularyTopic { Name=g.Key, SortOrder=i }).ToArray();
        ApplyTopicImages(topics);
        db.AddRange(topics);
        await db.SaveChangesAsync();
        var words = groups.SelectMany((group,i) => group.Select(x => new VocabularyWord
        {
            TopicId=topics[i].Id, Word=x.Word, Meaning=x.Meaning, Phonetic=x.Phonetic,
            Level=x.Level, PartOfSpeech=x.PartOfSpeech, DefinitionEn=x.DefinitionEn,
            Phrase=x.Phrase, Translation=x.Translation, ImageUrl=x.ImageUrl,
            ImageSource=x.ImageUrl == null ? null : "url",
            ExampleSentence=x.ExampleSentence, ExampleSentenceVi=x.ExampleSentenceVi
        })).ToList();
        db.AddRange(words);
        await db.SaveChangesAsync();

        var decks = await db.FlashcardDecks.Include(d => d.Items)
            .Where(d => d.Icon != null && d.Icon.StartsWith("library:")).ToListAsync();
        foreach (var deck in decks)
        {
            var topic = topics.FirstOrDefault(t => deck.Icon == "library:" + t.Name ||
                deck.Icon == "library:v2:" + t.Name || deck.Icon == "library:v3:" + t.Name);
            if (topic == null) continue;
            deck.Icon = "library:id:" + topic.Id;
            foreach (var word in words.Where(w => w.TopicId == topic.Id))
            {
                var card = deck.Items.FirstOrDefault(c => c.Word.Equals(word.Word, StringComparison.OrdinalIgnoreCase));
                // Missing original cards may have been intentionally removed.
                db.VocabularyLinks.Add(new VocabularyLink { DeckId=deck.Id, WordId=word.Id,
                    ItemId=card?.Id ?? Guid.NewGuid(), Edited=card != null &&
                    (card.MeaningVi != word.Meaning || card.ImageUrl != word.ImageUrl ||
                    card.Phonetic != null && card.Phonetic != word.Phonetic ||
                    card.ExampleSentence != null && card.ExampleSentence != word.Phrase && card.ExampleSentence != word.ExampleSentence ||
                    card.ExampleSentenceVi != null && card.ExampleSentenceVi != word.Translation && card.ExampleSentenceVi != word.ExampleSentenceVi ||
                    card.Collocations != null && card.Collocations != word.Phrase || card.PartOfSpeech != null || card.DefinitionEn != null) });
            }
        }
        await db.SaveChangesAsync();
        await db.Database.ExecuteSqlRawAsync("INSERT INTO VocabularySeedVersions (VersionId) VALUES (1)");
        await transaction.CommitAsync();
    }

    private static void ApplyTopicImages(IEnumerable<VocabularyTopic> topics)
    {
        foreach (var topic in topics)
        {
            if (!TopicImages.TryGetValue(topic.Name, out var code)) continue;
            topic.ImageUrl = $"https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/{code}.svg";
            topic.ImageSource = "url";
        }
    }

    // Explicit cover choices remain stable when words are added, reordered or hidden.
    private static readonly Dictionary<string, string> TopicImages = new(StringComparer.Ordinal)
    {
        ["Đồ ăn"] = "1f34e",
        ["Học tập"] = "1f4da",
        ["Công nghệ"] = "1f4bb",
        ["Thiên nhiên"] = "26f0",
        ["Thời tiết"] = "2601",
        ["Di chuyển"] = "1f68c",
        ["Thể thao"] = "1f3c0",
        ["Đồ dùng"] = "23f0",
        ["Sức khỏe"] = "2764-fe0f-200d-1fa79",
        ["Nghệ thuật"] = "1f3a8",
        ["Du lịch"] = "1f9f3",
        ["Công việc"] = "1f4bc",
        ["Mua sắm"] = "1f6d2",
        ["Ngân hàng"] = "1f3e6",
        ["Nhà ở"] = "1f3e0",
        ["Việc nhà"] = "1f9f9",
        ["Nấu ăn"] = "1f373",
        ["Nhà hàng"] = "1f37d",
        ["Quán cà phê"] = "2615",
        ["Quần áo"] = "1f455",
        ["Gia đình"] = "1f46a",
        ["Bạn bè"] = "1f91d",
        ["Biến đổi khí hậu"] = "1f30d",
        ["Năng lượng"] = "2600",
        ["Bảo vệ môi trường"] = "267b",
        ["Đô thị"] = "1f3d9",
        ["Giáo dục"] = "1f393",
        ["Kinh tế"] = "1f4c8",
        ["Truyền thông"] = "1f4f0",
        ["Nông nghiệp"] = "1f33e",
        ["Khoa học và nghiên cứu"] = "1f52c",
        ["Thiên văn học"] = "1fa90",
        ["Sân bay"] = "1f6eb",
        ["Khách sạn"] = "1f3e8",
        ["Khám bệnh"] = "1fa7a",
        ["Bưu điện và giao hàng"] = "1f4e6",
        ["Giao tiếp công sở"] = "1f4e7",
        ["Biểu cảm · 1"] = "1f604",
        ["Biểu cảm · 2"] = "1f60f",
        ["Biểu cảm · 3"] = "1f97a",
        ["Biểu cảm · 4"] = "1f648",
        ["Con người và cử chỉ · 1"] = "1f44b",
        ["Con người và cử chỉ · 2"] = "1f4aa",
        ["Con người và cử chỉ · 3"] = "1f64b",
        ["Con người và cử chỉ · 4"] = "1f9d1-200d-1f3ed",
        ["Con người và cử chỉ · 5"] = "1f477-200d-2642-fe0f",
        ["Con người và cử chỉ · 6"] = "1f9dc",
        ["Con người và cử chỉ · 7"] = "1f3c3",
        ["Con người và cử chỉ · 8"] = "1f6b4",
        ["Động vật và cây cối · 1"] = "1f435",
        ["Động vật và cây cối · 2"] = "1f42a",
        ["Động vật và cây cối · 3"] = "1f985",
        ["Động vật và cây cối · 4"] = "1f41d",
        ["Món ăn và đồ uống · 1"] = "1f34a",
        ["Món ăn và đồ uống · 2"] = "1f354",
        ["Món ăn và đồ uống · 3"] = "1f368",
        ["Du lịch và địa điểm · 1"] = "1f30f",
        ["Du lịch và địa điểm · 2"] = "26e9",
        ["Du lịch và địa điểm · 3"] = "1f690",
        ["Du lịch và địa điểm · 4"] = "1f6f3",
        ["Du lịch và địa điểm · 5"] = "1f315",
        ["Thể thao và giải trí · 1"] = "1f386",
        ["Thể thao và giải trí · 2"] = "1f93f",
        ["Đồ dùng · 1"] = "1f576",
        ["Đồ dùng · 2"] = "1f4e3",
        ["Đồ dùng · 3"] = "1f4d7",
        ["Đồ dùng · 4"] = "1f58c",
        ["Đồ dùng · 5"] = "1f9f0",
        ["Tính từ · 1"] = "1f195",
        ["Tính từ · 2"] = "1f339",
        ["Tính từ · 3"] = "1f9cf",
        ["Tính từ · 4"] = "1f92f",
        ["Tổ chức · 1"] = "1f3e2",
        ["Tổ chức · 2"] = "1f3db",
        ["Sự kiện"] = "1f397",
        ["Động từ · 1"] = "1f440",
        ["Động từ · 2"] = "1f442",
        ["Địa danh"] = "1f5fa",
        ["Vật dụng · 1"] = "1f309",
        ["Vật dụng · 2"] = "1f512",
        ["Vật dụng · 3"] = "1f48e",
        ["Vật dụng · 4"] = "1f6cb",
        ["Vật dụng · 5"] = "1f9d1-200d-1f373",
        ["Vật dụng · 6"] = "1f9f4",
        ["Vật dụng · 7"] = "1f4a1",
        ["Vật dụng · 8"] = "1f372",
        ["Hoạt động · 1"] = "1f3ae",
        ["Hoạt động · 2"] = "1f4b1",
        ["Hoạt động · 3"] = "1f485",
        ["Thời gian"] = "23f1",
        ["Giao tiếp · 1"] = "1f3b5",
        ["Giao tiếp · 2"] = "1f4dd",
        ["Giao tiếp · 3"] = "1faaa",
        ["Giao tiếp · 4"] = "1f4ac",
        ["Đặc tính · 1"] = "1f522",
        ["Đặc tính · 2"] = "1f535",
        ["Trạng thái · 1"] = "1f54a",
        ["Trạng thái · 2"] = "1f912",
        ["Quan hệ"] = "1f517",
        ["Tự nhiên · 1"] = "1f3de",
        ["Tự nhiên · 2"] = "1f9ca",
        ["Vật chất · 1"] = "1f4a7",
        ["Vật chất · 2"] = "269b",
        ["Vật chất · 3"] = "1f9ea",
        ["Vật chất · 4"] = "1faa8",
        ["Con người · 1"] = "1f451",
        ["Con người · 2"] = "1f468",
        ["Con người · 3"] = "1f9d1-200d-1f527",
        ["Con người · 4"] = "1f487",
        ["Con người · 5"] = "1f468-200d-1f3eb",
        ["Cơ thể · 1"] = "1f9e0",
        ["Cơ thể · 2"] = "1f9cd",
        ["Cơ thể · 3"] = "1f5e3",
        ["Kiến thức · 1"] = "1f4d6",
        ["Kiến thức · 2"] = "1f33d",
        ["Kiến thức · 3"] = "1f9ee",
        ["Cảm xúc"] = "2764",
        ["Hiện tượng"] = "2744",
        ["Tài sản"] = "1f4b0",
        ["Số lượng"] = "1f4cf",
        ["Khái niệm"] = "1f4ad",
        ["Hình dạng"] = "1f7e7",
        ["Thực vật · 1"] = "1f343",
        ["Thực vật · 2"] = "1f331",
        ["Ẩm thực · 1"] = "1f35e",
        ["Ẩm thực · 2"] = "1f35c",
        ["Ẩm thực · 3"] = "1f35a",
        ["Động vật · 1"] = "1f402",
        ["Động vật · 2"] = "1f41e",
        ["Động vật · 3"] = "1f9ad",
        ["Quá trình"] = "1f504",
        ["Tính từ quan hệ"] = "1f9ec",
        ["Trạng từ"] = "26a1",
        ["Động lực"] = "1f3af",
    };
}
