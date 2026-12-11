using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DijitalAtolye.Content.API.Persistence.Migrations;

/// <inheritdoc />
public partial class AddContentEditorNote : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "EditorNote",
            schema: "content",
            table: "Contents",
            type: "text",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "EditorNote",
            schema: "content",
            table: "Contents");
    }
}
