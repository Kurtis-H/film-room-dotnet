using System.Net;
using System.Net.Http.Json;
using FilmRoom.Api;

namespace FilmRoom.ApiTests;

[Collection(FilmRoomCollection.Name)]
public class FilmApiTests(FilmRoomFixture film)
{
    private const int NinetyMinutes = 90 * 60 * 1000;

    private static async Task<GameOut> NewGameAsync(Team team, int fpsNumerator = 30, int fpsDenominator = 1) =>
        await (await team.Coach.PostAsJsonAsync("/games", new
        {
            opponent = "Eagles",
            playedOn = "2026-11-21",
            durationMs = NinetyMinutes,
            fpsNumerator,
            fpsDenominator,
        })).ReadAsync<GameOut>();

    private static Task<HttpResponseMessage> PostClipAsync(HttpClient client, int gameId, int startMs, int endMs, params string[] tags) =>
        client.PostAsJsonAsync($"/games/{gameId}/clips", new { title = "Fast break", startMs, endMs, tags });

    private static async Task<ClipOut> NewClipAsync(Team team, int gameId, int startMs, int endMs, params string[] tags) =>
        await (await PostClipAsync(team.Coach, gameId, startMs, endMs, tags)).ReadAsync<ClipOut>();

    [Fact]
    public async Task Health_is_open()
    {
        var response = await film.Client().GetAsync("/health", TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Film_needs_a_valid_api_key()
    {
        (await film.Client().GetAsync("/games", TestContext.Current.CancellationToken)).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        (await film.Client("not-a-real-key").GetAsync("/games", TestContext.Current.CancellationToken)).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Contract_test_setup_doesnt_exist_unless_switched_on()
    {
        // It makes members with a known key, so a normal run must not have it at all.
        var response = await film.Client().PostAsJsonAsync("/pact/provider-states", new { state = "anything", action = "setup" }, TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Admin_needs_the_admin_key()
    {
        var wrong = film.Client();
        wrong.DefaultRequestHeaders.Add("X-Admin-Key", "guess");
        var response = await wrong.PostAsJsonAsync("/admin/teams", new { name = "Sneaky" }, TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        response.Content.Headers.ContentType?.MediaType.ShouldBe("application/problem+json");
    }

    [Fact]
    public async Task A_control_character_in_a_team_or_member_name_is_refused_not_a_500()
    {
        // Found by Schemathesis (Dec 2026), once its runs could reach a real team: the earlier
        // NUL fix covered clips, games and playlists but not the admin names, so Postgres
        // refused the insert and the request failed with a 500.
        var admin = film.Client();
        admin.DefaultRequestHeaders.Add("X-Admin-Key", FilmRoomApp.AdminKey);
        var ct = TestContext.Current.CancellationToken;
        (await admin.PostAsJsonAsync("/admin/teams", new { name = "Wild\u0000cats" }, ct)).StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var team = await film.NewTeamAsync();
        (await admin.PostAsJsonAsync($"/admin/teams/{team.Id}/members", new { name = "\u0000", role = "coach" }, ct)).StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await admin.PostAsJsonAsync($"/admin/teams/{team.Id}/members", new { name = "Coach\u0007", role = "athlete" }, ct)).StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task A_coach_adds_a_game_and_the_team_sees_it()
    {
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team, 30_000, 1_001);
        game.PlayedOn.ShouldBe("2026-11-21");
        game.FpsNumerator.ShouldBe(30_000);

        var seen = await (await team.Athlete.GetAsync("/games", TestContext.Current.CancellationToken)).ReadAsync<GameOut[]>();
        seen.Select(g => g.Id).ShouldBe(new[] { game.Id });
    }

    [Fact]
    public async Task An_athlete_cannot_add_a_game()
    {
        var team = await film.NewTeamAsync();
        var response = await team.Athlete.PostAsJsonAsync("/games", new { opponent = "Eagles", playedOn = "2026-11-21", durationMs = 60_000 }, TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Theory]
    [InlineData("2026-13-01", 60_000, 30, 1, "Give the date played as YYYY-MM-DD.")]
    [InlineData("2026-11-21", 0, 30, 1, "A game video is from 1 ms to 6 hours long.")]
    [InlineData("2026-11-21", 60_000, 30, 0, "The frame rate must be a positive fraction, such as 30000/1001.")]
    public async Task A_bad_game_is_refused_with_the_reason(string playedOn, int durationMs, int fpsNumerator, int fpsDenominator, string reason)
    {
        var team = await film.NewTeamAsync();
        var response = await team.Coach.PostAsJsonAsync("/games", new { opponent = "Eagles", playedOn, durationMs, fpsNumerator, fpsDenominator }, TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.DetailAsync()).ShouldBe(reason);
    }

    [Fact]
    public async Task A_game_video_must_be_served_here()
    {
        var team = await film.NewTeamAsync();
        var outside = await team.Coach.PostAsJsonAsync("/games", new { opponent = "Eagles", playedOn = "2026-11-21", durationMs = 60_000, videoUrl = "https://elsewhere.example/game.webm" }, TestContext.Current.CancellationToken);
        outside.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await outside.DetailAsync()).ShouldBe("A game video is a file under /media/, such as /media/game-12.webm.");

        var ours = await (await team.Coach.PostAsJsonAsync("/games", new { opponent = "Eagles", playedOn = "2026-11-21", durationMs = 60_000, videoUrl = "/media/game-12.webm" }, TestContext.Current.CancellationToken)).ReadAsync<GameOut>();
        ours.VideoUrl.ShouldBe("/media/game-12.webm");
    }

    [Fact]
    public async Task A_clip_reports_its_frames()
    {
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team, 30_000, 1_001);
        var clip = await NewClipAsync(team, game.Id, 1_000, 2_000);
        // At 29.97 fps, 1 s is frame 29 and 2 s is frame 59: 30 frames.
        (clip.StartFrame, clip.EndFrame, clip.FrameCount).ShouldBe((29L, 59L, 30L));
    }

    [Fact]
    public async Task A_clip_that_ends_before_it_starts_is_refused()
    {
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team);
        var response = await PostClipAsync(team.Coach, game.Id, 20_000, 10_000);
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.DetailAsync()).ShouldBe("A clip must end after it starts.");
    }

    [Fact]
    public async Task A_clip_cant_run_past_the_video()
    {
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team);
        var response = await PostClipAsync(team.Coach, game.Id, NinetyMinutes - 1_000, NinetyMinutes + 1);
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task An_athlete_cannot_make_clips()
    {
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team);
        var response = await PostClipAsync(team.Athlete, game.Id, 1_000, 2_000);
        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Another_team_cannot_see_a_clip()
    {
        var ours = await film.NewTeamAsync("Wildcats");
        var theirs = await film.NewTeamAsync("Eagles");
        var clip = await NewClipAsync(ours, (await NewGameAsync(ours)).Id, 1_000, 2_000);

        var response = await theirs.Coach.GetAsync($"/clips/{clip.Id}", TestContext.Current.CancellationToken);
        // The same answer as a clip that doesn't exist: ids can't be probed.
        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.DetailAsync()).ShouldBe("No clip with that id.");
    }

    [Fact]
    public async Task Another_team_cannot_see_a_game_or_its_clips()
    {
        var ours = await film.NewTeamAsync("Wildcats");
        var theirs = await film.NewTeamAsync("Eagles");
        var game = await NewGameAsync(ours);

        (await theirs.Coach.GetAsync($"/games/{game.Id}", TestContext.Current.CancellationToken)).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await theirs.Coach.GetAsync($"/games/{game.Id}/clips", TestContext.Current.CancellationToken)).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await PostClipAsync(theirs.Coach, game.Id, 1_000, 2_000)).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Clips_can_be_found_by_tag()
    {
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team);
        var turnover = await NewClipAsync(team, game.Id, 1_000, 2_000, "turnover");
        await NewClipAsync(team, game.Id, 3_000, 4_000, "fast break");

