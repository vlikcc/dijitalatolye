using DijitalAtolye.BuildingBlocks.Common.Results;
using FluentValidation;
using MediatR;

namespace DijitalAtolye.Identity.Application.Auth.Commands;

public sealed record RegisterUserCommand(
    string Email,
    string Password,
    string DisplayName,
    string Role) : IRequest<Result<RegisterUserResult>>;

public sealed record RegisterUserResult(Guid UserId, string Email);

public sealed class RegisterUserCommandValidator : AbstractValidator<RegisterUserCommand>
{
    private static readonly string[] AllowedRoles =
        ["Student", "Teacher"];

    public RegisterUserCommandValidator()
    {
        RuleFor(x => x.Email).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("E-posta adresinizi girin.")
            .EmailAddress().WithMessage("Geçerli bir e-posta adresi girin.")
            .MaximumLength(256).WithMessage("E-posta adresi en fazla 256 karakter olabilir.");
        RuleFor(x => x.Password).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Bir şifre belirleyin.")
            .MinimumLength(8).WithMessage("Şifre en az 8 karakter olmalı.")
            .Matches(@"[A-Z]").WithMessage("Şifre en az bir büyük harf içermeli.")
            .Matches(@"[a-z]").WithMessage("Şifre en az bir küçük harf içermeli.")
            .Matches(@"\d").WithMessage("Şifre en az bir rakam içermeli.");
        RuleFor(x => x.DisplayName).Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Adınızı ve soyadınızı girin.")
            .Length(2, 120).WithMessage("Ad soyad 2-120 karakter olmalı.");
        // Kendi kendine kayıt yalnızca bu rollerle yapılabilir; Editor/Admin rolleri yönetici tarafından verilir.
        RuleFor(x => x.Role).Must(r => AllowedRoles.Contains(r))
            .WithMessage($"Rol şunlardan biri olmalı: {string.Join(", ", AllowedRoles)}");
    }
}
