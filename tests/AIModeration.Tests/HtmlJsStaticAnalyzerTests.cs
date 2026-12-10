using DijitalAtolye.AIModeration.API.StaticAnalysis;
using FluentAssertions;

namespace DijitalAtolye.AIModeration.Tests;

public sealed class HtmlJsStaticAnalyzerTests
{
    private readonly HtmlJsStaticAnalyzer _analyzer = new();

    [Fact]
    public async Task AnalyzeAsync_flags_eval_as_critical()
    {
        var html = "<html><body><script>eval('1')</script></body></html>";
        var report = await _analyzer.AnalyzeAsync(html, new Dictionary<string, string>());

        report.CriticalIssues.Should().NotBeEmpty();
        report.Warnings.Should().BeEmpty();
    }

    [Fact]
    public async Task AnalyzeAsync_flags_localStorage_as_warning_not_critical()
    {
        var html = "<html><body><script>localStorage.setItem('x','1')</script></body></html>";
        var report = await _analyzer.AnalyzeAsync(html, new Dictionary<string, string>());

        report.CriticalIssues.Should().BeEmpty();
        report.Warnings.Should().Contain(w => w.Contains("localStorage", StringComparison.OrdinalIgnoreCase));
    }
    [Theory]
    [InlineData("function getToneMappingFunction( name, toneMapping ) { return name; }")]
    [InlineData("_setConsoleFunction( 'warn', message ); setConsoleFunction( fn );")]
    [InlineData("const r = retrieval( query );")]
    [InlineData("mydocument.cookie = 1; obj.mywindow.opener = null;")]
    [InlineData("const isFunction = (x) => typeof x === 'function';")]
    public async Task AnalyzeAsync_does_not_flag_identifiers_that_merely_contain_risky_names(string js)
    {
        var report = await _analyzer.AnalyzeAsync("<html></html>", new Dictionary<string, string> { ["vendor/lib.js"] = js });

        report.CriticalIssues.Should().BeEmpty();
    }

    [Theory]
    [InlineData("eval('1')", "eval(")]
    [InlineData("window.eval ('1')", "eval(")]
    [InlineData("const f = new Function('return 1');", "Function(")]
    [InlineData("document.write('<p>')", "document.write")]
    [InlineData("const c = window.document.cookie;", "document.cookie")]
    [InlineData("if (window.opener) {}", "window.opener")]
    [InlineData("navigator.geolocation.getCurrentPosition(cb)", "navigator.geolocation")]
    public async Task AnalyzeAsync_still_flags_real_risky_api_use(string js, string expected)
    {
        var report = await _analyzer.AnalyzeAsync("<html></html>", new Dictionary<string, string> { ["src/game.js"] = js });

        report.CriticalIssues.Should().ContainSingle().Which.Should().Contain($"'{expected}'");
    }

    [Fact]
    public async Task AnalyzeAsync_flags_network_calls_and_storage_as_warnings_only()
    {
        var js = "fetch('data.json'); window.localStorage.setItem('k','v'); new XMLHttpRequest();";
        var report = await _analyzer.AnalyzeAsync("<html></html>", new Dictionary<string, string> { ["src/save.js"] = js });

        report.CriticalIssues.Should().BeEmpty();
        report.Warnings.Should().Contain(w => w.Contains("localStorage"))
            .And.Contain(w => w.Contains("ağ çağrısı"));
    }
}
