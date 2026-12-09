using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace FilmRoom.Api;

/// <summary>
/// The HTTP API. Every error is an RFC 9457 problem (application/problem+json)
/// whose detail a person can act on. Another team's film is a 404, the same as
/// film that doesn't exist, so ids can't be probed.
/// </summary>
public static class Endpoints
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

        var admin = app.MapGroup("/admin").AddEndpointFilter(RequireAdmin);
        admin.MapPost("/teams", CreateTeam);
        admin.MapPost("/teams/{teamId:int}/members", AddMember);

        app.MapGet("/me", (HttpContext http, FilmStore store) =>
            AsMember(http, store, me => Task.FromResult(Results.Ok(new { me.MemberId, me.TeamId, me.Role }))));
        app.MapPost("/games", CreateGame);
        app.MapGet("/games", ListGames);
        app.MapGet("/games/{gameId:int}", GetGame);
        app.MapPost("/games/{gameId:int}/clips", CreateClip);
        app.MapGet("/games/{gameId:int}/clips", ListClips);
        app.MapGet("/clips/{clipId:int}", GetClip);
        app.MapPost("/clips/{clipId:int}/tags", AddTags);
        app.MapPost("/playlists", CreatePlaylist);
        app.MapGet("/playlists/{playlistId:int}", GetPlaylist);
    }

    private static IResult Bad(string detail) => Results.Problem(detail: detail, statusCode: StatusCodes.Status400BadRequest);
    private static IResult NotFound(string what) => Results.Problem(detail: $"No {what} with that id.", statusCode: StatusCodes.Status404NotFound);
    private static IResult Forbidden(string detail) => Results.Problem(detail: detail, statusCode: StatusCodes.Status403Forbidden);

    /// <summary>The admin key comes from FILMROOM_ADMIN_KEY; with none set, admin is off.</summary>
    private static async ValueTask<object?> RequireAdmin(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var configured = context.HttpContext.RequestServices.GetRequiredService<IConfiguration>()["FILMROOM_ADMIN_KEY"];
        var given = context.HttpContext.Request.Headers["X-Admin-Key"].ToString();
        var ok = !string.IsNullOrEmpty(configured)
            && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(given), Encoding.UTF8.GetBytes(configured));
        return ok
            ? await next(context)
            : Results.Problem(detail: "Admin only.", statusCode: StatusCodes.Status401Unauthorized);
    }

    /// <summary>Runs the action as the member whose X-Api-Key is on the request, or answers 401.</summary>
    private static async Task<IResult> AsMember(HttpContext http, FilmStore store, Func<Caller, Task<IResult>> action)
    {
        var key = http.Request.Headers["X-Api-Key"].ToString();
        var caller = string.IsNullOrWhiteSpace(key) ? null : await store.FindCallerAsync(key);
        return caller is null
            ? Results.Problem(detail: "Send a valid API key in X-Api-Key.", statusCode: StatusCodes.Status401Unauthorized)
            : await action(caller);
    }

    private static async Task<IResult> CreateTeam(CreateTeamRequest body, FilmStore store)
    {
        var name = body.Name?.Trim();
        if (string.IsNullOrEmpty(name) || name.Length > 100)
        {
            return Bad("A team name is 1 to 100 characters.");
        }
        if (FilmRules.HasControlCharacter(name))
        {
            // Postgres refuses to store a NUL (found by Schemathesis, Dec 2026).
            return Bad("A team name can't contain control characters.");
        }
        var team = await store.CreateTeamAsync(name);
        return Results.Created($"/admin/teams/{team.Id}", team);
    }

    private static async Task<IResult> AddMember(int teamId, AddMemberRequest body, FilmStore store)
    {
        var name = body.Name?.Trim();
        if (string.IsNullOrEmpty(name) || name.Length > 100)
        {
            return Bad("A member's name is 1 to 100 characters.");
        }
        if (FilmRules.HasControlCharacter(name))
        {
            return Bad("A member's name can't contain control characters.");
        }
        if (body.Role is not ("coach" or "athlete"))
        {
            return Bad("A member is a coach or an athlete.");
        }
        var member = await store.AddMemberAsync(teamId, name, body.Role);
        return member is null ? NotFound("team") : Results.Created($"/admin/teams/{teamId}/members/{member.Id}", member);
    }

    private static Task<IResult> CreateGame(CreateGameRequest body, HttpContext http, FilmStore store) =>
        AsMember(http, store, async caller =>
        {
            if (!caller.IsCoach)
            {
                return Forbidden("Only coaches can add games.");
            }
            var opponent = body.Opponent?.Trim();
            if (string.IsNullOrEmpty(opponent) || opponent.Length > 100)
            {
                return Bad("An opponent is 1 to 100 characters.");
            }
            if (FilmRules.HasControlCharacter(opponent))
            {
                return Bad("An opponent can't contain control characters.");
            }
            if (!DateOnly.TryParseExact(body.PlayedOn, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var playedOn))
            {
                return Bad("Give the date played as YYYY-MM-DD.");
            }
            if (body.DurationMs is not { } duration || duration is <= 0 or > 6 * 60 * 60 * 1000)
            {
                return Bad("A game video is from 1 ms to 6 hours long.");
            }
            var fpsNum = body.FpsNumerator ?? 30;
            var fpsDen = body.FpsDenominator ?? 1;
            if (FilmRules.FrameRateProblem(fpsNum, fpsDen) is { } problem)
            {
                return Bad(problem);
            }
            // Only a file this service serves: a link elsewhere would let a game page load anyone's media.
            if (body.VideoUrl is { } url && !FilmRules.IsMediaPath(url))
            {
                return Bad("A game video is a file under /media/, such as /media/game-12.webm.");
            }
            var game = await store.CreateGameAsync(caller.TeamId, opponent, playedOn, duration, fpsNum, fpsDen, body.VideoUrl);
            return Results.Created($"/games/{game.Id}", game);
        });

    private static Task<IResult> ListGames(HttpContext http, FilmStore store) =>
        AsMember(http, store, async caller => Results.Ok(await store.ListGamesAsync(caller.TeamId)));

    private static Task<IResult> GetGame(int gameId, HttpContext http, FilmStore store) =>
        AsMember(http, store, async caller =>
            await store.FindGameAsync(caller.TeamId, gameId) is { } game ? Results.Ok(game) : NotFound("game"));

    private static Task<IResult> CreateClip(int gameId, CreateClipRequest body, HttpContext http, FilmStore store, Bugs bugs) =>
        AsMember(http, store, async caller =>
        {
            if (!caller.IsCoach && !bugs.Has(Bug.AthleteCanEdit))
            {
                return Forbidden("Only coaches can make clips.");
            }
            var game = await store.FindGameAsync(caller.TeamId, gameId);
            if (game is null)
            {
                return NotFound("game");
            }
            var title = body.Title?.Trim();
            if (string.IsNullOrEmpty(title) || title.Length > 200)
            {
                return Bad("A clip title is 1 to 200 characters.");
            }
            if (FilmRules.HasControlCharacter(title))
            {
                return Bad("A clip title can't contain control characters.");
            }
            if (body.StartMs is not { } start || body.EndMs is not { } end)
            {
                return Bad("Give the clip's startMs and endMs.");
            }
            if (FilmRules.ClipProblem(start, end, game.DurationMs, bugs) is { } problem)
            {
                return Bad(problem);
            }
            var (tags, tagProblem) = FilmRules.NormalizeTags(body.Tags ?? [], bugs);
            if ((tagProblem ?? FilmRules.TagCountProblem(tags.Count)) is { } badTags)
            {
                return Bad(badTags);
            }
            var id = await store.CreateClipAsync(game.Id, title, start, end, caller.MemberId, tags);
            var clip = await store.FindClipAsync(caller.TeamId, id, bugs);
            return Results.Created($"/clips/{id}", clip);
        });

    private static Task<IResult> ListClips(int gameId, string? tag, HttpContext http, FilmStore store, Bugs bugs) =>
        AsMember(http, store, async caller =>
        {
            if (await store.FindGameAsync(caller.TeamId, gameId) is null)
            {
                return NotFound("game");
            }
            string? wanted = null;
            if (tag is not null)
            {
                // A tag that breaks the rules can't be on any clip. Before this it normalized to
                // nothing, the filter fell away, and every clip came back.
                var (tags, problem) = FilmRules.NormalizeTags([tag], bugs);
                if (problem is not null)
                {
                    return Bad(problem);
                }
                wanted = tags[0];
            }
            return Results.Ok(await store.ListClipsAsync(caller.TeamId, gameId, wanted, bugs));
        });

    private static Task<IResult> GetClip(int clipId, HttpContext http, FilmStore store, Bugs bugs) =>
        AsMember(http, store, async caller =>
            await store.FindClipAsync(caller.TeamId, clipId, bugs) is { } clip ? Results.Ok(clip) : NotFound("clip"));

    private static Task<IResult> AddTags(int clipId, AddTagsRequest body, HttpContext http, FilmStore store, Bugs bugs) =>
        AsMember(http, store, async caller =>
        {
            if (!caller.IsCoach)
            {
                return Forbidden("Only coaches can tag clips.");
            }
            var clip = await store.FindClipAsync(caller.TeamId, clipId, Bugs.None);
            if (clip is null)
            {
                return NotFound("clip");
            }
            var (tags, problem) = FilmRules.NormalizeTags(body.Tags ?? [], bugs);
            if (problem is not null)
            {
                return Bad(problem);
            }
            var all = clip.Tags.Union(tags).ToList();
            if (FilmRules.TagCountProblem(all.Count) is { } tooMany)
            {
                return Bad(tooMany);
            }
            await store.AddTagsAsync(clipId, tags);
            return Results.Ok(await store.FindClipAsync(caller.TeamId, clipId, bugs));
        });

    private static Task<IResult> CreatePlaylist(CreatePlaylistRequest body, HttpContext http, FilmStore store, Bugs bugs) =>
        AsMember(http, store, async caller =>
        {
            if (!caller.IsCoach)
            {
                return Forbidden("Only coaches can make playlists.");
            }
            var name = body.Name?.Trim();
            if (string.IsNullOrEmpty(name) || name.Length > 100)
            {
                return Bad("A playlist name is 1 to 100 characters.");
            }
            if (FilmRules.HasControlCharacter(name))
            {
                return Bad("A playlist name can't contain control characters.");
            }
            var ids = body.ClipIds ?? [];
            if (FilmRules.PlaylistProblem(ids, bugs) is { } problem)
            {
                return Bad(problem);
            }
            var found = await store.FindClipsAsync(caller.TeamId, ids, bugs);
            if (found.Count != ids.Distinct().Count())
            {
                return Bad("Every clip in a playlist must be one of your team's clips.");
            }
            var id = await store.CreatePlaylistAsync(caller.TeamId, name, ids);
            return Results.Created($"/playlists/{id}", await store.FindPlaylistAsync(caller.TeamId, id, bugs));
        });

    private static Task<IResult> GetPlaylist(int playlistId, HttpContext http, FilmStore store, Bugs bugs) =>
        AsMember(http, store, async caller =>
            await store.FindPlaylistAsync(caller.TeamId, playlistId, bugs) is { } playlist ? Results.Ok(playlist) : NotFound("playlist"));
}
