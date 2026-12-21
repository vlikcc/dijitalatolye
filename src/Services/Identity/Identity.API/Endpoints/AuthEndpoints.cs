using System.Security.Claims;
using System.Security.Cryptography;
using DijitalAtolye.BuildingBlocks.Audit;
using DijitalAtolye.BuildingBlocks.Authentication;
using DijitalAtolye.BuildingBlocks.Common;
using DijitalAtolye.BuildingBlocks.Common.ApiResponses;
using DijitalAtolye.Identity.Application.Auth.Commands;
using DijitalAtolye.Identity.Application.Auth.Tokens;
using DijitalAtolye.Identity.Domain.Entities;
using DijitalAtolye.Identity.Infrastructure;
using MediatR;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Authentication.MicrosoftAccount;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.RateLimiting;

namespace DijitalAtolye.Identity.API.Endpoints;

public static class AuthEndpoints
{
    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder routes)
    {
        var auth = routes.MapGroup("/auth").WithTags("Auth");

        auth.MapPost("/register", async (
            [FromBody] RegisterUserCommand body,
            [FromServices] IMediator mediator,
            [FromServices] IAuditLogger audit,
            CancellationToken ct) =>
        {
            // Mobil klavyeler/otomatik doldurma e-postanın sonuna boşluk ekleyebilir.
            var command = body with { Email = NormalizeEmail(body.Email) };
            var result = await mediator.Send(command, ct);
            if (result.IsSuccess)
            {
                await audit.LogAsync(
                    AuditActions.Register,
                    entityType: "User",
                    entityId: result.Value.UserId.ToString(),
                    payload: new { command.Email },
                    ct: ct);
            }
            return result.ToCreatedResult($"/users/{(result.IsSuccess ? result.Value.UserId : Guid.Empty)}");
        }).Produces(StatusCodes.Status201Created)
          .ProducesProblem(StatusCodes.Status400BadRequest)
          .ProducesProblem(StatusCodes.Status409Conflict)
          .WithName("Register");

        auth.MapPost("/login", async (
            [FromBody] LoginRequest body,
            HttpContext http,
            [FromServices] IMediator mediator,
            [FromServices] IAuditLogger audit,
            CancellationToken ct) =>
        {
            var ip = http.Connection.RemoteIpAddress?.ToString();
            var email = NormalizeEmail(body.Email);
            var result = await mediator.Send(
                new LoginCommand(email, body.Password, ip, body.TwoFactorCode), ct);
            await audit.LogAsync(
                AuditActions.Login,
                entityType: "User",
                payload: new
                {
                    Email = email,
                    success = result.IsSuccess,
                    error = result.IsSuccess ? null : result.Error.Code,
                    ip,
                    twoFactor = !string.IsNullOrWhiteSpace(body.TwoFactorCode),
                },
                severity: result.IsSuccess ? "Info" : "Warning",
                ct: ct);
            if (!result.IsSuccess)
            {
                return result.ToHttpResult();
            }
            RefreshTokenCookie.Append(http, result.Value);
            return Results.Json(RefreshTokenCookie.ToSession(result.Value));
        }).RequireRateLimiting("login")
          .Produces<AuthSessionResponse>()
          .ProducesProblem(StatusCodes.Status401Unauthorized)
          .WithName("Login");

        auth.MapPost("/verify-email", async (
            [FromBody] VerifyEmailCommand command,
            [FromServices] IMediator mediator,
            CancellationToken ct) =>
        {
            var result = await mediator.Send(command, ct);
            return result.ToHttpResult();
        }).Produces(StatusCodes.Status200OK)
          .ProducesProblem(StatusCodes.Status400BadRequest)
          .WithName("VerifyEmail");

        auth.MapPost("/resend-verification", async (
            [FromBody] ResendVerificationCommand command,
            [FromServices] IMediator mediator,
            CancellationToken ct) =>
        {
            await mediator.Send(command, ct);
            return Results.Ok();
        }).Produces(StatusCodes.Status200OK)
          .WithName("ResendVerification");

        auth.MapPost("/forgot-password", async (
            [FromBody] ForgotPasswordCommand body,
            [FromServices] IMediator mediator,
            [FromServices] IAuditLogger audit,
            CancellationToken ct) =>
        {
            var command = body with { Email = NormalizeEmail(body.Email) };
            await mediator.Send(command, ct);
            await audit.LogAsync(
                AuditActions.PasswordResetRequested,
                entityType: "User",
                payload: new { command.Email },
                severity: "Info",
                ct: ct);
            return Results.Ok();
        }).Produces(StatusCodes.Status200OK)
          .WithName("ForgotPassword");

        auth.MapPost("/reset-password", async (
            [FromBody] ResetPasswordCommand command,
            [FromServices] IMediator mediator,
            [FromServices] IAuditLogger audit,
            CancellationToken ct) =>
        {
            var result = await mediator.Send(command, ct);
            await audit.LogAsync(
                AuditActions.PasswordReset,
                entityType: "User",
                payload: new { command.Email, success = result.IsSuccess },
                severity: result.IsSuccess ? "Info" : "Warning",
                ct: ct);
            return result.ToHttpResult();
        }).Produces(StatusCodes.Status200OK)
          .ProducesProblem(StatusCodes.Status400BadRequest)
          .WithName("ResetPassword");

        auth.MapPost("/refresh", async (
            [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] RefreshRequest? body,
            HttpContext http,
            [FromServices] ITokenIssuer issuer,
            CancellationToken ct) =>
        {
            // Çerez birincil kaynak. Gövde yalnızca eski (localStorage'da refresh token tutan)
            // istemcilerin tek seferlik çereze geçişi ve tarayıcı dışı istemciler için.
            var refreshToken = RefreshTokenCookie.Read(http) ?? body?.RefreshToken;
            if (string.IsNullOrWhiteSpace(refreshToken))
            {
                return Results.Unauthorized();
            }

            var ip = http.Connection.RemoteIpAddress?.ToString();
            var pair = await issuer.RefreshAsync(refreshToken, ip, ct);
            if (pair is null)
            {
                RefreshTokenCookie.Delete(http);
                return Results.Unauthorized();
            }
            RefreshTokenCookie.Append(http, pair);
            return Results.Json(RefreshTokenCookie.ToSession(pair));
        }).Produces<AuthSessionResponse>()
          .ProducesProblem(StatusCodes.Status401Unauthorized)
          .WithName("Refresh");

        // Access token süresi dolmuş olabileceği için anonim; yalnızca çerezdeki token'ı iptal eder.
        auth.MapPost("/logout", async (
            HttpContext http,
            [FromServices] ITokenIssuer issuer,
            CancellationToken ct) =>
        {
            var refreshToken = RefreshTokenCookie.Read(http);
            if (refreshToken is not null)
            {
                await issuer.RevokeAsync(refreshToken, ct);
            }
            RefreshTokenCookie.Delete(http);
            return Results.NoContent();
        }).Produces(StatusCodes.Status204NoContent)
          .WithName("Logout");

        // Dış giriş: /auth/{sağlayıcı} → sağlayıcı → /auth/{sağlayıcı}/signin (doğrulayıcı) → /auth/{sağlayıcı}/complete.
        foreach (var provider in ExternalProviders)
        {
            auth.MapGet($"/{provider.Key}", (HttpContext http, [FromServices] ExternalAuthProviders enabled) =>
                    StartExternal(http, enabled, provider))
                .WithName($"{provider.Display}Login");
            auth.MapGet($"/{provider.Key}/complete", (
                    HttpContext http,
                    [FromServices] UserManager<ApplicationUser> userManager,
                    [FromServices] ITokenIssuer tokenIssuer,
                    [FromServices] IAuditLogger audit,
                    CancellationToken ct) => CompleteExternalAsync(http, provider, userManager, tokenIssuer, audit, ct))
                .WithName($"{provider.Display}Complete");
        }

        var twoFactor = auth.MapGroup("/2fa").RequireAuthorization();

        twoFactor.MapPost("/setup", async (
            [FromServices] IMediator mediator,
            ICurrentUser current,
            CancellationToken ct) =>
        {
            if (current.UserId is null)
            {
                return Results.Unauthorized();
            }

            var result = await mediator.Send(new SetupTwoFactorCommand(current.UserId.Value), ct);
            return result.ToHttpResult();
        }).Produces<TwoFactorSetupResult>()
          .ProducesProblem(StatusCodes.Status401Unauthorized)
          .WithName("TwoFactorSetup");

        twoFactor.MapPost("/verify", async (
            [FromBody] TwoFactorVerifyRequest body,
            [FromServices] IMediator mediator,
            ICurrentUser current,
            CancellationToken ct) =>
        {
            if (current.UserId is null)
            {
                return Results.Unauthorized();
            }

            var result = await mediator.Send(
                new VerifyTwoFactorSetupCommand(current.UserId.Value, body.Code), ct);
            return result.ToHttpResult();
        }).Produces(StatusCodes.Status200OK)
          .ProducesProblem(StatusCodes.Status400BadRequest)
          .WithName("TwoFactorVerify");

        twoFactor.MapPost("/disable", async (
            [FromBody] TwoFactorDisableRequest body,
            [FromServices] IMediator mediator,
            ICurrentUser current,
            CancellationToken ct) =>
        {
            if (current.UserId is null)
            {
                return Results.Unauthorized();
            }

            var result = await mediator.Send(
                new DisableTwoFactorCommand(current.UserId.Value, body.Password, body.Code), ct);
            return result.ToHttpResult();
        }).Produces(StatusCodes.Status200OK)
          .ProducesProblem(StatusCodes.Status401Unauthorized)
          .WithName("TwoFactorDisable");

        return routes;
    }

    /// <summary>Baştaki/sondaki boşlukları atar; boş gövde alanı doğrulayıcıya boş metin olarak ulaşır.</summary>
    private static string NormalizeEmail(string? email) => email?.Trim() ?? string.Empty;

    /// <param name="Key">URL anahtarı (google | microsoft).</param>
    /// <param name="Scheme">Kimlik doğrulama şeması.</param>
    /// <param name="AutoLinkByEmail">
    /// Aynı e-postalı mevcut hesaba otomatik bağlansın mı. Yalnızca e-postayı doğrulayan sağlayıcıda açıktır;
    /// Microsoft iş/okul hesaplarında e-posta kurum yöneticisince serbestçe atanabildiği için kapalıdır (hesap ele geçirme riski).
    /// </param>
    internal sealed record ExternalProvider(string Key, string Scheme, string Display, bool AutoLinkByEmail);

    internal static readonly ExternalProvider[] ExternalProviders =
    [
        new("google", GoogleDefaults.AuthenticationScheme, "Google", AutoLinkByEmail: true),
        new("microsoft", MicrosoftAccountDefaults.AuthenticationScheme, "Microsoft", AutoLinkByEmail: false),
    ];

    /// <summary>SPA'daki giriş sayfasına sonuçla döner (göreli adres: tarayıcının gördüğü site kökü).</summary>
    internal static IResult BackToLogin(string result, ExternalProvider provider, string? reason = null) =>
        Results.Redirect($"/login?external={result}&provider={provider.Key}" + (reason is null ? "" : $"&reason={reason}"));

    private static IResult StartExternal(HttpContext http, ExternalAuthProviders enabled, ExternalProvider provider)
    {
        var configured = provider.Key == "google" ? enabled.Google : enabled.Microsoft;
        if (!configured)
        {
            return BackToLogin("unavailable", provider);
        }
        // Tamamlama adresi tarayıcının gördüğü yolla (ön ek dahil) verilir; doğrulayıcının dönüş yolundan farklıdır.
        var props = new AuthenticationProperties { RedirectUri = $"{http.Request.PathBase}/auth/{provider.Key}/complete" };
        return Results.Challenge(props, [provider.Scheme]);
    }

    private static async Task<IResult> CompleteExternalAsync(
        HttpContext http,
        ExternalProvider provider,
        UserManager<ApplicationUser> userManager,
        ITokenIssuer tokenIssuer,
        IAuditLogger audit,
        CancellationToken ct)
    {
        var authResult = await http.AuthenticateAsync(ExternalAuthProviders.CookieScheme);
        // Dış çerez tek kullanımlıktır; sonuç ne olursa olsun silinir.
        await http.SignOutAsync(ExternalAuthProviders.CookieScheme);
        if (!authResult.Succeeded || authResult.Principal is null
            || !string.Equals(authResult.Principal.Identity?.AuthenticationType, provider.Scheme, StringComparison.Ordinal))
        {
            return BackToLogin("error", provider, "failed");
        }

        var principal = authResult.Principal;
        var email = principal.FindFirstValue(ClaimTypes.Email) ?? principal.FindFirstValue("email");
        var subject = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(subject))
        {
            return BackToLogin("error", provider, "no-email");
        }
        var displayName = principal.FindFirstValue(ClaimTypes.Name) ?? principal.FindFirstValue("name") ?? email;

        // Önce bu sağlayıcı hesabına bağlı kullanıcı; yoksa e-posta ile eşleşme / yeni hesap.
        var user = await userManager.FindByLoginAsync(provider.Scheme, subject);
        if (user is null)
        {
            var byEmail = await userManager.FindByEmailAsync(email);
            if (byEmail is not null && !provider.AutoLinkByEmail)
            {
                return BackToLogin("error", provider, "exists");
            }

            user = byEmail;
            if (user is null)
            {
                user = new ApplicationUser
                {
                    UserName = email,
                    Email = email,
                    DisplayName = displayName,
                    EmailConfirmed = true,
                };
                var randomPassword = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
                var create = await userManager.CreateAsync(user, randomPassword);
                if (!create.Succeeded)
                {
                    return BackToLogin("error", provider, "create");
                }
                await userManager.AddToRoleAsync(user, Roles.Student);
            }

            await userManager.AddLoginAsync(user, new UserLoginInfo(provider.Scheme, subject, provider.Display));
        }

        if (await userManager.IsLockedOutAsync(user))
        {
            return BackToLogin("error", provider, "locked");
        }

        user.LastLoginAtUtc = DateTime.UtcNow;
        await userManager.UpdateAsync(user);

        var roles = await userManager.GetRolesAsync(user);
        var ip = http.Connection.RemoteIpAddress?.ToString();
        var pair = await tokenIssuer.IssueAsync(user, roles, ip, mfaVerified: false, ct);

        await audit.LogAsync(
            AuditActions.Login,
            entityType: "User",
            entityId: user.Id.ToString(),
            payload: new { email, provider = provider.Key, ip },
            ct: ct);

        // Token gövdede gösterilmez: refresh token HttpOnly çereze yazılır; SPA giriş sayfasında /api/auth/refresh çağırır.
        RefreshTokenCookie.Append(http, pair);
        return BackToLogin("success", provider);
    }
}

public sealed record LoginRequest(string Email, string Password, string? TwoFactorCode = null);
public sealed record RefreshRequest(string? RefreshToken);
public sealed record TwoFactorVerifyRequest(string Code);
public sealed record TwoFactorDisableRequest(string Password, string Code);
