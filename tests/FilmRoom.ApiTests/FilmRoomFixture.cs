using System.Net.Http.Json;
using FilmRoom.Api;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Testcontainers.PostgreSql;

namespace FilmRoom.ApiTests;

/// <summary>The real app, in process, against this run's Postgres.</summary>
public sealed class FilmRoomApp(string connectionString) : WebApplicationFactory<Program>
{
    public const string AdminKey = "test-admin-key";

    // APP_BUGS isn't set here: the app reads it from the environment, so CI can
    // switch a planted bug on for the whole run.
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("ConnectionStrings:FilmRoom", connectionString);
        builder.UseSetting("FILMROOM_ADMIN_KEY", AdminKey);
    }
}

/// <summary>One Postgres in Docker and one app for every API test.</summary>
public sealed class FilmRoomFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer db = new PostgreSqlBuilder("postgres:16-alpine").Build();

    public FilmRoomApp App { get; private set; } = null!;

    public async ValueTask InitializeAsync()
    {
        await db.StartAsync();
        App = new FilmRoomApp(db.GetConnectionString());
        App.CreateClient().Dispose(); // starts the app, which creates the schema
    }

    public async ValueTask DisposeAsync()
    {
        await App.DisposeAsync();
        await db.DisposeAsync();
    }

    public HttpClient Client(string? apiKey = null)
    {
        var client = App.CreateClient();
        if (apiKey is not null)
        {
            client.DefaultRequestHeaders.Add("X-Api-Key", apiKey);
        }
        return client;
    }

    /// <summary>A new team with a coach and an athlete, made through the admin API.</summary>
    public async Task<Team> NewTeamAsync(string name = "Wildcats")
    {
        using var admin = App.CreateClient();
        admin.DefaultRequestHeaders.Add("X-Admin-Key", FilmRoomApp.AdminKey);
        var team = await (await admin.PostAsJsonAsync("/admin/teams", new { name })).ReadAsync<TeamOut>();
        var coach = await (await admin.PostAsJsonAsync($"/admin/teams/{team.Id}/members", new { name = "Coach", role = "coach" })).ReadAsync<MemberOut>();
        var athlete = await (await admin.PostAsJsonAsync($"/admin/teams/{team.Id}/members", new { name = "Athlete", role = "athlete" })).ReadAsync<MemberOut>();
        return new Team(team.Id, Client(coach.ApiKey), Client(athlete.ApiKey));
    }
}

public sealed record Team(int Id, HttpClient Coach, HttpClient Athlete);

[CollectionDefinition(Name)]
public sealed class FilmRoomCollection : ICollectionFixture<FilmRoomFixture>
{
    public const string Name = "film room";
}

public static class HttpExtensions
{
    /// <summary>Reads a success body, or fails with the status and the problem it returned.</summary>
    public static async Task<T> ReadAsync<T>(this HttpResponseMessage response)
    {
        if (!response.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"{(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        }
        return (await response.Content.ReadFromJsonAsync<T>())!;
    }

    public static async Task<string?> DetailAsync(this HttpResponseMessage response)
    {
        var problem = await response.Content.ReadFromJsonAsync<ProblemBody>();
        return problem?.Detail;
    }

    private sealed record ProblemBody(string? Title, string? Detail, int? Status);
}
