using System.Net;
using System.Text;
using System.Text.Json;
using JobHunter.Api.Infrastructure.Rag;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace JobHunter.Api.Tests;

public sealed class RagEmbeddingServiceTests
{
    [Fact]
    public async Task EmbedAsync_UsesConfiguredModelAndReturnsOrderedVectors()
    {
        var handler = new EmbeddingHandler();
        var service = CreateService(handler, new Dictionary<string, string?>
        {
            ["AI:ApiKey"] = "test-key",
            ["AI:EmbeddingModel"] = "test-embedding-model"
        });

        var result = await service.EmbedAsync(["first chunk", "second chunk"], CancellationToken.None);

        Assert.Equal(2, result.Count);
        Assert.All(result, vector => Assert.Equal(RagEmbeddingService.VectorDimensions, vector.Length));
        Assert.Equal(1, handler.RequestCount);
        Assert.Equal("test-embedding-model", handler.LastModel);
        Assert.Equal("Bearer test-key", handler.LastAuthorization);
    }

    [Fact]
    public async Task EmbedAsync_BatchesLargeDocumentsIntoRequestsOfAtMost64Inputs()
    {
        var handler = new EmbeddingHandler();
        var service = CreateService(handler, new Dictionary<string, string?>
        {
            ["AI:EmbeddingApiKey"] = "embedding-key"
        });

        var result = await service.EmbedAsync(
            Enumerable.Range(0, 65).Select(index => $"chunk {index}").ToArray(),
            CancellationToken.None);

        Assert.Equal(65, result.Count);
        Assert.Equal(2, handler.RequestCount);
        Assert.Equal(new[] { 64, 1 }, handler.BatchSizes);
        Assert.Equal("Bearer embedding-key", handler.LastAuthorization);
    }

    [Fact]
    public async Task EmbedAsync_RejectsWrongVectorDimensions()
    {
        var handler = new EmbeddingHandler(vectorDimensions: 8);
        var service = CreateService(handler, new Dictionary<string, string?>
        {
            ["AI:ApiKey"] = "test-key"
        });

        await Assert.ThrowsAsync<InvalidDataException>(() =>
            service.EmbedAsync(["chunk"], CancellationToken.None));
    }

    [Fact]
    public void ToVectorLiteral_UsesInvariantDecimalSeparator()
    {
        var previousCulture = System.Globalization.CultureInfo.CurrentCulture;
        try
        {
            System.Globalization.CultureInfo.CurrentCulture =
                System.Globalization.CultureInfo.GetCultureInfo("it-IT");

            var literal = RagVectorStore.ToVectorLiteral([0.25f, -0.5f]);

            Assert.Equal("[0.25,-0.5]", literal);
        }
        finally
        {
            System.Globalization.CultureInfo.CurrentCulture = previousCulture;
        }
    }

    private static RagEmbeddingService CreateService(
        EmbeddingHandler handler,
        IDictionary<string, string?> settings)
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(settings)
            .Build();
        return new RagEmbeddingService(
            configuration,
            new TestHttpClientFactory(handler),
            NullLogger<RagEmbeddingService>.Instance);
    }

    private sealed class TestHttpClientFactory(EmbeddingHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private sealed class EmbeddingHandler(int vectorDimensions = RagEmbeddingService.VectorDimensions)
        : HttpMessageHandler
    {
        public int RequestCount { get; private set; }
        public string? LastModel { get; private set; }
        public string? LastAuthorization { get; private set; }
        public List<int> BatchSizes { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            RequestCount++;
            LastAuthorization = request.Headers.Authorization?.ToString();
            using var body = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(cancellationToken));
            LastModel = body.RootElement.GetProperty("model").GetString();
            var inputs = body.RootElement.GetProperty("input").GetArrayLength();
            BatchSizes.Add(inputs);

            var data = Enumerable.Range(0, inputs).Select(index => new
            {
                index,
                embedding = Enumerable.Repeat(0.125f, vectorDimensions).ToArray()
            });
            var json = JsonSerializer.Serialize(new { data });
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json")
            };
        }
    }
}
