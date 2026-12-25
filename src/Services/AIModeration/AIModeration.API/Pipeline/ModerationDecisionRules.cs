using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Moderation;

namespace DijitalAtolye.AIModeration.API.Pipeline;

public static class ModerationDecisionRules
{
    /// <summary>Bu puanın altı otomatik reddedilir; kalanını editör tüm kriterlerle değerlendirir.</summary>
    public const int RejectBelow = 50;

    /// <param name="blocked">İçerik açılamıyor: puana bakılmadan reddedilir.</param>
    /// <param name="needsAttention">Hassasiyet uyarısı var: puan yüksek olsa da işaretli incelemeye gider.</param>
    public static ModerationDecision Decide(int score, int criticalCount, bool blocked = false, bool needsAttention = false) =>
        criticalCount > 0 || blocked || score < RejectBelow ? ModerationDecision.AutoReject :
        needsAttention ? ModerationDecision.FlaggedForReview :
        score >= 85 ? ModerationDecision.AutoApproveCandidate :
        score >= 60 ? ModerationDecision.NeedsReview :
        ModerationDecision.FlaggedForReview;
}
