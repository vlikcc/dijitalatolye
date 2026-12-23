using DijitalAtolye.Content.API.Domain;

namespace DijitalAtolye.Content.API.AiExtraction;

/// <summary>
/// Bundle metni üzerinden LLM ile metadata önerisi üreten servis. Yalnızca içerik türünün kendi alanları
/// önerilir: oyunda kademe + oyun türü, e-kitapta kademe, ders içeriğinde sınıf, ders, tema/ünite, konu ve kazanım.
/// </summary>
public interface IContentMetadataExtractor
{
    Task<AiExtractedMetadataDto> ExtractAsync(string sampledText, ContentType type, CancellationToken ct);
}

/// <summary>Türe ait olmayan alanlar null/boş kalır.</summary>
public sealed record AiExtractedMetadataDto(
    string? Title,
    string? Description,
    IReadOnlyList<int> GradeLevels,
    string? GameKind,
    string? Subject,
    string? Theme,
    string? Topic,
    IReadOnlyList<string> OutcomeCodes,
    double Confidence,
    int CandidateOutcomeCount,
    string? RawDraftResponse,
    string? RawOutcomesResponse)
{
    /// <summary>AI yanıt veremediğinde dönen boş öneri.</summary>
    public static AiExtractedMetadataDto Fallback(string? title) =>
        new(title, null, [], null, null, null, null, [], 0.0, 0, null, null);
}

public sealed record CatalogOutcomeDto(string Code, string Description);

public sealed record CatalogThemeDto(string Name, IReadOnlyList<string> Topics);
