using FilmRoom.Api;
using FilmRoom.Api.Reels;

namespace FilmRoom.UnitTests;

/// <summary>
/// The ffmpeg command for a reel, checked as text, with no planted bugs: the
/// video tests prove the command cuts the right frames, and these pin the
/// command itself, fast enough to run against every mutant.
/// </summary>
public class ReelPlanTests
{
    // Broadcast 29.97 fps, where a frame's start time isn't a round number.
    private const int Num = 30_000;
    private const int Den = 1_001;

    private static string FilterGraph(IReadOnlyList<string> args) =>
        args[args.ToList().IndexOf("-filter_complex") + 1];

    [Fact]
    public void Each_clip_is_cut_by_frame_and_its_audio_at_the_same_instants()
    {
        // 1.000 to 2.000 s is frames 29 up to 59; 10.000 to 10.500 s is 299 up to 314.
        // Frame 29 starts at 29 x 1001 / 30000 = 0.967633 s.
        var args = ReelPlan.FfmpegArguments("game.mp4", "reel.mp4", Num, Den,
            [new ReelClip(1_000, 2_000), new ReelClip(10_000, 10_500)], Bugs.None);

        FilterGraph(args).Split(';').ShouldBe(new[]
        {
            "[0:v]split=2[s0][s1]",
            "[0:a]asplit=2[t0][t1]",
            "[s0]trim=start_frame=29:end_frame=59,setpts=PTS-STARTPTS[v0]",
            "[t0]atrim=start=0.967633:end=1.968633,asetpts=PTS-STARTPTS[a0]",
            "[s1]trim=start_frame=299:end_frame=314,setpts=PTS-STARTPTS[v1]",
            "[t1]atrim=start=9.976633:end=10.477133,asetpts=PTS-STARTPTS[a1]",
            "[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]",
        });
    }

    [Fact]
    public void The_command_reads_the_game_and_writes_a_reel_any_player_can_open()
    {
        var args = ReelPlan.FfmpegArguments("game.mp4", "reel.mp4", 30, 1, [new ReelClip(0, 1_000)], Bugs.None);

        // Everything but the filter graph, which the test above pins. H.264 in
        // yuv420p with AAC audio is what browsers and phones play.
        args.Where((_, i) => i != args.ToList().IndexOf("-filter_complex") + 1).ShouldBe(new[]
        {
            "-y", "-v", "error", "-i", "game.mp4",
            "-filter_complex",
            "-map", "[v]", "-map", "[a]",
            "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k",
            "reel.mp4",
        });
    }

    [Fact]
    public void A_reel_needs_a_clip()
    {
        var error = Should.Throw<ArgumentException>(() =>
            ReelPlan.FfmpegArguments("game.mp4", "reel.mp4", 30, 1, [], Bugs.None));
        error.ParamName.ShouldBe("clips");
        error.Message.ShouldStartWith("A reel needs at least one clip.");
    }
}
