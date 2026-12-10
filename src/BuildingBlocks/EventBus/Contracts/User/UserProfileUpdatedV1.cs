using DijitalAtolye.BuildingBlocks.EventBus.Events;

namespace DijitalAtolye.BuildingBlocks.EventBus.Contracts.User;

/// <summary>
/// Kullanıcının görünen adı kaydedildiğinde (profil güncelleme veya yönetici yeniden yayını) yayınlanır.
/// Search Service, yayımlanmış içeriklerdeki yazar adını güncel tutmak için tüketir.
/// </summary>
public sealed record UserProfileUpdatedV1 : IntegrationEvent
{
    public required Guid UserId { get; init; }
    public required string DisplayName { get; init; }
}
