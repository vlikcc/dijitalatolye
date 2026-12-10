using System.Net.Http.Json;
using System.Text.Json.Serialization;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Storage;
using MassTransit;

namespace DijitalAtolye.Storage.API.Guard;

/// <summary>
/// Guard yalnızca temiz dosyayı teslim ettikten sonra scan-callback gönderir; reddedilen veya manuel
/// incelemeye düşen dosyalar için callback yoktur. Bu yüzden durum poll edilip
/// <see cref="GuardScanUpdatedV1"/> yayınlanır.
/// </summary>
public interface IGuardScanStatusSync
{
    void ScheduleSync(Guid contentId, Guid versionId, string guardFileId);
}

public sealed class GuardScanStatusSync : IGuardScanStatusSync
{
    private static readonly HashSet<string> PendingStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "pending_scan",
        "scanning",
        "delivering",
    };

    /// <summary>
    /// En uzun bekleme. 500 MB'a varan paketlerde ClamAV + arşiv taraması dakikalar sürebilir;
    /// Guard'ın Celery görev sınırı 30 dakikadır.
    /// </summary>
    internal static readonly TimeSpan MaxWait = TimeSpan.FromMinutes(30);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<GuardScanStatusSync> _logger;

    /// <summary>Sorgular arası bekleme: 2 sn'den başlar, her denemede ~1.5 kat artar, 15 sn'de sabitlenir.</summary>
    internal static TimeSpan DelayFor(int attempt) =>
        TimeSpan.FromSeconds(Math.Min(15, 2 * Math.Pow(1.5, Math.Min(attempt, 10))));

    public GuardScanStatusSync(IServiceScopeFactory scopeFactory, ILogger<GuardScanStatusSync> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    public void ScheduleSync(Guid contentId, Guid versionId, string guardFileId)
    {
        _ = Task.Run(async () =>
        {
            try
            {
                await PollAndPublishAsync(contentId, versionId, guardFileId, CancellationToken.None);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Guard scan sync başarısız: ContentId={ContentId} GuardFileId={GuardFileId}",
                    contentId, guardFileId);
            }
        });
    }

    private async Task PollAndPublishAsync(
        Guid contentId,
        Guid versionId,
        string guardFileId,
        CancellationToken ct)
    {
        using var scope = _scopeFactory.CreateScope();
        var httpFactory = scope.ServiceProvider.GetRequiredService<IHttpClientFactory>();
        var options = scope.ServiceProvider.GetRequiredService<Microsoft.Extensions.Options.IOptions<GuardOptions>>().Value;
        var publisher = scope.ServiceProvider.GetRequiredService<IPublishEndpoint>();

        using var http = httpFactory.CreateClient(nameof(GuardScanStatusSync));
        http.BaseAddress = new Uri(options.BaseUrl.TrimEnd('/') + "/");

        var started = DateTime.UtcNow;
        string? lastStatus = null;
        for (var attempt = 0; DateTime.UtcNow - started < MaxWait; attempt++)
        {
            await Task.Delay(DelayFor(attempt), ct);

            GuardFileStatusResponse? status;
            try
            {
                status = await http.GetFromJsonAsync<GuardFileStatusResponse>(
                    $"/api/v1/uploads/{guardFileId}/status/", ct);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
            {
                // Guard geçici olarak erişilemez (yeniden başlatma, 502 vb.): vazgeçme, sonraki denemede tekrar sor.
                _logger.LogWarning(ex, "Guard durum sorgusu başarısız, yeniden denenecek: GuardFileId={GuardFileId}", guardFileId);
                continue;
            }
            lastStatus = status?.Status ?? lastStatus;
            if (status is null || string.IsNullOrWhiteSpace(status.Status))
            {
                continue;
            }

            if (PendingStatuses.Contains(status.Status))
            {
                continue;
            }

            if (!GuardSourceContentId.TryDecode(status.SourceContentId, out var decodedContentId, out var decodedVersionId, out _, out _))
            {
                decodedContentId = contentId;
                decodedVersionId = versionId;
            }

            await publisher.Publish(new GuardScanUpdatedV1
            {
                ContentId = decodedContentId,
                VersionId = decodedVersionId,
                GuardFileId = guardFileId,
                Status = status.Status,
                ScannedAtUtc = status.UpdatedAtUtc?.UtcDateTime ?? DateTime.UtcNow,
            }, ct);

            _logger.LogInformation(
                "Guard scan sync yayınlandı: ContentId={ContentId} Status={Status} GuardFileId={GuardFileId}",
                decodedContentId, status.Status, guardFileId);
            return;
        }

        _logger.LogWarning(
            "Guard scan sync zaman aşımı ({Minutes} dk): ContentId={ContentId} GuardFileId={GuardFileId} SonDurum={Status}",
            MaxWait.TotalMinutes, contentId, guardFileId, lastStatus);
    }

    private sealed record GuardFileStatusResponse(
        [property: JsonPropertyName("source_content_id")] string SourceContentId,
        [property: JsonPropertyName("status")] string Status,
        [property: JsonPropertyName("updated_at")] DateTimeOffset? UpdatedAtUtc);
}
