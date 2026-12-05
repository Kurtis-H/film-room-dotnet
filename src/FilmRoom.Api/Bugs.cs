namespace FilmRoom.Api;

/// <summary>
/// Mistakes real film services make, switched on with APP_BUGS (a comma-separated
/// list, such as "frame-count-off-by-one,tag-case"). CI turns each one on and
/// requires that exactly the tests written for it fail (scripts/prove_bugs.py).
/// </summary>
public enum Bug
{
    /// <summary>A clip may end before (or when) it starts.</summary>
    ClipEndBeforeStart,
    /// <summary>A clip's frame count is one too many (counting both ends).</summary>
    FrameCountOffByOne,
    /// <summary>Any team can read a clip by its id.</summary>
    CrossTeamFilm,
    /// <summary>A playlist may hold the same clip twice, so its length counts it twice.</summary>
    PlaylistDuplicates,
    /// <summary>Tags aren't lower-cased, so "Turnover" and "turnover" are two tags.</summary>
    TagCase,
    /// <summary>An athlete can make clips, which only coaches may do.</summary>
    AthleteCanEdit,
    /// <summary>A reel clip runs one frame past its end (an inclusive end, in video and audio alike).</summary>
    ReelEndFrameInclusive,
    /// <summary>A reel cuts audio on a 30 fps clock while video runs at 29.97, so sound drifts from picture.</summary>
    ReelAudioAtThirtyFps,
    /// <summary>A reel pads each clip with black frames (and matching silence) as a "transition".</summary>
    ReelBlackGap,
}

public sealed class Bugs
{
    private readonly HashSet<Bug> on;

    private Bugs(HashSet<Bug> on) => this.on = on;

    public static Bugs None { get; } = new([]);

    public bool Has(Bug bug) => on.Contains(bug);

    /// <summary>Parses "clip-end-before-start,tag-case"; an unknown name is an error, not ignored.</summary>
    public static Bugs Parse(string? names)
    {
        var set = new HashSet<Bug>();
        foreach (var name in (names ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var match = Enum.GetValues<Bug>().Where(b => Kebab(b) == name).ToList();
            if (match.Count == 0)
            {
                throw new ArgumentException($"Unknown bug '{name}'. Known: {string.Join(", ", Enum.GetValues<Bug>().Select(Kebab))}");
            }
            set.Add(match[0]);
        }
        return new Bugs(set);
    }

    /// <summary>ClipEndBeforeStart becomes "clip-end-before-start".</summary>
    public static string Kebab(Bug bug) =>
        string.Concat(bug.ToString().Select((c, i) => char.IsUpper(c) && i > 0 ? "-" + char.ToLowerInvariant(c) : char.ToLowerInvariant(c).ToString()));

    /// <summary>The bugs switched on for this process (the APP_BUGS environment variable).</summary>
    public static Bugs FromEnvironment() => Parse(Environment.GetEnvironmentVariable("APP_BUGS"));
}
