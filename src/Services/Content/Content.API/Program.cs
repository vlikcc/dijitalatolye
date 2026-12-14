using DijitalAtolye.BuildingBlocks.Authentication;
using DijitalAtolye.BuildingBlocks.Common;
using DijitalAtolye.BuildingBlocks.EventBus.Configuration;
using DijitalAtolye.BuildingBlocks.Outbox;
using DijitalAtolye.BuildingBlocks.WebHostExtensions;
using DijitalAtolye.Content.API.Bundles;
using DijitalAtolye.Content.API.Consumers;
using DijitalAtolye.Content.API.Endpoints;
using DijitalAtolye.Content.API.Persistence;
using DijitalAtolye.Content.API.Studio;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.EntityFrameworkCore;
using Minio;

var builder = WebApplication.CreateBuilder(args);

builder.AddDijitalAtolyeServiceDefaults("content");
// ZIP paketleri 500 MB'a kadar (BundleLimits). Kestrel varsayılanı ~28.6 MB, multipart varsayılanı 128 MB;
// ikisi de multipart payıyla birlikte BundleLimits.MaxRequestBytes'a çıkarılır.
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = BundleLimits.MaxRequestBytes);
builder.Services.Configure<FormOptions>(o => o.MultipartBodyLengthLimit = BundleLimits.MaxRequestBytes);

builder.Services.AddDbContext<ContentDbContext>(opt =>
    opt.UseNpgsql(builder.Configuration.GetConnectionString("Postgres")
        ?? throw new InvalidOperationException("Postgres connection string missing.")));

builder.Services.AddScoped<ICurrentUser, CurrentUserAccessor>();
builder.Services.AddScoped<IOutboxWriter, EfCoreOutboxWriter<ContentDbContext>>();
builder.Services.AddHostedService<OutboxDispatcher<ContentDbContext>>();
builder.Services.AddHostedService<StuckModerationRequeuer>();
builder.Services.AddDijitalAtolyeJwtAuth(builder.Configuration);
builder.Services.AddDijitalAtolyeEventBus(
    builder.Configuration,
    serviceName: "content",
    configureBus: null,
    typeof(AIModerationCompletedConsumer).Assembly);

builder.Services.AddHealthChecks()
    .AddNpgSql(builder.Configuration.GetConnectionString("Postgres")!, tags: ["ready"]);

var minioOpts = builder.Configuration.GetSection("Minio").Get<DijitalAtolye.Content.API.Endpoints.ContentMinioOptions>()
    ?? new DijitalAtolye.Content.API.Endpoints.ContentMinioOptions();
builder.Services.AddSingleton(minioOpts);

builder.Services.AddSingleton<IMinioClient>(_ => new MinioClient()
    .WithEndpoint(minioOpts.Endpoint)
    .WithCredentials(minioOpts.AccessKey, minioOpts.SecretKey)
    .WithSSL(minioOpts.UseSsl)
    .Build());
builder.Services.AddScoped<DijitalAtolye.Content.API.Bundles.BundleValidator>();
builder.Services.AddScoped<DijitalAtolye.Content.API.Bundles.BundleExtractor>();
builder.Services.AddScoped<DijitalAtolye.Content.API.Bundles.PublishedBundleService>();
builder.Services.AddSingleton<DijitalAtolye.Content.API.Bundles.DraftCoverService>();
builder.Services.AddSingleton(sp => new ChunkedUploadStore(sp.GetRequiredService<IConfiguration>()));
builder.Services.AddHostedService<ChunkedUploadJanitor>();

builder.Services.AddSingleton<DijitalAtolye.Content.API.AiExtraction.BundleTextSampler>();
builder.Services.AddSingleton<DijitalAtolye.Content.API.AiExtraction.AiExtractionMetrics>();
builder.Services.Configure<DijitalAtolye.Content.API.AiExtraction.DeepSeekExtractorOptions>(
    builder.Configuration.GetSection("AiExtraction:DeepSeek"));

var catalogBaseUrl = builder.Configuration["Catalog:BaseUrl"] ?? "http://localhost:5003";
builder.Services.AddHttpClient<DijitalAtolye.Content.API.AiExtraction.ICatalogOutcomeProvider,
                              DijitalAtolye.Content.API.AiExtraction.CatalogOutcomeProvider>(c =>
{
    c.BaseAddress = new Uri(catalogBaseUrl.TrimEnd('/'));
    c.Timeout = TimeSpan.FromSeconds(10);
});

