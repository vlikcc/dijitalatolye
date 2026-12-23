using System.Net;
using System.Text;
using System.Text.Json;
using DijitalAtolye.Content.API.Domain;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using NSubstitute;

namespace DijitalAtolye.Content.API.AiExtraction.Tests;

public sealed class DeepSeekMetadataExtractorTests
{
    [Fact]
    public async Task ExtractAsync_TwoPhase_ReturnsMergedMetadataAndFiltersHallucinatedCodes()
    {
        var draftJson = """
        {
          "title": "Kesirler Etkileşimli Ders",
          "description": "Pizza dilimleri üzerinden kesir kavramı.",
          "subject": "Matematik",
          "gradeLevels": [5],
          "confidence": 0.83
        }
        """;
        var outcomesJson = """{"outcomeCodes":["M.5.1.1.1","UYDURMA.9.9.9"]}""";

        var handler = new ScriptedHandler([Ok(draftJson), Ok(outcomesJson)]);
        var http = new HttpClient(handler);

        var catalog = Substitute.For<ICatalogOutcomeProvider>();
        catalog.GetAsync("Matematik", 5, Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(new List<CatalogOutcomeDto>
            {
                new("M.5.1.1.1", "Doğal sayıları okur ve yazar."),
                new("M.5.1.1.2", "Basamak değerini belirler."),
            });

        var sut = NewSut(http, catalog);

        var result = await sut.ExtractAsync("örnek metin", ContentType.DigitalContent, CancellationToken.None);

        result.Title.Should().Be("Kesirler Etkileşimli Ders");
        result.Subject.Should().Be("Matematik");
        result.GradeLevels.Should().Equal(5);
        result.GameKind.Should().BeNull();
        result.OutcomeCodes.Should().ContainSingle().Which.Should().Be("M.5.1.1.1");
        result.Confidence.Should().BeApproximately(0.83, 0.001);
        result.CandidateOutcomeCount.Should().Be(2);
        result.RawDraftResponse.Should().NotBeNull();
        result.RawOutcomesResponse.Should().NotBeNull();

        handler.CallCount.Should().Be(2, "iki aşamalı çağrı: draft + outcomes");
        await catalog.Received(1).GetAsync("Matematik", 5, Arg.Any<int>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExtractAsync_DraftPromptListsCatalogSubjects()
    {
        var draftJson = """{"title":"Robot","subject":"Robotik Kodlama","gradeLevels":[6],"tags":[],"confidence":0.7}""";
        var handler = new ScriptedHandler([Ok(draftJson), Ok("""{"outcomeCodes":["RK1.1.1"]}""")]);
        var catalog = Substitute.For<ICatalogOutcomeProvider>();
        catalog.GetSubjectNamesAsync(Arg.Any<CancellationToken>())
            .Returns(new List<string> { "Matematik", "Robotik Kodlama", "Oyun ve Oyun Etkinlikleri (Satranç)" });
        catalog.GetAsync("Robotik Kodlama", 6, Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(new List<CatalogOutcomeDto> { new("RK1.1.1", "Robotik sistemlere ilişkin temel kavramları sınıflandırabilme") });

        var result = await NewSut(new HttpClient(handler), catalog).ExtractAsync("robot kodlama", ContentType.DigitalContent, CancellationToken.None);

        handler.Bodies[0].Should().Contain("Geçerli dersler: Matematik, Robotik Kodlama, Oyun ve Oyun Etkinlikleri (Satranç)");
        result.Subject.Should().Be("Robotik Kodlama");
        result.OutcomeCodes.Should().Equal("RK1.1.1");
    }

    [Fact]
    public async Task ExtractAsync_FallsBackToDefaultSubjectsWhenCatalogHasNone()
    {
        var draftJson = """{"title":"X","subject":null,"gradeLevels":[],"tags":[],"confidence":0.1}""";
        var handler = new ScriptedHandler([Ok(draftJson)]);
        var catalog = Substitute.For<ICatalogOutcomeProvider>();
        catalog.GetSubjectNamesAsync(Arg.Any<CancellationToken>()).Returns(new List<string>());

        await NewSut(new HttpClient(handler), catalog).ExtractAsync("metin", ContentType.DigitalContent, CancellationToken.None);

        handler.Bodies[0].Should().Contain("Geçerli dersler: Matematik, Türkçe, Fen Bilimleri, Sosyal Bilgiler, İngilizce");
    }

    [Fact]
    public async Task ExtractAsync_SkipsOutcomeCallWhenSubjectAndGradeAreNull()
    {
        var draftJson = """{"title":"X","subject":null,"gradeLevels":[],"tags":[],"confidence":0.1}""";
        var handler = new ScriptedHandler([Ok(draftJson)]);
        var http = new HttpClient(handler);

        var catalog = Substitute.For<ICatalogOutcomeProvider>();
        var sut = NewSut(http, catalog);

        var result = await sut.ExtractAsync("metin", ContentType.DigitalContent, CancellationToken.None);

        result.OutcomeCodes.Should().BeEmpty();
        result.CandidateOutcomeCount.Should().Be(0);
        handler.CallCount.Should().Be(1, "subject ve grade yoksa ikinci LLM çağrısı yapılmamalı");
        await catalog.DidNotReceive().GetAsync(Arg.Any<string?>(), Arg.Any<int?>(), Arg.Any<int>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ExtractAsync_SkipsOutcomeCallWhenCatalogIsEmpty()
    {
        var draftJson = """{"subject":"Matematik","gradeLevels":[5],"tags":[],"confidence":0.5}""";
        var handler = new ScriptedHandler([Ok(draftJson)]);
        var http = new HttpClient(handler);

        var catalog = Substitute.For<ICatalogOutcomeProvider>();
        catalog.GetAsync(Arg.Any<string?>(), Arg.Any<int?>(), Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(Array.Empty<CatalogOutcomeDto>());

        var sut = NewSut(http, catalog);

        var result = await sut.ExtractAsync("metin", ContentType.DigitalContent, CancellationToken.None);

        result.OutcomeCodes.Should().BeEmpty();
        result.CandidateOutcomeCount.Should().Be(0);
        handler.CallCount.Should().Be(1, "katalog boşsa outcome çağrısı yapılmamalı");
    }

    [Fact]
    public async Task ExtractAsync_OutcomeParseFailure_DoesNotFailWholeRequest()
    {
        var draftJson = """{"subject":"Matematik","gradeLevels":[5],"tags":[],"confidence":0.7}""";
        var handler = new ScriptedHandler([Ok(draftJson), Ok("{bozuk")]);
        var http = new HttpClient(handler);

        var catalog = Substitute.For<ICatalogOutcomeProvider>();
        catalog.GetAsync("Matematik", 5, Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(new List<CatalogOutcomeDto> { new("M.5.1.1.1", "test") });

        var sut = NewSut(http, catalog);

        var result = await sut.ExtractAsync("metin", ContentType.DigitalContent, CancellationToken.None);

        result.Subject.Should().Be("Matematik");
        result.OutcomeCodes.Should().BeEmpty();
        result.CandidateOutcomeCount.Should().Be(1);
    }

    [Fact]
    public async Task ExtractAsync_Lesson_PicksThemeAndTopicOnlyFromCatalogAcrossGrades()
    {
        var handler = new ScriptedHandler(
        [
            Ok("""{"title":"X","subject":"Matematik","gradeLevels":[6,5,40],"confidence":0.7}"""),
            Ok("""{"theme":"Geometrik Şekiller","topic":"Uydurma Konu","outcomeCodes":[]}"""),
        ]);
        var catalog = Substitute.For<ICatalogOutcomeProvider>();
        catalog.GetThemesAsync("Matematik", 5, Arg.Any<CancellationToken>())
            .Returns(new List<CatalogThemeDto> { new("Geometrik Şekiller", ["Açı Ölçme"]) });
        catalog.GetThemesAsync("Matematik", 6, Arg.Any<CancellationToken>())
            .Returns(new List<CatalogThemeDto> { new("Geometrik Şekiller", ["Üçgenler"]) });

        var result = await NewSut(new HttpClient(handler), catalog)
            .ExtractAsync("metin", ContentType.DigitalContent, CancellationToken.None);

        result.GradeLevels.Should().Equal(5, 6);
        result.Theme.Should().Be("Geometrik Şekiller");
        result.Topic.Should().BeNull("listede olmayan konu önerilmez");
        handler.Bodies[1].Should().Contain("Açı Ölçme").And.Contain("Üçgenler");
    }

    [Fact]
    public async Task ExtractAsync_Game_SuggestsOnlyStagesAndGameKind()
    {
        // Model fazladan ders/kazanım döndürse de oyunda yok sayılır.
        var handler = new ScriptedHandler([Ok("""
            {"title":"Kale","description":"d","stages":["İlkokul","Ortaokul"],"gameKind":"Strateji","subject":"Matematik",
             "gradeLevels":[5],"outcomeCodes":["M.5.1.1.1"],"confidence":0.9}
            """)]);
        var catalog = Substitute.For<ICatalogOutcomeProvider>();

        var result = await NewSut(new HttpClient(handler), catalog).ExtractAsync("metin", ContentType.Game, CancellationToken.None);

        result.GradeLevels.Should().Equal(1, 2, 3, 4, 5, 6, 7, 8);
        result.GameKind.Should().Be("Strateji");
        result.Subject.Should().BeNull();
        result.OutcomeCodes.Should().BeEmpty();
        handler.CallCount.Should().Be(1, "oyunda kazanım araması yapılmaz");
        handler.Bodies[0].Should().NotContain("outcomeCodes").And.NotContain("Geçerli dersler");
        catalog.ReceivedCalls().Should().BeEmpty();
    }

    [Fact]
    public async Task ExtractAsync_EBook_SuggestsOnlyStages()
    {
        var handler = new ScriptedHandler([Ok("""{"title":"Masal","stages":["Okul Öncesi"],"gameKind":"Eğitimsel","confidence":0.9}""")]);

        var result = await NewSut(new HttpClient(handler), Substitute.For<ICatalogOutcomeProvider>())
            .ExtractAsync("metin", ContentType.EBook, CancellationToken.None);

        result.GradeLevels.Should().Equal(0);
        result.GameKind.Should().BeNull();
        handler.CallCount.Should().Be(1);
    }

    [Fact]
    public async Task ExtractAsync_InvalidDraftJson_Throws()
    {
        var handler = new ScriptedHandler([Ok("{bozuk")]);
        var http = new HttpClient(handler);
        var sut = NewSut(http, Substitute.For<ICatalogOutcomeProvider>());

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            sut.ExtractAsync("metin", ContentType.DigitalContent, CancellationToken.None));
    }

    [Fact]
    public async Task ExtractAsync_NonSuccessHttpStatus_Throws()
    {
        var handler = new ScriptedHandler([new HttpResponseMessage(HttpStatusCode.InternalServerError)
        {
            Content = new StringContent("error", Encoding.UTF8, "text/plain"),
        }]);
        var http = new HttpClient(handler);
        var sut = NewSut(http, Substitute.For<ICatalogOutcomeProvider>());

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            sut.ExtractAsync("metin", ContentType.DigitalContent, CancellationToken.None));
    }

    private static DeepSeekMetadataExtractor NewSut(HttpClient http, ICatalogOutcomeProvider catalog) =>
        new(http,
            Options.Create(new DeepSeekExtractorOptions { Endpoint = "https://example.com/v1", ApiKey = "test", Model = "deepseek-chat" }),
            catalog,
            NullLogger<DeepSeekMetadataExtractor>.Instance);

    private static HttpResponseMessage Ok(string modelContent)
    {
        var payload = new
        {
            choices = new[] { new { message = new { role = "assistant", content = modelContent } } },
            usage = new { prompt_tokens = 0, completion_tokens = 0 },
        };
        var body = JsonSerializer.Serialize(payload);
        return new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(body, Encoding.UTF8, "application/json"),
        };
    }

    private sealed class ScriptedHandler : HttpMessageHandler
    {
        private readonly Queue<HttpResponseMessage> _queue;
        public int CallCount { get; private set; }
        public List<string> Bodies { get; } = [];
        public ScriptedHandler(IEnumerable<HttpResponseMessage> responses) => _queue = new Queue<HttpResponseMessage>(responses);

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            CallCount++;
            Bodies.Add(System.Text.RegularExpressions.Regex.Unescape(
                request.Content?.ReadAsStringAsync(cancellationToken).GetAwaiter().GetResult() ?? ""));
            if (_queue.Count == 0)
            {
                throw new InvalidOperationException($"Beklenenden fazla HTTP çağrısı (#{CallCount}).");
            }
            return Task.FromResult(_queue.Dequeue());
        }
    }
}
