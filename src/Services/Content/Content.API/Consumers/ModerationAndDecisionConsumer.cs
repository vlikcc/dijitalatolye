using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Moderation;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Review;
using DijitalAtolye.BuildingBlocks.Outbox;
using DijitalAtolye.Content.API.Bundles;
using DijitalAtolye.Content.API.Domain;
using DijitalAtolye.Content.API.Persistence;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Minio;
using Minio.DataModel.Args;

namespace DijitalAtolye.Content.API.Consumers;

/// <summary>
/// AI moderation tamamlandığında durumu günceller. AutoReject ise içerik direkt reddedilir,
/// aksi halde editör inceleme aşamasına geçer.
/// </summary>
public sealed class AIModerationCompletedConsumer : IConsumer<AIModerationCompletedV1>
{
    private readonly ContentDbContext _db;
    private readonly ILogger<AIModerationCompletedConsumer> _logger;

    public AIModerationCompletedConsumer(ContentDbContext db, ILogger<AIModerationCompletedConsumer> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<AIModerationCompletedV1> context)
    {
        var msg = context.Message;
        var content = await _db.Contents.FirstOrDefaultAsync(c => c.Id == msg.ContentId, context.CancellationToken);
        if (content is null)
        {
            _logger.LogWarning("Content {ContentId} not found for AIModerationCompleted", msg.ContentId);
            return;
        }

        if (content.State == ContentState.Submitted)
        {
            content.TransitionTo(ContentState.AIReviewing);
        }
        if (content.State == ContentState.AIReviewing)
        {
            content.TransitionTo(ContentState.AIReviewed);
        }

        if (msg.Decision == ModerationDecision.AutoReject)
        {
            content.AutoRejectReason = BuildAiRejectReason(msg.CriticalFlags, msg.Score, msg.Summary, msg.BlockingIssue);
            content.TransitionTo(ContentState.AutoRejected);
        }
        else if (content.State == ContentState.AIReviewed)
        {
            content.TransitionTo(ContentState.EditorReviewing);
        }

        await _db.SaveChangesAsync(context.CancellationToken);
    }

    /// <summary>
    /// Ret gerekçesini öğretmenin anlayacağı Türkçe metne çevirir: güvenlik bulgusu varsa bulgular,
    /// içerik açılamıyorsa nedeni, yoksa kalite puanı (yüksek olan iyidir) ve AI'ın kısa gerekçesi.
    /// </summary>
    public static string BuildAiRejectReason(IReadOnlyCollection<string>? criticalFlags, int score, string? summary, string? blockingIssue = null)
    {
        var flags = criticalFlags?.Where(f => !string.IsNullOrWhiteSpace(f)).ToArray() ?? Array.Empty<string>();
        if (flags.Length > 0)
            return $"Yapay zekâ ön incelemesinde güvenlik sorunu bulundu: {string.Join("; ", flags)}";

        if (!string.IsNullOrWhiteSpace(blockingIssue))
            return $"İçerik açılamıyor. {blockingIssue.Trim()}";

        var baseMsg = $"Yapay zekâ ön incelemesinde kalite puanı düşük kaldı (100 üzerinden {score})";
        return string.IsNullOrWhiteSpace(summary) ? $"{baseMsg}." : $"{baseMsg}. Gerekçe: {summary.Trim()}";
    }
}

/// <summary>
/// Editör karar verince içerik durumunu günceller; onaylandıysa publish + ContentPublished yayınla.
/// </summary>
public sealed class EditorDecisionMadeConsumer : IConsumer<EditorDecisionMadeV1>
{
    private readonly ContentDbContext _db;
    private readonly IOutboxWriter _outbox;
    private readonly PublishedBundleService _bundles;
    private readonly ILogger<EditorDecisionMadeConsumer> _logger;

    public EditorDecisionMadeConsumer(
        ContentDbContext db,
        IOutboxWriter outbox,
        PublishedBundleService bundles,
        ILogger<EditorDecisionMadeConsumer> logger)
    {
        _db = db;
        _outbox = outbox;
        _bundles = bundles;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<EditorDecisionMadeV1> context)
    {
        var msg = context.Message;
        var content = await _db.Contents.Include(c => c.Versions)
            .FirstOrDefaultAsync(c => c.Id == msg.ContentId, context.CancellationToken);
        if (content is null)
        {
            _logger.LogWarning("Content {ContentId} not found for EditorDecision", msg.ContentId);
            return;
        }

        switch (msg.Decision)
        {
            case EditorDecision.Approved:
                if (content.State == ContentState.EditorReviewing)
                {
                    content.SetEditorNote(null);
                    content.TransitionTo(ContentState.Approved);
                    if (content.CanTransitionTo(ContentState.Published))
                    {
                        content.Slug ??= GenerateSlug(content.Title);
                        await _bundles.ExtractAsync(content, context.CancellationToken);
                        content.TransitionTo(ContentState.Published);
                        await _outbox.WriteAsync(ContentPublishedEventFactory.Create(content), ct: context.CancellationToken);
                        DijitalAtolye.BuildingBlocks.WebHostExtensions.DomainMetrics.ContentPublished.Add(1);
                    }
                }
                break;

            case EditorDecision.Rejected:
                if (content.State == ContentState.EditorReviewing)
                {
                    content.SetEditorNote(msg.Comment);
                    content.TransitionTo(ContentState.Rejected);
                }
                break;

            case EditorDecision.RevisionRequested:
                if (content.State == ContentState.EditorReviewing)
                {
                    content.SetEditorNote(msg.Comment);
                    content.TransitionTo(ContentState.RevisionRequested);
                }
                break;
        }

        await _db.SaveChangesAsync(context.CancellationToken);
    }

    private static string GenerateSlug(string title)
    {
        var lower = title.ToLowerInvariant()
            .Replace("ç", "c").Replace("ğ", "g").Replace("ı", "i")
            .Replace("ö", "o").Replace("ş", "s").Replace("ü", "u");
        var sb = new System.Text.StringBuilder(lower.Length + 8);
        foreach (var c in lower)
        {
            if (char.IsLetterOrDigit(c))
                sb.Append(c);
            else if (sb.Length == 0 || sb[^1] != '-')
                sb.Append('-');
        }
        return sb.ToString().Trim('-') + "-" + Convert.ToHexString(Guid.NewGuid().ToByteArray()[..3]).ToLowerInvariant();
    }
}
