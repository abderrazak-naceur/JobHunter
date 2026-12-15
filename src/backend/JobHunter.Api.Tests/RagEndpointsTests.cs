using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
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

    private static MultipartFormDataContent Upload(string fileName, byte[] content)
    {
        var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        form.Add(file, "file", fileName);
        return form;
    }

    private static byte[] CreateDocx(string text)
    {
        using var stream = new MemoryStream();
        using (var document = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            var mainPart = document.AddMainDocumentPart();
            mainPart.Document = new Document(new Body(new Paragraph(new Run(new Text(text)))));
            mainPart.Document.Save();
        }
        return stream.ToArray();
    }

    [Fact]
    public async Task RagEndpoints_RequireAuthentication()
    {
        var documents = await _anonymous.GetAsync("/api/v1/admin/rag/documents");
        var status = await _anonymous.GetAsync("/api/v1/admin/rag/status");
        using var form = Upload("notes.txt", Encoding.UTF8.GetBytes("private knowledge"));
        var upload = await _anonymous.PostAsync("/api/v1/admin/rag/documents", form);
        var query = await _anonymous.PostAsJsonAsync(
            "/api/v1/admin/rag/query",
            new RagQueryRequest("How does dependency injection work?"));
        var reindex = await _anonymous.PostAsJsonAsync(
            "/api/v1/admin/rag/embeddings/reindex",
            new RagReindexRequest());

        Assert.Equal(HttpStatusCode.Unauthorized, documents.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, status.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, upload.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, query.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, reindex.StatusCode);
    }

    [Fact]
    public async Task AdminCanUploadListAndDeleteKnowledgeDocument()
    {
        using var form = Upload("dotnet-notes.md", Encoding.UTF8.GetBytes(
            "# Dependency Injection\n\nASP.NET Core provides a built-in dependency injection container."));
        var upload = await _admin.PostAsync("/api/v1/admin/rag/documents", form);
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

    [Fact]
    public async Task EmbeddingJobs_AreEmptyWhenUsingSqliteTestDatabase()
    {
        var response = await _admin.GetAsync("/api/v1/admin/rag/embeddings/jobs");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var jobs = await response.Content.ReadFromJsonAsync<JsonElement[]>();
        Assert.NotNull(jobs);
        Assert.Empty(jobs);
    }

    [Fact]
    public async Task Reindex_RequiresPostgresWithPgvector()
    {
        var response = await _admin.PostAsJsonAsync(
            "/api/v1/admin/rag/embeddings/reindex",
            new RagReindexRequest());

        Assert.Equal(HttpStatusCode.NotImplemented, response.StatusCode);
    }

    [Fact]
    public async Task Upload_ExtractsTextFromDocx()
    {
        using var form = Upload("architecture.docx", CreateDocx(
            "Clean Architecture separates domain rules from infrastructure details."));
        var response = await _admin.PostAsync("/api/v1/admin/rag/documents", form);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("architecture", json.RootElement.GetProperty("title").GetString());
    }

    [Theory]
    [InlineData("resume.exe")]
    [InlineData("image.png")]
    public async Task Upload_RejectsUnsupportedFileTypes(string fileName)
    {
        using var form = Upload(fileName, Encoding.UTF8.GetBytes("Some content"));
        var response = await _admin.PostAsync("/api/v1/admin/rag/documents", form);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Upload_RejectsEmptyContent()
    {
        using var form = Upload("empty.txt", []);
        var response = await _admin.PostAsync("/api/v1/admin/rag/documents", form);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Upload_RejectsCorruptPdf()
    {
        using var form = Upload("broken.pdf", Encoding.UTF8.GetBytes("not a PDF"));
        var response = await _admin.PostAsync("/api/v1/admin/rag/documents", form);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task QueryWithoutMatchingKnowledge_ReturnsNoSourcesAndDoesNotCallProvider()
    {
        using var form = Upload("dotnet.md", Encoding.UTF8.GetBytes(
            "Dependency injection helps compose application services in ASP.NET Core."));
        var upload = await _admin.PostAsync("/api/v1/admin/rag/documents", form);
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
        using var form = Upload("dotnet.md", Encoding.UTF8.GetBytes(
            "Dependency injection in ASP.NET Core registers services in the service container."));
        var upload = await _admin.PostAsync("/api/v1/admin/rag/documents", form);
        Assert.Equal(HttpStatusCode.Created, upload.StatusCode);

        var response = await _admin.PostAsJsonAsync(
            "/api/v1/admin/rag/query",
            new RagQueryRequest("How does dependency injection work in ASP.NET Core?"));

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }
}
