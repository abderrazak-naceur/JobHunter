using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using JobHunter.Api.Endpoints;

namespace JobHunter.Api.Tests;

public sealed class RagEndpointsTests : IClassFixture<JobHunterApiFactory>
{
    private readonly HttpClient _anonymous;
    private readonly HttpClient _admin;

    public RagEndpointsTests(JobHunterApiFactory factory)
    {
        _anonymous = factory.CreateClient();
        _admin = factory.CreateAuthenticatedClient();
    }

    [Fact]
    public async Task RagEndpoints_RequireAuthentication()
    {
        var documents = await _anonymous.GetAsync("/api/v1/admin/rag/documents");
        var status = await _anonymous.GetAsync("/api/v1/admin/rag/status");
        var query = await _anonymous.PostAsJsonAsync(
            "/api/v1/admin/rag/query",
            new RagQueryRequest("How does dependency injection work?"));

        Assert.Equal(HttpStatusCode.Unauthorized, documents.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, status.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, query.StatusCode);
    }

    [Fact]
    public async Task AdminCanUploadListAndDeleteKnowledgeDocument()
    {
        var upload = await _admin.PostAsJsonAsync(
            "/api/v1/admin/rag/documents",
            new RagUploadRequest("dotnet-notes.md", "# Dependency Injection\n\nASP.NET Core provides a built-in dependency injection container."));
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);

        using var createdJson = JsonDocument.Parse(await upload.Content.ReadAsStringAsync());
        var documentId = createdJson.RootElement.GetProperty("id").GetGuid();
        Assert.True(createdJson.RootElement.GetProperty("chunkCount").GetInt32() > 0);

        var documents = await _admin.GetFromJsonAsync<JsonElement[]>("/api/v1/admin/rag/documents");
        Assert.NotNull(documents);
        var document = Assert.Single(documents);
        Assert.Equal(documentId, document.GetProperty("id").GetGuid());
        Assert.Equal("dotnet-notes", document.GetProperty("title").GetString());

        var delete = await _admin.DeleteAsync($"/api/v1/admin/rag/documents/{documentId}");
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);

        var remaining = await _admin.GetFromJsonAsync<JsonElement[]>("/api/v1/admin/rag/documents");
        Assert.NotNull(remaining);
        Assert.Empty(remaining);
    }

    [Theory]
    [InlineData("resume.pdf")]
    [InlineData("image.png")]
    public async Task Upload_RejectsUnsupportedFileTypes(string fileName)
    {
        var response = await _admin.PostAsJsonAsync(
            "/api/v1/admin/rag/documents",
            new RagUploadRequest(fileName, "Some content"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Upload_RejectsEmptyContent()
    {
        var response = await _admin.PostAsJsonAsync(
            "/api/v1/admin/rag/documents",
            new RagUploadRequest("empty.txt", "   "));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task QueryWithoutMatchingKnowledge_ReturnsNoSourcesAndDoesNotCallProvider()
    {
        var upload = await _admin.PostAsJsonAsync(
            "/api/v1/admin/rag/documents",
            new RagUploadRequest("dotnet.md", "Dependency injection helps compose application services in ASP.NET Core."));
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);

        var response = await _admin.PostAsJsonAsync(
            "/api/v1/admin/rag/query",
            new RagQueryRequest("Explain quantum gravity and black holes"));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<RagQueryResponse>();
        Assert.NotNull(result);
        Assert.Empty(result.Sources);
        Assert.Contains("Non ho trovato", result.Answer);
    }

    [Fact]
    public async Task QueryWithMatchingKnowledge_ReturnsServiceUnavailableWhenAiProviderIsNotConfigured()
    {
        var upload = await _admin.PostAsJsonAsync(
            "/api/v1/admin/rag/documents",
            new RagUploadRequest("dotnet.md", "Dependency injection in ASP.NET Core registers services in the service container."));
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);

        var response = await _admin.PostAsJsonAsync(
            "/api/v1/admin/rag/query",
            new RagQueryRequest("How does dependency injection work in ASP.NET Core?"));

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }
}
