namespace EnglishExamApp.Domain.Entities;

public class QuestClaim
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public int WeekKey { get; set; }
    public string QuestId { get; set; } = string.Empty;
    public int XpAwarded { get; set; }
    public DateTime ClaimedAt { get; set; } = DateTime.UtcNow;

    public User User { get; set; } = null!;
}
