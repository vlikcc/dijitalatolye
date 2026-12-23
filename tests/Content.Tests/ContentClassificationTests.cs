using DijitalAtolye.Content.API.Domain;
using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public sealed class ContentClassificationTests
{
    private static API.Domain.Content Create(ContentType type) => new()
    {
        AuthorUserId = Guid.NewGuid(),
        Title = "Test",
        Type = type,
    };

    [Theory]
    [InlineData("Eğitimsel", "Eğitimsel")]
    [InlineData(" Strateji ", "Strateji")]
    [InlineData("Macera", null)]
    [InlineData("", null)]
    public void Game_accepts_only_known_kinds(string kind, string? expected)
    {
        var c = Create(ContentType.Game);
        c.SetClassification(kind, "Tema", "Konu");
        c.GameKind.Should().Be(expected);
        c.Theme.Should().BeNull();
        c.Topic.Should().BeNull();
    }

    [Fact]
    public void Lesson_keeps_theme_and_topic_and_null_leaves_them_unchanged()
    {
        var c = Create(ContentType.DigitalContent);
        c.SetClassification("Strateji", " Geometrik Şekiller ", new string('a', 500));
        c.GameKind.Should().BeNull();
        c.Theme.Should().Be("Geometrik Şekiller");
        c.Topic.Should().HaveLength(API.Domain.Content.TopicMaxLength);

        c.SetClassification(null, null, "");
        c.Theme.Should().Be("Geometrik Şekiller");
        c.Topic.Should().BeNull();
    }

    [Fact]
    public void Changing_type_clears_fields_of_the_old_type()
    {
        var c = Create(ContentType.Game);
        c.SetClassification("Strateji", null, null);
        c.Type = ContentType.EBook;
        c.SetClassification(null, null, null);
        c.GameKind.Should().BeNull();
    }
}
