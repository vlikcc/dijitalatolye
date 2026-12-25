using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using AngleSharp.Dom;
using AngleSharp.Html.Parser;
using DijitalAtolye.AIModeration.API.StaticAnalysis;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;

namespace DijitalAtolye.AIModeration.API.Pipeline;

/// <param name="EntryPath">Giriş sayfasının paketteki yolu.</param>
/// <param name="Css">Paketteki tüm stil dosyaları (art arda).</param>
/// <param name="Files">Paketteki dosya yolları; tek HTML yüklemede boş.</param>
public sealed record BundleContents(
    string EntryPath,
    string EntryHtml,
    IReadOnlyDictionary<string, string> JsFiles,
    string Css,
    IReadOnlySet<string> Files);

/// <summary>Paketten LLM'e gidecek bölümleri seçer: ekrandaki metinler ve oyunun kendi kodundan kesitler.</summary>
public static partial class ModerationPromptBuilder
{
    private const int MaxVisibleTextChars = 6_000;
    private const int MaxJsFiles = 2;
    private const int MaxJsChars = 2_000;

    /// <summary>Bu boyutu aşan JS dosyası elle yazılmış kod değil, gömülü model/kütüphane paketidir.</summary>
    private const int LibraryJsLength = 1_000_000;

    public static BundleContents ReadBundle(Stream bundle, string entryName)
    {
        // Tek HTML upload fallback: ZIP imzası ("PK\x03\x04") yoksa içeriği doğrudan HTML kabul et.
        Span<byte> signature = stackalloc byte[4];
        bundle.Position = 0;
        var read = bundle.ReadAtLeast(signature, signature.Length, throwOnEndOfStream: false);
        bundle.Position = 0;
        if (read < 4 || !(signature[0] == 0x50 && signature[1] == 0x4B && signature[2] == 0x03 && signature[3] == 0x04))
        {
            using var reader = new StreamReader(bundle, Encoding.UTF8, detectEncodingFromByteOrderMarks: false, leaveOpen: true);
            return new BundleContents("index.html", reader.ReadToEnd(), new Dictionary<string, string>(), string.Empty, new HashSet<string>());
        }

        using var zip = new ZipArchive(bundle, ZipArchiveMode.Read, leaveOpen: true);
        var entry = zip.GetEntry(entryName)
            ?? zip.Entries.FirstOrDefault(e => !IsMacMetadata(e.FullName) && e.FullName.EndsWith(entryName, StringComparison.OrdinalIgnoreCase));

        // Üst veri klasöründeki .js dosyaları da döner: yayına açıldıkları için güvenlik taramasından geçmelidir.
        var jsFiles = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var css = new StringBuilder();
        foreach (var e in zip.Entries)
        {
            if (e.FullName.EndsWith(".js", StringComparison.OrdinalIgnoreCase))
                jsFiles[e.FullName] = ReadText(e);
            else if (e.FullName.EndsWith(".css", StringComparison.OrdinalIgnoreCase) && !IsMacMetadata(e.FullName))
                css.AppendLine(ReadText(e));
        }
        return new BundleContents(
            entry?.FullName.Replace('\\', '/') ?? entryName,
            entry is null ? string.Empty : ReadText(entry),
            jsFiles,
            css.ToString(),
            zip.Entries.Select(e => e.FullName.Replace('\\', '/')).ToHashSet(StringComparer.Ordinal));
    }

