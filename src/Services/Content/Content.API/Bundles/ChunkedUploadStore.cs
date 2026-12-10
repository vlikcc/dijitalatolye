using System.Text.Json;

namespace DijitalAtolye.Content.API.Bundles;

/// <summary>
/// Parçalı paket yüklemesi. Cloudflare (Free/Pro) tek istekte en fazla 100 MB kabul ettiği ve proxy'ler
/// uzun süren tek istekleri kestiği için tarayıcı dosyayı <see cref="ChunkSize"/> büyüklüğünde parçalar
/// hâlinde gönderir. Parçalar oturum klasöründeki tek bir dosyaya kendi konumlarına yazılır; tüm parçalar
/// gelince dosya mevcut doğrulama/yükleme akışına verilir.
/// Durum yerel diskte tutulur (content servisi tek kopya çalışır); yarım kalan oturumları
/// <see cref="ChunkedUploadJanitor"/> temizler.
/// </summary>
public sealed class ChunkedUploadStore
{
    /// <summary>8 MiB: yavaş bağlantıda bile tek parça proxy zaman aşımlarının (60 sn) çok altında kalır.</summary>
    public const int ChunkSize = 8 * 1024 * 1024;

    private const string MetaFile = "meta.json";
    private const string DataFile = "data.bin";
    private const string CompletingMarker = "completing";

    private readonly string _root;

    public ChunkedUploadStore(IConfiguration configuration)
        : this(configuration["Uploads:ChunkDirectory"] ?? Path.Combine(Path.GetTempPath(), "da-chunked-uploads"))
    {
    }

    /// <summary>Belirli bir kök klasörle (testler ve özel yapılandırma için).</summary>
    public ChunkedUploadStore(string root)
    {
        _root = root;
        Directory.CreateDirectory(_root);
    }

    public ChunkedUploadSession Create(Guid userId, string fileName, long size, string? type)
    {
        var chunkCount = (int)((size + ChunkSize - 1) / ChunkSize);
        var session = new ChunkedUploadSession(Guid.NewGuid(), userId, fileName, size, type, ChunkSize, chunkCount, DateTime.UtcNow);
        var dir = SessionDir(session.Id);
        Directory.CreateDirectory(dir);
        File.WriteAllText(Path.Combine(dir, MetaFile), JsonSerializer.Serialize(session));
        using (var data = new FileStream(Path.Combine(dir, DataFile), FileMode.CreateNew, FileAccess.Write))
        {
            data.SetLength(size);
        }
        return session;
    }

    /// <summary>Oturumu okur; yoksa veya başka kullanıcıya aitse <c>null</c>.</summary>
    public ChunkedUploadSession? Find(Guid uploadId, Guid userId)
    {
        var meta = Path.Combine(SessionDir(uploadId), MetaFile);
        if (!File.Exists(meta))
            return null;
        var session = JsonSerializer.Deserialize<ChunkedUploadSession>(File.ReadAllText(meta));
        return session is not null && session.UserId == userId ? session : null;
    }

    /// <summary>Parçanın beklenen uzunluğu: son parça hariç hepsi <see cref="ChunkSize"/>.</summary>
    public static long ExpectedLength(ChunkedUploadSession session, int index) =>
        index == session.ChunkCount - 1 ? session.Size - (long)index * session.ChunkSize : session.ChunkSize;

