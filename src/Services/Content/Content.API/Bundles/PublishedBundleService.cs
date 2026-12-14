using Minio;
using Minio.DataModel.Args;

namespace DijitalAtolye.Content.API.Bundles;

/// <summary>
/// İçeriğin public-read yayın kovasındaki kopyasını yönetir: yayına alırken paketi açar,
/// yayından kaldırırken içeriğin tüm yayın dosyalarını siler (oynatma bağlantısı da çalışmaz olur).
/// </summary>
public sealed class PublishedBundleService
{
    private readonly BundleExtractor _extractor;
    private readonly IMinioClient _minio;
    private readonly IConfiguration _config;
    private readonly ILogger<PublishedBundleService> _logger;

    public PublishedBundleService(BundleExtractor extractor, IMinioClient minio, IConfiguration config, ILogger<PublishedBundleService> logger)
    {
        _extractor = extractor;
        _minio = minio;
        _config = config;
        _logger = logger;
    }

    public string PublishedBucket => _config["Minio:BucketPublished"] ?? "dijitalatolye-content-published";

    /// <summary>İçeriğin yayın dosyalarının ortak öneki: <c>{contentId:N}/</c>.</summary>
    public static string PrefixOf(Guid contentId) => $"{contentId:N}/";

    /// <summary>
    /// Güncel sürümü yayın kovasına açar ve içeriğin yayın/kapak alanlarını günceller. <c>Versions</c> yüklenmiş olmalı.
    /// Başarısızlık yayını engellemez (oynatma uç noktası orijinal pakete düşer).
    /// </summary>
    public async Task ExtractAsync(Domain.Content content, CancellationToken ct)
    {
        if (content.CurrentVersionId is null)
            return;
        var version = content.Versions.FirstOrDefault(v => v.Id == content.CurrentVersionId);
        if (version is null)
            return;

        var publishedBucket = PublishedBucket;
        var publishedPrefix = $"{content.Id:N}/{version.Id:N}";

        try
        {
            var result = await _extractor.ExtractToPublishedAsync(
                version.StorageBucket,
                version.StorageKey,
                version.ManifestEntry,
                publishedBucket,
                publishedPrefix,
                ct);

            content.PublishedBucket = publishedBucket;
            content.PublishedKey = result.EntryKey;
            // Kapak paketin içinden gelir. Öğretmenin ayrıca yüklediği bir kapak (başka kova) korunur;
            // paketten seçilmiş eski kapak ise yeni sürümün kapağıyla güncellenir.
            if (result.CoverKey is not null
                && (string.IsNullOrWhiteSpace(content.CoverImageKey) || content.CoverImageBucket == publishedBucket))
            {
                content.CoverImageBucket = publishedBucket;
                content.CoverImageKey = result.CoverKey;
            }
            _logger.LogInformation("Bundle yayına extract edildi: {Files} dosya, entry={Entry}", result.FileCount, result.EntryKey);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Yayın extract başarısız: {Bucket}/{Prefix}", publishedBucket, publishedPrefix);
        }
    }

    /// <summary>
    /// İçeriğin yayın kovasındaki tüm dosyalarını siler ve yayın alanlarını temizler. Paketten seçilmiş
    /// kapak da silindiği için kapak alanları boşaltılır; öğretmenin ayrı yüklediği kapak (başka kova) korunur.
    /// Orijinal paket (sürümler) dokunulmadan kalır, yeniden yayında tekrar açılır.
    /// </summary>
    /// <returns>Silinen nesne sayısı.</returns>
    public async Task<int> RemoveAsync(Domain.Content content, CancellationToken ct)
    {
        var bucket = PublishedBucket;
        var count = await RemovePrefixAsync(bucket, PrefixOf(content.Id), ct);

        if (content.PublishedBucket == bucket)
        {
            content.PublishedBucket = null;
            content.PublishedKey = null;
        }
        if (content.CoverImageBucket == bucket)
        {
            content.CoverImageBucket = null;
            content.CoverImageKey = null;
        }
        _logger.LogInformation("İçerik {ContentId} yayın dosyaları silindi: {Count} nesne", content.Id, count);
        return count;
    }

    /// <summary>Editör önizlemesi için açılmış geçici kopyaları (<c>preview/{içerik}/…</c>) siler.</summary>
    /// <returns>Silinen nesne sayısı.</returns>
    public Task<int> RemovePreviewsAsync(Guid contentId, CancellationToken ct) =>
        RemovePrefixAsync(PublishedBucket, $"preview/{contentId:N}/", ct);

    private async Task<int> RemovePrefixAsync(string bucket, string prefix, CancellationToken ct)
    {
        var keys = new List<string>();
        await foreach (var item in _minio.ListObjectsEnumAsync(new ListObjectsArgs()
            .WithBucket(bucket)
            .WithPrefix(prefix)
            .WithRecursive(true), ct))
        {
            if (!item.IsDir)
                keys.Add(item.Key);
        }

        // S3 toplu silme isteği en fazla 1000 anahtar alır.
        foreach (var chunk in keys.Chunk(1000))
        {
            var errors = await _minio.RemoveObjectsAsync(new RemoveObjectsArgs()
                .WithBucket(bucket)
                .WithObjects(chunk.ToList()), ct);
            foreach (var e in errors)
                _logger.LogWarning("Yayın dosyası silinemedi: {Bucket}/{Key}: {Message}", bucket, e.Key, e.Message);
        }
        return keys.Count;
    }
}
