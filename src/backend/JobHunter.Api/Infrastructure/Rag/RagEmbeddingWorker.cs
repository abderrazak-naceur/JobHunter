using JobHunter.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace JobHunter.Api.Infrastructure.Rag;

public sealed class RagEmbeddingWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<RagEmbeddingWorker> logger) : BackgroundService
{
    private static readonly TimeSpan IdleDelay = TimeSpan.FromSeconds(4);
    private const int ChunkBatchSize = 64;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var processed = await ProcessOneAsync(stoppingToken);
                if (!processed)
                    await Task.Delay(IdleDelay, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Unexpected error in the RAG embedding worker.");
                await Task.Delay(IdleDelay, stoppingToken);
            }
        }
    }

    private async Task<bool> ProcessOneAsync(CancellationToken ct)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<JobHunterDbContext>();
        var embeddings = scope.ServiceProvider.GetRequiredService<IRagEmbeddingService>();
        if (!db.Database.IsNpgsql() || !embeddings.IsConfigured)
            return false;

        var job = await ClaimNextJobAsync(db, ct);
        if (job is null) return false;

        try
        {
            var pending = await db.KnowledgeChunks
                .AsNoTracking()
                .Where(x => x.DocumentId == job.Value.DocumentId)
                .OrderBy(x => x.Ordinal)
                .Take(ChunkBatchSize)
                .ToListAsync(ct);

            // The raw pgvector column is intentionally queried through SQL because it is not EF-mapped.
            var missing = await ReadMissingChunksAsync(db, job.Value.DocumentId, ct);
            if (missing.Count == 0)
            {
                await CompleteJobAsync(db, job.Value.Id, ct);
                return true;
            }

            var vectors = await embeddings.EmbedAsync(missing.Select(x => x.Content).ToArray(), ct);
            for (var index = 0; index < missing.Count; index++)
            {
                var vector = RagVectorStore.ToVectorLiteral(vectors[index]);
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE \"KnowledgeChunks\" SET \"Embedding\" = CAST({vector} AS vector) WHERE \"Id\" = {missing[index].Id}",
                    ct);
            }

            var remaining = await CountMissingChunksAsync(db, job.Value.DocumentId, ct);
            if (remaining == 0)
                await CompleteJobAsync(db, job.Value.Id, ct);
            else
                await RequeueJobAsync(db, job.Value.Id, resetAttempts: true, delaySeconds: 0, ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception exception)
        {
            logger.LogWarning(exception, "RAG embedding job {JobId} failed on attempt {Attempt}.", job.Value.Id, job.Value.Attempts);
            var delaySeconds = Math.Min(300, (int)Math.Pow(2, Math.Min(job.Value.Attempts, 8)) * 5);
            await FailOrRetryJobAsync(db, job.Value.Id, job.Value.Attempts, delaySeconds, ct);
        }

        return true;
    }

    private static async Task<(Guid Id, Guid DocumentId, int Attempts)?> ClaimNextJobAsync(
        JobHunterDbContext db, CancellationToken ct)
    {
        var connection = db.Database.GetDbConnection();
        await db.Database.OpenConnectionAsync(ct);
        await using var command = connection.CreateCommand();
        command.CommandText = """
            UPDATE "RagEmbeddingJobs"
            SET "Status" = 'Queued', "UpdatedAt" = NOW()
            WHERE "Status" = 'Processing' AND "UpdatedAt" < NOW() - INTERVAL '10 minutes';

            WITH candidate AS (
                SELECT "Id"
                FROM "RagEmbeddingJobs"
                WHERE "Status" = 'Queued' AND "NextAttemptAt" <= NOW()
                ORDER BY "CreatedAt"
                FOR UPDATE SKIP LOCKED
                LIMIT 1
            )
            UPDATE "RagEmbeddingJobs" job
            SET "Status" = 'Processing', "Attempts" = job."Attempts" + 1,
                "UpdatedAt" = NOW()
            FROM candidate
            WHERE job."Id" = candidate."Id"
            RETURNING job."Id", job."DocumentId", job."Attempts";
            """;
        await using var reader = await command.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;
        return (reader.GetGuid(0), reader.GetGuid(1), reader.GetInt32(2));
    }

    private static async Task<List<(Guid Id, string Content)>> ReadMissingChunksAsync(
        JobHunterDbContext db, Guid documentId, CancellationToken ct)
    {
        var result = new List<(Guid, string)>();
        var connection = db.Database.GetDbConnection();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT "Id", "Content" FROM "KnowledgeChunks"
            WHERE "DocumentId" = @documentId AND "Embedding" IS NULL
            ORDER BY "Ordinal" LIMIT 64;
            """;
        var parameter = command.CreateParameter();
        parameter.ParameterName = "documentId";
        parameter.Value = documentId;
        command.Parameters.Add(parameter);
        await using var reader = await command.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
            result.Add((reader.GetGuid(0), reader.GetString(1)));
        return result;
    }

    private static async Task<int> CountMissingChunksAsync(JobHunterDbContext db, Guid documentId, CancellationToken ct)
    {
        var connection = db.Database.GetDbConnection();
        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT COUNT(*) FROM "KnowledgeChunks"
            WHERE "DocumentId" = @documentId AND "Embedding" IS NULL;
            """;
        var parameter = command.CreateParameter();
        parameter.ParameterName = "documentId";
        parameter.Value = documentId;
        command.Parameters.Add(parameter);
        return Convert.ToInt32(await command.ExecuteScalarAsync(ct));
    }

    private static Task CompleteJobAsync(JobHunterDbContext db, Guid jobId, CancellationToken ct) =>
        db.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE "RagEmbeddingJobs" SET "Status" = 'Completed',
                "LastError" = NULL, "CompletedAt" = NOW(), "UpdatedAt" = NOW()
            WHERE "Id" = {jobId}
            """, ct);

    private static Task RequeueJobAsync(
        JobHunterDbContext db, Guid jobId, bool resetAttempts, int delaySeconds, CancellationToken ct) =>
        db.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE "RagEmbeddingJobs" SET "Status" = 'Queued',
                "Attempts" = CASE WHEN {resetAttempts} THEN 0 ELSE "Attempts" END,
                "NextAttemptAt" = NOW() + ({delaySeconds} * INTERVAL '1 second'),
                "UpdatedAt" = NOW()
            WHERE "Id" = {jobId}
            """, ct);

    private static Task FailOrRetryJobAsync(
        JobHunterDbContext db, Guid jobId, int attempts, int delaySeconds, CancellationToken ct) =>
        db.Database.ExecuteSqlInterpolatedAsync($"""
            UPDATE "RagEmbeddingJobs" SET
                "Status" = CASE WHEN "Attempts" >= "MaxAttempts" THEN 'Failed' ELSE 'Queued' END,
                "LastError" = 'Embedding provider or database operation failed.',
                "NextAttemptAt" = NOW() + ({delaySeconds} * INTERVAL '1 second'),
                "UpdatedAt" = NOW()
            WHERE "Id" = {jobId}
            """, ct);
}
