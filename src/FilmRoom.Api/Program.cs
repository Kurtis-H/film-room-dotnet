using FilmRoom.Api;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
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
await app.Services.GetRequiredService<FilmStore>().EnsureSchemaAsync();
Endpoints.Map(app);

app.Run();

/// <summary>Visible to WebApplicationFactory in the API tests.</summary>
public partial class Program
{
}