    /// <summary>
    /// Parçayı dosyadaki yerine yazar. Aynı parça yeniden gönderilebilir (üzerine yazılır), böylece istemci
    /// kopan isteği güvenle tekrarlar. Uzunluk beklenenden farklıysa <see cref="ChunkedUploadException"/>.
    /// </summary>
    public async Task WriteChunkAsync(ChunkedUploadSession session, int index, Stream body, CancellationToken ct)
    {
        if (index < 0 || index >= session.ChunkCount)
            throw new ChunkedUploadException($"Geçersiz parça numarası: {index}.");

        var expected = ExpectedLength(session, index);
        var dir = SessionDir(session.Id);
        var marker = Path.Combine(dir, $"{index}.ok");
        File.Delete(marker);

        await using (var data = new FileStream(Path.Combine(dir, DataFile), FileMode.Open, FileAccess.Write, FileShare.ReadWrite, 81920, useAsync: true))
        {
            data.Position = (long)index * session.ChunkSize;
            var buffer = new byte[81920];
            long written = 0;
            int read;
            while ((read = await body.ReadAsync(buffer, ct)) > 0)
            {
                written += read;
                if (written > expected)
                    throw new ChunkedUploadException($"Parça {index} beklenenden büyük ({expected} bayt).");
                await data.WriteAsync(buffer.AsMemory(0, read), ct);
            }
            if (written != expected)
                throw new ChunkedUploadException($"Parça {index} eksik geldi: {written}/{expected} bayt.");
        }

        await File.WriteAllTextAsync(marker, string.Empty, ct);
    }

    public IReadOnlyList<int> MissingChunks(ChunkedUploadSession session)
    {
        var dir = SessionDir(session.Id);
        return Enumerable.Range(0, session.ChunkCount)
            .Where(i => !File.Exists(Path.Combine(dir, $"{i}.ok")))
            .ToList();
    }

    /// <summary>
    /// Tamamlamayı başlatır: aynı oturum iki kez tamamlanamaz. Tüm parçalar geldiyse birleşik dosyayı
    /// salt okunur açar; çağıran işi bitince <see cref="Delete"/> ile oturumu siler.
    /// </summary>
    public FileStream BeginComplete(ChunkedUploadSession session)
    {
        var missing = MissingChunks(session);
        if (missing.Count > 0)
            throw new ChunkedUploadException($"{missing.Count} parça eksik (ilki: {missing[0]}).");

        var dir = SessionDir(session.Id);
        try
        {
            File.Open(Path.Combine(dir, CompletingMarker), FileMode.CreateNew).Dispose();
        }
        catch (IOException)
        {
            throw new ChunkedUploadException("Bu yükleme zaten tamamlanıyor.", conflict: true);
        }
        return new FileStream(Path.Combine(dir, DataFile), FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true);
    }

    public void Delete(Guid uploadId)
    {
        var dir = SessionDir(uploadId);
        if (Directory.Exists(dir))
            Directory.Delete(dir, recursive: true);
    }

    /// <summary>Belirtilen süreden eski oturumları siler; silinen oturum sayısını döner.</summary>
    public int DeleteOlderThan(TimeSpan age)
    {
        var cutoff = DateTime.UtcNow - age;
        var removed = 0;
        foreach (var dir in Directory.EnumerateDirectories(_root))
        {
            if (Directory.GetCreationTimeUtc(dir) >= cutoff)
                continue;
            try
            {
                Directory.Delete(dir, recursive: true);
                removed++;
            }
            catch (IOException)
            {
                // Tam o anda kullanılan oturum; bir sonraki turda silinir.
            }
        }
        return removed;
    }

    private string SessionDir(Guid uploadId) => Path.Combine(_root, uploadId.ToString("N"));
}

public sealed record ChunkedUploadSession(
    Guid Id,
    Guid UserId,
    string FileName,
    long Size,
    string? Type,
    int ChunkSize,
    int ChunkCount,
    DateTime CreatedAtUtc);

public sealed class ChunkedUploadException(string message, bool conflict = false) : Exception(message)
{
    public bool Conflict { get; } = conflict;
}

/// <summary>Yarım kalan (terk edilmiş) parçalı yükleme oturumlarını periyodik olarak siler.</summary>
public sealed class ChunkedUploadJanitor(ChunkedUploadStore store, ILogger<ChunkedUploadJanitor> logger) : BackgroundService
{
    internal static readonly TimeSpan MaxAge = TimeSpan.FromHours(6);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(30));
        do
        {
            try
            {
                var removed = store.DeleteOlderThan(MaxAge);
                if (removed > 0)
                    logger.LogInformation("Yarım kalan {Count} parçalı yükleme oturumu silindi.", removed);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Parçalı yükleme temizliği başarısız.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
