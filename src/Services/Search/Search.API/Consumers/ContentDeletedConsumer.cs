using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using DijitalAtolye.Search.API.Index;
using MassTransit;

namespace DijitalAtolye.Search.API.Consumers;

/// <summary>Yazarın sildiği içeriği arama dizininden çıkarır (dizinde değilse etkisizdir).</summary>
public sealed class ContentDeletedSearchConsumer : IConsumer<ContentDeletedV1>
{
    private readonly ISearchIndexer _indexer;

    public ContentDeletedSearchConsumer(ISearchIndexer indexer) => _indexer = indexer;

    public Task Consume(ConsumeContext<ContentDeletedV1> ctx) =>
        _indexer.RemoveAsync(ctx.Message.ContentId, ctx.CancellationToken);
}
