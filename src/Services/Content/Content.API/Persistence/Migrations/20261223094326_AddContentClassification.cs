using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DijitalAtolye.Content.API.Persistence.Migrations;

/// <inheritdoc />
public partial class AddContentClassification : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "GameKind",
            schema: "content",
            table: "Contents",
            type: "character varying(20)",
            maxLength: 20,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "Theme",
            schema: "content",
            table: "Contents",
            type: "character varying(300)",
            maxLength: 300,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "Topic",
            schema: "content",
            table: "Contents",
            type: "character varying(200)",
            maxLength: 200,
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "GameKind",
            schema: "content",
            table: "Contents");

        migrationBuilder.DropColumn(
            name: "Theme",
            schema: "content",
            table: "Contents");

        migrationBuilder.DropColumn(
            name: "Topic",
            schema: "content",
            table: "Contents");
    }
}
