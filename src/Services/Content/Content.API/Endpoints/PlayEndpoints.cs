using DijitalAtolye.Content.API.Domain;
using DijitalAtolye.Content.API.Persistence;
using Microsoft.EntityFrameworkCore;
using Minio;
using Minio.DataModel.Args;

namespace DijitalAtolye.Content.API.Endpoints;

public static class PlayEndpoints
{
    public static IEndpointRouteBuilder MapPlayEndpoints(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/contents").WithTags("Play").AllowAnonymous();

        group.MapGet("/by-slug/{slug}/play", async (
            string slug,
            ContentDbContext db,
            PlayPresignClient presign,
            ContentMinioOptions minioOpts,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(slug))
                return Results.NotFound();

            var content = await db.Contents.AsNoTracking()
                .FirstOrDefaultAsync(c => c.Slug == slug, ct);

            if (content is null)
                return Results.NotFound();
            if (content.State != ContentState.Published && content.State != ContentState.Approved)
                return Results.NotFound();
            if (content.CurrentVersionId is null)
                return Results.NotFound();

            // Yayında olan içerikler `published` bucket'ında public-read olarak duruyor; doğrudan public URL'e
            // yönlendirmek hem iframe asset'lerinin (göreceli yollar) çalışmasını sağlar hem de signature gerektirmez.
            if (!string.IsNullOrWhiteSpace(content.PublishedBucket) && !string.IsNullOrWhiteSpace(content.PublishedKey))
            {
                return Results.Redirect(minioOpts.PublicUrl(content.PublishedBucket, content.PublishedKey));
            }

            // Fallback: extract olmamış (eski) içerikler için presigned URL.
            var version = await db.Versions.AsNoTracking()
                .FirstOrDefaultAsync(v => v.Id == content.CurrentVersionId, ct);
            if (version is null)
                return Results.NotFound();
            var args = new PresignedGetObjectArgs()
                .WithBucket(version.StorageBucket)
                .WithObject(version.StorageKey)
                .WithExpiry((int)TimeSpan.FromMinutes(15).TotalSeconds);
            var url = await presign.Client.PresignedGetObjectAsync(args);
            return Results.Redirect(url);
        });

        // Kapak görseli (katalog kartları). Yalnızca yayındaki içeriklerin kapağı herkese açıktır.
        // Paketten seçilen kapaklar public-read yayın kovasındadır → doğrudan public URL; diğerleri kısa ömürlü imzalı URL.
        group.MapGet("/{id:guid}/cover", async (
            Guid id,
            ContentDbContext db,
            PlayPresignClient presign,
            ContentMinioOptions minioOpts,
            IConfiguration config,
            CancellationToken ct) =>
        {
            var c = await db.Contents.AsNoTracking()
                .Where(x => x.Id == id)
                .Select(x => new { x.State, x.CoverImageBucket, x.CoverImageKey })
                .FirstOrDefaultAsync(ct);
            if (c is null || string.IsNullOrWhiteSpace(c.CoverImageBucket) || string.IsNullOrWhiteSpace(c.CoverImageKey))
                return Results.NotFound();
            if (c.State != ContentState.Published && c.State != ContentState.Approved)
                return Results.NotFound();

            var publishedBucket = config["Minio:BucketPublished"] ?? "dijitalatolye-content-published";
            if (c.CoverImageBucket == publishedBucket)
            {
                return Results.Redirect(minioOpts.PublicUrl(c.CoverImageBucket, c.CoverImageKey));
            }

            var url = await presign.Client.PresignedGetObjectAsync(new PresignedGetObjectArgs()
                .WithBucket(c.CoverImageBucket)
                .WithObject(c.CoverImageKey)
                .WithExpiry((int)TimeSpan.FromMinutes(15).TotalSeconds));
            return Results.Redirect(url);
        });

        return routes;
    }
}

public sealed class PlayPresignClient
{
    public IMinioClient Client { get; }
    public PlayPresignClient(IMinioClient client) { Client = client; }
}

public sealed class ContentMinioOptions
{
    public string Endpoint { get; init; } = "minio:9000";
    public string AccessKey { get; init; } = string.Empty;
    public string SecretKey { get; init; } = string.Empty;
    public bool UseSsl { get; init; }
    public string PublicEndpoint { get; init; } = string.Empty;

    /// <summary>
    /// Public-read nesnenin tarayıcı adresi. Anahtar, öğretmenin ZIP'indeki klasör/dosya adlarını taşır
    /// ("Ay'ın Evreleri/index.html"); her parça kodlanır, yoksa Kestrel ASCII dışı Location başlığını reddeder (500).
    /// </summary>
    public string PublicUrl(string bucket, string key)
    {
        var publicBase = string.IsNullOrWhiteSpace(PublicEndpoint) ? $"http://{Endpoint}" : PublicEndpoint.TrimEnd('/');
        return $"{publicBase}/{bucket}/{string.Join('/', key.Split('/').Select(Uri.EscapeDataString))}";
    }
}
