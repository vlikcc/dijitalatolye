using FluentAssertions;

namespace DijitalAtolye.Content.Tests;

public sealed class ContentEditorNoteTests
{
    [Fact]
    public void SetEditorNote_trims_and_keeps_the_note()
    {
        var content = new DijitalAtolye.Content.API.Domain.Content { AuthorUserId = Guid.NewGuid(), Title = "Oyun" };

        content.SetEditorNote("  Ses seviyesi çok yüksek, lütfen düşürün.  ");

        content.EditorNote.Should().Be("Ses seviyesi çok yüksek, lütfen düşürün.");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void SetEditorNote_clears_the_note_when_empty(string? note)
    {
        var content = new DijitalAtolye.Content.API.Domain.Content { AuthorUserId = Guid.NewGuid(), Title = "Oyun", EditorNote = "eski not" };

        content.SetEditorNote(note);

        content.EditorNote.Should().BeNull();
    }

    [Fact]
    public void SetEditorNote_truncates_very_long_notes()
    {
        var content = new DijitalAtolye.Content.API.Domain.Content { AuthorUserId = Guid.NewGuid(), Title = "Oyun" };

        content.SetEditorNote(new string('a', DijitalAtolye.Content.API.Domain.Content.EditorNoteMaxLength + 50));

        content.EditorNote.Should().HaveLength(DijitalAtolye.Content.API.Domain.Content.EditorNoteMaxLength);
    }
}
