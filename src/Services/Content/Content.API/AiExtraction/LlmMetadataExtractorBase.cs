using System.Text;
using System.Text.Json;
using DijitalAtolye.Content.API.Domain;

namespace DijitalAtolye.Content.API.AiExtraction;

/// <summary>
/// İçerik türüne göre metadata önerisi (sağlayıcıdan bağımsız). Oyun ve e-kitapta tek çağrı yapılır.
/// Ders içeriğinde ikinci çağrı, bulunan ders ve sınıfların Catalog listelerinden tema/ünite, konu ve kazanım seçer.
/// Alt sınıflar yalnızca JSON döndüren LLM çağrısını (<see cref="CallLlmAsync"/>) uygular.
/// </summary>
public abstract class LlmMetadataExtractorBase : IContentMetadataExtractor
{
    private const string Intro = """
Sen MEB müfredatına hâkim, Türkçe eğitim içeriklerinin metadata'sını çıkaran bir uzmansın.
Sana verilen içeriğin metin örneğini incele ve aşağıdaki JSON şemasına TAM UYAN tek bir JSON nesnesi döndür.
Açıklama, markdown veya şemada olmayan alan EKLEME.

""";

    private const string CommonFields = """
  "title": string | null,                // Kısa, açıklayıcı içerik başlığı (en fazla 120 karakter)
  "description": string | null,          // 1-3 cümlelik özet (en fazla 400 karakter)

""";

    private const string StagesField = """
  "stages": string[],                    // Uygun kademelerin hepsi: "Okul Öncesi", "İlkokul", "Ortaokul", "Lise"

""";

    private const string Rules = """
  "confidence": number                   // 0.0-1.0 arası güven skoru
}

Kurallar:
- Tüm metinler Türkçe ve düzgün dilbilgisiyle yazılmalı.
- Hiçbir alan için "bilinmiyor" yazma; emin değilsen null (dizilerde boş dizi) bırak.
""";

    private const string GamePrompt = "İçerik türü: OYUN.\n" + Intro + "{\n" + CommonFields + StagesField + """
  "gameKind": "Eğitimsel" | "Strateji" | null, // Ders/beceri öğretiyorsa Eğitimsel; planlama, zekâ ve hamle oyunuysa Strateji

""" + Rules;

    private const string EBookPrompt = "İçerik türü: E-KİTAP.\n" + Intro + "{\n" + CommonFields + StagesField + Rules;

    private const string LessonPrompt = "İçerik türü: DERS İÇERİĞİ.\n" + Intro + "{\n" + CommonFields + """
  "subject": string | null,              // Kullanıcı mesajındaki "Geçerli dersler" listesinden birebir bir ad
  "gradeLevels": integer[],              // İçeriğin hedeflediği sınıfların hepsi (1-12); çoğunlukla tek sınıf

""" + Rules;

    private const string CurriculumPrompt = """
Sen MEB müfredatına hâkim bir uzmansın. Sana bir ders içeriğinin metin örneği ile o ders ve sınıfların
tema/ünite, konu ve kazanım listeleri verilecek. Metne EN UYGUN olanları **YALNIZCA verilen listelerden** seç.

Çıktıyı sadece şu JSON şemasına uyan tek bir nesne olarak ver:
{
  "theme": string | null,    // Tema/ünite listesinden birebir bir ad
  "topic": string | null,    // Seçtiğin temanın konularından birebir bir ad
  "outcomeCodes": string[]   // 0-5 adet, sadece kazanım listesindeki kodlar
}

Kurallar:
- Tema, konu veya kazanım kodu UYDURMA. Uygun olan yoksa null / boş dizi döndür.
- Emin değilsen daha az kod döndür. Açıklama veya başka alan ekleme.
""";

    private readonly ICatalogOutcomeProvider _catalog;

    protected LlmMetadataExtractorBase(ICatalogOutcomeProvider catalog, ILogger logger)
    {
        _catalog = catalog;
        Logger = logger;
    }

    protected ILogger Logger { get; }

    /// <summary>Günlük ve hata mesajlarında görünen sağlayıcı adı.</summary>
    protected abstract string ProviderName { get; }

    /// <summary>Aşama 2'de modele verilecek en fazla kazanım sayısı.</summary>
    protected abstract int OutcomeListMax { get; }

