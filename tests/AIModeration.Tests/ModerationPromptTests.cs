using System.IO.Compression;
using DijitalAtolye.AIModeration.API.Pipeline;
using DijitalAtolye.AIModeration.API.StaticAnalysis;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using FluentAssertions;

namespace DijitalAtolye.AIModeration.Tests;

public sealed class ModerationPromptTests
{
    private static readonly StaticAnalysisReport CleanReport = new([], [], [], string.Empty);

    [Theory]
    [InlineData("Game")]
    [InlineData("EBook")]
    public void Games_and_ebooks_are_not_judged_by_outcomes(string type)
    {
        var system = PromptTemplates.SystemPromptFor(type);
        var user = ModerationPromptBuilder.BuildUserPrompt(Submitted(type), CleanReport, "<p>x</p>", new Dictionary<string, string>());

        system.Should().NotContain("pedagogicalFit").And.Contain("İSTENMEZ");
        user.Should().Contain("Kademeler: İlkokul, Ortaokul").And.NotContain("kazanım").And.NotContain("Dersler");
    }

    [Theory]
    [InlineData("DigitalContent")]
    [InlineData(null)]
    public void Lessons_send_outcomes_only_as_context(string? type)
    {
        var system = PromptTemplates.SystemPromptFor(type);
        system.Should().Contain("DERS İÇERİĞİ").And.Contain("startPage").And.NotContain("pedagogicalFit");
        ModerationPromptBuilder.BuildUserPrompt(Submitted(type), CleanReport, "<p>x</p>", new Dictionary<string, string>())
            .Should().Contain("Hedeflenen kazanımlar: MAT.3.2.4");
    }

    [Fact]
    public void Prompt_contains_rules_text_that_comes_after_long_svg_icons()
    {
        var html = $"<title>Oyun</title><body><button title=\"Ana Sayfa\"><svg><path d=\"{new string('M', 9000)}\"/></svg></button>"
            + "<script>gizliKod()</script><div style=\"display:none\"><h2>Nasıl Oynanır?</h2><p>At <b>L</b> şeklinde ilerler.</p></div></body>";

        var text = ModerationPromptBuilder.VisibleText(html);

        text.Should().Contain("Nasıl Oynanır?").And.Contain("Ana Sayfa").And.Contain("şeklinde ilerler.");
        text.Should().NotContain("MMM").And.NotContain("gizliKod");
    }

    [Fact]
    public void Mac_metadata_is_scanned_but_not_sampled_and_own_code_is_sampled_before_libraries()
    {
        using var ms = new MemoryStream();
        using (var zip = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
        {
            Add(zip, "__MACOSX/oyun/._index.html", "Mac OS X");
            Add(zip, "__MACOSX/oyun/js/._oyun.js", "Mac OS X");
            Add(zip, "oyun/index.html", "<p>Merhaba</p>");
            Add(zip, "oyun/js/models-bundle.js", "MODEL");
            Add(zip, "oyun/js/vendor/three.js", "THREE");
            Add(zip, "oyun/js/oyun.js", "KENDI_KODU");
        }

        var bundle = ModerationPromptBuilder.ReadBundle(ms, "index.html");
        var (html, js) = (bundle.EntryHtml, bundle.JsFiles);
        var prompt = ModerationPromptBuilder.BuildUserPrompt(Submitted("Game"), CleanReport, html, js);

        html.Should().Contain("Merhaba");
        js.Keys.Should().Contain("__MACOSX/oyun/js/._oyun.js", "güvenlik taraması yayına açılan her JS dosyasını görmeli");
        prompt.Should().Contain("KENDI_KODU").And.NotContain("Mac OS X");
    }

    private static void Add(ZipArchive zip, string path, string text)
    {
        using var w = new StreamWriter(zip.CreateEntry(path).Open());
        w.Write(text);
    }

    private static ContentSubmittedV1 Submitted(string? type) => new()
    {
        ContentId = Guid.NewGuid(),
        VersionId = Guid.NewGuid(),
        AuthorUserId = Guid.NewGuid(),
        ManifestEntry = "index.html",
        StorageKey = "k",
        Title = "Deneme",
        OutcomeCodes = type is "Game" or "EBook" ? [] : ["MAT.3.2.4"],
        Tags = [],
        GradeLevels = [1, 2, 3, 4, 5, 6, 7, 8],
        Subjects = type is "Game" or "EBook" ? [] : ["Matematik"],
        ContentType = type,
    };
}
