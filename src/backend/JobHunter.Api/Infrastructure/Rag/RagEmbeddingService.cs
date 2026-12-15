using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace JobHunter.Api.Infrastructure.Rag;

public interface IRagEmbeddingService
{
    bool IsConfigured { get; }
    string Model { get; }
    Task<IReadOnlyList<float[]>> EmbedAsync(IReadOnlyList<string> inputs, CancellationToken cancellationToken);
}

public sealed class RagEmbeddingService(
    IConfiguration configuration,
    IHttpClientFactory clients,
    ILogger<RagEmbeddingService> logger) : IRagEmbeddingService
{
    public const int VectorDimensions = 1_536;

    private string? ApiKey => configuration["AI:EmbeddingApiKey"] ?? configuration["AI:ApiKey"];
    public bool IsConfigured => !string.IsNullOrWhiteSpace(ApiKey);
    public string Model => configuration["AI:EmbeddingModel"] ?? "text-embedding-3-small";

    public async Task<IReadOnlyList<float[]>> EmbedAsync(
        IReadOnlyList<string> inputs,
        CancellationToken cancellationToken)
    {
        if (!IsConfigured)
            throw new InvalidOperationException("Il provider embeddings non è configurato.");
        if (inputs.Count == 0)
            return [];

        var vectors = new List<float[]>(inputs.Count);
        const int batchSize = 64;
        for (var offset = 0; offset < inputs.Count; offset += batchSize)
        {
            var batch = inputs.Skip(offset).Take(batchSize).ToArray();
            vectors.AddRange(await EmbedBatchAsync(batch, cancellationToken));
        }

        return vectors;
    }

    private async Task<IReadOnlyList<float[]>> EmbedBatchAsync(
        IReadOnlyList<string> inputs,
        CancellationToken cancellationToken)
    {
        var endpoint = configuration["AI:EmbeddingEndpoint"] ?? "https://api.openai.com/v1/embeddings";
        if (!Uri.TryCreate(endpoint, UriKind.Absolute, out var endpointUri) ||
            endpointUri.Scheme != Uri.UriSchemeHttps)
            throw new InvalidOperationException("L'endpoint embeddings deve usare HTTPS.");

        var payload = new { model = Model, input = inputs };
        using var request = new HttpRequestMessage(HttpMethod.Post, endpointUri)
        {
            Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json")
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", ApiKey);

        using var response = await clients.CreateClient("AiEmbeddings").SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            logger.LogWarning("Embedding provider returned HTTP {StatusCode}.", (int)response.StatusCode);
            throw new HttpRequestException(
                $"Embedding provider returned HTTP {(int)response.StatusCode}.",
                null,
                response.StatusCode);
        }

        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        using var json = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
        var data = json.RootElement.GetProperty("data").EnumerateArray()
            .Select(item => new
            {
                Index = item.GetProperty("index").GetInt32(),
                Values = item.GetProperty("embedding").EnumerateArray()
                    .Select(value => value.GetSingle()).ToArray()
            })
            .OrderBy(item => item.Index)
            .ToArray();

        if (data.Length != inputs.Count ||
            data.Where((item, index) => item.Index != index).Any() ||
            data.Any(item => item.Values.Length != VectorDimensions))
            throw new InvalidDataException(
                $"Il provider embeddings deve restituire {inputs.Count} vettori ordinati da {VectorDimensions} dimensioni.");

        return data.Select(item => item.Values).ToArray();
    }
}

public static class RagVectorStore
{
    public static string ToVectorLiteral(IReadOnlyList<float> values) =>
        "[" + string.Join(",", values.Select(value =>
            value.ToString("R", CultureInfo.InvariantCulture))) + "]";
}
