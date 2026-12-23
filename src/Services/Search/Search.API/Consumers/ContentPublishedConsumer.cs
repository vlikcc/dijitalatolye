using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;
using DijitalAtolye.Search.API.Domain;
using DijitalAtolye.Search.API.Index;
using MassTransit;

namespace DijitalAtolye.Search.API.Consumers;

public sealed class ContentPublishedSearchConsumer : IConsumer<ContentPublishedV1>
{
    private readonly ISearchIndexer _indexer;
    private readonly IAuthorDirectory _authors;

    public ContentPublishedSearchConsumer(ISearchIndexer indexer, IAuthorDirectory authors)
    {
        _indexer = indexer;
        _authors = authors;
    }

    public async Task Consume(ConsumeContext<ContentPublishedV1> ctx)
    {
        var m = ctx.Message;
        var doc = new ContentSearchDocument
        {
            Id = m.ContentId,
            ContentId = m.ContentId,
            Title = m.Title,
            Description = m.Description,
            Slug = m.Slug,
            Type = m.Type,
            Subjects = m.Subjects,
            GradeLevels = m.GradeLevels,
            OutcomeCodes = m.OutcomeCodes,
            Tags = m.Tags,
            GameKind = m.GameKind,
            Theme = m.Theme,
            Topic = m.Topic,
            PublishedAt = m.PublishedAt,
            Popularity = 1.0,
            HasCover = m.HasCover,
            AuthorUserId = m.AuthorUserId.ToString("N"),
            AuthorName = await _authors.GetNameAsync(m.AuthorUserId, ctx.CancellationToken),
        };
        await _indexer.IndexAsync(doc, ctx.CancellationToken);
    }
}
