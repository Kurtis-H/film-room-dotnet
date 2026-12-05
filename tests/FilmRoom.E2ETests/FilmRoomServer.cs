using System.Text.Json;

namespace FilmRoom.E2ETests;

/// <summary>One browser and one admin API client for the run, against a live server.</summary>
public sealed class FilmRoomServer : IAsyncLifetime
{
    public static readonly string BaseUrl = Environment.GetEnvironmentVariable("FILMROOM_BASE_URL") ?? "http://localhost:5080";
    private static readonly string AdminKey = Environment.GetEnvironmentVariable("FILMROOM_ADMIN_KEY") ?? "e2e-admin-key";

    public IPlaywright Playwright { get; private set; } = null!;
    public IBrowser Browser { get; private set; } = null!;
    private IAPIRequestContext admin = null!;

    public async ValueTask InitializeAsync()
    {
        Playwright = await Microsoft.Playwright.Playwright.CreateAsync();
        Browser = await Playwright.Chromium.LaunchAsync();
        admin = await Api(new Dictionary<string, string> { ["X-Admin-Key"] = AdminKey });
    }

    public async ValueTask DisposeAsync()
    {
        await admin.DisposeAsync();
        await Browser.DisposeAsync();
        Playwright.Dispose();
    }

    /// <summary>An API client on the server, with these headers on every call.</summary>
    public Task<IAPIRequestContext> Api(Dictionary<string, string>? headers = null) =>
        Playwright.APIRequest.NewContextAsync(new() { BaseURL = BaseUrl, ExtraHTTPHeaders = headers ?? new Dictionary<string, string>() });

    /// <summary>A new team with a coach and an athlete, each with an API client.</summary>
    public async Task<Team> NewTeamAsync(string name = "Wildcats")
    {
        var team = await Json(await admin.PostAsync("/admin/teams", new() { DataObject = new { name } }));
        var id = team.GetProperty("id").GetInt32();
        var coachKey = (await Json(await admin.PostAsync($"/admin/teams/{id}/members", new() { DataObject = new { name = "Coach", role = "coach" } }))).GetProperty("apiKey").GetString()!;
        var athleteKey = (await Json(await admin.PostAsync($"/admin/teams/{id}/members", new() { DataObject = new { name = "Athlete", role = "athlete" } }))).GetProperty("apiKey").GetString()!;
        return new Team(id, coachKey, athleteKey,
            await Api(new() { ["X-Api-Key"] = coachKey }),
            await Api(new() { ["X-Api-Key"] = athleteKey }));
    }

    /// <summary>The body of a successful response, or a failure that says what came back.</summary>
    public static async Task<JsonElement> Json(IAPIResponse response)
    {
        if (!response.Ok)
        {
            throw new InvalidOperationException($"{response.Status} {response.Url}: {await response.TextAsync()}");
        }
        return (await response.JsonAsync())!.Value;
    }
}

public sealed record Team(int Id, string CoachKey, string AthleteKey, IAPIRequestContext Coach, IAPIRequestContext Athlete)
{
    public async Task<int> AddGameAsync(string opponent = "Eagles", int durationMs = 90 * 60 * 1000, string? videoUrl = null) =>
        (await FilmRoomServer.Json(await Coach.PostAsync("/games", new()
        {
            DataObject = new { opponent, playedOn = "2026-11-21", durationMs, fpsNumerator = 30000, fpsDenominator = 1001, videoUrl },
        }))).GetProperty("id").GetInt32();

    public async Task<int> AddClipAsync(int gameId, string title, int startMs, int endMs, params string[] tags) =>
        (await FilmRoomServer.Json(await Coach.PostAsync($"/games/{gameId}/clips", new()
        {
            DataObject = new { title, startMs, endMs, tags },
        }))).GetProperty("id").GetInt32();
}

[CollectionDefinition(Name)]
public sealed class FilmRoomServerCollection : ICollectionFixture<FilmRoomServer>
{
    public const string Name = "film room server";
}
