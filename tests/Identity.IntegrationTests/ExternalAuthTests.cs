using System.Net;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace DijitalAtolye.Identity.IntegrationTests;

/// <summary>
/// Google / Microsoft ile giriş uç noktaları. Veritabanı gerektirmez (başlatma ve hata yönlendirmeleri).
/// </summary>
[Collection(IdentityDbCollection.Name)]
public sealed class ExternalAuthTests
{
    private sealed class Factory(Dictionary<string, string> extra) : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Testing");
            var settings = new Dictionary<string, string>
            {
                ["ConnectionStrings:Postgres"] = "Host=127.0.0.1;Port=1;Database=x;Username=x;Password=x",
                ["ConnectionStrings:Audit"] = "Host=127.0.0.1;Port=1;Database=x;Username=x;Password=x",
                ["JwtIssuer:SigningKey"] = new string('k', 48),
                ["Jwt:SigningKey"] = new string('k', 48),
                ["JwtIssuer:Issuer"] = "https://test.identity",
                ["JwtIssuer:Audience"] = "dijitalatolye-api",
                ["Database:AutoMigrate"] = "false",
            };
            foreach (var (k, v) in extra)
                settings[k] = v;
            foreach (var (k, v) in settings)
                builder.UseSetting(k, v);
        }
    }

    private static HttpClient Client(Dictionary<string, string>? extra = null) =>
        new Factory(extra ?? []).CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

    private static readonly Dictionary<string, string> BothConfigured = new()
    {
        ["OAuth:Google:ClientId"] = "google-client",
        ["OAuth:Google:ClientSecret"] = "google-secret",
        ["OAuth:Microsoft:ClientId"] = "ms-client",
        ["OAuth:Microsoft:ClientSecret"] = "ms-secret",
    };

    [Theory]
    [InlineData("google")]
    [InlineData("microsoft")]
    public async Task Unconfigured_provider_returns_to_login_with_unavailable(string provider)
    {
        using var client = Client();

        var res = await client.GetAsync($"/auth/{provider}");

        res.StatusCode.Should().Be(HttpStatusCode.Redirect);
        res.Headers.Location!.ToString().Should().Be($"/login?external=unavailable&provider={provider}");
    }

    [Fact]
    public async Task Microsoft_challenge_uses_public_url_and_api_prefix()
    {
        using var client = Client(new(BothConfigured) { ["OAuth:PublicBaseUrl"] = "https://site.test" });

        var res = await client.GetAsync("/auth/microsoft");

        res.StatusCode.Should().Be(HttpStatusCode.Redirect);
        var location = res.Headers.Location!.ToString();
        location.Should().StartWith("https://login.microsoftonline.com/");
        Uri.UnescapeDataString(location).Should().Contain("redirect_uri=https://site.test/api/auth/microsoft/signin");
        // Doğrulama (correlation) çerezi tarayıcının döneceği yolda olmalı.
        res.Headers.GetValues("Set-Cookie").Should().Contain(c => c.Contains("path=/api/auth/microsoft/signin", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Google_challenge_falls_back_to_forwarded_host()
    {
        using var client = Client(new(BothConfigured));
        using var req = new HttpRequestMessage(HttpMethod.Get, "/auth/google");
        req.Headers.Add("X-Forwarded-Host", "localhost:8080");

        var res = await client.SendAsync(req);

        res.StatusCode.Should().Be(HttpStatusCode.Redirect);
        var location = Uri.UnescapeDataString(res.Headers.Location!.ToString());
        location.Should().StartWith("https://accounts.google.com/");
        location.Should().Contain("redirect_uri=http://localhost:8080/api/auth/google/signin");
    }

    [Fact]
    public async Task Complete_without_external_cookie_returns_to_login_with_error()
    {
        using var client = Client(new(BothConfigured));

        var res = await client.GetAsync("/auth/google/complete");

        res.StatusCode.Should().Be(HttpStatusCode.Redirect);
        res.Headers.Location!.ToString().Should().Be("/login?external=error&provider=google&reason=failed");
    }
}
