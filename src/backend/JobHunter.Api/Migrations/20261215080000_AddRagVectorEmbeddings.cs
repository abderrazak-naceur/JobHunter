using JobHunter.Api.Infrastructure;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JobHunter.Api.Migrations;

[DbContext(typeof(JobHunterDbContext))]
[Migration("20261215080000_AddRagVectorEmbeddings")]
public sealed class AddRagVectorEmbeddings : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            CREATE EXTENSION IF NOT EXISTS vector;
            ALTER TABLE "KnowledgeChunks"
                ADD COLUMN "Embedding" vector(1536) NULL;
            CREATE INDEX "IX_KnowledgeChunks_Embedding"
                ON "KnowledgeChunks"
                USING hnsw ("Embedding" vector_cosine_ops)
                WHERE "Embedding" IS NOT NULL;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DROP INDEX IF EXISTS "IX_KnowledgeChunks_Embedding";
            ALTER TABLE "KnowledgeChunks" DROP COLUMN IF EXISTS "Embedding";
            """);
    }
}
