using FilmRoom.Api;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddSingleton(sp => Bugs.Parse(sp.GetRequiredService<IConfiguration>()["APP_BUGS"]));
builder.Services.AddSingleton(sp =>
{
    var connectionString = sp.GetRequiredService<IConfiguration>().GetConnectionString("FilmRoom")
        ?? throw new InvalidOperationException("Set the connection string ConnectionStrings__FilmRoom.");
    return NpgsqlDataSource.Create(connectionString);
});
builder.Services.AddSingleton<FilmStore>();

var app = builder.Build();

// In Development (the API tests) the built-in developer page answers with the
// exception, so a failing test shows why; elsewhere a 500 says nothing more.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler();
}
app.UseStatusCodePages();

// The page loads only its own script and styles, and the API is never framed.
app.Use(async (context, next) =>
{
    var headers = context.Response.Headers;
    headers.ContentSecurityPolicy = "default-src 'self'; img-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
    headers.XContentTypeOptions = "nosniff";
    // Other sites may not load what this serves (found missing by ZAP's API scan, Dec 2026).
    headers["Cross-Origin-Resource-Policy"] = "same-origin";
    headers["Referrer-Policy"] = "no-referrer";
    await next();
});
app.UseDefaultFiles();
app.UseStaticFiles();
await app.Services.GetRequiredService<FilmStore>().EnsureSchemaAsync();
Endpoints.Map(app);
app.MapOpenApi();
PactProviderStates.MapIfEnabled(app);

app.Run();

/// <summary>Visible to WebApplicationFactory in the API tests.</summary>
public partial class Program
{
}
