using System.ComponentModel.DataAnnotations;


namespace EnglishExamApp.Domain.Entities;

public class VocabularyTopic
{
    public int Id { get; set; }
    [MaxLength(120)] public string Name { get; set; } = "";
    public string? ImageUrl { get; set; }
    public string? ImageSource { get; set; }
    public int SortOrder { get; set; }
    public bool Hidden { get; set; }
}

public class VocabularyWord
{
    public int Id { get; set; }
    public int TopicId { get; set; }
    [MaxLength(180)] public string Word { get; set; } = "";
    [MaxLength(1000)] public string Meaning { get; set; } = "";
    public string? Phonetic { get; set; }
    public string? Phrase { get; set; }
    public string? Translation { get; set; }
    public string? ExampleSentence { get; set; }
    public string? ExampleSentenceVi { get; set; }
    public string? PartOfSpeech { get; set; }
    public string? DefinitionEn { get; set; }
    public string? Level { get; set; }
    public string? ImageUrl { get; set; }
    public string? ImageSource { get; set; }
    public bool Hidden { get; set; }
}

// Keep membership after a card is removed so it is not offered again.
public class VocabularyLink
{
    public Guid DeckId { get; set; }
    public int WordId { get; set; }
    public Guid ItemId { get; set; }
    public bool Edited { get; set; }
}
