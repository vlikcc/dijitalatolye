using System.Text.Json;
using DijitalAtolye.AIModeration.API.Pipeline;
using FluentAssertions;

namespace DijitalAtolye.AIModeration.Tests;

public sealed class PreReviewCriteriaTests
{
    private const string GoodHtml =
        "<script src=\"/da-sdk.js\"></script><meta name=\"viewport\" content=\"width=device-width\"><link rel=\"stylesheet\" href=\"css/stil.css\"><script src=\"./js/oyun%20kodu.js?v=2\"></script><p>Oyna</p>";

    [Fact]
    public void Complete_offline_game_passes_every_bundle_check() =>
        PreReviewCriteria.CheckBundle(Bundle(GoodHtml, "addEventListener('resize', f); el.requestFullscreen();"))
            .Should().HaveCount(4).And.OnlyContain(r => r.Score == 100);

    [Theory]
    [InlineData("<script src=\"js/yok.js\"></script>")]
    [InlineData("<script src=\"/js/oyun kodu.js\"></script>")]
    [InlineData("")]
    public void Game_with_missing_files_does_not_open(string html) =>
        Check(Bundle(html, "x"), "opens").Should().Be(0);

    [Theory]
    [InlineData("<script src=\"https://cdn.jsdelivr.net/npm/three\"></script>", "x", 0)]
    [InlineData("<p>x</p>", "import * as T from 'https://unpkg.com/three';", 0)]
    [InlineData("<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2\">", "x", 50)]
    [InlineData("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>", "const NS = 'http://www.w3.org/2000/svg';", 100)]
    public void External_dependencies_lower_the_standalone_score(string html, string js, int expected) =>
        Check(Bundle(html, js), "standalone").Should().Be(expected);

    [Fact]
    public void Eight_criteria_are_weighted_equally()
    {
        var checks = PreReviewCriteria.CheckBundle(Bundle(GoodHtml, "addEventListener('resize', f); el.requestFullscreen();"));

        var (score, summary, json, blocking, warning) = PreReviewCriteria.Combine("Game", checks,
            """{"score":5,"summary":"Özet","rubric":{"startPage":{"score":100,"rationale":"a"},"instructions":{"score":0,"rationale":"Kural yok."},"languageQuality":{"score":100,"rationale":"b"},"sensitivity":{"score":100,"rationale":"c"}}}""");

        blocking.Should().BeNull();
        warning.Should().BeNull();
        score.Should().Be(88, "sekiz kriterden yedisi tam: 87,5");
        summary.Should().Be("Nasıl oynanır kuralları: Kural yok.");
        using var doc = JsonDocument.Parse(json);
        doc.RootElement.GetProperty("rubric").EnumerateObject().Should().HaveCount(8);
        doc.RootElement.GetProperty("score").GetInt32().Should().Be(88);
    }

    [Theory]
    [InlineData("bozuk")]
    [InlineData("[]")]
    [InlineData("""{"score":"x","rubric":[]}""")]
    public void Unusable_llm_answer_counts_as_neutral(string llmJson)
    {
        var checks = PreReviewCriteria.CheckBundle(Bundle(GoodHtml, "addEventListener('resize', f); el.requestFullscreen();"));

        PreReviewCriteria.Combine("Game", checks, llmJson).Score.Should().Be(75);
    }

    [Fact]
    public void Ebooks_have_six_equal_criteria_without_start_page_and_instructions()
    {
        var checks = PreReviewCriteria.CheckBundle(Bundle(GoodHtml, "addEventListener('resize', f); el.requestFullscreen();"));

        var (score, _, json, _, warning) = PreReviewCriteria.Combine("EBook", checks,
            """{"rubric":{"startPage":{"score":0},"languageQuality":{"score":100},"sensitivity":{"score":40}}}""");

        score.Should().Be(90);
        warning.Should().NotBeNull();
        using var doc = JsonDocument.Parse(json);
        doc.RootElement.GetProperty("rubric").EnumerateObject().Select(p => p.Name)
            .Should().BeEquivalentTo("opens", "devices", "fullscreen", "standalone", "languageQuality", "sensitivity");
    }

    [Fact]
    public void Missing_script_is_reported_as_blocking_issue()
    {
        var checks = PreReviewCriteria.CheckBundle(Bundle("<script src=\"js/yok.js\"></script>", "x"));

        PreReviewCriteria.Combine("Game", checks, "{}").BlockingIssue.Should().Contain("js/yok.js");
    }

    private static int Check(BundleContents bundle, string key) =>
        PreReviewCriteria.CheckBundle(bundle).Single(r => r.Key == key).Score;

    private static BundleContents Bundle(string html, string js) => new(
        "oyun/index.html",
        html,
        new Dictionary<string, string> { ["oyun/js/oyun kodu.js"] = js },
        "body{margin:0}",
        new HashSet<string> { "oyun/index.html", "oyun/js/oyun kodu.js", "oyun/css/stil.css" });
}