        var found = await (await team.Athlete.GetAsync($"/games/{game.Id}/clips?tag=turnover", TestContext.Current.CancellationToken)).ReadAsync<ClipOut[]>();
        found.Select(c => c.Id).ShouldBe(new[] { turnover.Id });
    }

    [Fact]
    public async Task A_control_character_in_a_title_or_opponent_is_refused_not_a_500()
    {
        // Found by the generated-input scan (Dec 2026): JSON carries a NUL, .NET keeps it,
        // and Postgres won't store it, so the request failed with a 500.
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team);
        var clip = await team.Coach.PostAsJsonAsync($"/games/{game.Id}/clips", new { title = "Fast\u0000break", startMs = 1_000, endMs = 2_000 }, TestContext.Current.CancellationToken);
        clip.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var newGame = await team.Coach.PostAsJsonAsync("/games", new { opponent = "Eagles\u0007", playedOn = "2026-11-21", durationMs = 60_000 }, TestContext.Current.CancellationToken);
        newGame.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData("red%21")] // "red!": no tag can have it
    [InlineData("%20%20")] // only spaces
    [InlineData("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
    public async Task A_filter_for_a_tag_that_cannot_exist_is_refused_not_ignored(string tag)
    {
        // Found by the generated-input scan (Dec 2026): a tag that fails the rules
        // normalized to nothing, the filter fell away, and every clip came back,
        // as if the athlete had asked for all of them.
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team);
        await NewClipAsync(team, game.Id, 1_000, 2_000, "turnover");

        var response = await team.Athlete.GetAsync($"/games/{game.Id}/clips?tag={tag}", TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Tags_are_stored_once_whatever_the_case()
    {
        var team = await film.NewTeamAsync();
        var clip = await NewClipAsync(team, (await NewGameAsync(team)).Id, 1_000, 2_000);

        var tagged = await (await team.Coach.PostAsJsonAsync($"/clips/{clip.Id}/tags", new { tags = new[] { "Turnover", "turnover", " TURNOVER " } }, TestContext.Current.CancellationToken)).ReadAsync<ClipOut>();
        tagged.Tags.ToArray().ShouldBe(new[] { "turnover" });
    }

    [Fact]
    public async Task A_playlist_keeps_its_order_and_adds_up_its_length()
    {
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team);
        var first = await NewClipAsync(team, game.Id, 10_000, 12_000);
        var second = await NewClipAsync(team, game.Id, 1_000, 4_500);

        var playlist = await (await team.Coach.PostAsJsonAsync("/playlists", new { name = "Defense", clipIds = new[] { first.Id, second.Id } }, TestContext.Current.CancellationToken)).ReadAsync<PlaylistOut>();
        playlist.Clips.Select(c => c.Id).ShouldBe(new[] { first.Id, second.Id });
        playlist.TotalMs.ShouldBe(5_500);

        var read = await (await team.Athlete.GetAsync($"/playlists/{playlist.Id}", TestContext.Current.CancellationToken)).ReadAsync<PlaylistOut>();
        read.TotalMs.ShouldBe(5_500);
    }

    [Fact]
    public async Task A_playlist_total_counts_each_clip_once()
    {
        var team = await film.NewTeamAsync();
        var game = await NewGameAsync(team);
        var clip = await NewClipAsync(team, game.Id, 1_000, 3_000);
        var other = await NewClipAsync(team, game.Id, 5_000, 6_000);

        var response = await team.Coach.PostAsJsonAsync("/playlists", new { name = "Twice", clipIds = new[] { clip.Id, other.Id, clip.Id } }, TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await response.DetailAsync()).ShouldBe("A clip can only be in a playlist once.");
    }

    [Fact]
    public async Task A_playlist_cant_borrow_another_teams_clip()
    {
        var ours = await film.NewTeamAsync("Wildcats");
        var theirs = await film.NewTeamAsync("Eagles");
        var theirClip = await NewClipAsync(theirs, (await NewGameAsync(theirs)).Id, 1_000, 2_000);

        var response = await ours.Coach.PostAsJsonAsync("/playlists", new { name = "Borrowed", clipIds = new[] { theirClip.Id } }, TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }
}
