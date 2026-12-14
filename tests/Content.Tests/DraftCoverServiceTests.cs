using System.IO.Compression;
using DijitalAtolye.Content.API.Bundles;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public sealed class DraftCoverServiceTests
{
    private static MemoryStream Zip(params (string Path, byte[] Data)[] files)
    {
        var ms = new MemoryStream();
        using (var zip = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var (path, data) in files)
            {
                using var s = zip.CreateEntry(path).Open();
                s.Write(data);
            }
        }
        ms.Position = 0;
        return ms;
    }

    [Fact]
    public async Task Reads_kapak_png_from_top_level_folder_like_a_macos_zip()
    {
        // Gauss.zip düzeni: tek üst klasör + __MACOSX çöpü; 1.png daha önce gelse de kapak.png seçilmeli.
        var kapak = new byte[] { 0x89, 0x50, 0x4E, 0x47, 1, 2, 3 };
        await using var zip = Zip(
            ("Gauss/1.png", [9, 9, 9]),
            ("__MACOSX/Gauss/._kapak.png", [0, 5, 1, 6]),
            ("Gauss/index.html", "<html></html>"u8.ToArray()),
            ("Gauss/kapak.png", kapak));

        var cover = await DraftCoverService.ReadCoverAsync(zip, CancellationToken.None);

        cover.Should().NotBeNull();
        cover!.Data.Should().Equal(kapak);
        cover.ContentType.Should().Be("image/png");
    }

    [Fact]
    public async Task Uses_jpeg_content_type_for_jpg_cover()
    {
        await using var zip = Zip(("index.html", [1]), ("kapak.jpg", [1, 2]));

        var cover = await DraftCoverService.ReadCoverAsync(zip, CancellationToken.None);

        cover!.ContentType.Should().Be("image/jpeg");
    }

    [Fact]
    public async Task Returns_null_when_package_has_no_image()
    {
        await using var zip = Zip(("index.html", [1]), ("app.js", [2]), ("logo.svg", [3]));

        var cover = await DraftCoverService.ReadCoverAsync(zip, CancellationToken.None);

        cover.Should().BeNull();
    }

    [Fact]
    public async Task Skips_cover_larger_than_limit()
    {
        var big = new byte[CoverPicker.MaxCoverBytes + 1];
        await using var zip = Zip(("index.html", [1]), ("kapak.png", big));

        var cover = await DraftCoverService.ReadCoverAsync(zip, CancellationToken.None);

        cover.Should().BeNull();
    }

    [Fact]
    public void Cover_key_is_per_version_under_draft_prefix()
    {
        var id = Guid.Parse("0f8fad5b-d9cb-469f-a165-70867728950e");

        DraftCoverService.KeyFor(id).Should().Be("draft-covers/0f8fad5bd9cb469fa16570867728950e");
    }
}
