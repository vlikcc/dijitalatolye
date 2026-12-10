using DijitalAtolye.Content.API.Bundles;
using DijitalAtolye.Content.API.Domain;
using FluentAssertions;

namespace Content.Tests;

public sealed class ContentPublicationTests
{
    [Theory]
    [InlineData(ContentState.Published, ContentState.Unpublished, true)]
    [InlineData(ContentState.Unpublished, ContentState.Published, true)]
    [InlineData(ContentState.EditorReviewing, ContentState.Unpublished, false)]
    [InlineData(ContentState.Draft, ContentState.Unpublished, false)]
    [InlineData(ContentState.Approved, ContentState.Unpublished, false)]
    public void Only_published_content_can_be_unpublished(ContentState from, ContentState to, bool expected) =>
        Create(from).CanTransitionTo(to).Should().Be(expected);

    [Fact]
    public void Republish_keeps_the_original_publish_date()
    {
        var firstPublished = new DateTime(2026, 3, 1, 9, 0, 0, DateTimeKind.Utc);
        var content = Create(ContentState.Published);
        content.PublishedAtUtc = firstPublished;

        content.TransitionTo(ContentState.Unpublished);
        content.TransitionTo(ContentState.Published);

        content.State.Should().Be(ContentState.Published);
        content.PublishedAtUtc.Should().Be(firstPublished);
    }

    [Fact]
    public void First_publish_sets_the_publish_date()
    {
        var content = Create(ContentState.Approved);

        content.TransitionTo(ContentState.Published);

        content.PublishedAtUtc.Should().BeCloseTo(DateTime.UtcNow, TimeSpan.FromSeconds(5));
    }

    [Fact]
    public void Published_files_prefix_covers_every_version_of_the_content()
    {
        var id = Guid.Parse("0f8fad5b-d9cb-469f-a165-70867728950e");
        PublishedBundleService.PrefixOf(id).Should().Be("0f8fad5bd9cb469fa16570867728950e/");
    }

    private static DijitalAtolye.Content.API.Domain.Content Create(ContentState state) => new()
    {
        AuthorUserId = Guid.NewGuid(),
        Title = "Test",
        State = state,
    };
}
