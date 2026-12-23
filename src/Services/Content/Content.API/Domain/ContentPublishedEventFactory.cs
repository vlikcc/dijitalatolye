using DijitalAtolye.BuildingBlocks.EventBus.Contracts.Content;

namespace DijitalAtolye.Content.API.Domain;

/// <summary>Yayımlanmış içerikten <see cref="ContentPublishedV1"/> üretir (yayın anı ve arama dizini yeniden doldurma ortak).</summary>
public static class ContentPublishedEventFactory
{
    public static ContentPublishedV1 Create(Content content, bool isReplay = false) => new()
    {
        ContentId = content.Id,
        VersionId = content.CurrentVersionId!.Value,
        AuthorUserId = content.AuthorUserId,
        Slug = content.Slug!,
        Title = content.Title,
        Description = content.Description,
        PlayUrl = $"/play/{content.Slug}",
        Type = content.Type.ToString(),
        OutcomeCodes = content.OutcomeCodes.AsReadOnly(),
        Tags = content.Tags.AsReadOnly(),
        GradeLevels = content.GradeLevels.AsReadOnly(),
        Subjects = content.Subjects.AsReadOnly(),
        PublishedAt = content.PublishedAtUtc ?? content.UpdatedAtUtc,
        HasCover = content.HasCover,
        GameKind = content.GameKind,
        Theme = content.Theme,
        Topic = content.Topic,
        IsReplay = isReplay,
    };
}
