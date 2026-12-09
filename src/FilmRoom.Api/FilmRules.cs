namespace FilmRoom.Api;

/// <summary>
/// The film rules, with no database or HTTP, so unit tests can cover every edge.
/// Each returns the problem in words a coach would understand, or null when fine.
/// </summary>
public static class FilmRules
{
    public const int MaxClipMs = 5 * 60 * 1000;
    public const int MaxTagsPerClip = 10;
    public const int MaxTagLength = 40;
    public const int MaxPlaylistClips = 200;

    public static string? ClipProblem(int startMs, int endMs, int gameDurationMs, Bugs bugs)
    {
        if (startMs < 0)
        {
            return "A clip can't start before the game video does.";
        }
        if (!bugs.Has(Bug.ClipEndBeforeStart) && endMs <= startMs)
        {
            return "A clip must end after it starts.";
        }
        if (endMs > gameDurationMs)
        {
            return "A clip can't end after the game video does.";
        }
        if (endMs - startMs > MaxClipMs)
        {
            return "A clip can be at most 5 minutes long.";
        }
        return null;
    }

    /// <summary>
    /// Video frame rates are exact fractions: broadcast "29.97" is 30000/1001.
    /// The frame showing at a time is the one that started at or before it.
    /// </summary>
    public static string? FrameRateProblem(int fpsNumerator, int fpsDenominator)
    {
        if (fpsNumerator <= 0 || fpsDenominator <= 0)
        {
            return "The frame rate must be a positive fraction, such as 30000/1001.";
        }
        var fps = (double)fpsNumerator / fpsDenominator;
        return fps is < 1 or > 240 ? "The frame rate must be between 1 and 240 frames a second." : null;
    }

    public static long FrameAt(int ms, int fpsNumerator, int fpsDenominator) =>
        (long)ms * fpsNumerator / (1000L * fpsDenominator);

    /// <summary>Frames from the start frame up to, not including, the end frame.</summary>
    public static long FrameCount(int startMs, int endMs, int fpsNumerator, int fpsDenominator, Bugs bugs) =>
        FrameAt(endMs, fpsNumerator, fpsDenominator) - FrameAt(startMs, fpsNumerator, fpsDenominator)
        + (bugs.Has(Bug.FrameCountOffByOne) ? 1 : 0);

    /// <summary>Trims, lower-cases and de-duplicates tags; returns the problem if any tag is bad.</summary>
    public static (IReadOnlyList<string> Tags, string? Problem) NormalizeTags(IEnumerable<string> raw, Bugs bugs)
    {
        var tags = new List<string>();
        foreach (var item in raw)
        {
            var tag = (item ?? "").Trim();
            if (!bugs.Has(Bug.TagCase))
            {
                tag = tag.ToLowerInvariant();
            }
            if (tag.Length == 0 || tag.Length > MaxTagLength)
            {
                return (Array.Empty<string>(), $"A tag is 1 to {MaxTagLength} characters.");
            }
            if (!tag.All(c => char.IsLetterOrDigit(c) || c is ' ' or '-'))
            {
                return (Array.Empty<string>(), "A tag can only have letters, digits, spaces and hyphens.");
            }
            if (!tags.Contains(tag))
            {
                tags.Add(tag);
            }
        }
        return (tags, null);
    }

    public static string? TagCountProblem(int count) =>
        count > MaxTagsPerClip ? $"A clip can have at most {MaxTagsPerClip} tags." : null;

    public static string? PlaylistProblem(IReadOnlyList<int> clipIds, Bugs bugs)
    {
        if (clipIds.Count == 0)
        {
            return "A playlist needs at least one clip.";
        }
        if (clipIds.Count > MaxPlaylistClips)
        {
            return $"A playlist can have at most {MaxPlaylistClips} clips.";
        }
        if (!bugs.Has(Bug.PlaylistDuplicates) && clipIds.Distinct().Count() != clipIds.Count)
        {
            return "A clip can only be in a playlist once.";
        }
        return null;
    }

    /// <summary>
    /// Control characters have no place in a name, and Postgres refuses to store a NUL:
    /// before this check, one in a title was a 500.
    /// </summary>
    public static bool HasControlCharacter(string text) => text.Any(char.IsControl);

    public static int TotalMs(IEnumerable<(int StartMs, int EndMs)> clips) => clips.Sum(c => c.EndMs - c.StartMs);

    /// <summary>A video file under /media/: lower-case letters, digits and hyphens, then .webm or .mp4.</summary>
    public static bool IsMediaPath(string path) =>
        System.Text.RegularExpressions.Regex.IsMatch(path, "^/media/[a-z0-9][a-z0-9-]{0,99}\\.(webm|mp4)\\z");
}
