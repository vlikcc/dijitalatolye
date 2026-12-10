using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;

namespace DijitalAtolye.AIModeration.API.Llm;

/// <summary>
/// Google Gemini (generativelanguage.googleapis.com, <c>models/{model}:generateContent</c>) istemcisi.
/// JSON çıktısı <c>responseMimeType = application/json</c> ile zorlanır; moderasyon gecikmesini düşürmek için
/// düşünme seviyesi (<see cref="LlmProviderOptions.GeminiThinkingLevel"/>) düşük tutulur.
/// <see cref="LlmProviderOptions.GeminiModels"/> sırayla denenir: kota (429), sunucu (5xx), desteklenmeyen
/// istek/model veya kesik yanıt sıradaki modele geçirir; geçersiz/yetkisiz anahtar ise hemen yükseltilir.
/// </summary>
public sealed class GeminiProvider : ILlmProvider
{
    public string Name => "gemini";

    /// <summary>Son başarılı çağrının modeli; çağrı öncesi listedeki ilk model.</summary>
    public string Model { get; private set; }

    private readonly HttpClient _http;
    private readonly LlmProviderOptions _options;
    private readonly ILogger<GeminiProvider> _logger;

    public GeminiProvider(HttpClient http, IOptions<LlmProviderOptions> options, ILogger<GeminiProvider> logger)
    {
        _http = http;
        _options = options.Value;
        _logger = logger;
        _http.BaseAddress ??= new Uri(_options.GeminiEndpoint.TrimEnd('/') + "/");
        if (!string.IsNullOrWhiteSpace(_options.GeminiApiKey))
        {
            // Anahtar URL'de değil başlıkta taşınır (günlüklere ve proxy kayıtlarına düşmesin).
            _http.DefaultRequestHeaders.Remove("x-goog-api-key");
            _http.DefaultRequestHeaders.Add("x-goog-api-key", _options.GeminiApiKey);
        }
        Model = _options.GeminiModelList.FirstOrDefault() ?? string.Empty;
    }

    public async Task<LlmResponse> CompleteJsonAsync(string systemPrompt, string userPrompt, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_options.GeminiApiKey))
            throw new InvalidOperationException("Gemini API anahtarı tanımlı değil (Llm:GeminiApiKey).");
        var models = _options.GeminiModelList;
        if (models.Count == 0)
            throw new InvalidOperationException("Gemini model listesi boş (Llm:GeminiModels).");

        Exception? last = null;
        foreach (var model in models)
        {
            try
            {
                var response = await CompleteWithModelAsync(model, systemPrompt, userPrompt, ct);
                Model = model;
                return response;
            }
            catch (GeminiModelUnavailableException ex)
            {
                _logger.LogWarning("Gemini modeli kullanılamadı, sıradaki deneniyor: model={Model} ({Reason})", model, ex.Message);
                last = ex;
            }
        }
        throw new InvalidOperationException($"Gemini modellerinin hiçbiri yanıt vermedi: {string.Join(", ", models)}", last);
    }

    private async Task<LlmResponse> CompleteWithModelAsync(string model, string systemPrompt, string userPrompt, CancellationToken ct)
    {
        var request = new GenerateRequest
        {
            SystemInstruction = new Content(null, [new Part(systemPrompt)]),
            Contents = [new Content("user", [new Part(userPrompt)])],
            GenerationConfig = new GenerationConfig
            {
                Temperature = 0.1m,
                MaxOutputTokens = _options.GeminiMaxTokens,
                ResponseMimeType = "application/json",
                ThinkingConfig = string.IsNullOrWhiteSpace(_options.GeminiThinkingLevel)
                    ? null
                    : new ThinkingConfig(_options.GeminiThinkingLevel),
            },
        };

        HttpResponseMessage response;
        try
        {
            response = await _http.PostAsJsonAsync($"models/{Uri.EscapeDataString(model)}:generateContent", request, ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            // Ağ hatası, zaman aşımı veya resilience handler reddi (TimeoutRejected/BrokenCircuit).
            throw new GeminiModelUnavailableException(ex.Message, ex);
        }

        using (response)
        {
            var body = await response.Content.ReadAsStringAsync(ct);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("Gemini API error {Status} (model={Model}): {Body}", response.StatusCode, model, body);
                if (IsKeyError(response.StatusCode, body))
                    throw new InvalidOperationException($"Gemini API anahtarı geçersiz veya yetkisiz ({(int)response.StatusCode}).");
                throw new GeminiModelUnavailableException($"HTTP {(int)response.StatusCode}");
            }

            using var doc = JsonDocument.Parse(body);
            var (text, finishReason) = ReadCandidate(doc.RootElement);
            if (string.IsNullOrWhiteSpace(text))
                throw new GeminiModelUnavailableException($"boş yanıt (finishReason={finishReason ?? "-"})");

            var (promptTokens, completionTokens) = (0, 0);
            if (doc.RootElement.TryGetProperty("usageMetadata", out var usage) && usage.ValueKind == JsonValueKind.Object)
            {
                promptTokens = usage.TryGetProperty("promptTokenCount", out var p) && p.TryGetInt32(out var pt) ? pt : 0;
                completionTokens = usage.TryGetProperty("candidatesTokenCount", out var c) && c.TryGetInt32(out var cpt) ? cpt : 0;
            }

            _logger.LogInformation("Gemini call ok: model={Model}, prompt={Prompt}, completion={Completion}, finish={Finish}",
                model, promptTokens, completionTokens, finishReason);

            var cost = (promptTokens / 1000m) * _options.GeminiInputCostPer1KTokens
                     + (completionTokens / 1000m) * _options.GeminiOutputCostPer1KTokens;
            return new LlmResponse(text, promptTokens, completionTokens, cost);
        }
    }

    /// <summary>İlk adayın metin parçalarını (düşünce parçaları hariç) birleştirir.</summary>
    internal static (string? Text, string? FinishReason) ReadCandidate(JsonElement root)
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

    /// <summary>Gemini geçersiz anahtarı 400 (API_KEY_INVALID) ile de döndürür; diğer 400'ler modele özgü sayılır.</summary>
    internal static bool IsKeyError(HttpStatusCode status, string body) =>
        status is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden
        || (status == HttpStatusCode.BadRequest && body.Contains("API_KEY_INVALID", StringComparison.Ordinal));

    private sealed class GeminiModelUnavailableException(string message, Exception? inner = null) : Exception(message, inner);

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
