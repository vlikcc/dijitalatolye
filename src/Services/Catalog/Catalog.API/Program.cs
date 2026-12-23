using System.Text.Json;
using DijitalAtolye.BuildingBlocks.Authentication;
using DijitalAtolye.BuildingBlocks.Common;
using DijitalAtolye.BuildingBlocks.WebHostExtensions;
using DijitalAtolye.Catalog.API.Domain;
using DijitalAtolye.Catalog.API.Endpoints;
using DijitalAtolye.Catalog.API.Import;
using DijitalAtolye.Catalog.API.Persistence;
using DijitalAtolye.Catalog.API.Seed;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.AddDijitalAtolyeServiceDefaults("catalog");

builder.Services.AddDbContext<CatalogDbContext>(opt =>
    opt.UseNpgsql(builder.Configuration.GetConnectionString("Postgres")
        ?? throw new InvalidOperationException("Postgres connection string missing.")));

builder.Services.AddStackExchangeRedisCache(opts =>
{
    opts.Configuration = builder.Configuration.GetConnectionString("Redis");
    opts.InstanceName = "dijitalatolye:catalog:";
});

builder.Services.AddScoped<ICurrentUser, CurrentUserAccessor>();
builder.Services.AddScoped<MebCatalogImporter>();
builder.Services.AddDijitalAtolyeJwtAuth(builder.Configuration);

builder.Services.AddHealthChecks()
    .AddNpgSql(builder.Configuration.GetConnectionString("Postgres")!, tags: ["ready"])
    .AddRedis(builder.Configuration.GetConnectionString("Redis")!, tags: ["ready"]);

builder.Services.AddSingleton(_ => Curriculum.Load(
    Path.Combine(builder.Environment.ContentRootPath, "Seed", "tymm-curriculum.json")));

var app = builder.Build();

app.UseDijitalAtolyeServiceDefaults();
app.UseAuthentication();
app.UseAuthorization();
app.MapCatalogEndpoints();

if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Database:AutoMigrate"))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
    await db.MigrateDatabaseAsync(CatalogLegacySchema.UpgradeAsync);
    await CatalogSeeder.SeedAsync(db);

    // MEB kazanım setini bundled JSON'dan içe aktar (idempotent). Kaynak: MEB Excel dosyaları +
    // tymm.meb.gov.tr öğretim programları (scripts/import-kazanimlar). Guard: katalog zaten doluysa atla.
    var seedFile = Path.Combine(app.Environment.ContentRootPath, "Seed", "meb-outcomes.json");
    var subjectsFile = Path.Combine(app.Environment.ContentRootPath, "Seed", "meb-subjects.json");
    if (File.Exists(seedFile))
    {
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("CatalogImport");
        try
        {
            var importer = scope.ServiceProvider.GetRequiredService<MebCatalogImporter>();
            if (File.Exists(subjectsFile))
            {
                var subjectRows = JsonSerializer.Deserialize<List<MebSubjectRow>>(
                    await File.ReadAllTextAsync(subjectsFile), new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? [];
                var addedSubjects = await importer.EnsureSubjectsAsync(subjectRows, CancellationToken.None);
                if (addedSubjects > 0)
                    logger.LogInformation("MEB import: {Added} ders eklendi.", addedSubjects);
            }

            var json = await File.ReadAllTextAsync(seedFile);
            var rows = JsonSerializer.Deserialize<List<MebImportRow>>(
                json, new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? [];
            var existing = await db.Outcomes.CountAsync();
            if (rows.Count > 0 && existing < rows.Count)
            {
                var result = await importer.ImportAsync(rows, CancellationToken.None);
                logger.LogInformation("MEB import: {Imported}/{Total} kazanım eklendi (mevcut: {Existing}).",
                    result.Imported, result.TotalRows, existing);
            }
            else
            {
                logger.LogInformation("MEB import atlandı (mevcut outcome: {Existing}, dosya: {Rows}).", existing, rows.Count);
            }
            await importer.FixGradeNamesAsync(CancellationToken.None);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "MEB kazanım import başarısız.");
        }
    }
}

app.Run();
