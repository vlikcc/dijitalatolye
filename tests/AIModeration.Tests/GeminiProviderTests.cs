using System.Net;
using System.Text;
using System.Text.Json;
using DijitalAtolye.AIModeration.API.Llm;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace DijitalAtolye.AIModeration.Tests;

public sealed class GeminiProviderTests
{
    private static GeminiProvider Create(FakeHandler handler, string models = "gemini-3.8-flash,gemini-3.6-flash") =>
        new(new HttpClient(handler),
            Options.Create(new LlmProviderOptions { Provider = "gemini", GeminiApiKey = "test-key", GeminiModels = models }),
            NullLogger<GeminiProvider>.Instance);

    private static HttpResponseMessage Completion(string text, string finish = "STOP", bool withThought = false)
    {
        var parts = withThought
            ? new object[] { new { text = "düşünce", thought = true }, new { text } }
            : new object[] { new { text } };
        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(JsonSerializer.Serialize(new
            {
                candidates = new[] { new { content = new { role = "model", parts }, finishReason = finish } },
                usageMetadata = new { promptTokenCount = 120, candidatesTokenCount = 40 },
            }), Encoding.UTF8, "application/json"),
        };
    }

    [Fact]
    public async Task Sends_json_request_with_header_key_and_returns_text()
    {
        var handler = new FakeHandler(_ => Completion("{\"score\":82}"));
        var provider = Create(handler);

        var result = await provider.CompleteJsonAsync("sys", "user");

        result.RawJson.Should().Be("{\"score\":82}");
        result.PromptTokens.Should().Be(120);
        result.CompletionTokens.Should().Be(40);
        provider.Model.Should().Be("gemini-3.8-flash");
        var sent = handler.Requests.Single();
        sent.Uri.Should().Be("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent");
        sent.Uri.Should().NotContain("key=");
        sent.ApiKey.Should().Be("test-key");
        using var body = JsonDocument.Parse(sent.Body);
        body.RootElement.GetProperty("system_instruction").GetProperty("parts")[0].GetProperty("text").GetString().Should().Be("sys");
        body.RootElement.GetProperty("contents")[0].GetProperty("parts")[0].GetProperty("text").GetString().Should().Be("user");
        var cfg = body.RootElement.GetProperty("generationConfig");
        cfg.GetProperty("responseMimeType").GetString().Should().Be("application/json");
        cfg.GetProperty("thinkingConfig").GetProperty("thinkingLevel").GetString().Should().Be("low");
    }

    [Fact]
    public async Task Ignores_thought_parts()
    {
        var provider = Create(new FakeHandler(_ => Completion("{\"ok\":true}", withThought: true)));

        (await provider.CompleteJsonAsync("sys", "user")).RawJson.Should().Be("{\"ok\":true}");
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.ServiceUnavailable)]
    [InlineData(HttpStatusCode.NotFound)]
    public async Task Falls_back_to_next_model_on_quota_server_or_model_errors(HttpStatusCode status)
    {
        var handler = new FakeHandler(req => req.Uri.Contains("gemini-3.8-flash")
            ? new HttpResponseMessage(status) { Content = new StringContent("{}") }
            : Completion("{\"score\":75}"));
        var provider = Create(handler);

        var result = await provider.CompleteJsonAsync("sys", "user");

        result.RawJson.Should().Be("{\"score\":75}");
        provider.Model.Should().Be("gemini-3.6-flash");
        handler.Requests.Should().HaveCount(2);
    }

    [Fact]
    public async Task Falls_back_when_output_is_cut_by_token_limit()
    {
        var handler = new FakeHandler(req => req.Uri.Contains("gemini-3.8-flash")
            ? Completion("", finish: "MAX_TOKENS")
            : Completion("{\"score\":70}"));

        (await Create(handler).CompleteJsonAsync("sys", "user")).RawJson.Should().Be("{\"score\":70}");
    }

    [Theory]
    [InlineData(HttpStatusCode.Forbidden, "{}")]
    [InlineData(HttpStatusCode.BadRequest, "{\"error\":{\"status\":\"INVALID_ARGUMENT\",\"details\":[{\"reason\":\"API_KEY_INVALID\"}]}}")]
    public async Task Does_not_try_other_models_when_the_key_is_rejected(HttpStatusCode status, string body)
    {
        var handler = new FakeHandler(_ => new HttpResponseMessage(status) { Content = new StringContent(body) });

        var act = () => Create(handler).CompleteJsonAsync("sys", "user");

        await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("*anahtar*");
        handler.Requests.Should().HaveCount(1);
    }

    [Fact]
    public async Task Requires_api_key()
    {
        var provider = new GeminiProvider(new HttpClient(new FakeHandler(_ => Completion("{}"))),
            Options.Create(new LlmProviderOptions()), NullLogger<GeminiProvider>.Instance);

        var act = () => provider.CompleteJsonAsync("sys", "user");

        await act.Should().ThrowAsync<InvalidOperationException>().WithMessage("*GeminiApiKey*");
    }

    [Fact]
    public void Gemini_is_the_default_provider()
    {
        new LlmProviderOptions().UsesGemini.Should().BeTrue();
        new LlmProviderOptions { Provider = "evren" }.UsesGemini.Should().BeFalse();
        new LlmProviderOptions { GeminiModels = " a , ,b " }.GeminiModelList.Should().Equal("a", "b");
    }

    private sealed record SentRequest(string Uri, string? ApiKey, string Body);

    private sealed class FakeHandler(Func<SentRequest, HttpResponseMessage> respond) : HttpMessageHandler
    {
        public List<SentRequest> Requests { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var sent = new SentRequest(
                request.RequestUri!.ToString(),
                request.Headers.TryGetValues("x-goog-api-key", out var v) ? v.Single() : null,
                request.Content is null ? string.Empty : await request.Content.ReadAsStringAsync(ct));
            Requests.Add(sent);
            return respond(sent);
        }
    }
}
