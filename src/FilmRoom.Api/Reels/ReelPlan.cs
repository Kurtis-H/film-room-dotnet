using System.Globalization;

namespace FilmRoom.Api.Reels;

public sealed record ReelClip(int StartMs, int EndMs);

/// <summary>
/// The ffmpeg command that cuts a highlight reel from a game video, frame-exact:
/// each clip is the frames the API reports for it (FilmRules.FrameAt of its start,
/// up to but not including that of its end), with audio cut at exactly the same
/// instants, joined with nothing in between.
/// </summary>
public static class ReelPlan
{
    public static IReadOnlyList<string> FfmpegArguments(
        string source, string output, int fpsNumerator, int fpsDenominator, IReadOnlyList<ReelClip> clips, Bugs bugs)
    {
        if (clips.Count == 0)
        {
            throw new ArgumentException("A reel needs at least one clip.", nameof(clips));
        }

        var count = clips.Count;
        string Labels(string prefix) => string.Concat(Enumerable.Range(0, count).Select(i => $"[{prefix}{i}]"));

        // The video by frame number, so no float time decides which frame is first.
        // The audio by the instant each of those frames starts, as an exact decimal.
        string Seconds(long frame)
        {
            var seconds = bugs.Has(Bug.ReelAudioAtThirtyFps)
                ? frame / 30m
                : frame * fpsDenominator / (decimal)fpsNumerator;
            return seconds.ToString("0.000000", CultureInfo.InvariantCulture);
        }

        var graph = new List<string> { $"[0:v]split={count}{Labels("s")}", $"[0:a]asplit={count}{Labels("t")}" };
        for (var i = 0; i < count; i++)
        {
            var first = FilmRules.FrameAt(clips[i].StartMs, fpsNumerator, fpsDenominator);
            var end = FilmRules.FrameAt(clips[i].EndMs, fpsNumerator, fpsDenominator);
            if (bugs.Has(Bug.ReelEndFrameInclusive))
            {
                end += 1;
            }

            var pad = bugs.Has(Bug.ReelBlackGap) ? ",tpad=stop=3:color=black" : "";
            var audioPad = bugs.Has(Bug.ReelBlackGap) ? $",apad=pad_dur={Seconds(3)}" : "";
            graph.Add($"[s{i}]trim=start_frame={first}:end_frame={end},setpts=PTS-STARTPTS{pad}[v{i}]");
            graph.Add($"[t{i}]atrim=start={Seconds(first)}:end={Seconds(end)},asetpts=PTS-STARTPTS{audioPad}[a{i}]");
        }
        graph.Add(string.Concat(Enumerable.Range(0, count).Select(i => $"[v{i}][a{i}]")) + $"concat=n={count}:v=1:a=1[v][a]");

        return
        [
            "-y", "-v", "error", "-i", source,
            "-filter_complex", string.Join(";", graph),
            "-map", "[v]", "-map", "[a]",
            "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k",
            output,
        ];
    }
}
