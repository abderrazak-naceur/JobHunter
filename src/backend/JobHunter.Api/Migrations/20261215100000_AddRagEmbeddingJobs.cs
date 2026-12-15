using JobHunter.Api.Infrastructure;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JobHunter.Api.Migrations;

[DbContext(typeof(JobHunterDbContext))]
[Migration("20261215100000_AddRagEmbeddingJobs")]
public sealed class AddRagEmbeddingJobs : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            CREATE TABLE "RagEmbeddingJobs" (
                "Id" uuid PRIMARY KEY,
                "DocumentId" uuid NOT NULL REFERENCES "KnowledgeDocuments" ("Id") ON DELETE CASCADE,
                "Status" character varying(20) NOT NULL,
                "Attempts" integer NOT NULL DEFAULT 0,
                "MaxAttempts" integer NOT NULL DEFAULT 5,
                "NextAttemptAt" timestamp with time zone NOT NULL,
                "LastError" character varying(1000) NULL,
                "CreatedAt" timestamp with time zone NOT NULL,
                "UpdatedAt" timestamp with time zone NOT NULL,
                "CompletedAt" timestamp with time zone NULL
            );
            CREATE INDEX "IX_RagEmbeddingJobs_Status_NextAttemptAt"
                ON "RagEmbeddingJobs" ("Status", "NextAttemptAt");
            CREATE UNIQUE INDEX "IX_RagEmbeddingJobs_DocumentId_Active"
                ON "RagEmbeddingJobs" ("DocumentId")
                WHERE "Status" IN ('Queued', 'Processing');
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            DROP TABLE IF EXISTS "RagEmbeddingJobs";
            """);
    }
}
