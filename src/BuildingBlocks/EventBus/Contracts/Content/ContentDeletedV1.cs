using DijitalAtolye.BuildingBlocks.EventBus.Events;

namespace DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;

/// <summary>
/// İçerik yazarı, editör veya admin tarafından kalıcı olarak silindiğinde yayınlanır (her durumda: taslak, incelemede, yayında).
/// Search Service dizinden çıkarır; Review Service inceleme kayıtlarını iptal eder (kuyruk ve karar geçmişi);
/// Notification Service, silen yazar değilse yazara bildirir.
/// </summary>
public sealed record ContentDeletedV1 : IntegrationEvent
{
    public required Guid ContentId { get; init; }
    public required Guid AuthorUserId { get; init; }
    public required string Title { get; init; }
    /// <summary>Silinmeden önceki durum (ör. <c>Published</c>, <c>EditorReviewing</c>).</summary>
    public required string PreviousState { get; init; }
    /// <summary>Silen kullanıcı; alan eklenmeden önce yayınlanmış mesajlarda <c>null</c> (yalnızca yazar silebiliyordu).</summary>
    public Guid? DeletedByUserId { get; init; }
    /// <summary>Yazara gösterilen gerekçe (isteğe bağlı).</summary>
    public string? Reason { get; init; }
}
