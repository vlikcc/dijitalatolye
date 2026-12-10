using Elastic.Clients.Elasticsearch;

namespace DijitalAtolye.Search.API.Index;

/// <summary>
/// Yazar kimliği → görünen ad. Yayın olayı yalnızca yazar kimliğini taşıdığından Search, adları
/// kullanıcı olaylarından (<c>UserRegisteredV1</c>, <c>UserProfileUpdatedV1</c>) kendisi öğrenir.
/// </summary>
public interface IAuthorDirectory
{
    Task UpsertAsync(Guid userId, string displayName, CancellationToken ct = default);
    Task<string?> GetNameAsync(Guid userId, CancellationToken ct = default);
}

public sealed class ElasticAuthorDirectory : IAuthorDirectory
{
    public const string IndexName = "content-authors";

    private readonly ElasticsearchClient _client;
    private readonly ILogger<ElasticAuthorDirectory> _logger;

    public ElasticAuthorDirectory(ElasticsearchClient client, ILogger<ElasticAuthorDirectory> logger)
    {
        _client = client;
        _logger = logger;
    }

    public async Task UpsertAsync(Guid userId, string displayName, CancellationToken ct = default)
    {
        var doc = new AuthorDocument { UserId = userId, DisplayName = displayName.Trim() };
        var resp = await _client.IndexAsync(doc, idx => idx.Index(IndexName).Id(userId.ToString("N")), ct);
        if (!resp.IsValidResponse)
            _logger.LogWarning("Author upsert failed: {Err}", resp.DebugInformation);
    }

    public async Task<string?> GetNameAsync(Guid userId, CancellationToken ct = default)
    {
        var resp = await _client.GetAsync<AuthorDocument>(userId.ToString("N"), g => g.Index(IndexName), ct);
        // Dizin henüz yoksa ya da kullanıcı bilinmiyorsa ad boş kalır (yayını engellemez).
        return resp.IsValidResponse && resp.Found ? resp.Source?.DisplayName : null;
    }
}

public sealed class AuthorDocument
{
    public Guid UserId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
}
