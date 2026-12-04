namespace FilmRoom.E2ETests;

/// <summary>The page, driven the way a coach or an athlete uses it.</summary>
public class FilmRoomPageTests(FilmRoomServer server) : PageTest(server)
{
    private ILocator ClipRows => Page.Locator("#clip-rows tr");

    [Fact]
    public async Task A_wrong_key_is_refused_with_a_reason()
    {
        await SignInAsync("not-a-real-key");
        await Expect(Page.GetByRole(AriaRole.Alert).First).ToHaveTextAsync("That API key isn't valid.");
        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Games" })).ToBeHiddenAsync();
    }

    [Fact]
    public async Task A_coach_sees_the_game_with_its_length_and_frame_rate()
    {
        var team = await Server.NewTeamAsync();
        await team.AddGameAsync("Eagles");

        await SignInAsync(team.CoachKey);

        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Eagles, 2026-11-21" })).ToBeVisibleAsync();
        await Expect(Page.Locator("#game-meta")).ToHaveTextAsync("1:30:00.000 of video at 29.97 fps");
        await Expect(Page.GetByText("No clips match.")).ToBeVisibleAsync();
    }

    [Fact]
    public async Task A_coach_makes_a_clip_and_it_lands_on_the_timeline()
    {
        var team = await Server.NewTeamAsync();
        await team.AddGameAsync();
        await SignInAsync(team.CoachKey);

        await Page.GetByLabel("Title").FillAsync("Fast break");
        await Page.GetByLabel("Start (seconds)").FillAsync("1");
        await Page.GetByLabel("End (seconds)").FillAsync("2");
        await Page.GetByLabel("Tags, separated by commas").FillAsync("Transition, fast break");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Save clip" }).ClickAsync();

        await Expect(Page.GetByRole(AriaRole.Status)).ToHaveTextAsync("Saved clip \"Fast break\".");
        await Expect(ClipRows).ToHaveCountAsync(1);
        // 1 s to 2 s at 29.97 fps: frames 29 to 59.
        await Expect(ClipRows.First.Locator("td")).ToHaveTextAsync(["Fast break", "0:01.000", "0:02.000", "30", "fast breaktransition"]);
        await Expect(Page.GetByRole(AriaRole.Listitem, new() { Name = "Fast break, 0:01.000 to 0:02.000" })).ToBeVisibleAsync();
    }

    [Fact]
    public async Task A_clip_that_ends_before_it_starts_shows_the_reason()
    {
        var team = await Server.NewTeamAsync();
        await team.AddGameAsync();
        await SignInAsync(team.CoachKey);

        await Page.GetByLabel("Title").FillAsync("Backwards");
        await Page.GetByLabel("Start (seconds)").FillAsync("20");
        await Page.GetByLabel("End (seconds)").FillAsync("10");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Save clip" }).ClickAsync();

        await Expect(Page.Locator("#clip-error")).ToHaveTextAsync("A clip must end after it starts.");
        await Expect(ClipRows).ToHaveCountAsync(0);
    }

    [Fact]
    public async Task An_athlete_watches_but_gets_no_clip_form()
    {
        var team = await Server.NewTeamAsync();
        var game = await team.AddGameAsync();
        await team.AddClipAsync(game, "Press break", 5_000, 9_000);

        await SignInAsync(team.AthleteKey);

        await Expect(Page.Locator("#who")).ToHaveTextAsync("Athlete");
        await Expect(ClipRows).ToHaveCountAsync(1);
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Save clip" })).ToBeHiddenAsync();
    }

    [Fact]
    public async Task The_tag_filter_narrows_the_clips()
    {
        var team = await Server.NewTeamAsync();
        var game = await team.AddGameAsync();
        await team.AddClipAsync(game, "Steal", 1_000, 2_000, "turnover");
        await team.AddClipAsync(game, "Lob", 3_000, 4_000, "fast break");
        await SignInAsync(team.CoachKey);
        await Expect(ClipRows).ToHaveCountAsync(2);

        await Page.GetByLabel("Tag", new() { Exact = true }).FillAsync("turnover");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Filter" }).ClickAsync();

        await Expect(ClipRows).ToHaveCountAsync(1);
        await Expect(ClipRows.First).ToContainTextAsync("Steal");
    }

    [Fact]
    public async Task A_link_to_another_teams_clip_shows_not_found()
    {
        var ours = await Server.NewTeamAsync("Wildcats");
        var theirs = await Server.NewTeamAsync("Eagles");
        var clip = await theirs.AddClipAsync(await theirs.AddGameAsync(), "Their play", 1_000, 2_000);
        await SignInAsync(ours.CoachKey);
        await Expect(Page.Locator("#who")).ToHaveTextAsync("Coach");

        await Page.GotoAsync($"/#/clips/{clip}");

        await Expect(Page.Locator("#clip-error-view")).ToHaveTextAsync("No clip with that id.");
        await Expect(Page.GetByText("Their play")).ToHaveCountAsync(0);
    }

    [Fact]
    public async Task A_clip_page_shows_its_frames()
    {
        var team = await Server.NewTeamAsync();
        var clip = await team.AddClipAsync(await team.AddGameAsync(), "Inbound", 60_000, 63_000, "set play");
        await SignInAsync(team.CoachKey);

        await Page.GotoAsync($"/#/clips/{clip}");

        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "Inbound" })).ToBeVisibleAsync();
        // 60 s and 63 s at 29.97 fps: frames 1798 and 1888.
        await Expect(Page.Locator("#clip-facts dd")).ToHaveTextAsync(["1:00.000", "1:03.000", "1798 to 1888 (90)", "set play"]);
    }
}