    /// <summary>Sistem + kullanıcı istemiyle tek bir JSON nesnesi (metin olarak) döndürür.</summary>
    protected abstract Task<string> CallLlmAsync(string systemPrompt, string userPrompt, CancellationToken ct);

    public async Task<AiExtractedMetadataDto> ExtractAsync(string sampledText, ContentType type, CancellationToken ct)
    {
        var isLesson = type == ContentType.DigitalContent;
        IReadOnlyList<string> subjects = [];
        if (isLesson)
        {
            subjects = await _catalog.GetSubjectNamesAsync(ct);
            if (subjects is null || subjects.Count == 0)
                subjects = DefaultSubjects;
        }

        var prompt = type switch
        {
            ContentType.DigitalContent => LessonPrompt,
            ContentType.EBook => EBookPrompt,
            _ => GamePrompt,
        };
        var draftJson = await CallLlmAsync(prompt, BuildDraftUserPrompt(sampledText, subjects), ct);
        AiExtractedMetadataDto draft;
        try
        {
            draft = ParseDraft(draftJson, type, subjects);
        }
        catch (JsonException ex)
        {
            Logger.LogError(ex, "{Provider} draft yanıtı parse edilemedi: {Json}", ProviderName, draftJson);
            throw new InvalidOperationException($"{ProviderName} draft yanıtı geçersiz JSON.", ex);
        }

        return isLesson && draft.Subject is not null && draft.GradeLevels.Count > 0
            ? await AddCurriculumAsync(draft, sampledText, ct)
            : draft;
    }

