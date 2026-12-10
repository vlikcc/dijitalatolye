using System.IO.Compression;
using DijitalAtolye.AIModeration.API.StaticAnalysis;
using FluentAssertions;

namespace DijitalAtolye.AIModeration.Tests;

/// <summary>Yükleme ekranındaki örnek oyun statik analizde otomatik reddedilmemeli.</summary>
public sealed class SampleGameModerationTests
{
    [Fact]
    public async Task Sample_game_has_no_critical_or_external_findings()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        string? zipPath = null;
        for (; dir is not null && zipPath is null; dir = dir.Parent)
        {
            var path = Path.Combine(dir.FullName, "src", "Web", "dijitalatolye-web-ng", "public", "ornekler", "kesir-karsilastirma.zip");
            if (File.Exists(path))
                zipPath = path;
        }
        zipPath.Should().NotBeNull("örnek ZIP scripts/build-sample-game.py ile üretilmeli");

        using var archive = ZipFile.OpenRead(zipPath!);
        string Read(ZipArchiveEntry e)
        { using var r = new StreamReader(e.Open()); return r.ReadToEnd(); }
        var html = Read(archive.GetEntry("index.html")!);
        var js = archive.Entries.Where(e => e.FullName.EndsWith(".js", StringComparison.OrdinalIgnoreCase))
            .ToDictionary(e => e.FullName, Read);

        var report = await new HtmlJsStaticAnalyzer().AnalyzeAsync(html, js);

        report.CriticalIssues.Should().BeEmpty();
        report.ExternalUrls.Should().BeEmpty();
        report.Warnings.Should().BeEmpty();
    }
}
