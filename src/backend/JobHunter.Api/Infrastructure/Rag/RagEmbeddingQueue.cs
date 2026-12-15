using JobHunter.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace JobHunter.Api.Infrastructure.Rag;

public static class RagEmbeddingQueue
{
    public static async Task EnqueueDocumentAsync(JobHunterDbContext db, Guid documentId, CancellationToken ct)
    {
        if (!db.Database.IsNpgsql()) return;
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO "RagEmbeddingJobs"
                ("Id", "DocumentId", "Status", "Attempts", "MaxAttempts", "NextAttemptAt", "CreatedAt", "UpdatedAt")
            VALUES ({Guid.NewGuid()}, {documentId}, 'Queued', 0, 5, NOW(), NOW(), NOW())
            ON CONFLICT ("DocumentId") WHERE "Status" IN ('Queued', 'Processing') DO NOTHING
            """, ct);
    }

    public static async Task<int> EnqueueMissingDocumentsAsync(JobHunterDbContext db, CancellationToken ct)
    {
        if (!db.Database.IsNpgsql()) return 0;
        return await db.Database.ExecuteSqlRawAsync("""
            INSERT INTO "RagEmbeddingJobs"
                ("Id", "DocumentId", "Status", "Attempts", "MaxAttempts", "NextAttemptAt", "CreatedAt", "UpdatedAt")
            SELECT gen_random_uuid(), missing."DocumentId", 'Queued', 0, 5, NOW(), NOW(), NOW()
            FROM (
                SELECT DISTINCT kc."DocumentId"
                FROM "KnowledgeChunks" kc
                WHERE kc."Embedding" IS NULL
            ) missing
            ON CONFLICT ("DocumentId") WHERE "Status" IN ('Queued', 'Processing') DO NOTHING
            """, ct);
    }
}
