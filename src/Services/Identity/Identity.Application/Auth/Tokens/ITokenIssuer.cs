using DijitalAtolye.Identity.Domain.Entities;

namespace DijitalAtolye.Identity.Application.Auth.Tokens;

public interface ITokenIssuer
{
    Task<TokenPair> IssueAsync(
        ApplicationUser user,
        IEnumerable<string> roles,
        string? ipAddress,
        bool mfaVerified = false,
        CancellationToken ct = default);

    Task<TokenPair?> RefreshAsync(string refreshToken, string? ipAddress, CancellationToken ct);

    /// <summary>Refresh token'ı iptal eder (logout). Bilinmeyen/zaten iptal edilmiş token sessizce yok sayılır.</summary>
    Task RevokeAsync(string refreshToken, CancellationToken ct);

    /// <summary>Kullanıcının tüm açık oturumlarını (aktif refresh token'larını) iptal eder; iptal edilen sayıyı döner.</summary>
    Task<int> RevokeAllForUserAsync(Guid userId, CancellationToken ct);
}

public sealed record TokenPair(
    string AccessToken,
    string RefreshToken,
    DateTime AccessTokenExpiresAtUtc,
    DateTime RefreshTokenExpiresAtUtc,
    IReadOnlyList<string> Roles);
