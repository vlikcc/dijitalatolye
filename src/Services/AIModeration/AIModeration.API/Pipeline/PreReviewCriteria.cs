using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using AngleSharp.Html.Parser;

namespace DijitalAtolye.AIModeration.API.Pipeline;

public sealed record CriterionResult(string Key, string Label, int Score, string Rationale);

/// <param name="Summary">Öğretmene gösterilecek kısa özet (zayıf kriterler ve nedenleri).</param>
/// <param name="ReportJson">Editör raporunda gösterilen ayrıntı.</param>
/// <param name="BlockingIssue">İçerik açılamıyorsa nedeni; puana bakılmadan ret gerekçesidir.</param>
/// <param name="SensitivityWarning">Toplumsal hassasiyet puanı düşükse editöre gösterilecek uyarı.</param>
public sealed record PreReviewResult(int Score, string Summary, string ReportJson, string? BlockingIssue, string? SensitivityWarning);

/// <summary>
/// Ön inceleme: editör listesinden seçilen kriterler eşit ağırlıkla puanlanır (oyun ve ders içeriğinde 8,
/// e-kitapta 6 kriter). Açılma, cihaz uyumu, tam ekran ve harici bağımlılık paketin dosyalarından kontrol
/// edilir; diğerleri LLM'e sorulur. Kalan kriterler ve son karar editörün.
/// </summary>
public static partial class PreReviewCriteria
{
    /// <summary>LLM bir kriteri puanlamadıysa ne lehte ne aleyhte sayılır.</summary>
    private const int UnknownScore = 50;

    /// <summary>Bu puanın altındaki kriter "zayıf" sayılır ve gerekçede adıyla yazılır.</summary>
    private const int WeakBelow = 50;

    /// <summary>Sitenin kökünden sunulan, oyunların isteğe bağlı kullandığı SDK (web: <c>public/da-sdk.js</c>).</summary>
    private const string PlatformSdkPath = "/da-sdk.js";

    /// <summary>LLM'e sorulan kriterler (anahtar, editör listesindeki karşılığı). E-kitapta giriş sayfası ve oynanış aranmaz.</summary>
    private static readonly (string Key, string Label)[] LlmCriteria =
    [
        ("startPage", "Giriş sayfası"),
        ("instructions", "Nasıl oynanır kuralları"),
        ("languageQuality", "TDK yazım kuralları"),
        ("sensitivity", "Toplumsal hassasiyetler"),
    ];

    /// <summary>İçerik türü için LLM'in puanlaması gereken kriter anahtarları.</summary>
    public static IReadOnlyList<string> LlmKeys(string? contentType) => LlmCriteriaFor(contentType).Select(c => c.Key).ToList();

    private static IEnumerable<(string Key, string Label)> LlmCriteriaFor(string? contentType) =>
        contentType == "EBook" ? LlmCriteria.Where(c => c.Key is "languageQuality" or "sensitivity") : LlmCriteria;

