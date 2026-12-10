using System.Threading.RateLimiting;
using DijitalAtolye.BuildingBlocks.Audit;
using DijitalAtolye.BuildingBlocks.Authentication;
using DijitalAtolye.BuildingBlocks.Common;
using DijitalAtolye.BuildingBlocks.EventBus.Configuration;
using DijitalAtolye.BuildingBlocks.WebHostExtensions;
using DijitalAtolye.Identity.API.Endpoints;
using DijitalAtolye.Identity.API.Seed;
using DijitalAtolye.Identity.Application;
using DijitalAtolye.Identity.Infrastructure;
using DijitalAtolye.Identity.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

var jwtSigningKey = builder.Configuration["JwtIssuer:SigningKey"]
    ?? Environment.GetEnvironmentVariable("JWT_SIGNING_KEY");
if (string.IsNullOrWhiteSpace(jwtSigningKey) || jwtSigningKey.Length < 32)
{
    throw new InvalidOperationException(
        "JwtIssuer:SigningKey bos veya 32 karakterden kisa. Ortam: JwtIssuer__SigningKey veya JWT_SIGNING_KEY; lokal icin 'make env' JWT_SIGNING_KEY uretir.");
}

builder.AddDijitalAtolyeServiceDefaults("identity");

builder.Services
    .AddIdentityApplication()
    .AddIdentityInfrastructure(builder.Configuration);

if (!builder.Environment.IsEnvironment("Testing"))
{
    builder.Services.AddDijitalAtolyeEventBus(
        builder.Configuration,
        serviceName: "identity",
        configureBus: null);
}

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, CurrentUserAccessor>();
builder.Services.AddDijitalAtolyeJwtAuth(builder.Configuration);
builder.Services.AddIdentityExternalAuth(builder.Configuration);
builder.Services.AddDijitalAtolyeAudit(builder.Configuration, serviceName: "identity");

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    // IP başına; bir sınıf tek NAT IP'sinden aynı anda giriş yapabilir. Tek hesaba karşı brute-force'u
    // Identity lockout (5 deneme / 15 dk) engeller.
    options.AddPolicy("login", http =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: http.Connection.RemoteIpAddress?.ToString() ?? "anon",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 60,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true,
            }));
});

var healthChecks = builder.Services
    .AddHealthChecks()
    .AddNpgSql(builder.Configuration.GetConnectionString("Postgres")!, name: "postgres", tags: ["ready"]);
if (!builder.Environment.IsEnvironment("Testing"))
{
    healthChecks.AddRabbitMQ(name: "rabbitmq", tags: ["ready"]);
}

var app = builder.Build();

app.UseDijitalAtolyeServiceDefaults();
// Dış giriş (Google/Microsoft) istekleri ağ geçidi arkasında tarayıcının gördüğü adrese uyarlanır.
app.UseExternalAuthForwarding(app.Configuration);
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapAuthEndpoints();
app.MapAdminUserEndpoints();

if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Database:AutoMigrate"))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
    await db.MigrateDatabaseAsync();
    await IdentitySeeder.SeedAsync(scope.ServiceProvider);
    await app.Services.MigrateAuditDatabaseAsync();
}

app.Run();

namespace DijitalAtolye.Identity.API
{
    public partial class Program;
}
