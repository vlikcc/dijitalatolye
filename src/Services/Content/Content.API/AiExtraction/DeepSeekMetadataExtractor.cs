using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;

namespace DijitalAtolye.Content.API.AiExtraction;

public sealed class DeepSeekExtractorOptions
{
    public string ApiKey { get; set; } = string.Empty;
    public string Model { get; set; } = "deepseek-chat";
    public string Endpoint { get; set; } = "https://api.deepseek.com/v1";
    public decimal Temperature { get; set; } = 0.2m;
    public int OutcomeListMax { get; set; } = 150;
}

/// <summary>DeepSeek (OpenAI uyumlu) JSON-mode çağrısıyla metadata önerisi.</summary>
public sealed class DeepSeekMetadataExtractor : LlmMetadataExtractorBase
{
    private readonly HttpClient _http;
    private readonly DeepSeekExtractorOptions _options;
    private readonly ILogger<DeepSeekMetadataExtractor> _logger;

    public DeepSeekMetadataExtractor(
        HttpClient http,
        IOptions<DeepSeekExtractorOptions> options,
        ICatalogOutcomeProvider catalog,
        ILogger<DeepSeekMetadataExtractor> logger)
        : base(catalog, logger)
    {
        _http = http;
        _options = options.Value;
        _logger = logger;
        _http.BaseAddress = new Uri(_options.Endpoint.TrimEnd('/') + "/");
        if (!string.IsNullOrWhiteSpace(_options.ApiKey))
        {
            _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", _options.ApiKey);
        }
    }

    protected override string ProviderName => "DeepSeek";
    protected override int OutcomeListMax => _options.OutcomeListMax;

    protected override async Task<string> CallLlmAsync(string systemPrompt, string userPrompt, CancellationToken ct)
    {
        var request = new ChatRequest
        {
            Model = _options.Model,
            Temperature = _options.Temperature,
            ResponseFormat = new ResponseFormat("json_object"),
            Messages =
            [
                new ChatMessage("system", systemPrompt),
                new ChatMessage("user", userPrompt),
            ],
        };

        using var response = await _http.PostAsJsonAsync("chat/completions", request, ct);
        var body = await response.Content.ReadAsStringAsync(ct);
        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("DeepSeek API error {Status}: {Body}", response.StatusCode, body);
            throw new InvalidOperationException($"DeepSeek API error {response.StatusCode}");
        }

        try
        {
            using var doc = JsonDocument.Parse(body);
            return doc.RootElement
                .GetProperty("choices")[0]
                .GetProperty("message")
                .GetProperty("content")
                .GetString() ?? "{}";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "DeepSeek dış yanıt parse hatası: {Body}", body);
            throw new InvalidOperationException("DeepSeek cevabı parse edilemedi.", ex);
        }
    }

    private sealed record ChatRequest
    {
        [JsonPropertyName("model")] public required string Model { get; init; }
        [JsonPropertyName("temperature")] public decimal Temperature { get; init; }
        [JsonPropertyName("response_format")] public ResponseFormat? ResponseFormat { get; init; }
        [JsonPropertyName("messages")] public required IReadOnlyList<ChatMessage> Messages { get; init; }
    }

    private sealed record ChatMessage(
        [property: JsonPropertyName("role")] string Role,
        [property: JsonPropertyName("content")] string Content);

    private sealed record ResponseFormat(
        [property: JsonPropertyName("type")] string Type);
}