    public static string BuildUserPrompt(ContentSubmittedV1 s, StaticAnalysisReport sr, string entryHtml, IReadOnlyDictionary<string, string> jsFiles)
    {
        var sb = new StringBuilder();
        sb.Append("İçerik başlık: ").AppendLine(s.Title);
        if (!string.IsNullOrWhiteSpace(s.Description))
            sb.Append("Açıklama: ").AppendLine(s.Description);
        if (s.ContentType is "Game" or "EBook")
        {
            sb.Append("Kademeler: ").AppendLine(StageNames(s.GradeLevels));
            if (!string.IsNullOrWhiteSpace(s.GameKind))
                sb.Append("Oyun türü: ").AppendLine(s.GameKind);
        }
        else
        {
            sb.Append("Sınıf seviyeleri: ").AppendLine(s.GradeLevels.Count > 0 ? string.Join(", ", s.GradeLevels.Select(g => g == 0 ? "okul öncesi" : $"{g}")) : "?");
            sb.Append("Dersler: ").AppendLine(s.Subjects.Count > 0 ? string.Join(", ", s.Subjects) : "?");
            sb.Append("Hedeflenen kazanımlar: ").AppendLine(string.Join(", ", s.OutcomeCodes));
        }
        sb.AppendLine();
        sb.AppendLine("Statik analiz raporu:");
        sb.Append("- Kritik bulgular: ").AppendLine(string.Join(" | ", sr.CriticalIssues));
        sb.Append("- Uyarılar: ").AppendLine(string.Join(" | ", sr.Warnings));
        sb.Append("- Dış kaynaklar: ").AppendLine(string.Join(" | ", sr.ExternalUrls));
        sb.AppendLine();
        sb.AppendLine("Giriş sayfasındaki metinler (gizli pencereler dahil):");
        sb.AppendLine(Truncate(VisibleText(entryHtml), MaxVisibleTextChars));
        sb.AppendLine();

        var samples = jsFiles.Where(js => !IsMacMetadata(js.Key)).OrderBy(js => IsLibrary(js.Key, js.Value)).Take(MaxJsFiles).ToList();
        if (samples.Count > 0)
        {
            sb.AppendLine($"Koddan kesitler ({jsFiles.Count} JS dosyasından {samples.Count} tanesi, her birinin ilk {MaxJsChars} karakteri):");
            foreach (var (path, code) in samples)
            {
                sb.AppendLine($"--- {path} ---");
                sb.AppendLine(Truncate(code, MaxJsChars));
            }
        }
        return sb.ToString();
    }

    /// <summary>Sayfadaki metinler; çizim, stil ve kod atılır, görsel açıklamaları (alt/title/aria-label) eklenir.</summary>
    public static string VisibleText(string html)
    {
        var doc = new HtmlParser().ParseDocument(html);
        foreach (var e in doc.QuerySelectorAll("script, style, svg, noscript").ToList())
            e.Remove();

        var parts = new List<string>();
        if (!string.IsNullOrWhiteSpace(doc.Title))
            parts.Add($"Başlık: {doc.Title}");
        Collect(doc.Body, parts);
        return string.Join('\n', parts.Select(p => Whitespace().Replace(p, " ").Trim()).Where(p => p.Length > 0).Distinct());
    }

    private static void Collect(INode? node, List<string> parts)
    {
        if (node is null)
            return;
        if (node is IText text)
        {
            parts.Add(text.Data);
            return;
        }
        if (node is IElement element)
        {
            foreach (var name in (string[])["alt", "title", "aria-label"])
            {
                if (element.GetAttribute(name) is { Length: > 0 } value)
                    parts.Add(value);
            }
        }
        foreach (var child in node.ChildNodes)
            Collect(child, parts);
    }

    /// <summary>macOS'un ZIP'e eklediği üst veri dosyaları (<c>__MACOSX/…/._oyun.js</c>) içerik değildir.</summary>
    internal static bool IsMacMetadata(string path) =>
        path.StartsWith("__MACOSX/", StringComparison.OrdinalIgnoreCase)
        || path[(path.LastIndexOf('/') + 1)..].StartsWith("._", StringComparison.Ordinal);

    private static bool IsLibrary(string path, string code) =>
        code.Length > LibraryJsLength || LibraryPath().IsMatch(path);

    private static string StageNames(IReadOnlyCollection<int> grades)
    {
        var names = grades.Order().Select(g => g switch
        {
            0 => "Okul Öncesi",
            <= 4 => "İlkokul",
            <= 8 => "Ortaokul",
            _ => "Lise",
        }).Distinct().ToList();
        return names.Count > 0 ? string.Join(", ", names) : "?";
    }

    private static string ReadText(ZipArchiveEntry entry)
    {
        using var reader = new StreamReader(entry.Open(), Encoding.UTF8);
        return reader.ReadToEnd();
    }

    private static string Truncate(string text, int max) => text.Length > max ? text[..max] : text;

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();

    /// <summary>Oyunun kendi kodu: üst veri ve <c>vendor/lib</c> klasörlerindeki hazır kütüphaneler hariç.</summary>
    internal static IEnumerable<string> OwnCode(IReadOnlyDictionary<string, string> jsFiles) =>
        jsFiles.Where(js => !IsMacMetadata(js.Key) && !VendorFolder().IsMatch(js.Key)).Select(js => js.Value);

    [GeneratedRegex(@"(?:^|/)(?:vendor|lib|libs|node_modules)/", RegexOptions.IgnoreCase)]
    private static partial Regex VendorFolder();

    [GeneratedRegex(@"(?:^|/)(?:vendor|lib|libs|node_modules)/|[.-](?:min|bundle)\.js$", RegexOptions.IgnoreCase)]
    private static partial Regex LibraryPath();
}
