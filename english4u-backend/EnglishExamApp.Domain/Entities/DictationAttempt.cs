namespace EnglishExamApp.Domain.Entities;

public sealed class DictationAttempt
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? FinishedAt { get; set; }
    public string Exercise { get; set; } = "";
    public string Answers { get; set; } = "{}";
    public string Facts { get; set; } = "";
    public string Results { get; set; } = "";
    public int PracticeXp { get; set; }
    public int BonusXp { get; set; }
    public int Revision { get; set; }
}
