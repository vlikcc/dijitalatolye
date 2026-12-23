using System.IO.Compression;
using Minio;
using Minio.DataModel.Args;

namespace DijitalAtolye.Content.API.Bundles;

/// <summary>
/// Approved içeriği `published` bucket'ına açar. ZIP ise tüm dosyaları tek tek yükler;
/// tek HTML ise olduğu gibi `index.html` olarak kopyalar. Browser iframe asset'leri
/// göreceli yollarla yükleyebilsin diye bucket public-read olarak ayarlanır.
/// </summary>
public sealed class BundleExtractor
{
    private static readonly Dictionary<string, string> ContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".html"] = "text/html; charset=utf-8",
        [".htm"] = "text/html; charset=utf-8",
        [".css"] = "text/css; charset=utf-8",
        [".js"] = "application/javascript; charset=utf-8",
        [".mjs"] = "application/javascript; charset=utf-8",
        [".map"] = "application/json",
        [".json"] = "application/json",
        [".xml"] = "application/xml",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".gif"] = "image/gif",
        [".svg"] = "image/svg+xml",
        [".webp"] = "image/webp",
        [".ico"] = "image/x-icon",
        [".mp3"] = "audio/mpeg",
        [".mp4"] = "video/mp4",
        [".webm"] = "video/webm",
        [".ogg"] = "audio/ogg",
        [".wav"] = "audio/wav",
        [".woff"] = "font/woff",
        [".woff2"] = "font/woff2",
        [".ttf"] = "font/ttf",
        [".eot"] = "application/vnd.ms-fontobject",
        [".txt"] = "text/plain; charset=utf-8",
        [".md"] = "text/markdown; charset=utf-8",
    };

    /// <summary>Bu boyutun üstündeki ZIP girdileri yüklenmeden önce bellek yerine geçici dosyada tutulur.</summary>
    private const long InMemoryEntryLimit = 16L * 1024 * 1024;

    /// <summary>MinIO SDK'nın parçalı yüklemeye geçtiği boyut.</summary>
    private const long MultipartThreshold = 5L * 1024 * 1024;

    private readonly IMinioClient _minio;
    private readonly ILogger<BundleExtractor> _logger;

    public BundleExtractor(IMinioClient minio, ILogger<BundleExtractor> logger)
    {
        _minio = minio;
        _logger = logger;
    }

    public async Task<ExtractResult> ExtractToPublishedAsync(
        string sourceBucket,
        string sourceKey,
        string manifestEntry,
        string publishedBucket,
        string publishedPrefix,
        CancellationToken ct)
    {
        await EnsurePublicBucketAsync(publishedBucket, ct);

        // 500 MB'a varan paketler belleğe alınmaz; geçici dosyaya indirilip oradan açılır.
        await using var bundle = await TempBundleFile.DownloadAsync(_minio, sourceBucket, sourceKey, ct);

        var ext = Path.GetExtension(sourceKey).ToLowerInvariant();
        if (ext is ".html" or ".htm")
        {
            // Tek dosya: doğrudan index.html olarak yerleştir.
            var key = $"{publishedPrefix}/index.html";
            await UploadAsync(publishedBucket, key, bundle, bundle.Length, GetContentType(".html"), ct);
            return new ExtractResult(key, 1, CoverKey: null);
        }
        if (ext != ".zip")
        {
            throw new InvalidOperationException($"Desteklenmeyen bundle uzantısı: {ext}");
        }

        using var zip = new ZipArchive(bundle, ZipArchiveMode.Read, leaveOpen: true);
        var fileCount = 0;
        var entryNorm = manifestEntry.Replace('\\', '/').TrimStart('/');
        var uploaded = new List<(string RelativePath, long Length)>();
        foreach (var entry in zip.Entries)
        {
            if (string.IsNullOrEmpty(entry.Name))
                continue; // klasör girdileri atla
            var rel = entry.FullName.Replace('\\', '/').TrimStart('/');
            if (rel.Contains("..", StringComparison.Ordinal))
                continue; // zip-slip koruması (validator zaten reddetti ama yine de)

            // Küçük dosyalar bellekte, büyük medya (video vb.) geçici dosyada tamponlanır:
            // MinIO yüklemesi uzunluğu bilinen, aranabilir bir akış ister.
            await using var entryStream = entry.Open();
            await using Stream buf = entry.Length > InMemoryEntryLimit
                ? await TempBundleFile.CopyFromAsync(entryStream, ct)
                : await CopyToMemoryAsync(entryStream, ct);

            var key = $"{publishedPrefix}/{rel}";
            var ct2 = GetContentType(Path.GetExtension(rel));
            await UploadAsync(publishedBucket, key, buf, buf.Length, ct2, ct);
            uploaded.Add((rel, buf.Length));
            fileCount++;
        }

        var entryKey = $"{publishedPrefix}/{entryNorm}";
        // Kapak paketle birlikte yayına açılan dosyalardan seçilir (ayrı yükleme yok).
        var cover = CoverPicker.Pick(uploaded);
        return new ExtractResult(entryKey, fileCount, cover is null ? null : $"{publishedPrefix}/{cover}");
    }

    /// <summary>Tek dosyayı public-read bucket'a yazar (AI Stüdyo önizlemeleri: studio-preview/{oturum}/{tur}/index.html).</summary>
    public async Task PublishFileAsync(string publishedBucket, string key, byte[] data, CancellationToken ct)
    {
        await EnsurePublicBucketAsync(publishedBucket, ct);
        await UploadAsync(publishedBucket, key, data, GetContentType(Path.GetExtension(key)), ct);
    }

    private async Task UploadAsync(string bucket, string key, byte[] data, string contentType, CancellationToken ct)
    {
        using var stream = new MemoryStream(data);
        await UploadAsync(bucket, key, stream, data.Length, contentType, ct);
    }

    private async Task UploadAsync(string bucket, string key, Stream data, long length, string contentType, CancellationToken ct)
    {
        await _minio.PutObjectAsync(new PutObjectArgs()
            .WithBucket(bucket)
            .WithObject(key)
            .WithStreamData(data)
            .WithObjectSize(length)
            .WithContentType(ContentTypeForUpload(contentType, length)), ct);
    }

    /// <summary>
    /// MinIO SDK 5 MB ve üstünü parçalı yükler; parçalı yüklemeyi başlatan istekte <c>charset</c> parametresi
    /// imzayı bozar (SignatureDoesNotMatch) ve paketin tamamı yayına açılamaz. Bu boyutta parametre atılır;
    /// tarayıcı kodlamayı sayfanın <c>meta charset</c> bilgisinden alır.
    /// </summary>
    public static string ContentTypeForUpload(string contentType, long length) =>
        length < MultipartThreshold ? contentType : contentType.Split(';', 2)[0].TrimEnd();

    private static async Task<MemoryStream> CopyToMemoryAsync(Stream source, CancellationToken ct)
    {
        var ms = new MemoryStream();
        await source.CopyToAsync(ms, ct);
        ms.Position = 0;
        return ms;
    }

    private async Task EnsurePublicBucketAsync(string bucket, CancellationToken ct)
    {
        var exists = await _minio.BucketExistsAsync(new BucketExistsArgs().WithBucket(bucket), ct);
        if (!exists)
        {
            await _minio.MakeBucketAsync(new MakeBucketArgs().WithBucket(bucket), ct);
        }
        // Idempotent set — her seferinde aynı policy'yi kuruyor (public read GetObject).
        var policy = "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Principal\":{\"AWS\":[\"*\"]},\"Action\":[\"s3:GetObject\"],\"Resource\":[\"arn:aws:s3:::" + bucket + "/*\"]}]}";
        try
        {
            await _minio.SetPolicyAsync(new SetPolicyArgs().WithBucket(bucket).WithPolicy(policy), ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Bucket policy set başarısız: {Bucket}", bucket);
        }
    }

    private static string GetContentType(string ext) =>
        ContentTypes.TryGetValue(ext, out var v) ? v : "application/octet-stream";
}

/// <param name="CoverKey">Paketten seçilen kapak görselinin yayın kovasındaki anahtarı; uygun görsel yoksa <c>null</c>.</param>
public sealed record ExtractResult(string EntryKey, int FileCount, string? CoverKey);
