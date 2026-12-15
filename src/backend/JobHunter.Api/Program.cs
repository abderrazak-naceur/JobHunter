using System.Threading.RateLimiting;
using JobHunter.Api.Endpoints;
using JobHunter.Api.Infrastructure;
using JobHunter.Api.Infrastructure.Auth;
using JobHunter.Api.Infrastructure.JobPostings;
using JobHunter.Api.Infrastructure.JobDiscovery;
using JobHunter.Api.Infrastructure.Rag;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

// CLI helper to create the admin password hash: dotnet run --project src/backend/JobHunter.Api -- hash-password
if (args.Length > 0 && args[0] == PasswordHashCommand.Name)
    return PasswordHashCommand.Run();

var builder = WebApplication.CreateBuilder(args);

// Every error answers as application/problem+json with the correlation id, and unexpected failures never leak details.
builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
{
    context.ProblemDetails.Extensions["correlationId"] = context.HttpContext.TraceIdentifier;
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddPortfolioOpenApi();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Connection string 'DefaultConnection' is not configured.");

builder.Services.AddDbContext<JobHunterDbContext>(options => options.UseNpgsql(connectionString));

// --- Authentication (single admin user, JWT bearer) ---------------------------------------------
// Misconfiguration (missing admin credentials, short signing key) fails the application at startup.
builder.Services.AddOptions<AdminOptions>().BindConfiguration(AdminOptions.SectionName).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<JwtOptions>().BindConfiguration(JwtOptions.SectionName).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddOptions<LoginRateLimitOptions>().BindConfiguration(LoginRateLimitOptions.SectionName).ValidateDataAnnotations().ValidateOnStart();
builder.Services.AddSingleton<TokenService>();
builder.Services.AddScoped<AdminAccountStore>();
builder.Services.AddSingleton<IJobPageFetcher, JobPageFetcher>();
builder.Services.AddHttpClient<IJobBoardClient, JobBoardClient>(client => client.Timeout = TimeSpan.FromSeconds(20));
builder.Services.AddHttpClient("AiWriter", client => client.Timeout = TimeSpan.FromSeconds(120));
builder.Services.AddHttpClient("AiEmbeddings", client => client.Timeout = TimeSpan.FromSeconds(90));
builder.Services.AddSingleton<IRagEmbeddingService, RagEmbeddingService>();
builder.Services.AddHostedService<RagEmbeddingWorker>();
builder.Services.AddHttpClient("BlogArticleImport", client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("ZakNaceurBlogImporter/1.0");
}).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
builder.Services.AddScoped<JobDiscoveryService>();
builder.Services.AddSingleton<KnowledgeDocumentTextExtractor>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<IOptions<JwtOptions>>((bearer, jwt) =>
    {
        bearer.MapInboundClaims = false;
        bearer.TokenValidationParameters = TokenService.CreateValidationParameters(jwt.Value);
        // Tokens issued before the last password change are refused.
        bearer.Events = new JwtBearerEvents { OnTokenValidated = PasswordChangeTokenCheck.ValidateAsync };
    });

// Secure by default: every endpoint requires a signed-in admin unless it explicitly calls AllowAnonymous().
builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy(AuthEndpoints.LoginRateLimitPolicy, httpContext =>
    {
        var limit = httpContext.RequestServices.GetRequiredService<IOptions<LoginRateLimitOptions>>().Value.LoginPermitLimit;
        return RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = limit,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            });
    });
    // Reading a job posting makes the server open a web page: limited per client like the login.
    options.AddPolicy(JobPostingImportEndpoints.RateLimitPolicy, httpContext =>
    {
        var limit = httpContext.RequestServices.GetRequiredService<IOptions<LoginRateLimitOptions>>().Value.ImportPermitLimit;
        return RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = limit, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 });
    });
    options.AddPolicy(BlogArticleImportEndpoints.RateLimitPolicy, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    options.AddPolicy(AiWriterEndpoints.RateLimitPolicy, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    options.AddPolicy(JobDiscoveryEndpoints.SearchRateLimitPolicy, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

// --- CORS: allowed browser origins come from configuration (Cors:AllowedOrigins:0, :1, ...) -----
var configuredOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
var allowedOrigins = configuredOrigins
    .Concat([
        "https://zaknaceur.it",
        "https://www.zaknaceur.it",
        "https://portafoglio-web-blu5.onrender.com"
    ])
    .Concat(builder.Environment.IsDevelopment()
        ? ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173"]
        : [])
    .Where(origin => !string.IsNullOrWhiteSpace(origin))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod());
});

// Swagger UI (/swagger) and the OpenAPI document (/openapi/v1.json). On in Development, off elsewhere
// unless explicitly enabled with Swagger:Enabled=true (environment variable Swagger__Enabled).
var swaggerEnabled = builder.Configuration.GetValue("Swagger:Enabled", builder.Environment.IsDevelopment());

var app = builder.Build();

// Apply committed EF Core migrations before serving traffic. Render deploys a single API instance.
// On by default; the automated tests turn it off (Database:MigrateOnStartup=false) because they build their own
// in-memory SQLite schema, which the PostgreSQL migrations cannot be applied to.
if (app.Configuration.GetValue("Database:MigrateOnStartup", true))
{
    await using var migrationScope = app.Services.CreateAsyncScope();
    var db = migrationScope.ServiceProvider.GetRequiredService<JobHunterDbContext>();
    await db.Database.MigrateAsync();
}

if (swaggerEnabled)
{
    app.MapOpenApi().AllowAnonymous();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "Portfolio API v1");
        options.DocumentTitle = "Portfolio API";
        options.EnablePersistAuthorization(); // keeps the pasted token after a page reload
        options.DisplayRequestDuration();
    });
}

app.UseCorrelationId();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors("Frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

// Public endpoints
app.MapGet("/", () => Results.Ok(new { name = "Portfolio API", version = "0.3.0", status = "running" })).AllowAnonymous();
app.MapHealthEndpoints(); // /health (process is up) and /health/ready (database reachable)
app.MapAuthEndpoints();
app.MapPortfolioEndpoints(); // GET is public, PUT requires the admin token
app.MapBlogEndpoints(); // public published articles and protected admin CRUD
app.MapBlogSettingsEndpoints(); // public appearance settings and protected admin customization
app.MapBlogArticleImportEndpoints(); // protected URL-to-Markdown article extraction
app.MapAiWriterEndpoints(); // admin-only AI-assisted content drafting
app.MapRagEndpoints(); // private knowledge ingestion, retrieval and cited answers

// Everything below requires the admin token.
app.MapCompanyEndpoints();
app.MapJobDiscoveryEndpoints();
app.MapApplicationEndpoints();
app.MapJobPostingImportEndpoints();
app.MapContactEndpoints();
app.MapExportEndpoints();

app.Run();
return 0;

// Exposes the entry point to WebApplicationFactory<Program> in the test project.
public partial class Program;
