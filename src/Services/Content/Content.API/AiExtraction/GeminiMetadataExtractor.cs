using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;

namespace DijitalAtolye.Content.API.AiExtraction;

public sealed class GeminiExtractorOptions
{
    public string ApiKey { get; set; } = string.Empty;
    public string Endpoint { get; set; } = "https://generativelanguage.googleapis.com/v1beta";

    /// <summary>Virgülle ayrılmış, öncelik sırasıyla denenecek Gemini modelleri.</summary>
    public string Models { get; set; } = "gemini-3.8-flash,gemini-3.6-flash";

    /// <summary>Gemini 3 düşünme seviyesi (minimal | low | medium | high); boşsa modelin varsayılanı.</summary>
    public string ThinkingLevel { get; set; } = "low";
    public decimal Temperature { get; set; } = 0.2m;

    /// <summary>Düşünme toplam çıktı sınırına dahildir.</summary>
    public int MaxTokens { get; set; } = 8192;
    public int OutcomeListMax { get; set; } = 150;

    public IReadOnlyList<string> ModelList =>
        Models.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}

/// <summary>
/// Google Gemini (<c>models/{model}:generateContent</c>) ile metadata önerisi. JSON çıktısı
/// <c>responseMimeType = application/json</c> ile zorlanır. Modeller sırayla denenir: kota (429), sunucu (5xx),
/// desteklenmeyen model veya kesik/boş yanıt sıradakine geçirir; geçersiz anahtar hemen hata verir.
/// Anahtar URL'de değil <c>x-goog-api-key</c> başlığında taşınır.
/// </summary>
public sealed class GeminiMetadataExtractor : LlmMetadataExtractorBase
{
    private readonly HttpClient _http;
    private readonly GeminiExtractorOptions _options;
    private readonly ILogger<GeminiMetadataExtractor> _logger;

    public GeminiMetadataExtractor(
        HttpClient http,
        IOptions<GeminiExtractorOptions> options,
        ICatalogOutcomeProvider catalog,
        ILogger<GeminiMetadataExtractor> logger)
        : base(catalog, logger)
    {
        _http = http;
        _options = options.Value;
        _logger = logger;
        _http.BaseAddress ??= new Uri(_options.Endpoint.TrimEnd('/') + "/");
        if (!string.IsNullOrWhiteSpace(_options.ApiKey))
        {
            _http.DefaultRequestHeaders.Remove("x-goog-api-key");
            _http.DefaultRequestHeaders.Add("x-goog-api-key", _options.ApiKey);
        }
    }

    protected override string ProviderName => "Gemini";
    protected override int OutcomeListMax => _options.OutcomeListMax;

    protected override async Task<string> CallLlmAsync(string systemPrompt, string userPrompt, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(_options.ApiKey))
            throw new InvalidOperationException("Gemini API anahtarı tanımlı değil (AiExtraction:Gemini:ApiKey).");
        var models = _options.ModelList;
        if (models.Count == 0)
            throw new InvalidOperationException("Gemini model listesi boş (AiExtraction:Gemini:Models).");

