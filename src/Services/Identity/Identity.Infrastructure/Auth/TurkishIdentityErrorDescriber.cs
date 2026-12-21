using Microsoft.AspNetCore.Identity;

namespace DijitalAtolye.Identity.Infrastructure.Auth;

/// <summary>
/// ASP.NET Identity hata metinleri kullanıcıya olduğu gibi gösterilir (kayıt / şifre sıfırlama formları);
/// varsayılan İngilizce metinlerin Türkçe karşılıkları.
/// </summary>
public sealed class TurkishIdentityErrorDescriber : IdentityErrorDescriber
{
    public override IdentityError DefaultError() =>
        Error(nameof(DefaultError), "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.");

    public override IdentityError ConcurrencyFailure() =>
        Error(nameof(ConcurrencyFailure), "Hesap bilgileri aynı anda başka bir işlemle değiştirildi. Lütfen tekrar deneyin.");

    public override IdentityError PasswordMismatch() =>
        Error(nameof(PasswordMismatch), "Şifre hatalı.");

    public override IdentityError InvalidToken() =>
        Error(nameof(InvalidToken), "Bağlantı geçersiz veya süresi dolmuş. Lütfen yeni bir bağlantı isteyin.");

    public override IdentityError InvalidUserName(string? userName) =>
        Error(nameof(InvalidUserName), "E-posta adresinde yalnızca İngilizce harfler, rakamlar ve . _ - + @ karakterleri kullanılabilir.");

    public override IdentityError InvalidEmail(string? email) =>
        Error(nameof(InvalidEmail), "Geçerli bir e-posta adresi girin.");

    public override IdentityError DuplicateUserName(string userName) =>
        Error(nameof(DuplicateUserName), "Bu e-posta adresiyle kayıtlı bir hesap var.");

    public override IdentityError DuplicateEmail(string email) =>
        Error(nameof(DuplicateEmail), "Bu e-posta adresiyle kayıtlı bir hesap var.");

    public override IdentityError PasswordTooShort(int length) =>
        Error(nameof(PasswordTooShort), $"Şifre en az {length} karakter olmalı.");

    public override IdentityError PasswordRequiresUniqueChars(int uniqueChars) =>
        Error(nameof(PasswordRequiresUniqueChars), $"Şifre en az {uniqueChars} farklı karakter içermeli.");

    public override IdentityError PasswordRequiresNonAlphanumeric() =>
        Error(nameof(PasswordRequiresNonAlphanumeric), "Şifre en az bir özel karakter içermeli.");

    public override IdentityError PasswordRequiresDigit() =>
        Error(nameof(PasswordRequiresDigit), "Şifre en az bir rakam içermeli.");

    public override IdentityError PasswordRequiresLower() =>
        Error(nameof(PasswordRequiresLower), "Şifre en az bir küçük harf (a-z) içermeli.");

    public override IdentityError PasswordRequiresUpper() =>
        Error(nameof(PasswordRequiresUpper), "Şifre en az bir büyük harf (A-Z) içermeli.");

    private static IdentityError Error(string code, string description) =>
        new() { Code = code, Description = description };
}
