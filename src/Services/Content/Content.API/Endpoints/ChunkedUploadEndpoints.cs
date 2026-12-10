using DijitalAtolye.BuildingBlocks.Authentication;
using DijitalAtolye.BuildingBlocks.Outbox;
using DijitalAtolye.Content.API.Bundles;
using DijitalAtolye.Content.API.Persistence;
using Microsoft.AspNetCore.Mvc;
using Minio;

namespace DijitalAtolye.Content.API.Endpoints;

/// <summary>
/// Parçalı paket yüklemesi (Cloudflare'in istek başına 100 MB sınırı ve proxy zaman aşımları için):
/// <list type="number">
/// <item><c>POST /contents/bundle-upload/sessions</c> — oturum açar, parça boyutunu döner.</item>
/// <item><c>PUT /contents/bundle-upload/sessions/{id}/chunks/{index}</c> — ham parça (tekrar gönderilebilir).</item>
/// <item><c>POST /contents/bundle-upload/sessions/{id}/complete</c> — birleştirir, doğrular, taslak oluşturur
/// (yanıt tek istekli <c>/contents/bundle-upload</c> ile aynı).</item>
/// <item><c>DELETE /contents/bundle-upload/sessions/{id}</c> — iptal.</item>
/// </list>
/// </summary>
public static class ChunkedUploadEndpoints
{
    public static IEndpointRouteBuilder MapChunkedUploadEndpoints(this IEndpointRouteBuilder routes)
    {
        var sessions = routes.MapGroup("/contents/bundle-upload/sessions")
            .WithTags("Contents")
            .RequireAuthorization(Policies.TeacherOrAbove);

        sessions.MapPost("", (
            [FromBody] CreateChunkedUploadRequest body,
            ICurrentUser current,
            ChunkedUploadStore store) =>
        {
            if (current.UserId is null)
                return Results.Unauthorized();
            var fileName = Path.GetFileName(body.FileName ?? string.Empty);
            var ext = Path.GetExtension(fileName).ToLowerInvariant();
            if (ext is not (".zip" or ".html" or ".htm"))
                return Results.BadRequest(new { error = "Sadece .zip, .html veya .htm yüklenebilir." });
            if (body.Size <= 0)
                return Results.BadRequest(new { error = "Dosya boş veya eksik." });
            if (body.Size > BundleLimits.MaxBytesFor(ext))
                return Results.BadRequest(new { error = BundleLimits.TooLargeMessage(ext) });

            var session = store.Create(current.UserId.Value, fileName, body.Size, body.Type);
            return Results.Ok(new CreateChunkedUploadResponse(session.Id, session.ChunkSize, session.ChunkCount));
        });

        sessions.MapPut("/{id:guid}/chunks/{index:int}", async (
            Guid id,
            int index,
            HttpRequest request,
            ICurrentUser current,
            ChunkedUploadStore store,
            CancellationToken ct) =>
        {
            if (current.UserId is null)
                return Results.Unauthorized();
            var session = store.Find(id, current.UserId.Value);
            if (session is null)
                return Results.NotFound(new { error = "Yükleme oturumu bulunamadı veya süresi doldu." });
            try
            {
                await store.WriteChunkAsync(session, index, request.Body, ct);
            }
            catch (ChunkedUploadException ex)
            {
                return Results.BadRequest(new { error = ex.Message });
            }
            return Results.NoContent();
        });

        sessions.MapPost("/{id:guid}/complete", async (
            Guid id,
            ICurrentUser current,
            ChunkedUploadStore store,
            ContentDbContext db,
            IOutboxWriter outbox,
            IMinioClient minio,
            CancellationToken ct) =>
        {
            if (current.UserId is null)
                return Results.Unauthorized();
            var session = store.Find(id, current.UserId.Value);
            if (session is null)
                return Results.NotFound(new { error = "Yükleme oturumu bulunamadı veya süresi doldu." });

            FileStream bundle;
            try
            {
                bundle = store.BeginComplete(session);
            }
            catch (ChunkedUploadException ex)
            {
                return ex.Conflict ? Results.Conflict(new { error = ex.Message }) : Results.BadRequest(new { error = ex.Message });
            }

            try
            {
                await using (bundle)
                {
                    var upload = await ContentEndpoints.StoreBundleAsync(bundle, session.FileName, contentType: null, session.UserId, minio, ct);
                    if (upload.Error is not null)
                        return upload.Error;
                    return await ContentEndpoints.CreateDraftFromUploadAsync(
                        upload, session.FileName, session.Type, session.UserId, db, outbox, ct);
                }
            }
            finally
            {
                // Başarı ya da doğrulama hatası: parçalar artık gereksiz (geçersiz paket yeniden yüklenmeli).
                store.Delete(session.Id);
            }
        });

        sessions.MapDelete("/{id:guid}", (Guid id, ICurrentUser current, ChunkedUploadStore store) =>
        {
            if (current.UserId is null)
                return Results.Unauthorized();
            if (store.Find(id, current.UserId.Value) is null)
                return Results.NotFound();
            store.Delete(id);
            return Results.NoContent();
        });

        return routes;
    }
}

public sealed record CreateChunkedUploadRequest(string? FileName, long Size, string? Type);

public sealed record CreateChunkedUploadResponse(Guid UploadId, int ChunkSize, int ChunkCount);
