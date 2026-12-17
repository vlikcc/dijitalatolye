using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using DijitalAtolye.Review.API.Domain;
using DijitalAtolye.Review.API.Persistence;
using MassTransit;
using Microsoft.EntityFrameworkCore;

namespace DijitalAtolye.Review.API.Consumers;

/// <summary>
/// Silinen içeriğin tüm inceleme kayıtlarını İptal yapar: bekleyenler editör kuyruğundan, karara bağlanmışlar
/// karar geçmişinden çıkar. Karar bilgisi kayıtta kalır; editörün haftalık sayıları bu yüzden değişmez.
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
        var items = await _db.ReviewItems
            .Where(r => r.ContentId == contentId && r.Status != ReviewStatus.Cancelled)
            .ToListAsync(context.CancellationToken);
        if (items.Count == 0)
            return;
        foreach (var item in items)
            item.Status = ReviewStatus.Cancelled;
        await _db.SaveChangesAsync(context.CancellationToken);
        _logger.LogInformation("Silinen içerik {ContentId} için {Count} inceleme kaydı iptal edildi", contentId, items.Count);
    }
}
