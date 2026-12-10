namespace DijitalAtolye.Content.API.Bundles;

/// <summary>
/// İçerik paketinden kapak görselini seçer. Öğretmen kapağı ayrıca yüklemez; ZIP içindeki
/// <c>kapak.png</c> (veya kapak/cover/thumbnail adlı .png/.jpg/.webp) kullanılır, yoksa
/// klasör derinliği en az olan ilk görsel alınır. Kural, frontend prototipindeki
/// <c>extractZipCover</c> ile aynıdır.
/// </summary>
public static class CoverPicker
{
    /// <summary>Kapak olarak kabul edilen en büyük dosya (5 MB).</summary>
    public const long MaxCoverBytes = 5 * 1024 * 1024;

    private static readonly HashSet<string> ImageExtensions = new(StringComparer.OrdinalIgnoreCase) { ".png", ".jpg", ".jpeg", ".webp" };
    private static readonly HashSet<string> PreferredNames = new(StringComparer.OrdinalIgnoreCase) { "kapak", "cover", "thumbnail", "thumb" };

    /// <param name="entries">ZIP içindeki dosyaların göreli yolu ve açılmış boyutu.</param>
    /// <returns>Seçilen dosyanın göreli yolu (ileri eğik çizgili) veya uygun görsel yoksa <c>null</c>.</returns>
    public static string? Pick(IEnumerable<(string RelativePath, long Length)> entries)
    {
        return entries
            .Select(e => (Path: e.RelativePath.Replace('\\', '/').TrimStart('/'), e.Length))
            .Where(e => IsCandidate(e.Path, e.Length))
            .OrderBy(e => PreferredNames.Contains(System.IO.Path.GetFileNameWithoutExtension(e.Path)) ? 0 : 1)
            .ThenBy(e => e.Path.Count(c => c == '/'))
            .ThenBy(e => e.Path, StringComparer.Ordinal)
            .Select(e => e.Path)
            .FirstOrDefault();
    }

    private static bool IsCandidate(string path, long length)
    {
        if (length <= 0 || length > MaxCoverBytes)
            return false;
        if (path.Contains("..", StringComparison.Ordinal))
            return false;
        if (path.StartsWith("__MACOSX/", StringComparison.Ordinal))
            return false;
        var name = System.IO.Path.GetFileName(path);
        if (string.IsNullOrEmpty(name) || name.StartsWith('.'))
            return false;
        return ImageExtensions.Contains(System.IO.Path.GetExtension(name));
    }
}