    /// <summary>Ders ve sınıfların Catalog listelerinden tema/ünite, konu ve kazanım seçtirir.</summary>
    private async Task<AiExtractedMetadataDto> AddCurriculumAsync(AiExtractedMetadataDto draft, string sampledText, CancellationToken ct)
    {
        var perGrade = Math.Max(1, OutcomeListMax / draft.GradeLevels.Count);
        var outcomes = new List<CatalogOutcomeDto>();
        var themes = new List<CatalogThemeDto>();
        foreach (var grade in draft.GradeLevels)
        {
            outcomes.AddRange(await _catalog.GetAsync(draft.Subject, grade, perGrade, ct));
            themes.AddRange(await _catalog.GetThemesAsync(draft.Subject!, grade, ct));
        }
        outcomes = outcomes.DistinctBy(o => o.Code).ToList();
        themes = themes.GroupBy(t => t.Name)
            .Select(g => new CatalogThemeDto(g.Key, g.SelectMany(t => t.Topics).Distinct().ToList()))
            .ToList();
        if (outcomes.Count == 0 && themes.Count == 0)
            return draft;

        var json = await CallLlmAsync(CurriculumPrompt, BuildCurriculumUserPrompt(sampledText, draft, themes, outcomes), ct);
        draft = draft with { CandidateOutcomeCount = outcomes.Count, RawOutcomesResponse = json };
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            var theme = themes.FirstOrDefault(t => Same(t.Name, ReadString(root, "theme")));
            var codes = outcomes.Select(o => o.Code).ToHashSet(StringComparer.OrdinalIgnoreCase);
            return draft with
            {
                Theme = theme?.Name,
                Topic = theme?.Topics.FirstOrDefault(t => Same(t, ReadString(root, "topic"))),
                OutcomeCodes = ReadStringArray(root, "outcomeCodes")
                    .Where(codes.Contains)
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .Take(5)
                    .ToList(),
            };
        }
        catch (JsonException ex)
        {
            Logger.LogWarning(ex, "{Provider} müfredat yanıtı parse edilemedi; öneri olmadan devam: {Json}", ProviderName, json);
            return draft;
        }
    }

    /// <summary>Catalog'a ulaşılamazsa kullanılan ders listesi.</summary>
    private static readonly IReadOnlyList<string> DefaultSubjects =
        ["Matematik", "Türkçe", "Fen Bilimleri", "Sosyal Bilgiler", "İngilizce"];

    private static string BuildDraftUserPrompt(string sampledText, IReadOnlyList<string> subjects)
    {
        var sb = new StringBuilder();
        if (subjects.Count > 0)
            sb.Append("Geçerli dersler: ").AppendJoin(", ", subjects).AppendLine().AppendLine();
        AppendSample(sb, sampledText);
        sb.AppendLine("Şimdi şemaya uyan JSON'u üret.");
        return sb.ToString();
    }

    private static string BuildCurriculumUserPrompt(
        string sampledText, AiExtractedMetadataDto draft, List<CatalogThemeDto> themes, List<CatalogOutcomeDto> outcomes)
    {
        var sb = new StringBuilder();
        sb.Append("Ders: ").AppendLine(draft.Subject);
        sb.Append("Sınıf: ").AppendJoin(", ", draft.GradeLevels).AppendLine().AppendLine();
        sb.AppendLine("Tema/ünite listesi (yalnızca buradan seç):");
        foreach (var t in themes)
        {
            sb.Append("- ").AppendLine(t.Name);
            foreach (var topic in t.Topics)
                sb.Append("  - konu: ").AppendLine(topic);
        }
        sb.AppendLine();
        sb.AppendLine($"Geçerli kazanım listesi ({outcomes.Count} adet — yalnızca buradan seç):");
        foreach (var o in outcomes)
            sb.Append("- ").Append(o.Code).Append(": ").AppendLine(o.Description);
        sb.AppendLine();
        AppendSample(sb, sampledText);
        sb.AppendLine("Sadece theme, topic ve outcomeCodes alanlarını içeren JSON üret.");
        return sb.ToString();
    }

    private static void AppendSample(StringBuilder sb, string sampledText) =>
        sb.AppendLine("İçerik metni örneği:").AppendLine("---").AppendLine(sampledText).AppendLine("---").AppendLine();

    /// <summary>Yalnızca türün kendi alanları okunur; model fazladan alan döndürse de yok sayılır.</summary>
    private static AiExtractedMetadataDto ParseDraft(string json, ContentType type, IReadOnlyList<string> subjects)
    {
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;
        var isLesson = type == ContentType.DigitalContent;
        return AiExtractedMetadataDto.Fallback(ReadString(root, "title")) with
        {
            Description = ReadString(root, "description"),
            GradeLevels = isLesson
                ? ReadIntArray(root, "gradeLevels").Where(g => g is >= 1 and <= 12).Distinct().Order().ToList()
                : EducationStages.GradesOf(ReadStringArray(root, "stages")),
            GameKind = type == ContentType.Game
                ? Domain.Content.GameKinds.FirstOrDefault(k => Same(k, ReadString(root, "gameKind")))
                : null,
            Subject = isLesson ? subjects.FirstOrDefault(s => Same(s, ReadString(root, "subject"))) : null,
            Confidence = ReadDouble(root, "confidence") ?? 0.0,
            RawDraftResponse = json,
        };
    }

    private static bool Same(string a, string? b) => string.Equals(a, b, StringComparison.OrdinalIgnoreCase);

    private static string? ReadString(JsonElement root, string name)
    {
        if (!root.TryGetProperty(name, out var v))
            return null;
        if (v.ValueKind != JsonValueKind.String)
            return null;
        var s = v.GetString();
        return string.IsNullOrWhiteSpace(s) ? null : s.Trim();
    }

    private static IEnumerable<int> ReadIntArray(JsonElement root, string name)
    {
        if (!root.TryGetProperty(name, out var v) || v.ValueKind != JsonValueKind.Array)
            yield break;
        foreach (var item in v.EnumerateArray())
        {
            if (item.ValueKind == JsonValueKind.Number && item.TryGetInt32(out var n))
                yield return n;
            else if (item.ValueKind == JsonValueKind.String && int.TryParse(item.GetString(), out n))
                yield return n;
        }
    }

    private static double? ReadDouble(JsonElement root, string name)
    {
        if (!root.TryGetProperty(name, out var v))
            return null;
        return v.ValueKind switch
        {
            JsonValueKind.Number when v.TryGetDouble(out var d) => d,
            JsonValueKind.String when double.TryParse(v.GetString(), System.Globalization.CultureInfo.InvariantCulture, out var d) => d,
            _ => null,
        };
    }

    private static IEnumerable<string> ReadStringArray(JsonElement root, string name)
    {
        if (!root.TryGetProperty(name, out var v) || v.ValueKind != JsonValueKind.Array)
            yield break;
        foreach (var item in v.EnumerateArray())
        {
            if (item.ValueKind == JsonValueKind.String)
            {
                var s = item.GetString();
                if (!string.IsNullOrWhiteSpace(s))
                    yield return s.Trim();
            }
        }
    }
}
