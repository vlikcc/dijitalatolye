using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using DijitalAtolye.Search.API.Index;
using MassTransit;

namespace DijitalAtolye.Search.API.Consumers;

/// <summary>Yayından kaldırılan içeriği arama dizininden çıkarır (katalog, keşfet, benzer içerikler).</summary>
public sealed class ContentUnpublishedSearchConsumer : IConsumer<ContentUnpublishedV1>
{
    private readonly ISearchIndexer _indexer;

    public ContentUnpublishedSearchConsumer(ISearchIndexer indexer) => _indexer = indexer;

    public Task Consume(ConsumeContext<ContentUnpublishedV1> ctx) =>
        _indexer.RemoveAsync(ctx.Message.ContentId, ctx.CancellationToken);
}