        Exception? last = null;
        foreach (var model in models)
        {
            try
            {
                return await CallModelAsync(model, systemPrompt, userPrompt, ct);
            }
            catch (ModelUnavailableException ex)
            {
                _logger.LogWarning("Gemini modeli kullanılamadı, sıradaki deneniyor: model={Model} ({Reason})", model, ex.Message);
                last = ex;
            }
        }
        throw new InvalidOperationException($"Gemini modellerinin hiçbiri yanıt vermedi: {string.Join(", ", models)}", last);
    }

    private async Task<string> CallModelAsync(string model, string systemPrompt, string userPrompt, CancellationToken ct)
    {
        var request = new GenerateRequest
        {
            SystemInstruction = new Content(null, [new Part(systemPrompt)]),
            Contents = [new Content("user", [new Part(userPrompt)])],
            GenerationConfig = new GenerationConfig
            {
                Temperature = _options.Temperature,
                MaxOutputTokens = _options.MaxTokens,
                ResponseMimeType = "application/json",
                ThinkingConfig = string.IsNullOrWhiteSpace(_options.ThinkingLevel) ? null : new ThinkingConfig(_options.ThinkingLevel),
            },
        };

        HttpResponseMessage response;
        try
        {
            response = await _http.PostAsJsonAsync($"models/{Uri.EscapeDataString(model)}:generateContent", request, ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            throw new ModelUnavailableException(ex.Message, ex);
        }

        using (response)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Gemini API error {Status} (model={Model}): {Body}", response.StatusCode, model, body);
                var keyError = response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden
                    || (response.StatusCode == HttpStatusCode.BadRequest && body.Contains("API_KEY_INVALID", StringComparison.Ordinal));
                if (keyError)
                    throw new InvalidOperationException($"Gemini API anahtarı geçersiz veya yetkisiz ({(int)response.StatusCode}).");
                throw new ModelUnavailableException($"HTTP {(int)response.StatusCode}");
            }

            string? text;
            string? finish;
            try
            {
                using var doc = JsonDocument.Parse(body);
                (text, finish) = ReadCandidate(doc.RootElement);
            }
            catch (JsonException ex)
            {
                throw new ModelUnavailableException("yanıt ayrıştırılamadı", ex);
            }
            if (string.IsNullOrWhiteSpace(text))
                throw new ModelUnavailableException($"boş yanıt (finishReason={finish ?? "-"})");

            _logger.LogInformation("Gemini metadata call ok: model={Model}, finish={Finish}", model, finish);
            return text;
        }
    }

    /// <summary>İlk adayın metin parçalarını (düşünce parçaları hariç) birleştirir.</summary>
    private static (string? Text, string? FinishReason) ReadCandidate(JsonElement root)
    {
        if (!root.TryGetProperty("candidates", out var candidates) || candidates.ValueKind != JsonValueKind.Array || candidates.GetArrayLength() == 0)
            return (null, null);
        var first = candidates[0];
        var finish = first.TryGetProperty("finishReason", out var f) ? f.GetString() : null;
        if (!first.TryGetProperty("content", out var content) || !content.TryGetProperty("parts", out var parts) || parts.ValueKind != JsonValueKind.Array)
            return (null, finish);
        var sb = new StringBuilder();
        foreach (var part in parts.EnumerateArray())
        {
            if (part.TryGetProperty("thought", out var thought) && thought.ValueKind == JsonValueKind.True)
                continue;
            if (part.TryGetProperty("text", out var t))
                sb.Append(t.GetString());
        }
        return (sb.Length == 0 ? null : sb.ToString(), finish);
    }

    private sealed class ModelUnavailableException(string message, Exception? inner = null) : Exception(message, inner);

    private sealed record GenerateRequest
    {
        [JsonPropertyName("system_instruction")] public required Content SystemInstruction { get; init; }
        [JsonPropertyName("contents")] public required IReadOnlyList<Content> Contents { get; init; }
        [JsonPropertyName("generationConfig")] public required GenerationConfig GenerationConfig { get; init; }
    }

    private sealed record Content(
        [property: JsonPropertyName("role"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Role,
        [property: JsonPropertyName("parts")] IReadOnlyList<Part> Parts);

    private sealed record Part([property: JsonPropertyName("text")] string Text);

    private sealed record GenerationConfig
    {
        [JsonPropertyName("temperature")] public decimal Temperature { get; init; }
        [JsonPropertyName("maxOutputTokens")] public int MaxOutputTokens { get; init; }
        [JsonPropertyName("responseMimeType")] public required string ResponseMimeType { get; init; }
        [JsonPropertyName("thinkingConfig"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public ThinkingConfig? ThinkingConfig { get; init; }
    }

    private sealed record ThinkingConfig([property: JsonPropertyName("thinkingLevel")] string ThinkingLevel);
}
