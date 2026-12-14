using System.Collections.Concurrent;
using System.IO.Compression;
using DijitalAtolye.Content.API.Domain;
using Minio;
using Minio.DataModel.Args;
using Minio.Exceptions;

namespace DijitalAtolye.Content.API.Bundles;

/// <summary>
/// Yayına alınmamış sürümün kapağı. Yayın kapağı paket yayına açılırken seçilir; o zamana kadar
/// öğretmen ve editör kapağı göremiyordu. Bu servis sürümün ZIP'inden aynı kuralla
/// (<see cref="CoverPicker"/>) kapağı seçip içerik kovasına <c>draft-covers/{sürüm}</c> olarak bir kez yazar.
/// Kapak yoksa boş nesne yazılır; böylece paket her istekte yeniden indirilmez.
/// </summary>
public sealed class DraftCoverService
{
    public const string Prefix = "draft-covers";

    private static readonly Dictionary<string, string> ImageTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".webp"] = "image/webp",
    };

    /// <summary>Aynı sürüm için eşzamanlı istekler paketi tek kez indirir.</summary>
    private static readonly ConcurrentDictionary<Guid, Lazy<Task<bool>>> InFlight = new();

    /// <summary>Büyük paketler aynı anda en fazla iki tane indirilir (ilk açılışta 50 kart birden gelebilir).</summary>
    private static readonly SemaphoreSlim ExtractGate = new(2);

    private readonly IMinioClient _minio;
    private readonly ILogger<DraftCoverService> _logger;

    public DraftCoverService(IMinioClient minio, ILogger<DraftCoverService> logger)
    {
        _minio = minio;
        _logger = logger;
    }

    public static string KeyFor(Guid versionId) => $"{Prefix}/{versionId:N}";

    /// <summary>Sürümün kapağı hazırsa (gerekirse paketten çıkarıp) <c>true</c>; pakette uygun görsel yoksa <c>false</c>.</summary>
    public async Task<bool> EnsureAsync(ContentVersion version, CancellationToken ct)
    {
        var size = await StatSizeAsync(version.StorageBucket, KeyFor(version.Id), ct);
        if (size is not null)
            return size > 0;

        var lazy = InFlight.GetOrAdd(version.Id, _ => new Lazy<Task<bool>>(() => ExtractOnceAsync(version)));
        return await lazy.Value.WaitAsync(ct);
    }

    private async Task<bool> ExtractOnceAsync(ContentVersion version)
    {
        try
        {
            return await ExtractAsync(version);
        }
        finally
        {
            InFlight.TryRemove(version.Id, out _);
        }
    }

    /// <summary>Sürümün kapak nesnesini siler (içerik silinirken). Nesne yoksa sessizce geçer.</summary>
    public async Task RemoveAsync(ContentVersion version, CancellationToken ct)
    {
        try
        {
            await _minio.RemoveObjectAsync(new RemoveObjectArgs()
                .WithBucket(version.StorageBucket)
                .WithObject(KeyFor(version.Id)), ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Taslak kapak silinemedi: {Bucket}/{Key}", version.StorageBucket, KeyFor(version.Id));
        }
    }

    /// <summary>
    /// ZIP akışından kapak görselini okur. Seçim kuralı yayındaki ile aynıdır; görsel yoksa veya paket
    /// ZIP değilse <c>null</c>.
    /// </summary>
    public static async Task<DraftCover?> ReadCoverAsync(Stream zipStream, CancellationToken ct)
    {
        using var zip = new ZipArchive(zipStream, ZipArchiveMode.Read, leaveOpen: true);
        var entries = zip.Entries
            .Where(e => !string.IsNullOrEmpty(e.Name))
            .ToList();
        var picked = CoverPicker.Pick(entries.Select(e => (e.FullName, e.Length)));
        if (picked is null)
            return null;
        var entry = entries.First(e => e.FullName.Replace('\\', '/').TrimStart('/') == picked);
        if (!ImageTypes.TryGetValue(Path.GetExtension(picked), out var contentType))
            return null;

        await using var source = entry.Open();
        using var ms = new MemoryStream();
        // CoverPicker 5 MB'ı aşan girdiyi zaten elerdi; ZIP başlığındaki boyut yalan söylese de sınırı aşma.
        var buffer = new byte[81920];
        int read;
        while ((read = await source.ReadAsync(buffer, ct)) > 0)
        {
            if (ms.Length + read > CoverPicker.MaxCoverBytes)
                return null;
            ms.Write(buffer, 0, read);
        }
        return ms.Length == 0 ? null : new DraftCover(ms.ToArray(), contentType);
    }

    private async Task<bool> ExtractAsync(ContentVersion version)
    {
        // İstek iptal edilse de çıkarma tamamlansın; sonuç diğer bekleyenlere ve sonraki isteklere yarar.
        using var cts = new CancellationTokenSource(TimeSpan.FromMinutes(5));
        var ct = cts.Token;
        await ExtractGate.WaitAsync(ct);
        try
        {
            var key = KeyFor(version.Id);
            var size = await StatSizeAsync(version.StorageBucket, key, ct);
            if (size is not null)
                return size > 0;

            DraftCover? cover = null;
            if (Path.GetExtension(version.StorageKey).Equals(".zip", StringComparison.OrdinalIgnoreCase))
            {
                await using var bundle = await TempBundleFile.DownloadAsync(_minio, version.StorageBucket, version.StorageKey, ct);
                try
                {
                    cover = await ReadCoverAsync(bundle, ct);
                }
                catch (InvalidDataException ex)
                {
                    _logger.LogWarning(ex, "Taslak kapak için paket açılamadı: {Bucket}/{Key}", version.StorageBucket, version.StorageKey);
                }
            }

            var data = cover?.Data ?? [];
            using var stream = new MemoryStream(data, writable: false);
            await _minio.PutObjectAsync(new PutObjectArgs()
                .WithBucket(version.StorageBucket)
                .WithObject(key)
                .WithStreamData(stream)
                .WithObjectSize(data.Length)
                .WithContentType(cover?.ContentType ?? "application/octet-stream"), ct);
            return cover is not null;
        }
        finally
        {
            ExtractGate.Release();
        }
    }

    private async Task<long?> StatSizeAsync(string bucket, string key, CancellationToken ct)
    {
        try
        {
            var stat = await _minio.StatObjectAsync(new StatObjectArgs().WithBucket(bucket).WithObject(key), ct);
            return stat.Size;
        }
        catch (ObjectNotFoundException)
        {
            return null;
        }
    }
}

public sealed record DraftCover(byte[] Data, string ContentType);
