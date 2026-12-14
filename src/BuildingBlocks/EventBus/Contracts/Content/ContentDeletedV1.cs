using DijitalAtolye.BuildingBlocks.EventBus.Events;

namespace DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;

/// <summary>
/// İçerik yazarı tarafından kalıcı olarak silindiğinde yayınlanır (her durumda: taslak, incelemede, yayında).
/// Search Service dizinden çıkarır; Review Service bekleyen inceleme kaydını iptal eder.
/// </summary>
public sealed record ContentDeletedV1 : IntegrationEvent
{
    public required Guid ContentId { get; init; }
    public required Guid AuthorUserId { get; init; }
    public required string Title { get; init; }
    /// <summary>Silinmeden önceki durum (ör. <c>Published</c>, <c>EditorReviewing</c>).</summary>
    public required string PreviousState { get; init; }
}
