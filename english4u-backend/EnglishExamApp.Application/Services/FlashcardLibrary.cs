using System.Text.Json;

namespace EnglishExamApp.Application.Services;

public record LibraryEntry(string Topic, string Word, string Meaning, string? Phrase, string? Translation, string? ImageUrl,
    string? PartOfSpeech, string? Level, string? DefinitionEn,
    string? Phonetic, string? ExampleSentence, string? ExampleSentenceVi,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingDefault)] int Revision = 0);

public static class FlashcardLibrary
{
    // Definitions include Princeton WordNet 3.0 glosses. Levels are editorial estimates.
    private record Details(string PartOfSpeech, string Level, string DefinitionEn, string? Phrase, string? Translation);
    private static readonly Dictionary<string, Details> Metadata = Load<Dictionary<string, Details>>("Details");
    private record Example(string En, string Vi);
    private static readonly Dictionary<string, Example> Examples = Load<Dictionary<string, Example>>("Examples");
    private static readonly Dictionary<string, string> Phonetics = Load<Dictionary<string, string>>("Phonetics");
    private static readonly LibraryEntry[] StarterEntries = LoadEntries("Library");
    public static IReadOnlySet<string> StarterTopics { get; } = StarterEntries.Select(e => e.Topic).ToHashSet();
    public static IReadOnlyList<LibraryEntry> Entries { get; } =
        [.. StarterEntries, .. LoadEntries("Vocabulary")];
    private static readonly Dictionary<(string Word, string Meaning), LibraryEntry> ByWord =
        Entries.ToDictionary(e => (e.Word, e.Meaning));

    public static LibraryEntry? FindEntry(string word, string meaning) =>
        ByWord.GetValueOrDefault((word, meaning));

    private static LibraryEntry[] LoadEntries(string name) =>
        Load<LibraryEntry[]>(name).Select(e => e with
        {
            PartOfSpeech = Metadata[e.Word].PartOfSpeech,
            Level = Metadata[e.Word].Level,
            DefinitionEn = Metadata[e.Word].DefinitionEn,
            Phrase = e.Phrase ?? Metadata[e.Word].Phrase,
            Translation = e.Translation ?? Metadata[e.Word].Translation,
            Phonetic = Phonetics.GetValueOrDefault(e.Word),
            ExampleSentence = Examples.GetValueOrDefault(e.Word)?.En,
            ExampleSentenceVi = Examples.GetValueOrDefault(e.Word)?.Vi
        }).ToArray();

    private static T Load<T>(string name)
    {
        using var stream = typeof(FlashcardLibrary).Assembly.GetManifestResourceStream($"Flashcards.{name}.json")
            ?? throw new InvalidOperationException("Missing flashcard library");
        return JsonSerializer.Deserialize<T>(stream, JsonSerializerOptions.Web)!;
    }
}