    /// <summary>Paketin dosyalarına bakarak kesin karar verilebilen kriterler.</summary>
    public static IReadOnlyList<CriterionResult> CheckBundle(BundleContents bundle)
    {
        var doc = new HtmlParser().ParseDocument(bundle.EntryHtml);
        var scripts = doc.QuerySelectorAll("script[src]").Select(e => e.GetAttribute("src")!).ToList();
        var styles = doc.QuerySelectorAll("link[rel=stylesheet][href]").Select(e => e.GetAttribute("href")!).ToList();
        var media = doc.QuerySelectorAll("img[src], audio[src], video[src], source[src], iframe[src]").Select(e => e.GetAttribute("src")!).ToList();
        var ownCode = ModerationPromptBuilder.OwnCode(bundle.JsFiles).Append(bundle.EntryHtml).ToList();
        var css = bundle.Css + bundle.EntryHtml;

        bool InCode(params string[] needles) =>
            ownCode.Any(code => needles.Any(n => code.Contains(n, StringComparison.Ordinal)));

        var missing = scripts.Concat(styles).Where(r => !IsExternal(r) && !Exists(bundle, r)).Distinct().ToList();
        var opens = string.IsNullOrWhiteSpace(bundle.EntryHtml)
            ? new CriterionResult("opens", "Açılıyor mu", 0, "Giriş sayfası (index.html) bulunamadı veya boş.")
            : missing.Count > 0
                ? new("opens", "Açılıyor mu", 0, $"Gerekli dosyalar pakette yok: {string.Join(", ", missing.Take(5))}")
                : new("opens", "Açılıyor mu", 100, "Giriş sayfası ve bağlı kod dosyaları pakette tam.");

        var resizes = FluidCss().IsMatch(css) || InCode("innerWidth", "innerHeight", "ResizeObserver", "'resize'", "\"resize\"");
        var hasViewport = doc.QuerySelector("meta[name=viewport]") is not null;
        var devices = new CriterionResult("devices", "Cihazlarda görüntülenme", (hasViewport ? 50 : 0) + (resizes ? 50 : 0),
            (hasViewport, resizes) switch
            {
                (true, true) => "Mobil ekran ayarı var, sahne ekran boyutuna uyum sağlıyor.",
                (false, true) => "Mobil ekran ayarı (viewport) eksik.",
                (true, false) => "Ekran boyutuna uyum sağlayan kod bulunamadı.",
                _ => "Mobil ekran ayarı ve ekran boyutuna uyum kodu bulunamadı.",
            });

        var hasButton = InCode("requestFullscreen", "webkitRequestFullscreen", "requestFullScreen");
        var fullscreen = new CriterionResult("fullscreen", "Tam ekran", (hasButton ? 50 : 0) + (resizes ? 50 : 0),
            (hasButton, resizes) switch
            {
                (true, true) => "Tam ekran düğmesi var, sahne ekranı dolduracak şekilde ölçekleniyor.",
                (false, true) => "Tam ekran düğmesi bulunamadı.",
                (true, false) => "Tam ekran düğmesi var, ancak sahnenin ekrana göre büyüdüğü görülemedi.",
                _ => "Tam ekran düğmesi ve ekrana göre ölçekleme bulunamadı.",
            });

        var externalCode = scripts.Where(IsExternal)
            .Concat(ownCode.SelectMany(code => ExternalImport().Matches(code).Select(m => m.Groups[1].Value)))
            .Distinct().ToList();
        var externalOther = styles.Concat(media).Where(IsExternal)
            .Concat(ExternalCss().Matches(css).Select(m => m.Groups[1].Value))
            .Distinct().ToList();
        var standalone = externalCode.Count > 0
            ? new CriterionResult("standalone", "Harici bağımlılık", 0, $"İnternetten kod yüklüyor: {string.Join(", ", externalCode.Take(3))}")
            : externalOther.Count > 0
                ? new("standalone", "Harici bağımlılık", 50, $"İnternetten yazı tipi, stil veya görsel yüklüyor: {string.Join(", ", externalOther.Take(3))}")
                : new("standalone", "Harici bağımlılık", 100, "Bütün dosyalar paketin içinde.");

        return [opens, devices, fullscreen, standalone];
    }

