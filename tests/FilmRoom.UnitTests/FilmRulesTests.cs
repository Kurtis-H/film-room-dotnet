using FilmRoom.Api;

namespace FilmRoom.UnitTests;

/// <summary>
/// The rules on both sides of every edge. The bugs switched on for this run
/// (APP_BUGS) apply here too, so CI can prove each planted bug is caught.
/// </summary>
public class FilmRulesTests
{
    private static readonly Bugs Bugs = Bugs.FromEnvironment();
    private const int GameMs = 90 * 60 * 1000;

    [Theory]
    [InlineData(0, 1)]
    [InlineData(1_000, 61_000)]
    [InlineData(0, FilmRules.MaxClipMs)]
    [InlineData(GameMs - 1, GameMs)]
    public void A_clip_inside_the_game_is_fine(int start, int end) =>
        FilmRules.ClipProblem(start, end, GameMs, Bugs).ShouldBeNull();

    [Theory]
    [InlineData(5_000, 5_000)]
    [InlineData(5_000, 4_999)]
    [InlineData(10_000, 0)]
    public void A_clip_must_end_after_it_starts(int start, int end) =>
        FilmRules.ClipProblem(start, end, GameMs, Bugs).ShouldBe("A clip must end after it starts.");

    [Fact]
    public void A_clip_cant_start_before_the_video() =>
        FilmRules.ClipProblem(-1, 1_000, GameMs, Bugs).ShouldBe("A clip can't start before the game video does.");

    [Fact]
    public void A_clip_cant_end_after_the_video() =>
        FilmRules.ClipProblem(GameMs - 1_000, GameMs + 1, GameMs, Bugs).ShouldBe("A clip can't end after the game video does.");

    [Fact]
    public void A_clip_is_at_most_five_minutes() =>
        FilmRules.ClipProblem(0, FilmRules.MaxClipMs + 1, GameMs, Bugs).ShouldBe("A clip can be at most 5 minutes long.");

    [Theory]
    // At 30 fps a frame lasts 33.3 ms: 1 s is frame 30, 33 ms is still frame 0.
    [InlineData(0, 30, 1, 0)]
    [InlineData(33, 30, 1, 0)]
    [InlineData(34, 30, 1, 1)]
    [InlineData(1_000, 30, 1, 30)]
    // Broadcast 29.97 fps (30000/1001): 1 s is frame 29, 10 min is frame 17982.
    [InlineData(1_000, 30_000, 1_001, 29)]
    [InlineData(600_000, 30_000, 1_001, 17_982)]
    // 59.94 fps over a 3-hour game: no overflow.
    [InlineData(3 * 60 * 60 * 1000, 60_000, 1_001, 647_352)]
    public void The_frame_at_a_time_is_the_one_showing_then(int ms, int num, int den, long frame) =>
        FilmRules.FrameAt(ms, num, den).ShouldBe(frame);

    [Theory]
    [InlineData(1_000, 2_000, 30, 1, 30)]
    [InlineData(0, 10_000, 30_000, 1_001, 299)]
    [InlineData(5_000, 5_034, 30, 1, 1)]
    public void Frame_count_is_end_frame_minus_start_frame(int start, int end, int num, int den, long frames) =>
        FilmRules.FrameCount(start, end, num, den, Bugs).ShouldBe(frames);

    [Theory]
    [InlineData(30, 1)]
    [InlineData(30_000, 1_001)]
    [InlineData(1, 1)]
    [InlineData(240, 1)]
    public void A_real_frame_rate_is_fine(int num, int den) =>
        FilmRules.FrameRateProblem(num, den).ShouldBeNull();

    // Either half zero or negative is caught on its own, before any division.
    [Theory]
    [InlineData(0, 1)]
    [InlineData(30, 0)]
    [InlineData(0, 0)]
    [InlineData(-30, 1)]
    [InlineData(30, -1)]
    public void A_frame_rate_must_be_a_positive_fraction(int num, int den) =>
        FilmRules.FrameRateProblem(num, den).ShouldBe("The frame rate must be a positive fraction, such as 30000/1001.");

    [Theory]
    [InlineData(241, 1)]
    [InlineData(1, 2)]
    [InlineData(999, 1_000)]
    public void A_frame_rate_is_1_to_240_a_second(int num, int den) =>
        FilmRules.FrameRateProblem(num, den).ShouldBe("The frame rate must be between 1 and 240 frames a second.");

