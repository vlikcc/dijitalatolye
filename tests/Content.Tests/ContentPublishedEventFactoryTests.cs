using DijitalAtolye.Content.API.Domain;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public sealed class ContentPublishedEventFactoryTests
{
    private static API.Domain.Content Published(bool withCover)
    {
        var c = new API.Domain.Content
        {
            AuthorUserId = Guid.NewGuid(),
            Title = "Güneş Sistemi",
            Slug = "gunes-sistemi-abc123",
            Type = ContentType.Game,
            GameKind = "Strateji",
            CurrentVersionId = Guid.NewGuid(),
            PublishedAtUtc = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc),
        };
        if (withCover)
        {
            c.CoverImageBucket = "dijitalatolye-content-published";
            c.CoverImageKey = "x/y/img/kapak.png";
        }
        return c;
    }

    [Fact]
    public void Maps_author_cover_and_publish_fields()
    {
        var c = Published(withCover: true);

        var e = ContentPublishedEventFactory.Create(c);

        e.ContentId.Should().Be(c.Id);
        e.AuthorUserId.Should().Be(c.AuthorUserId);
        e.Slug.Should().Be("gunes-sistemi-abc123");
        e.PlayUrl.Should().Be("/play/gunes-sistemi-abc123");
        e.Type.Should().Be("Game");
        e.PublishedAt.Should().Be(c.PublishedAtUtc!.Value);
        e.HasCover.Should().BeTrue();
        e.GameKind.Should().Be("Strateji");
        e.IsReplay.Should().BeFalse();
    }

    [Fact]
    public void Replay_is_flagged_and_cover_absent_without_keys()
    {
        var e = ContentPublishedEventFactory.Create(Published(withCover: false), isReplay: true);

        e.IsReplay.Should().BeTrue();
        e.HasCover.Should().BeFalse();
    }
}
