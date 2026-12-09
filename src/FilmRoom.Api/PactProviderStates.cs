namespace FilmRoom.Api;

/// <summary>
/// Sets up the data a consumer contract assumes ("given ..."), for Pact verification.
///
/// Mapped only when FILMROOM_PACT_PROVIDER_STATES is "on", which only a contract
/// test run sets: it creates members with a known key, so it must never be on in
/// production. The verifier posts {"state": ..., "action": "setup"} before each
/// interaction; the JSON answer fills values the contract leaves to the provider,
/// such as the id of the game it asks for.
/// </summary>
public static class PactProviderStates
{
    public const string AthleteKey = "pact-athlete-key";
    public const string CoachKey = "pact-coach-key";

    public sealed record StateChange(string? State, string? Action);

    public static void MapIfEnabled(WebApplication app)
    {
        if (!string.Equals(app.Configuration["FILMROOM_PACT_PROVIDER_STATES"], "on", StringComparison.Ordinal))
        {
            return;
        }
        app.Logger.LogWarning("Pact provider states are on: /pact/provider-states creates members with a known key. Never in production.");
        app.MapPost("/pact/provider-states", Handle);
    }

    private static async Task<IResult> Handle(StateChange change, FilmStore store)
    {
        if (change.Action == "teardown")
        {
            return Results.Ok(new { });
        }
        return change.State switch
        {
            "an athlete on a team with a game that has a clip tagged turnover" => Results.Ok(await AthleteWithTaggedClipAsync(store)),
            "a coach on a team with a game that has a clip" => Results.Ok(await CoachWithClipAsync(store)),
            null or "" => Results.Ok(new { }),
            _ => Results.Problem(detail: $"No provider state called '{change.State}'.", statusCode: StatusCodes.Status400BadRequest),
        };
    }

    private static async Task<object> AthleteWithTaggedClipAsync(FilmStore store)
    {
        // The key is fixed, so the athlete is made once and reused by every later run.
        var athlete = await store.FindCallerAsync(AthleteKey);
        if (athlete is null)
        {
            var team = await store.CreateTeamAsync("Contract test team");
            await store.AddMemberWithKeyAsync(team.Id, "Contract athlete", "athlete", AthleteKey);
            athlete = await store.FindCallerAsync(AthleteKey)
                ?? throw new InvalidOperationException("The contract athlete wasn't saved.");
        }
        var game = await store.CreateGameAsync(athlete.TeamId, "Eagles", new DateOnly(2026, 11, 21), 5_400_000, 30_000, 1_001, null);
        await store.CreateClipAsync(game.Id, "Steal", 1_500, 4_250, athlete.MemberId, ["turnover"]);
        return new { gameId = game.Id };
    }

    /// <summary>For the web client's contract (pacts/film-room-web-...): a coach can make clips and playlists.</summary>
    private static async Task<object> CoachWithClipAsync(FilmStore store)
    {
        var coach = await store.FindCallerAsync(CoachKey);
        if (coach is null)
        {
            var team = await store.CreateTeamAsync("Web contract test team");
            await store.AddMemberWithKeyAsync(team.Id, "Contract coach", "coach", CoachKey);
            coach = await store.FindCallerAsync(CoachKey)
                ?? throw new InvalidOperationException("The contract coach wasn't saved.");
        }
        var game = await store.CreateGameAsync(coach.TeamId, "Eagles", new DateOnly(2026, 11, 21), 5_400_000, 30_000, 1_001, null);
        var clipId = await store.CreateClipAsync(game.Id, "Steal", 1_500, 4_250, coach.MemberId, ["turnover"]);
        return new { gameId = game.Id, clipId };
    }
}