    [Fact]
    public void Tags_are_trimmed_and_deduplicated()
    {
        var (tags, problem) = FilmRules.NormalizeTags(["  turnover ", "turnover", "fast break"], Bugs);
        problem.ShouldBeNull();
        tags.ToArray().ShouldBe(new[] { "turnover", "fast break" });
    }

    [Fact]
    public void Tags_ignore_case()
    {
        var (tags, _) = FilmRules.NormalizeTags(["Turnover", "TURNOVER", "turnover"], Bugs);
        tags.ToArray().ShouldBe(new[] { "turnover" });
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void An_empty_tag_is_refused(string tag) =>
        FilmRules.NormalizeTags([tag], Bugs).Problem.ShouldBe("A tag is 1 to 40 characters.");

    [Fact]
    public void A_missing_tag_is_refused_like_an_empty_one() =>
        FilmRules.NormalizeTags([null!], Bugs).Problem.ShouldBe("A tag is 1 to 40 characters.");

    [Theory]
    [InlineData("<script>")]
    [InlineData("a;b")]
    public void A_tag_with_other_characters_is_refused(string tag) =>
        FilmRules.NormalizeTags([tag], Bugs).Problem.ShouldBe("A tag can only have letters, digits, spaces and hyphens.");

    [Fact]
    public void A_refused_tag_returns_no_tags() =>
        FilmRules.NormalizeTags(["ok", "a;b"], Bugs).Tags.ShouldBeEmpty();

    [Fact]
    public void A_tag_is_at_most_40_characters()
    {
        FilmRules.NormalizeTags([new string('a', 40)], Bugs).Problem.ShouldBeNull();
        FilmRules.NormalizeTags([new string('a', 41)], Bugs).Problem.ShouldBe("A tag is 1 to 40 characters.");
    }

    [Fact]
    public void A_clip_has_at_most_ten_tags()
    {
        FilmRules.TagCountProblem(10).ShouldBeNull();
        FilmRules.TagCountProblem(11).ShouldBe("A clip can have at most 10 tags.");
    }

    [Fact]
    public void A_clip_can_only_be_in_a_playlist_once() =>
        FilmRules.PlaylistProblem([1, 2, 1], Bugs).ShouldBe("A clip can only be in a playlist once.");

    [Fact]
    public void A_playlist_needs_a_clip_and_has_a_limit()
    {
        FilmRules.PlaylistProblem([], Bugs).ShouldBe("A playlist needs at least one clip.");
        FilmRules.PlaylistProblem(Enumerable.Range(1, FilmRules.MaxPlaylistClips).ToArray(), Bugs).ShouldBeNull();
        FilmRules.PlaylistProblem(Enumerable.Range(1, FilmRules.MaxPlaylistClips + 1).ToArray(), Bugs)
            .ShouldBe("A playlist can have at most 200 clips.");
    }

    [Fact]
    public void A_playlist_lasts_as_long_as_its_clips() =>
        FilmRules.TotalMs([(0, 1_000), (5_000, 7_500)]).ShouldBe(3_500);

    [Fact]
    public void An_unknown_bug_name_is_an_error_not_ignored() =>
        Should.Throw<ArgumentException>(() => Bugs.Parse("no-such-bug"));

    [Fact]
    public void Bug_names_are_kebab_case() =>
        Bugs.Kebab(Bug.ClipEndBeforeStart).ShouldBe("clip-end-before-start");

    [Theory]
    [InlineData("/media/game-12.webm")]
    [InlineData("/media/2026-11-21-eagles.mp4")]
    public void A_game_video_is_a_file_this_service_serves(string path) =>
        FilmRules.IsMediaPath(path).ShouldBeTrue();

    [Theory]
    [InlineData("https://elsewhere.example/game.webm")]
    [InlineData("//elsewhere.example/game.webm")]
    [InlineData("/media/../appsettings.json")]
    [InlineData("/media/sub/game.webm")]
    [InlineData("/media/Game.webm")]
    [InlineData("/media/game.mov")]
    [InlineData("/media/game.webm\n")]
    [InlineData("/media/.webm")]
    public void A_game_video_cant_point_anywhere_else(string path) =>
        FilmRules.IsMediaPath(path).ShouldBeFalse();
}
