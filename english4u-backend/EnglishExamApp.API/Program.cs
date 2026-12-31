using System.Data.Common;
using System.IdentityModel.Tokens.Jwt;
using EnglishExamApp.API.Authentication;
using EnglishExamApp.API.Middleware;
using EnglishExamApp.API.Realtime;
using EnglishExamApp.Application.Interfaces;
using EnglishExamApp.Application.Services;
using EnglishExamApp.Infrastructure.Data;
using EnglishExamApp.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);
if (builder.Environment.IsDevelopment())
{
    builder.Logging.ClearProviders();
    builder.Logging.AddConsole();
    builder.Logging.AddDebug();
}

var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey))
{
    if (builder.Environment.IsDevelopment())
    {
        jwtKey = "English4U_Secret_Key_For_Development_32_Bytes_Long_2026!";
    }
    else
    {
        jwtKey = RequireConfiguration(builder.Configuration, "Jwt:Key");
    }
}
var rawConnectionString = RequireConnectionString(builder.Configuration, "DefaultConnection");
var defaultConnectionString = NormalizeConnectionString(rawConnectionString);

var isMySql = defaultConnectionString.StartsWith("Server=", StringComparison.OrdinalIgnoreCase)
    || defaultConnectionString.Contains("tidbcloud.com", StringComparison.OrdinalIgnoreCase)
    || defaultConnectionString.Contains("Port=4000", StringComparison.OrdinalIgnoreCase);

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddHttpContextAccessor();
builder.Services.AddMemoryCache();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters =
            JwtAuthenticationConfiguration.CreateTokenValidationParameters(builder.Configuration, jwtKey);
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async validation =>
            {
                var principal = validation.Principal;
                if (principal?.IsInRole("Admin") != true) return;

                // An administrator may have been demoted since this token was issued.
                var db = validation.HttpContext.RequestServices.GetRequiredService<ApplicationDbContext>();
                var id = principal.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
                if (!Guid.TryParse(id, out var userId) ||
                    !await db.Users.AnyAsync(u => u.Id == userId && u.IsActive &&
                        u.UserRoles.Any(ur => ur.Role.Name == "Admin"), validation.HttpContext.RequestAborted))
                {
                    validation.Fail("Admin access revoked.");
                }
            }
        };
    });
builder.Services.AddAuthorization();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.AllowAnyOrigin()
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

if (isMySql)
{
    var serverVersion = new MySqlServerVersion(new Version(8, 0, 36));
    builder.Services.AddDbContext<ApplicationDbContext>(options =>
        options.UseMySql(defaultConnectionString, serverVersion));
}
else
{
    builder.Services.AddDbContext<ApplicationDbContext>(options =>
        options.UseSqlite(defaultConnectionString));
}

builder.Services.AddScoped<IApplicationDbContext>(provider =>
    provider.GetRequiredService<ApplicationDbContext>());
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
builder.Services.AddScoped<IJwtTokenService, JwtTokenService>();
builder.Services.AddScoped<IAuthCodeGenerator, SecureAuthCodeGenerator>();

builder.Services.AddScoped<IExamService, ExamService>();
builder.Services.AddScoped<IExamExecutionService, ExamExecutionService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IUserPresenceService, UserPresenceService>();
builder.Services.AddScoped<IEmailService, EmailService>();
builder.Services.AddScoped<IPasswordHasher, Pbkdf2PasswordHasher>();
builder.Services.AddScoped<ISpeakingMediaStorageService, LocalSpeakingMediaStorageService>();
builder.Services.AddScoped<ICloudinaryMediaService, CloudinaryMediaService>();
builder.Services.AddHttpClient("CloudinaryMain");
builder.Services.AddHttpClient("CloudinaryFeedback");
builder.Services.AddHttpClient("CloudinaryDestroy");
builder.Services.AddScoped<IFeedbackService, FeedbackService>();
builder.Services.AddScoped<IAuditLogService, AuditLogService>();
builder.Services.AddScoped<ILeaderboardService, LeaderboardService>();
builder.Services.AddHttpClient<IFlashcardService, FlashcardService>();
builder.Services.AddHttpClient<IDictationService, DictationService>();
builder.Services.AddHttpClient<INewsService, TheGuardianNewsService>();
builder.Services.AddHttpClient("NewsGtx").RemoveAllLoggers()
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false });
builder.Services.AddSingleton<NewsTranslationQueue>();
builder.Services.AddScoped<WritingProgress>();
builder.Services.AddSingleton<WritingQueue>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<WritingQueue>());
builder.Services.AddHostedService<NewsTranslationWorker>();
builder.Services.AddHostedService<NewsBackgroundSyncService>();
builder.Services.AddSingleton<ITtsService, EdgeTtsService>();
builder.Services.AddSingleton<IPdfGenerationProgressTracker, PdfGenerationProgressTracker>();
builder.Services.AddSingleton<RealtimeEventDispatcher>();
builder.Services.AddSingleton<IRealtimeEventDispatcher>(provider =>
    provider.GetRequiredService<RealtimeEventDispatcher>());
