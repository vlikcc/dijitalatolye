using DijitalAtolye.Content.API.Endpoints;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public class PublicUrlTests
{
    private readonly ContentMinioOptions _options = new() { PublicEndpoint = "https://site.example/cdn/" };

    [Fact]
    public void PublicUrl_TurkishFolderName_IsAsciiAndRoundTrips()
    {
        const string key = "a/b/Ay'ın Evreleri/Çizim #1 %50.png";

        var url = _options.PublicUrl("yayin", key);

        url.Should().StartWith("https://site.example/cdn/yayin/a/b/Ay");
        url.All(c => c is > ' ' and < (char)127).Should().BeTrue("Location başlığı yalnızca ASCII kabul eder");
        Uri.UnescapeDataString(new Uri(url).AbsolutePath).Should().Be("/cdn/yayin/" + key);
    }

    [Fact]
    public void PublicUrl_PlainKey_IsUnchanged() =>
        _options.PublicUrl("yayin", "a/b/index.html").Should().Be("https://site.example/cdn/yayin/a/b/index.html");
}
