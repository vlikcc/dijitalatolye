using DijitalAtolye.Content.API.Consumers;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public sealed class AiRejectReasonTests
{
    [Fact]
    public void Low_score_explains_quality_score_and_reason() =>
        AIModerationCompletedConsumer.BuildAiRejectReason([], 22, " Metin yok. ")
            .Should().Be("Yapay zekâ ön incelemesinde kalite puanı düşük kaldı (100 üzerinden 22). Gerekçe: Metin yok.");

    [Fact]
    public void Content_that_cannot_open_names_the_missing_file() =>
        AIModerationCompletedConsumer.BuildAiRejectReason([], 87, "x", "Gerekli dosyalar pakette yok: js/oyun.js")
            .Should().Be("İçerik açılamıyor. Gerekli dosyalar pakette yok: js/oyun.js");

    [Fact]
    public void Security_finding_is_named_without_score() =>
        AIModerationCompletedConsumer.BuildAiRejectReason(["oyun.js: yüksek riskli API 'eval('"], 90, "İyi")
            .Should().Be("Yapay zekâ ön incelemesinde güvenlik sorunu bulundu: oyun.js: yüksek riskli API 'eval('");
}
