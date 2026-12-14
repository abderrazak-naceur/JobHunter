using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JobHunter.Api.Migrations;

public partial class AddRagKnowledgeBase : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "KnowledgeDocuments",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                FileName = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                ContentType = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Content = table.Column<string>(type: "text", nullable: false),
                Status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table => table.PrimaryKey("PK_KnowledgeDocuments", x => x.Id));

        migrationBuilder.CreateTable(
            name: "KnowledgeChunks",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                DocumentId = table.Column<Guid>(type: "uuid", nullable: false),
                Ordinal = table.Column<int>(type: "integer", nullable: false),
                Content = table.Column<string>(type: "text", nullable: false),
                TokenEstimate = table.Column<int>(type: "integer", nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_KnowledgeChunks", x => x.Id);
                table.ForeignKey(
                    name: "FK_KnowledgeChunks_KnowledgeDocuments_DocumentId",
                    column: x => x.DocumentId,
                    principalTable: "KnowledgeDocuments",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_KnowledgeDocuments_CreatedAt",
            table: "KnowledgeDocuments",
            column: "CreatedAt");

        migrationBuilder.CreateIndex(
            name: "IX_KnowledgeChunks_DocumentId_Ordinal",
            table: "KnowledgeChunks",
            columns: new[] { "DocumentId", "Ordinal" },
            unique: true);

        migrationBuilder.Sql("""
            CREATE INDEX "IX_KnowledgeChunks_ContentSearch"
            ON "KnowledgeChunks"
            USING GIN (to_tsvector('simple', "Content"));
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""DROP INDEX IF EXISTS "IX_KnowledgeChunks_ContentSearch";""");
        migrationBuilder.DropTable(name: "KnowledgeChunks");
        migrationBuilder.DropTable(name: "KnowledgeDocuments");
    }
}
