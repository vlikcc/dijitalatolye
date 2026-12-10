using DijitalAtolye.Content.API.Bundles;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public sealed class CoverPickerTests
{
    private static (string, long) F(string path, long size = 1024) => (path, size);

    [Fact]
    public void Prefers_file_named_kapak_over_shallower_images()
    {
        var cover = CoverPicker.Pick([F("logo.png"), F("img/kapak.jpg"), F("index.html")]);

        cover.Should().Be("img/kapak.jpg");
    }

    [Theory]
    [InlineData("cover.webp")]
    [InlineData("Thumbnail.PNG")]
    [InlineData("assets/thumb.jpeg")]
    public void Accepts_cover_thumbnail_names_case_insensitively(string name)
    {
        CoverPicker.Pick([F("a/b/zzz.png"), F(name)]).Should().Be(name);
    }

    [Fact]
    public void Falls_back_to_shallowest_image_then_name_order()
    {
        var cover = CoverPicker.Pick([F("a/b/x.png"), F("b.png"), F("a.jpg"), F("index.html")]);

        cover.Should().Be("a.jpg");
    }

    [Fact]
    public void Skips_macos_metadata_hidden_oversized_and_non_images()
    {
        var cover = CoverPicker.Pick([
            F("__MACOSX/kapak.png"),
            F(".kapak.png"),
            F("kapak.gif"),
            F("big/kapak.png", CoverPicker.MaxCoverBytes + 1),
            F("empty.png", 0),
            F("styles.css"),
        ]);

        cover.Should().BeNull();
    }

    [Fact]
    public void Normalizes_backslashes_and_leading_slash()
    {
        CoverPicker.Pick([F(@"\img\kapak.png")]).Should().Be("img/kapak.png");
    }
}
