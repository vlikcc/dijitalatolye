using DijitalAtolye.BuildingBlocks.EventBus.Events;

namespace DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;

/// <summary>
/// İçerik publish edildiğinde yayınlanır. Search Service tarafından indekslenmek üzere tüketilir.
/// </summary>
public sealed record ContentPublishedV1 : IntegrationEvent
{
    public required Guid ContentId { get; init; }
    public required Guid VersionId { get; init; }
    public required Guid AuthorUserId { get; init; }
    public required string Slug { get; init; }
    public required string Title { get; init; }
    public required string? Description { get; init; }
    public required string PlayUrl { get; init; }
    /// <summary>İçerik türü: Game | DigitalContent | EBook.</summary>
    public string Type { get; init; } = "Game";
    public required IReadOnlyCollection<string> OutcomeCodes { get; init; }
    public required IReadOnlyCollection<string> Tags { get; init; }
    public required IReadOnlyCollection<int> GradeLevels { get; init; }
    public required IReadOnlyCollection<string> Subjects { get; init; }
    public required DateTime PublishedAt { get; init; }
    /// <summary>
    /// İçeriğin kapak görseli var mı (paketten seçilen veya öğretmenin yüklediği). Görsel
    /// <c>GET /contents/{ContentId}/cover</c> üzerinden servis edilir. Eski mesajlarda yoktur → false.
    /// </summary>
    public bool HasCover { get; init; }
    /// <summary>Oyun türü (Eğitimsel | Strateji); yalnızca oyunlarda. Eski mesajlarda yoktur → null.</summary>
    public string? GameKind { get; init; }
    /// <summary>MEB tema/ünite adı; yalnızca ders içeriklerinde. Eski mesajlarda yoktur → null.</summary>
    public string? Theme { get; init; }
    /// <summary>Konu; yalnızca ders içeriklerinde. Eski mesajlarda yoktur → null.</summary>
    public string? Topic { get; init; }
    /// <summary>
    /// Yeni bir yayın değil, mevcut yayının tekrar gönderimi (arama dizinini yeniden doldurma).
    /// Bildirim ve analitik gibi yan etkili tüketiciler tekrarları atlar. Eski mesajlarda yoktur → false.
    /// </summary>
    public bool IsReplay { get; init; }
}
