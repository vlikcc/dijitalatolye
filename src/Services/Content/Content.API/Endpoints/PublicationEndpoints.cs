using DijitalAtolye.BuildingBlocks.Authentication;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using DijitalAtolye.BuildingBlocks.Outbox;
using DijitalAtolye.Content.API.Bundles;
using DijitalAtolye.Content.API.Domain;
using DijitalAtolye.Content.API.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DijitalAtolye.Content.API.Endpoints;

/// <summary>
/// Editör ve adminler için yayından kaldırma / yeniden yayına alma. Kaldırılan içerik katalogdan ve
/// aramadan çıkar, oynatma bağlantısı kapanır, yayın kovasındaki dosyaları silinir; yazara bildirim gider.
/// </summary>
public static class PublicationEndpoints
{
    public const int ReasonMaxLength = 500;

    public static IEndpointRouteBuilder MapPublicationEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/contents").WithTags("Publication")
            .RequireAuthorization(Policies.EditorOrAbove);

        group.MapPost("/{id:guid}/unpublish", async (
            Guid id,
            [FromBody] UnpublishRequest? body,
            ICurrentUser current,
            ContentDbContext db,
            PublishedBundleService bundles,
            IOutboxWriter outbox,
            ILoggerFactory loggers,
            CancellationToken ct) =>
        {
            if (current.UserId is null)
                return Results.Unauthorized();
            var reason = string.IsNullOrWhiteSpace(body?.Reason) ? null : body!.Reason!.Trim();
            if (reason is { Length: > ReasonMaxLength })
                return Results.BadRequest(new { error = $"Gerekçe en fazla {ReasonMaxLength} karakter olabilir." });

            var content = await db.Contents.FirstOrDefaultAsync(c => c.Id == id, ct);
            if (content is null)
                return Results.NotFound();
            if (!content.CanTransitionTo(ContentState.Unpublished))
                return Results.Conflict(new { error = $"Yalnızca yayındaki içerik yayından kaldırılabilir (mevcut durum: {content.State})." });

            content.TransitionTo(ContentState.Unpublished);
            // Dosyalar silinemese de durum değişikliği içeriği gizler (oynatma uç noktası yalnızca yayındakini açar).
            try
            {
                await bundles.RemoveAsync(content, ct);
            }
            catch (Exception ex)
            {
                loggers.CreateLogger("Publication").LogError(ex, "İçerik {ContentId} yayın dosyaları silinemedi", content.Id);
            }

            await outbox.WriteAsync(new ContentUnpublishedV1
            {
                ContentId = content.Id,
                AuthorUserId = content.AuthorUserId,
                Title = content.Title,
                UnpublishedByUserId = current.UserId.Value,
                Reason = reason,
            }, ct: ct);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { content.Id, State = content.State.ToString() });
        });

        group.MapPost("/{id:guid}/republish", async (
            Guid id,
            ContentDbContext db,
            PublishedBundleService bundles,
            IOutboxWriter outbox,
            CancellationToken ct) =>
        {
            var content = await db.Contents.Include(c => c.Versions).FirstOrDefaultAsync(c => c.Id == id, ct);
            if (content is null)
                return Results.NotFound();
            if (content.State != ContentState.Unpublished || !content.CanTransitionTo(ContentState.Published))
                return Results.Conflict(new { error = $"Yalnızca yayından kaldırılmış içerik yeniden yayına alınabilir (mevcut durum: {content.State})." });
            if (content.CurrentVersionId is null || string.IsNullOrWhiteSpace(content.Slug))
                return Results.Conflict(new { error = "İçeriğin yayınlanabilir bir sürümü yok." });

            await bundles.ExtractAsync(content, ct);
            content.TransitionTo(ContentState.Published);
            // Arama dizinine geri ekler; IsReplay sayesinde yazara "yayında" bildirimi ve analitik olayı tekrarlanmaz.
            await outbox.WriteAsync(ContentPublishedEventFactory.Create(content, isReplay: true), ct: ct);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { content.Id, State = content.State.ToString(), content.Slug });
        });

        return routes;
    }
}

public sealed record UnpublishRequest(string? Reason);
