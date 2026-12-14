using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using DijitalAtolye.Review.API.Domain;
using DijitalAtolye.Review.API.Persistence;
using MassTransit;
using Microsoft.EntityFrameworkCore;

namespace DijitalAtolye.Review.API.Consumers;

/// <summary>
/// Yazar içeriği incelemedeyken silerse bekleyen kayıt editör kuyruğundan çıkar (İptal).
/// Karara bağlanmış kayıtlar editör geçmişi için olduğu gibi kalır.
/// </summary>
public sealed class ContentDeletedConsumer : IConsumer<ContentDeletedV1>
{
    private readonly ReviewDbContext _db;
    private readonly ILogger<ContentDeletedConsumer> _logger;

    public ContentDeletedConsumer(ReviewDbContext db, ILogger<ContentDeletedConsumer> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<ContentDeletedV1> context)
    {
        var contentId = context.Message.ContentId;
        var pending = await _db.ReviewItems
            .Where(r => r.ContentId == contentId && (r.Status == ReviewStatus.Queued || r.Status == ReviewStatus.Assigned))
            .ToListAsync(context.CancellationToken);
        if (pending.Count == 0)
            return;
        foreach (var item in pending)
            item.Status = ReviewStatus.Cancelled;
        await _db.SaveChangesAsync(context.CancellationToken);
        _logger.LogInformation("Silinen içerik {ContentId} için {Count} inceleme kaydı iptal edildi", contentId, pending.Count);
    }
}
