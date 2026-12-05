// Tests written the way they shouldn't be. Each marked line must be flagged by
// lint.py, and nothing else may be: CI checks both (lint.py --check-markers).
namespace FilmRoom.E2ETests.Examples;

public class BadTests(FilmRoomServer server) : PageTest(server)
{
    [Fact]
    public async Task Waits_a_fixed_time()
    {
        await Page.GotoAsync("/");
        await Page.WaitForTimeoutAsync(2000); // expect: fixed-sleep
        await Task.Delay(500); // expect: fixed-sleep
        await Expect(Page.Locator("#who")).ToHaveTextAsync("Coach");
    }

    [Fact]
    public async Task Forces_a_click_and_uses_xpath()
    {
        await Page.Locator("//button[text()='Save clip']").ClickAsync(new() { Force = true }); // expect: xpath-selector, forced-action
        await Expect(Page.Locator("#status")).ToContainTextAsync("Saved");
    }

    [Fact]
    public async Task Picks_rows_by_position()
    {
        await Expect(Page.Locator("#clip-rows tr:nth-child(2) td")).ToHaveTextAsync("Lob"); // expect: positional-selector
    }

    [Fact]
    public async Task Reads_once_and_asserts()
    {
        await Page.GetByRole(AriaRole.Button, new() { Name = "Save clip" }).ClickAsync();
        (await Page.Locator("#status").TextContentAsync()).ShouldBe("Saved clip \"Lob\"."); // expect: snapshot-assertion
    }

    [Fact]
    public async Task Goes_to_one_fixed_server()
    {
        await Page.GotoAsync("http://localhost:5080/#/games"); // expect: hardcoded-url
        await Expect(Page.Locator("#game")).ToBeVisibleAsync();
    }

    [Fact]
    public async Task Clicks_and_checks_nothing() // expect: no-assertion
    {
        await Page.GotoAsync("/");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Sign in" }).ClickAsync();
    }

    [Fact]
    public async Task A_good_test_for_contrast()
    {
        await Page.GotoAsync("/");
        await Page.GetByLabel("API key").FillAsync("not-a-key");
        await Page.GetByRole(AriaRole.Button, new() { Name = "Sign in" }).ClickAsync();
        await Expect(Page.GetByRole(AriaRole.Alert).First).ToHaveTextAsync("That API key isn't valid.");
    }
}
