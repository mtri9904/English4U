namespace EnglishExamApp.Domain.Entities;

public class AuditLog
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Guid? UserId { get; set; }
    public string UserName { get; set; } = "Hệ thống";
    public string? UserEmail { get; set; }
    public string? UserRole { get; set; }

    public string Subsystem { get; set; } = "System";
    public string Action { get; set; } = "Update";

    public string? TargetId { get; set; }
    public string TargetName { get; set; } = string.Empty;

    public string? ChangedProperties { get; set; }
    public string Description { get; set; } = string.Empty;
    public int ChangesCount { get; set; } = 1;

    public string? OldValuesJson { get; set; }
    public string? NewValuesJson { get; set; }

    public string? IpAddress { get; set; }
    public string? UserAgent { get; set; }
    public string? AdditionalMetadataJson { get; set; }
}