builder.Services.AddSingleton<IRealtimeEventPublisher>(provider =>
    provider.GetRequiredService<RealtimeEventDispatcher>());

void ConfigureAiClient(HttpClient client)
{
    var baseUrl = builder.Configuration["AiScoringService:BaseUrl"] ?? "http://localhost:8000";
    var timeoutMinutes = builder.Configuration.GetValue<double?>("AiScoringService:TimeoutMinutes") ?? 30d;
    client.BaseAddress = new Uri(baseUrl.EndsWith("/") ? baseUrl : $"{baseUrl}/");
    client.Timeout = TimeSpan.FromMinutes(Math.Clamp(timeoutMinutes, 1d, 60d));
    client.DefaultRequestHeaders.Add("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36");

    var hfToken = builder.Configuration["HuggingFace:Token"]
        ?? Environment.GetEnvironmentVariable("HF_TOKEN")
        ?? Environment.GetEnvironmentVariable("HF_API_TOKEN");
    if (!string.IsNullOrWhiteSpace(hfToken))
    {
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", hfToken);
    }
}
builder.Services.AddHttpClient<IAiIntegrationService, AiScoringHttpService>(ConfigureAiClient);
builder.Services.AddHttpClient("ai-health", ConfigureAiClient);
builder.Services.AddHttpClient("flashcard-pronunciation", ConfigureAiClient);
builder.Services.AddSingleton(sp => new AiReadiness(
    sp.GetRequiredService<IHttpClientFactory>(),
    sp.GetRequiredService<ILogger<AiReadiness>>(),
    sp.GetRequiredService<IHostApplicationLifetime>().ApplicationStopping));
builder.Services.AddSingleton<SpeakingJobs>();

builder.Services.AddHttpClient<IGemmaCompletionClient, GemmaCompletionClient>(client =>
{
    var baseUrl = builder.Configuration["GemmaExamGeneration:BaseUrl"] ?? "https://generativelanguage.googleapis.com/v1beta/openai/";
    client.BaseAddress = new Uri(baseUrl);
    var timeoutMinutes = builder.Configuration.GetValue<double?>("GemmaExamGeneration:TimeoutMinutes") ?? 10d;
    client.Timeout = TimeSpan.FromMinutes(Math.Clamp(timeoutMinutes, 1d, 60d));
});

builder.Services.AddHttpClient<IGeminiPdfNativeExtractionClient, GeminiPdfNativeExtractionClient>(client =>
{
    var baseUrl = builder.Configuration["GeminiPdfNativeExtraction:BaseUrl"] ??
                  builder.Configuration["GeminiScoring:BaseUrl"] ??
                  "https://generativelanguage.googleapis.com";
    client.BaseAddress = new Uri($"{baseUrl.TrimEnd('/')}/");
    var timeoutMinutes = builder.Configuration.GetValue<double?>("GeminiPdfNativeExtraction:TimeoutMinutes") ??
                         builder.Configuration.GetValue<double?>("GemmaExamGeneration:TimeoutMinutes") ??
                         10d;
    client.Timeout = TimeSpan.FromMinutes(Math.Clamp(timeoutMinutes, 1d, 60d));
});

builder.Services.AddScoped<IPdfTextExtractionService, LocalPdfTextExtractionService>();
builder.Services.AddScoped<IExamPdfGenerationService, GemmaPdfExamGenerationService>();
builder.Services.AddScoped<IExamAiGenerationService, GeminiExamAiGenerationService>();

builder.Services.AddHttpClient<IReadingCopilotService, GeminiReadingCopilotService>(client =>
{
    var baseUrl = builder.Configuration["GeminiCopilot:BaseUrl"] ?? "https://generativelanguage.googleapis.com";
    client.BaseAddress = new Uri($"{baseUrl.TrimEnd('/')}/");
    client.Timeout = TimeSpan.FromMinutes(3);
});

builder.Services.AddHttpClient<IWritingVisualExtractionService, GeminiWritingVisualExtractionService>(client =>
{
    var baseUrl = builder.Configuration["GeminiVisualExtraction:BaseUrl"]
        ?? builder.Configuration["GeminiScoring:BaseUrl"]
        ?? "https://generativelanguage.googleapis.com";
    client.BaseAddress = new Uri($"{baseUrl.TrimEnd('/')}/");
    client.Timeout = TimeSpan.FromMinutes(2);
});

builder.Services.AddSingleton<IAiModelConfigService, AiModelConfigService>();

builder.Services.AddHttpClient<IGeminiCatalogService, GeminiCatalogService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(30);
});

var app = builder.Build();
EdgeTtsService.ClearLegacyCache(app.Logger);
var uploadRoot = Path.Combine(app.Environment.ContentRootPath, "uploads");
Directory.CreateDirectory(uploadRoot);

