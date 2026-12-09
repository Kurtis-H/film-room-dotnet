using Deque.AxeCore.Commons;
using Deque.AxeCore.Playwright;

namespace FilmRoom.E2ETests;

/// <summary>
/// axe-core's WCAG 2.0, 2.1 and 2.2 A and AA rules against the page in a real browser, in each
/// state a coach or an athlete sees. The React client's components are also checked in jsdom
/// (web/src/test/axe.ts); this covers the page the service itself serves.
/// </summary>
public class AccessibilityTests(FilmRoomServer server) : PageTest(server)
{
    private static readonly AxeRunOptions Wcag = new()
    {
        RunOnly = new RunOnlyOptions
        {
            Type = "tag",
            Values = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
    };

    private async Task NoViolationsAsync()
    {
        var result = await Page.RunAxe(Wcag);
        var problems = result.Violations
            .SelectMany(v => v.Nodes.Take(3).Select(n => $"{v.Id} ({v.Impact}): {v.Help} at {n.Target}"))
            .ToList();
        problems.ShouldBeEmpty(string.Join(Environment.NewLine, problems));
    }

    [Fact]
    public async Task The_sign_in_page()
    {
        await Page.GotoAsync("/");
        await Expect(Page.GetByLabel("API key")).ToBeVisibleAsync();
        await NoViolationsAsync();
    }

    [Fact]
    public async Task A_refused_key_with_its_reason()
    {
        await SignInAsync("not-a-real-key");
        await Expect(Page.GetByRole(AriaRole.Alert).First).ToBeVisibleAsync();
        await NoViolationsAsync();
    }

    [Fact]
    public async Task A_coach_with_a_game_clips_and_the_clip_form()
    {
        var team = await Server.NewTeamAsync();
        var game = await team.AddGameAsync("Eagles");
        await team.AddClipAsync(game, "Press break", 5_000, 9_000);
        await SignInAsync(team.CoachKey);
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Save clip" })).ToBeVisibleAsync();
        await Expect(Page.Locator("#clip-rows tr")).ToHaveCountAsync(1);
        await NoViolationsAsync();
    }

    [Fact]
    public async Task A_clip_refused_with_its_reason()
    {
        var team = await Server.NewTeamAsync();
        await team.AddGameAsync("Eagles");
        await SignInAsync(team.CoachKey);
        await Page.GetByLabel("Title").FillAsync("Backwards");
        await Page.GetByLabel("Start (seconds)").FillAsync("20");
        await Page.GetByLabel("End (seconds)").FillAsync("10");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Save clip" }).ClickAsync();
        await Expect(Page.Locator("#clip-error")).ToHaveTextAsync("A clip must end after it starts.");
        await NoViolationsAsync();
    }

    [Fact]
    public async Task An_athlete_watching()
    {
        var team = await Server.NewTeamAsync();
        var game = await team.AddGameAsync();
        await team.AddClipAsync(game, "Press break", 5_000, 9_000);
        await SignInAsync(team.AthleteKey);
        await Expect(Page.Locator("#clip-rows tr")).ToHaveCountAsync(1);
        await NoViolationsAsync();
    }
}
