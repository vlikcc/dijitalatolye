using System.IO.Compression;
using DijitalAtolye.Content.API.Bundles;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

/// <summary>Yükleme ekranından indirilen örnek oyun ZIP'i gerçekten yüklenebilir olmalı.</summary>
public sealed class SampleGameZipTests
{
    internal static string SampleZipPath()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        for (; dir is not null; dir = dir.Parent)
        {
            var path = Path.Combine(dir.FullName, "src", "Web", "dijitalatolye-web-ng", "public", "ornekler", "kesir-karsilastirma.zip");
            if (File.Exists(path))
                return path;
        }
        throw new FileNotFoundException("Örnek ZIP bulunamadı; scripts/build-sample-game.py ile üretin.");
    }

    [Fact]
    public async Task Sample_zip_passes_bundle_validation()
    {
        await using var zip = File.OpenRead(SampleZipPath());

        var result = await BundleValidator.ValidateAsync(zip, "kesir-karsilastirma.zip", null, CancellationToken.None);

        result.ManifestEntry.Should().Be("index.html");
        result.ManifestTitle.Should().Be("Kesir Karşılaştırma");
        result.ManifestVersion.Should().Be("1.0.0");
    }

    [Fact]
    public void Sample_zip_cover_is_picked_from_kapak_png()
    {
        using var archive = ZipFile.OpenRead(SampleZipPath());

        CoverPicker.Pick(archive.Entries.Select(e => (e.FullName, e.Length))).Should().Be("kapak.png");
    }
}