using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>()
        .CreateLogger("StartupMigration");
    var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

    try
    {
        await DatabaseInitializer.InitializeDatabaseAsync(app.Services);

        var incorrectExams = dbContext.Exams.Where(e => e.ExamType == "Reading").ToList();
        if (incorrectExams.Any())
        {
            foreach (var exam in incorrectExams)
            {
                exam.ExamType = "IELTS";
            }
            dbContext.SaveChanges();
            logger.LogInformation("Updated incorrect exam types.");
        }

        var admin = dbContext.Users.FirstOrDefault(u => u.Email == "admin@english4u.com");
        if (admin != null && !admin.IsEmailConfirmed)
        {
            admin.IsEmailConfirmed = true;
            dbContext.SaveChanges();
            logger.LogInformation("Admin account auto-activated on startup.");
        }
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Failed to apply database migrations or verify admin activation at startup.");
        throw;
    }
}


app.MapOpenApi();
app.MapScalarApiReference(options =>
{
    options
        .WithTitle("EnglishExamApp API")
        .WithTheme(ScalarTheme.BluePlanet)
        .WithDefaultHttpClient(ScalarTarget.CSharp, ScalarClient.HttpClient);
});


app.UseWebSockets(new WebSocketOptions
{
    KeepAliveInterval = TimeSpan.FromSeconds(30),
});

app.UseStaticFiles();
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploadRoot),
    RequestPath = "/uploads",
});

app.UseRouting();
app.UseCors("AllowFrontend");

app.UseAuthentication();
app.UseAuthorization();
app.UseMiddleware<IdempotencyMiddleware>();

app.MapControllers();
app.MapGet("/", () => Results.Ok("EnglishExamApp API is running."));
app.Map("/ws/realtime", async context =>
{
    var wsToken = context.Request.Query["token"].ToString();
    if (string.IsNullOrWhiteSpace(wsToken))
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        await context.Response.WriteAsJsonAsync(new { message = "Missing websocket token." });
        return;
    }

    var tokenValidationParameters =
        JwtAuthenticationConfiguration.CreateTokenValidationParameters(builder.Configuration, jwtKey);

    var tokenHandler = new JwtSecurityTokenHandler();
    try
    {
        tokenHandler.ValidateToken(wsToken, tokenValidationParameters, out _);
    }
    catch
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        await context.Response.WriteAsJsonAsync(new { message = "Invalid websocket token." });
        return;
    }

    if (!context.WebSockets.IsWebSocketRequest)
    {
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        await context.Response.WriteAsJsonAsync(new { message = "WebSocket connection required." });
        return;
    }

    var realtimeDispatcher = context.RequestServices.GetRequiredService<IRealtimeEventDispatcher>();
    using var socket = await context.WebSockets.AcceptWebSocketAsync();
    await realtimeDispatcher.HandleConnectionAsync(socket, context.RequestAborted);
});

app.Run();

static string RequireConfiguration(IConfiguration configuration, string key)
{
    var value = configuration[key];
    if (!string.IsNullOrWhiteSpace(value))
    {
        return value;
    }

    throw new InvalidOperationException(
        $"Missing required configuration '{key}'. Set it with environment variable '{key.Replace(":", "__")}' or user-secrets key '{key}'.");
}

static string RequireConnectionString(IConfiguration configuration, string name)
{
    var value = configuration.GetConnectionString(name);
    if (!string.IsNullOrWhiteSpace(value))
    {
        return value;
    }

    throw new InvalidOperationException(
        $"Missing required connection string '{name}'. Set it with environment variable 'ConnectionStrings__{name}' or user-secrets key 'ConnectionStrings:{name}'.");
}

static string NormalizeConnectionString(string connectionString)
{
    if (string.IsNullOrWhiteSpace(connectionString))
    {
        return "Data Source=english4u.db";
    }

    var trimmed = connectionString.Trim();
    if (trimmed.StartsWith("mysql://", StringComparison.OrdinalIgnoreCase)
        || trimmed.StartsWith("mariadb://", StringComparison.OrdinalIgnoreCase))
    {
        try
        {
            var uri = new Uri(trimmed);
            var userInfo = uri.UserInfo.Split(':');
            var user = Uri.UnescapeDataString(userInfo[0]);
            var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : "";
            var host = uri.Host;
            var port = uri.Port > 0 ? uri.Port : 4000;
            var database = uri.AbsolutePath.TrimStart('/');
            if (string.IsNullOrWhiteSpace(database) || database.Equals("sys", StringComparison.OrdinalIgnoreCase))
            {
                database = "test";
            }

            trimmed = $"Server={host};Port={port};Database={database};User Id={user};Password={password};SslMode=Required;AllowPublicKeyRetrieval=True;";
        }
        catch
        {
        }
    }

    var isMySql = trimmed.StartsWith("Server=", StringComparison.OrdinalIgnoreCase)
        || trimmed.Contains("tidbcloud.com", StringComparison.OrdinalIgnoreCase)
        || trimmed.Contains("Port=4000", StringComparison.OrdinalIgnoreCase);

    if (isMySql && !trimmed.Contains("CancellationTimeout", StringComparison.OrdinalIgnoreCase))
    {
        trimmed = trimmed.TrimEnd(';') + ";CancellationTimeout=-1;";
    }

    return trimmed;
}
