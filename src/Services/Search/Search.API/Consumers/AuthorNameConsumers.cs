using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Identity;
using DijitalAtolye.BuildingBlocks.EventBus.Contracts.User;
using DijitalAtolye.Search.API.Index;
using MassTransit;

namespace DijitalAtolye.Search.API.Consumers;

/// <summary>Yeni kullanıcının görünen adını yazar dizinine ekler.</summary>
public sealed class UserRegisteredSearchConsumer : IConsumer<UserRegisteredV1>
{
    private readonly IAuthorDirectory _authors;

    public UserRegisteredSearchConsumer(IAuthorDirectory authors) => _authors = authors;

    public Task Consume(ConsumeContext<UserRegisteredV1> ctx) =>
        string.IsNullOrWhiteSpace(ctx.Message.DisplayName)
            ? Task.CompletedTask
            : _authors.UpsertAsync(ctx.Message.UserId, ctx.Message.DisplayName, ctx.CancellationToken);
}

/// <summary>Görünen ad değişince yazar dizinini ve yazarın yayımlanmış içeriklerini günceller.</summary>
public sealed class UserProfileUpdatedSearchConsumer : IConsumer<UserProfileUpdatedV1>
{
    private readonly IAuthorDirectory _authors;
    private readonly ISearchIndexer _indexer;
    private readonly ILogger<UserProfileUpdatedSearchConsumer> _logger;

    public UserProfileUpdatedSearchConsumer(IAuthorDirectory authors, ISearchIndexer indexer, ILogger<UserProfileUpdatedSearchConsumer> logger)
    {
        _authors = authors;
        _indexer = indexer;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<UserProfileUpdatedV1> ctx)
    {
        var m = ctx.Message;
        if (string.IsNullOrWhiteSpace(m.DisplayName))
            return;
        var name = m.DisplayName.Trim();
        await _authors.UpsertAsync(m.UserId, name, ctx.CancellationToken);
        var updated = await _indexer.UpdateAuthorNameAsync(m.UserId, name, ctx.CancellationToken);
        if (updated > 0)
            _logger.LogInformation("Yazar adı {Count} içerikte güncellendi: {UserId}", updated, m.UserId);
    }
}
