using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using JobHunter.Api.Contracts;
using JobHunter.Api.Domain;
using JobHunter.Api.Infrastructure;
using JobHunter.Api.Infrastructure.JobDiscovery;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace JobHunter.Api.Tests;

public sealed class ScheduledSearchTests
{
    private const string Route = "/api/v1/job-discovery/scheduled-search";
    private const string Key = "test-scan-key-0123456789";

    /// <summary>One factory per test: runs and the rate limit must not leak between tests. No network is used.</summary>
    private sealed class ScanApiFactory(string? key) : JobHunterApiFactory
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseSetting("JobDiscovery:ScheduleKey", key ?? string.Empty);
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<IJobBoardClient>();
                services.AddSingleton<IJobBoardClient, EmptyBoardClient>();
            });
        }
    }

    private sealed class EmptyBoardClient : IJobBoardClient
    {
        public Task<IReadOnlyList<JobPostingRecord>> FetchAsync(
            JobSource source, JobSearchProfile? profile, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<JobPostingRecord>>([]);
    }

    private static Task<HttpResponseMessage> PostAsync(HttpClient client, string? key)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, Route);
        if (key is not null) request.Headers.Add("X-Scan-Key", key);
        return client.SendAsync(request);
    }

    private static async Task<int> RunCountAsync(JobHunterApiFactory factory)
    {
        using var client = factory.CreateAuthenticatedClient();
        var runs = await client.GetFromJsonAsync<JsonElement>("/api/v1/job-discovery/runs");
        return runs.GetProperty("totalCount").GetInt32();
    }

    private static async Task AddRunAsync(JobHunterApiFactory factory, JobSearchRun run)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JobHunterDbContext>();
        db.JobSearchRuns.Add(run);
        await db.SaveChangesAsync();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("wrong-key")]
    public async Task MissingOrWrongKey_DoesNotStartASearch(string? key)
    {
        using var factory = new ScanApiFactory(Key);
        using var client = factory.CreateClient();

        var response = await PostAsync(client, key);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(0, await RunCountAsync(factory));
    }

    [Fact]
    public async Task AdminToken_IsNotEnoughWithoutTheKey()
    {
        using var factory = new ScanApiFactory(Key);
        using var client = factory.CreateAuthenticatedClient();

        var response = await PostAsync(client, null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public async Task KeyNotConfigured_AnswersNotFound(string? configured)
    {
        using var factory = new ScanApiFactory(configured);
        using var client = factory.CreateClient();

        var response = await PostAsync(client, Key);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(0, await RunCountAsync(factory));
    }

    [Fact]
    public async Task CorrectKey_RunsASearchThatAppearsInTheHistory()
    {
        using var factory = new ScanApiFactory(Key);
        using var client = factory.CreateClient();

        var response = await PostAsync(client, Key);
        var result = await response.Content.ReadFromJsonAsync<ScheduledSearchResponse>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False(result!.Skipped);
        Assert.Equal("Completed", result.Run!.Status);
        Assert.Equal(1, await RunCountAsync(factory));
    }

    [Fact]
    public async Task SearchInProgress_IsSkipped()
    {
        using var factory = new ScanApiFactory(Key);
        using var client = factory.CreateClient();
        await AddRunAsync(factory, new JobSearchRun { StartedAt = DateTimeOffset.UtcNow.AddMinutes(-5) });

        var response = await PostAsync(client, Key);
        var result = await response.Content.ReadFromJsonAsync<ScheduledSearchResponse>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(result!.Skipped);
        Assert.Null(result.Run);
        Assert.Equal(1, await RunCountAsync(factory));
    }

    [Fact]
    public async Task AbandonedSearch_DoesNotBlockTheNextOne()
    {
        using var factory = new ScanApiFactory(Key);
        using var client = factory.CreateClient();
        await AddRunAsync(factory, new JobSearchRun { StartedAt = DateTimeOffset.UtcNow.AddMinutes(-20) });

        var response = await PostAsync(client, Key);
        var result = await response.Content.ReadFromJsonAsync<ScheduledSearchResponse>();

        Assert.False(result!.Skipped);
        Assert.Equal(2, await RunCountAsync(factory));
    }

    [Fact]
    public async Task RepeatedCalls_AreRateLimited()
    {
        using var factory = new ScanApiFactory(Key);
        using var client = factory.CreateClient();

        for (var i = 0; i < 5; i++) await PostAsync(client, "wrong-key");
        var response = await PostAsync(client, "wrong-key");

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
    }
}
