using DijitalAtolye.BuildingBlocks.Outbox;
using DijitalAtolye.Identity.Application.Auth.Services;
using DijitalAtolye.Identity.Application.Auth.Tokens;
using DijitalAtolye.Identity.Domain.Entities;
using DijitalAtolye.Identity.Infrastructure.Auth;
using DijitalAtolye.Identity.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authentication.MicrosoftAccount;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DijitalAtolye.Identity.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddIdentityInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddDbContext<IdentityDbContext>(opt =>
            opt.UseNpgsql(configuration.GetConnectionString("Postgres")
                ?? throw new InvalidOperationException("Postgres connection string missing")));

        // Doğrulama / şifre sıfırlama token'ları DataProtection anahtarlarıyla imzalanır; anahtarlar kalıcı
        // değilse her container yeniden başlatmasında gönderilmiş tüm linkler geçersiz olur.
        var dataProtection = services.AddDataProtection().SetApplicationName("dijitalatolye-identity");
        var keysPath = configuration["DataProtection:KeysPath"];
        if (!string.IsNullOrWhiteSpace(keysPath))
        {
            dataProtection.PersistKeysToFileSystem(new DirectoryInfo(keysPath));
        }

        services.AddIdentityCore<ApplicationUser>(opt =>
            {
                opt.User.RequireUniqueEmail = true;
                opt.Password.RequiredLength = 8;
                opt.Password.RequireUppercase = true;
                opt.Password.RequireLowercase = true;
                opt.Password.RequireDigit = true;
                opt.Password.RequireNonAlphanumeric = false;
                opt.Lockout.MaxFailedAccessAttempts = 5;
                opt.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
                opt.SignIn.RequireConfirmedEmail = false; // V1: e-posta dogrulama tetiklenir ama login engellenmez
                opt.Tokens.AuthenticatorTokenProvider = TokenOptions.DefaultAuthenticatorProvider;
            })
            .AddRoles<ApplicationRole>()
            .AddSignInManager()
            .AddErrorDescriber<TurkishIdentityErrorDescriber>()
            .AddEntityFrameworkStores<IdentityDbContext>()
            .AddDefaultTokenProviders()
            .AddTokenProvider<AuthenticatorTokenProvider<ApplicationUser>>(
                TokenOptions.DefaultAuthenticatorProvider);

        services.Configure<JwtIssuerOptions>(configuration.GetSection("JwtIssuer"));
        services.AddScoped<ITokenIssuer, JwtTokenIssuer>();
        services.AddScoped<IPasswordResetNotifier, OutboxPasswordResetNotifier>();
        services.AddScoped<IOutboxWriter, AutoSavingOutboxWriter>();
        services.AddHostedService<OutboxDispatcher<IdentityDbContext>>();

        return services;
    }

    /// <summary>
    /// Google ve Microsoft ile giriş. Sağlayıcı yalnızca ClientId/Secret verildiyse kaydedilir.
    /// Dış giriş sonucu kısa ömürlü bir çerezde (<see cref="ExternalAuthProviders.CookieScheme"/>) tutulur;
    /// tamamlama uç noktası onu okuyup platform oturumunu (refresh token çerezi) açar ve çerezi siler.
    /// </summary>
    public static IServiceCollection AddIdentityExternalAuth(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var google = ReadClient(configuration, "Google");
        var microsoft = ReadClient(configuration, "Microsoft");
        services.AddSingleton(new ExternalAuthProviders(google is not null, microsoft is not null));
        if (google is null && microsoft is null)
        {
            return services;
        }

        var auth = services.AddAuthentication()
            .AddCookie(ExternalAuthProviders.CookieScheme, o =>
            {
                o.Cookie.Name = "da.external";
                o.Cookie.HttpOnly = true;
                o.Cookie.SameSite = SameSiteMode.Lax;
                o.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
                o.ExpireTimeSpan = TimeSpan.FromMinutes(10);
            });

        if (google is not null)
        {
            auth.AddGoogle(GoogleDefaults.AuthenticationScheme, o =>
            {
                o.ClientId = google.Value.Id;
                o.ClientSecret = google.Value.Secret;
                o.SignInScheme = ExternalAuthProviders.CookieScheme;
                // Sağlayıcının döndüğü adres; tamamlama uç noktasıyla (…/complete) AYNI olmamalı.
                o.CallbackPath = "/auth/google/signin";
            });
        }

        if (microsoft is not null)
        {
            auth.AddMicrosoftAccount(MicrosoftAccountDefaults.AuthenticationScheme, o =>
            {
                o.ClientId = microsoft.Value.Id;
                o.ClientSecret = microsoft.Value.Secret;
                o.SignInScheme = ExternalAuthProviders.CookieScheme;
                o.CallbackPath = "/auth/microsoft/signin";
            });
        }

        return services;
    }

    private static (string Id, string Secret)? ReadClient(IConfiguration configuration, string provider)
    {
        var id = configuration[$"OAuth:{provider}:ClientId"];
        var secret = configuration[$"OAuth:{provider}:ClientSecret"];
        return string.IsNullOrWhiteSpace(id) || string.IsNullOrWhiteSpace(secret) ? null : (id, secret);
    }
}

/// <summary>Hangi dış giriş sağlayıcılarının yapılandırıldığı (uç noktalar yapılandırılmamış sağlayıcıyı nazikçe reddeder).</summary>
public sealed record ExternalAuthProviders(bool Google, bool Microsoft)
{
    public const string CookieScheme = "External";
}
