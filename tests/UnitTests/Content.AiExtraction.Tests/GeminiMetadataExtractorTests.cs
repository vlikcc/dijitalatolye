using System.Net;
using System.Text;
using System.Text.Json;
using DijitalAtolye.Content.API.AiExtraction;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using NSubstitute;
using Xunit;

namespace DijitalAtolye.Content.API.AiExtraction.Tests;

public sealed class GeminiMetadataExtractorTests
{
    private const string DraftJson = """
    {"title":"Kesirler","description":"Pizza ile kesirler.","subject":"Matematik","gradeLevel":5,
     "durationMinutes":20,"difficulty":"orta","tags":["Kesir","oyun"],"confidence":0.8}
    """;

    [Fact]
    public async Task Runs_both_phases_over_gemini_and_filters_codes()
    {
        var handler = new Handler(_ => Ok(DraftJson), _ => Ok("""{"outcomeCodes":["M.5.1.1.1","UYDURMA.1"]}"""));
        var catalog = Substitute.For<ICatalogOutcomeProvider>();
        catalog.GetAsync("Matematik", 5, Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(new List<CatalogOutcomeDto> { new("M.5.1.1.1", "Kesirleri tanır.") });

        var result = await NewSut(handler, catalog).ExtractAsync("metin", CancellationToken.None);

        result.Title.Should().Be("Kesirler");
        result.Difficulty.Should().Be("Medium");
        result.Tags.Should().Equal("kesir", "oyun");
        result.OutcomeCodes.Should().Equal("M.5.1.1.1");
        result.CandidateOutcomeCount.Should().Be(1);

        handler.Requests.Should().HaveCount(2);
        var first = handler.Requests[0];
        first.Uri.Should().Be("https://gl.example/v1beta/models/gemini-3.8-flash:generateContent");
        first.ApiKey.Should().Be("test-key");
        using var body = JsonDocument.Parse(first.Body);
        body.RootElement.GetProperty("system_instruction").GetProperty("parts")[0].GetProperty("text").GetString().Should().Contain("metadata");
        body.RootElement.GetProperty("generationConfig").GetProperty("responseMimeType").GetString().Should().Be("application/json");
        body.RootElement.GetProperty("generationConfig").GetProperty("thinkingConfig").GetProperty("thinkingLevel").GetString().Should().Be("low");
    }

    [Fact]
    public async Task Falls_back_to_next_model_when_quota_is_exhausted()
    {
        var handler = new Handler(
            _ => new HttpResponseMessage(HttpStatusCode.TooManyRequests) { Content = new StringContent("{}") },
            _ => Ok("""{"title":"Yedek","confidence":0.5}"""));

        var result = await NewSut(handler, Substitute.For<ICatalogOutcomeProvider>()).ExtractAsync("metin", CancellationToken.None);

        result.Title.Should().Be("Yedek");
        handler.Requests.Select(r => r.Uri).Should().Equal(
            "https://gl.example/v1beta/models/gemini-3.8-flash:generateContent",
            "https://gl.example/v1beta/models/gemini-3.6-flash:generateContent");
    }

    [Fact]
    public async Task Stops_immediately_on_invalid_key()
    {
        var handler = new Handler(_ => new HttpResponseMessage(HttpStatusCode.BadRequest)
        {
            Content = new StringContent("""{"error":{"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}"""),
        });

        var act = () => NewSut(handler, Substitute.For<ICatalogOutcomeProvider>()).ExtractAsync("metin", CancellationToken.None);

        await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("*anahtar*");
        handler.Requests.Should().HaveCount(1);
    }

    private static GeminiMetadataExtractor NewSut(Handler handler, ICatalogOutcomeProvider catalog) =>
        new(new HttpClient(handler),
            Options.Create(new GeminiExtractorOptions { ApiKey = "test-key", Endpoint = "https://gl.example/v1beta" }),
            catalog,
            NullLogger<GeminiMetadataExtractor>.Instance);

    private static HttpResponseMessage Ok(string text) => new(HttpStatusCode.OK)
    {
        Content = new StringContent(JsonSerializer.Serialize(new
        {
            candidates = new[] { new { content = new { role = "model", parts = new object[] { new { text = "düşünce", thought = true }, new { text } } }, finishReason = "STOP" } },
        }), Encoding.UTF8, "application/json"),
    };

    private sealed record Sent(string Uri, string? ApiKey, string Body);

    private sealed class Handler(params Func<Sent, HttpResponseMessage>[] script) : HttpMessageHandler
    {
        public List<Sent> Requests { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var sent = new Sent(
                request.RequestUri!.ToString(),
                request.Headers.TryGetValues("x-goog-api-key", out var v) ? v.Single() : null,
                request.Content is null ? string.Empty : await request.Content.ReadAsStringAsync(ct));
            Requests.Add(sent);
            if (Requests.Count > script.Length) throw new InvalidOperationException($"Beklenmeyen çağrı #{Requests.Count}");
            return script[Requests.Count - 1](sent);
        }
    }
}
