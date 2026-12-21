using DijitalAtolye.BuildingBlocks.Authentication;
using DijitalAtolye.BuildingBlocks.Common.Results;
using DijitalAtolye.Identity.Application.Auth.Tokens;
using DijitalAtolye.Identity.Domain.Entities;
using FluentValidation;
using MediatR;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;

namespace DijitalAtolye.Identity.Application.Auth.Commands;

public sealed record LoginCommand(
    string Email,
    string Password,
    string? IpAddress,
    string? TwoFactorCode = null) : IRequest<Result<TokenPair>>;

public sealed class LoginCommandValidator : AbstractValidator<LoginCommand>
{
    public LoginCommandValidator()
    {
        RuleFor(x => x.Email).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("E-posta adresinizi girin.")
            .EmailAddress().WithMessage("Geçerli bir e-posta adresi girin.");
        RuleFor(x => x.Password).NotEmpty().WithMessage("Şifrenizi girin.");
    }
}

public sealed class LoginCommandHandler : IRequestHandler<LoginCommand, Result<TokenPair>>
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly ITokenIssuer _tokenIssuer;
    private readonly ILogger<LoginCommandHandler> _logger;

    public LoginCommandHandler(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        ITokenIssuer tokenIssuer,
        ILogger<LoginCommandHandler> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _tokenIssuer = tokenIssuer;
        _logger = logger;
    }

    /// <summary>
    /// Hesabın var olup olmadığını açığa çıkarmamak için "kayıt yok" ve "şifre yanlış" aynı yanıtı verir;
    /// hangisi olduğu yalnızca sunucu log'una yazılır.
    /// </summary>
    private static Error InvalidCredentials() =>
        Error.Unauthorized("auth.invalid_credentials", "E-posta adresi veya şifre hatalı.");

    private static Error Locked() =>
        Error.Forbidden(
            "auth.locked",
            "Çok sayıda hatalı deneme nedeniyle hesabınız geçici olarak kilitlendi. Lütfen 15 dakika sonra tekrar deneyin veya şifrenizi sıfırlayın.");

    public async Task<Result<TokenPair>> Handle(LoginCommand command, CancellationToken ct)
    {
        var user = await _userManager.FindByEmailAsync(command.Email.Trim());
        if (user is null)
        {
            _logger.LogWarning("Giriş reddedildi: bu e-posta ile kayıtlı hesap yok.");
            return InvalidCredentials();
        }

        if (user.IsLocked)
        {
            _logger.LogWarning("Giriş reddedildi: hesap yönetici tarafından kilitli. UserId={UserId}", user.Id);
            return Error.Forbidden("auth.locked", "Hesabınız kilitli. Lütfen yöneticinizle iletişime geçin.");
        }

        if (await _userManager.IsLockedOutAsync(user))
        {
            _logger.LogWarning("Giriş reddedildi: hesap hatalı denemeler nedeniyle kilitli. UserId={UserId}", user.Id);
            return Locked();
        }

        var signIn = await _signInManager.CheckPasswordSignInAsync(user, command.Password, lockoutOnFailure: true);
        if (signIn.IsLockedOut)
        {
            _logger.LogWarning("Giriş reddedildi: hatalı denemeler hesabı kilitledi. UserId={UserId}", user.Id);
            return Locked();
        }

        if (!signIn.Succeeded)
        {
            _logger.LogWarning(
                "Giriş reddedildi: şifre eşleşmedi. UserId={UserId} HataliDeneme={AccessFailedCount} DisGiris={HasExternalLogin}",
                user.Id,
                user.AccessFailedCount,
                (await _userManager.GetLoginsAsync(user)).Count > 0);
            return InvalidCredentials();
        }

        var roles = await _userManager.GetRolesAsync(user);
        var requiresTwoFactor = user.TwoFactorEnabled &&
            roles.Any(r => string.Equals(r, Roles.Admin, StringComparison.OrdinalIgnoreCase) ||
                           string.Equals(r, Roles.SuperAdmin, StringComparison.OrdinalIgnoreCase));

        var mfaVerified = false;
        if (requiresTwoFactor)
        {
            if (string.IsNullOrWhiteSpace(command.TwoFactorCode))
            {
                return Error.Unauthorized(
                    "auth.2fa_required",
                    "İki faktörlü doğrulama kodu gereklidir.");
            }

            var valid = await _userManager.VerifyTwoFactorTokenAsync(
                user,
                TokenOptions.DefaultAuthenticatorProvider,
                command.TwoFactorCode);
            if (!valid)
            {
                return Error.Validation("auth.2fa_invalid", "Doğrulama kodu geçersiz.");
            }

            mfaVerified = true;
        }

        user.LastLoginAtUtc = DateTime.UtcNow;
        await _userManager.UpdateAsync(user);

        var pair = await _tokenIssuer.IssueAsync(user, roles, command.IpAddress, mfaVerified, ct);
        return pair;
    }
}
