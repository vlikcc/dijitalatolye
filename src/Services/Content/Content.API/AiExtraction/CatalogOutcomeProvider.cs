using System.Net.Http.Json;

namespace DijitalAtolye.Content.API.AiExtraction;

/// <summary>
/// Catalog.API üzerinden MEB kazanım listesini çeker (subject/grade filtreli).
/// LLM prompt'una enjekte edilmek üzere flat liste döner.
/// </summary>
public interface ICatalogOutcomeProvider
{
    Task<IReadOnlyList<CatalogOutcomeDto>> GetAsync(string? subject, int? grade, int limit, CancellationToken ct);

    /// <summary>Dersin o sınıftaki TYMM tema/üniteleri ve konuları.</summary>
    Task<IReadOnlyList<CatalogThemeDto>> GetThemesAsync(string subject, int grade, CancellationToken ct);

    /// <summary>Katalogdaki temel ders adları (LLM'in "subject" alanında seçebileceği değerler).</summary>
    Task<IReadOnlyList<string>> GetSubjectNamesAsync(CancellationToken ct);
}

public sealed class CatalogOutcomeProvider : ICatalogOutcomeProvider
{
    private readonly HttpClient _http;
    private readonly ILogger<CatalogOutcomeProvider> _logger;

    private static readonly TimeSpan SubjectCacheTtl = TimeSpan.FromMinutes(10);
    private static (DateTime FetchedAtUtc, IReadOnlyList<string> Names)? _subjectCache;

    public CatalogOutcomeProvider(HttpClient http, ILogger<CatalogOutcomeProvider> logger)
    {
        _http = http;
        _logger = logger;
    }

    public async Task<IReadOnlyList<CatalogOutcomeDto>> GetAsync(string? subject, int? grade, int limit, CancellationToken ct)
    {
        var qs = new List<string> { $"limit={limit}" };
        if (!string.IsNullOrWhiteSpace(subject))
            qs.Add($"subject={Uri.EscapeDataString(subject)}");
        if (grade is not null)
            qs.Add($"grade={grade.Value}");
        var url = "/catalog/outcomes?" + string.Join('&', qs);

        try
        {
            var items = await _http.GetFromJsonAsync<List<CatalogOutcomeDto>>(url, ct);
            return items ?? new List<CatalogOutcomeDto>();
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Catalog outcomes alınamadı (url={Url}); boş liste ile devam.", url);
            return Array.Empty<CatalogOutcomeDto>();
        }
    }

    public async Task<IReadOnlyList<CatalogThemeDto>> GetThemesAsync(string subject, int grade, CancellationToken ct)
    {
        var url = $"/catalog/themes?subject={Uri.EscapeDataString(subject)}&grade={grade}";
        try
        {
            return await _http.GetFromJsonAsync<List<CatalogThemeDto>>(url, ct) ?? [];
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Catalog temaları alınamadı (url={Url}); boş liste ile devam.", url);
            return [];
        }
    }

    public async Task<IReadOnlyList<string>> GetSubjectNamesAsync(CancellationToken ct)
    {
        if (_subjectCache is { } cached && DateTime.UtcNow - cached.FetchedAtUtc < SubjectCacheTtl)
            return cached.Names;
        try
        {
            var items = await _http.GetFromJsonAsync<List<CatalogSubjectDto>>("/catalog/subjects", ct) ?? [];
            var names = items.Where(s => s.Core).Select(s => s.Name).Where(n => !string.IsNullOrWhiteSpace(n))
                .Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            if (names.Count > 0)
                _subjectCache = (DateTime.UtcNow, names);
            return names;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Catalog ders listesi alınamadı; varsayılan liste ile devam.");
            return _subjectCache?.Names ?? Array.Empty<string>();
        }
    }

    private sealed record CatalogSubjectDto(string Name, bool Core = true);
}
