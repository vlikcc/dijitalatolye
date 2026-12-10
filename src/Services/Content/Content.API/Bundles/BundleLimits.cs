using Minio;
using Minio.DataModel.Args;

namespace DijitalAtolye.Content.API.Bundles;

/// <summary>
/// İçerik paketi boyut sınırları. ZIP paketleri 500 MB'a kadar olabilir; tek HTML dosyası 50 MB'ta kalır
/// (tamamı metin olarak okunup örneklendiği için).
/// Bu değerler proxy katmanlarıyla eşleşmelidir: Gateway/Content/Storage Kestrel, web nginx, Caddy,
/// Guard (GUARD_MAX_UPLOAD_BYTES) ve ClamAV (StreamMaxLength).
/// </summary>
public static class BundleLimits
{
    public const long MaxZipBytes = 500L * 1024 * 1024;
    public const long MaxHtmlBytes = 50L * 1024 * 1024;

    /// <summary>Multipart başlıkları ve form alanları için pay bırakılmış istek gövdesi sınırı.</summary>
    public const long MaxRequestBytes = MaxZipBytes + 16L * 1024 * 1024;

    public static long MaxBytesFor(string fileNameOrExtension)
    {
        var ext = fileNameOrExtension.StartsWith('.') ? fileNameOrExtension : Path.GetExtension(fileNameOrExtension);
        return string.Equals(ext, ".zip", StringComparison.OrdinalIgnoreCase) ? MaxZipBytes : MaxHtmlBytes;
    }

    public static string TooLargeMessage(string fileNameOrExtension) =>
        $"Dosya {MaxBytesFor(fileNameOrExtension) / 1024 / 1024} MB sınırını aşıyor.";
}

/// <summary>
/// Büyük paketleri belleğe almadan işlemek için kapatılınca silinen geçici dosyalar.
/// </summary>
public static class TempBundleFile
{
    public static FileStream Create() => new(
        Path.Combine(Path.GetTempPath(), $"da-bundle-{Guid.NewGuid():N}.tmp"),
        FileMode.CreateNew,
        FileAccess.ReadWrite,
        FileShare.None,
        bufferSize: 81920,
        FileOptions.DeleteOnClose | FileOptions.Asynchronous);

    /// <summary>Akışı geçici dosyaya kopyalar ve başa sarılmış dosyayı döndürür.</summary>
    public static async Task<FileStream> CopyFromAsync(Stream source, CancellationToken ct)
    {
        var file = Create();
        try
        {
            await source.CopyToAsync(file, ct);
            file.Position = 0;
            return file;
        }
        catch
        {
            await file.DisposeAsync();
            throw;
        }
    }

    /// <summary>MinIO nesnesini geçici dosyaya indirir ve başa sarılmış dosyayı döndürür.</summary>
    public static async Task<FileStream> DownloadAsync(IMinioClient minio, string bucket, string key, CancellationToken ct)
    {
        var file = Create();
        try
        {
            await minio.GetObjectAsync(new GetObjectArgs()
                .WithBucket(bucket)
                .WithObject(key)
                .WithCallbackStream(async (stream, token) => await stream.CopyToAsync(file, token)), ct);
            file.Position = 0;
            return file;
        }
        catch
        {
            await file.DisposeAsync();
            throw;
        }
    }
}