    /// <summary>Paket kontrolleri ile LLM puanlarını eşit ağırlıkla birleştirir.</summary>
    public static PreReviewResult Combine(string? contentType, IReadOnlyList<CriterionResult> bundleChecks, string llmJson)
    {
        var llm = Parse(llmJson);
        var results = bundleChecks.Concat(LlmCriteriaFor(contentType).Select(c => FromLlm(llm, c.Key, c.Label))).ToList();
        var score = (int)Math.Round(results.Average(r => r.Score), MidpointRounding.AwayFromZero);

        var weak = results.Where(r => r.Score < WeakBelow).Select(r => $"{r.Label}: {r.Rationale.TrimEnd('.')}").ToList();
        var summary = weak.Count > 0 ? string.Join("; ", weak) + "." : Text(llm?["summary"]);

        var rubric = new JsonObject();
        foreach (var r in results)
            rubric[r.Key] = new JsonObject { ["score"] = r.Score, ["rationale"] = r.Rationale };
        var report = new JsonObject
        {
            ["score"] = score,
            ["summary"] = Text(llm?["summary"]),
            ["rubric"] = rubric,
        };
        foreach (var key in (string[])["flags", "warnings", "suggestedRevisions"])
        {
            if (llm?[key] is JsonArray items)
                report[key] = items.DeepClone();
        }

        // Yapay zekâ masum bir cümleyi yanlış anlayabilir: düşük hassasiyet puanı reddetmez, editörü uyarır.
        var sensitivity = results.Single(r => r.Key == "sensitivity");
        return new PreReviewResult(
            score,
            summary,
            report.ToJsonString(),
            results.FirstOrDefault(r => r.Key == "opens" && r.Score == 0)?.Rationale,
            sensitivity.Score < WeakBelow ? $"Toplumsal hassasiyet açısından dikkatle inceleyin: {sensitivity.Rationale}" : null);
    }

    private static CriterionResult FromLlm(JsonObject? llm, string key, string label)
    {
        if ((llm?["rubric"] as JsonObject)?[key] is JsonObject item
            && item["score"] is JsonValue value
            && value.TryGetValue<double>(out var score))
        {
            return new(key, label, (int)Math.Clamp(Math.Round(score), 0, 100), Text(item["rationale"]));
        }
        return new(key, label, UnknownScore, "Yapay zekâ bu kriteri değerlendiremedi.");
    }

    private static JsonObject? Parse(string json)
    {
        try
        {
            return JsonNode.Parse(json) as JsonObject;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static string Text(JsonNode? node) =>
        node is JsonValue v && v.TryGetValue<string>(out var s) ? s.Trim() : string.Empty;

    private static bool IsExternal(string reference) =>
        reference.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
        || reference.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
        || reference.StartsWith("//", StringComparison.Ordinal);

    /// <summary>
    /// Göreli yolun pakette karşılığı var mı? Paket alt klasörde yayınlandığı için "/" ile başlayan yol açılmaz (platformun kendi SDK'sı hariç).
    /// </summary>
    private static bool Exists(BundleContents bundle, string reference)
    {
        var path = reference.Trim().Replace('\\', '/').Split('?', '#')[0];
        if (path.Length == 0 || path.StartsWith("data:", StringComparison.OrdinalIgnoreCase) || path.StartsWith("blob:", StringComparison.OrdinalIgnoreCase))
            return true;
        if (path.StartsWith('/'))
            return path == PlatformSdkPath;

        var parts = bundle.EntryPath.Split('/')[..^1].ToList();
        foreach (var part in Uri.UnescapeDataString(path).Split('/'))
        {
            if (part is "" or ".")
                continue;
            if (part != "..")
                parts.Add(part);
            else if (parts.Count > 0)
                parts.RemoveAt(parts.Count - 1);
            else
                return false;
        }
        return bundle.Files.Contains(string.Join('/', parts));
    }

    [GeneratedRegex(@"@media\b|\d(?:vw|vh|vmin|vmax|dvw|dvh|svh|lvh)\b|(?:width|height)\s*:\s*100%", RegexOptions.IgnoreCase)]
    private static partial Regex FluidCss();

    [GeneratedRegex(@"\b(?:from|import)\s*\(?\s*[""'](https?://[^""']+)", RegexOptions.IgnoreCase)]
    private static partial Regex ExternalImport();

    [GeneratedRegex(@"(?:url\(\s*|@import\s+)[""']?(https?://[^""')\s]+)", RegexOptions.IgnoreCase)]
    private static partial Regex ExternalCss();
}
