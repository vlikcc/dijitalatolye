using DijitalAtolye.AIModeration.API.Pipeline;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Moderation;
using FluentAssertions;

namespace DijitalAtolye.AIModeration.Tests;

public sealed class ModerationDecisionRulesTests
{
    [Theory]
    [InlineData(90, 1, ModerationDecision.AutoReject)]
    [InlineData(90, 0, ModerationDecision.AutoApproveCandidate)]
    [InlineData(70, 0, ModerationDecision.NeedsReview)]
    [InlineData(50, 0, ModerationDecision.FlaggedForReview)]
    [InlineData(49, 0, ModerationDecision.AutoReject)]
    public void Decide_applies_score_and_critical_matrix(int score, int critical, ModerationDecision expected)
    {
        ModerationDecisionRules.Decide(score, critical).Should().Be(expected);
    }

    [Fact]
    public void Content_that_cannot_open_is_rejected_whatever_the_score() =>
        ModerationDecisionRules.Decide(87, 0, blocked: true).Should().Be(ModerationDecision.AutoReject);

    [Fact]
    public void Sensitivity_concern_goes_to_the_editor_flagged_not_rejected() =>
        ModerationDecisionRules.Decide(90, 0, needsAttention: true).Should().Be(ModerationDecision.FlaggedForReview);
}