// Yükleme ekranındaki metadata önerisi: AiExtraction:Provider = gemini (varsayılan) | deepseek.
builder.Services.Configure<DijitalAtolye.Content.API.AiExtraction.GeminiExtractorOptions>(
    builder.Configuration.GetSection("AiExtraction:Gemini"));
if (string.Equals(builder.Configuration["AiExtraction:Provider"] ?? "gemini", "deepseek", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddHttpClient<DijitalAtolye.Content.API.AiExtraction.IContentMetadataExtractor,
                                  DijitalAtolye.Content.API.AiExtraction.DeepSeekMetadataExtractor>(c =>
    {
        c.Timeout = TimeSpan.FromSeconds(60);
    });
}
else
{
    // İki aşamalı çağrı ve model yedeklemesi için daha geniş süre.
    builder.Services.AddHttpClient<DijitalAtolye.Content.API.AiExtraction.IContentMetadataExtractor,
                                  DijitalAtolye.Content.API.AiExtraction.GeminiMetadataExtractor>(c =>
    {
        c.Timeout = TimeSpan.FromSeconds(90);
    });
}

// AI Oyun Stüdyosu (EVREN LLM). Kullanıcı anahtarları DataProtection ile şifrelenir; anahtarlar kalıcı
// değilse container yeniden başlatıldığında kayıtlı anahtarlar çözülemez.
var dataProtection = builder.Services.AddDataProtection().SetApplicationName("dijitalatolye-content");
var dpKeysPath = builder.Configuration["DataProtection:KeysPath"];
if (!string.IsNullOrWhiteSpace(dpKeysPath))
{
    dataProtection.PersistKeysToFileSystem(new DirectoryInfo(dpKeysPath));
}
builder.Services.AddMemoryCache();
builder.Services.Configure<StudioOptions>(builder.Configuration.GetSection(StudioOptions.SectionName));
builder.Services.AddSingleton<StudioKeyProtector>();
builder.Services.AddSingleton<GameGenerationQueue>();
builder.Services.AddHostedService<GameGenerationWorker>();
// Üretim dakikalar sürebilir: zaman aşımı istemci içinde (StudioOptions.TimeoutSeconds) yönetilir; retry yok.
builder.Services.AddHttpClient<IEvrenChatClient, EvrenChatClient>(c => c.Timeout = Timeout.InfiniteTimeSpan);

builder.Services.AddSingleton<DijitalAtolye.Content.API.Endpoints.PlayPresignClient>(_ =>
{
    var publicUri = !string.IsNullOrWhiteSpace(minioOpts.PublicEndpoint)
        && Uri.TryCreate(minioOpts.PublicEndpoint, UriKind.Absolute, out var u) ? u : null;
    string endpoint;
    bool useSsl;
    if (publicUri is null)
    {
        endpoint = minioOpts.Endpoint;
        useSsl = minioOpts.UseSsl;
    }
    else
    {
        endpoint = publicUri.IsDefaultPort ? publicUri.Host : $"{publicUri.Host}:{publicUri.Port}";
        useSsl = publicUri.Scheme == Uri.UriSchemeHttps;
    }
    var client = new MinioClient()
        .WithEndpoint(endpoint)
        .WithCredentials(minioOpts.AccessKey, minioOpts.SecretKey)
        .WithSSL(useSsl)
        .Build();
    return new DijitalAtolye.Content.API.Endpoints.PlayPresignClient(client);
});

var app = builder.Build();
app.UseDijitalAtolyeServiceDefaults();
app.UseAuthentication();
app.UseAuthorization();
app.MapContentEndpoints();
app.MapEngagementEndpoints();
app.MapPlayEndpoints();
app.MapPublicationEndpoints();
app.MapChunkedUploadEndpoints();
app.MapContentStatsEndpoints();
app.MapStudioEndpoints();

if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Database:AutoMigrate"))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<ContentDbContext>();
    // Eski kurulumlardaki ALTER/backfill SQL'i yalnızca legacy DB baseline'lanırken bir kez çalışır.
    await db.MigrateDatabaseAsync(ContentLegacySchema.UpgradeAsync);
}

app.Run();
