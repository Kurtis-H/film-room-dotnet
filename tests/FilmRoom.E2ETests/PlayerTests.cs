namespace FilmRoom.E2ETests;

/// <summary>
/// The clip player, checked by what's on screen. The test video (made in CI by
/// scripts/make_player_video.sh) draws each frame's number as 16 black or white
/// blocks, so the test reads the frame off the video's pixels, not off the page.
/// </summary>
public class PlayerTests(FilmRoomServer server) : PageTest(server)
{
    private const string Video = "/media/test-game.webm";

    // Draws the frame being shown and decodes its number; null if it carries none.
    private const string ShownFrame = """
        video => {
          const w = 320, h = 180, canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          const g = canvas.getContext("2d");
          g.drawImage(video, 0, 0, w, h);
          const d = g.getImageData(0, 0, w, h).data;
          const mean = (x0, x1, y0, y1) => {
            let sum = 0, n = 0;
            for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { sum += d[(y * w + x) * 4]; n++; }
            return sum / n;
          };
          if (mean(20, 140, 64, 76) < 192 || mean(180, 300, 64, 76) > 64) return null;
          let number = 0;
          for (let bit = 0; bit < 16; bit++) if (mean(bit * 20 + 4, bit * 20 + 16, 10, 50) > 128) number |= 1 << bit;
          return number;
        }
        """;

    private ILocator Readout => Page.Locator("#frame-readout");

    private Task<int?> ShownAsync() => Page.Locator("#player").EvaluateAsync<int?>(ShownFrame);

    private async Task OpenClipAsync(int startMs, int endMs)
    {
        var team = await Server.NewTeamAsync();
        var game = await team.AddGameAsync(durationMs: 65_000, videoUrl: Video);
        var clip = await team.AddClipAsync(game, "Inbound", startMs, endMs);
        await SignInAsync(team.CoachKey);
        await Expect(Page.Locator("#who")).ToHaveTextAsync("Coach");
        await Page.GotoAsync($"/#/clips/{clip}");
    }

    [Fact]
    public async Task A_clip_opens_on_its_first_frame()
    {
        // 60 s at 29.97 fps is frame 1798; at a flat 30 fps it would be 1800.
        await OpenClipAsync(60_000, 63_000);

        await Expect(Readout).ToHaveTextAsync("Frame 1798");
        (await ShownAsync()).ShouldBe(1798);
    }

    [Fact]
    public async Task A_clip_near_the_start_opens_on_its_first_frame()
    {
        await OpenClipAsync(1_000, 2_000);

        await Expect(Readout).ToHaveTextAsync("Frame 29");
        (await ShownAsync()).ShouldBe(29);
    }

    [Fact]
    public async Task Frame_steps_move_one_frame_and_stay_inside_the_clip()
    {
        await OpenClipAsync(60_000, 63_000);
        await Expect(Readout).ToHaveTextAsync("Frame 1798");

        await Page.GetByRole(AriaRole.Button, new() { Name = "Next frame" }).ClickAsync();
        await Expect(Readout).ToHaveTextAsync("Frame 1799");
        (await ShownAsync()).ShouldBe(1799);

        var previous = Page.GetByRole(AriaRole.Button, new() { Name = "Previous frame" });
        await previous.ClickAsync();
        await Expect(Readout).ToHaveTextAsync("Frame 1798");
        await previous.ClickAsync();
        await Expect(Readout).ToHaveTextAsync("Frame 1798");
        (await ShownAsync()).ShouldBe(1798);
    }

    [Fact]
    public async Task Playing_a_clip_stops_on_its_last_frame()
    {
        // Frames 1798 to 1887: 90 frames, about 3 s.
        await OpenClipAsync(60_000, 63_000);
        await Expect(Readout).ToHaveTextAsync("Frame 1798");

        await Page.GetByRole(AriaRole.Button, new() { Name = "Play clip" }).ClickAsync();

        await Expect(Readout).ToHaveTextAsync("Frame 1887", new() { Timeout = 15_000 });
        (await ShownAsync()).ShouldBe(1887);
        (await Page.Locator("#player").EvaluateAsync<bool>("video => video.paused")).ShouldBeTrue();
    }

    [Fact]
    public async Task A_game_without_video_has_no_player()
    {
        var team = await Server.NewTeamAsync();
        var clip = await team.AddClipAsync(await team.AddGameAsync(), "No film", 1_000, 2_000);
        await SignInAsync(team.CoachKey);
        await Expect(Page.Locator("#who")).ToHaveTextAsync("Coach");

        await Page.GotoAsync($"/#/clips/{clip}");

        await Expect(Page.GetByRole(AriaRole.Heading, new() { Name = "No film" })).ToBeVisibleAsync();
        await Expect(Page.GetByRole(AriaRole.Button, new() { Name = "Play clip" })).ToBeHiddenAsync();
    }
}
