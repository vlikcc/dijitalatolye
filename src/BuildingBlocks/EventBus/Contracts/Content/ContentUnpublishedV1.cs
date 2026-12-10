using DijitalAtolye.BuildingBlocks.EventBus.Events;

namespace DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;

/// <summary>
/// Yayındaki bir içerik editör veya admin tarafından yayından kaldırıldığında yayınlanır.
/// Search Service dizinden çıkarır; Notification Service yazara bildirir.
/// </summary>
public sealed record ContentUnpublishedV1 : IntegrationEvent
{
    public required Guid ContentId { get; init; }
    public required Guid AuthorUserId { get; init; }
    public required string Title { get; init; }
    /// <summary>Kaldıran editör/admin.</summary>
    public required Guid UnpublishedByUserId { get; init; }
    /// <summary>Yazara gösterilen gerekçe (isteğe bağlı).</summary>
    public string? Reason { get; init; }
}
