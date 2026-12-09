using FilmRoom.Api;

namespace FilmRoom.UnitTests;

/// <summary>
/// Rules that must hold for every input, checked on thousands of generated ones with a fixed
/// seed so a failure always reproduces. Each failure message names the input that broke it.
/// </summary>
public class FilmRulesPropertyTests
{
    private const int Runs = 5_000;
    private static readonly (int Num, int Den)[] Rates =
        [(24, 1), (24000, 1001), (25, 1), (30, 1), (30000, 1001), (50, 1), (60, 1), (60000, 1001), (120, 1), (240, 1)];

    private static void ForAll(int seed, Action<Random> check)
    {
        var random = new Random(seed);
        for (var i = 0; i < Runs; i++)
        {
            check(random);
        }
    }

    [Fact]
    public void Frame_counts_add_up_across_back_to_back_clips() =>
        ForAll(1, r =>
        {
            var (num, den) = Rates[r.Next(Rates.Length)];
            var a = r.Next(0, 3_600_000);
            var b = a + r.Next(0, 300_000);
            var c = b + r.Next(0, 300_000);
            var whole = FilmRules.FrameCount(a, c, num, den, Bugs.None);
            var parts = FilmRules.FrameCount(a, b, num, den, Bugs.None) + FilmRules.FrameCount(b, c, num, den, Bugs.None);
            parts.ShouldBe(whole, $"split {a}..{b}..{c} ms at {num}/{den}");
        });

    [Fact]
    public void Later_times_never_show_an_earlier_frame() =>
        ForAll(2, r =>
        {
            var (num, den) = Rates[r.Next(Rates.Length)];
            var t = r.Next(0, 3_600_000);
            var later = t + r.Next(0, 1_000);
            FilmRules.FrameAt(later, num, den).ShouldBeGreaterThanOrEqualTo(FilmRules.FrameAt(t, num, den), $"{t} vs {later} ms at {num}/{den}");
        });

    [Fact]
    public void A_frame_count_is_within_one_of_duration_times_rate() =>
        ForAll(3, r =>
        {
            var (num, den) = Rates[r.Next(Rates.Length)];
            var start = r.Next(0, 3_600_000);
            var end = start + r.Next(1, 300_000);
            var exact = (end - start) / 1000.0 * num / den;
            var count = FilmRules.FrameCount(start, end, num, den, Bugs.None);
            Math.Abs(count - exact).ShouldBeLessThanOrEqualTo(1.0, $"{start}..{end} ms at {num}/{den}");
        });

    [Fact]
    public void Normalizing_tags_twice_changes_nothing_and_never_keeps_a_duplicate() =>
        ForAll(4, r =>
        {
            const string alphabet = "abcXYZ019 -!é";
            var raw = Enumerable.Range(0, r.Next(1, 6))
                .Select(_ => new string(Enumerable.Range(0, r.Next(0, 8)).Select(_ => alphabet[r.Next(alphabet.Length)]).ToArray()))
                .ToList();
            var (tags, problem) = FilmRules.NormalizeTags(raw, Bugs.None);
            if (problem is not null)
            {
                tags.ShouldBeEmpty();
                return;
            }
            tags.Distinct().Count().ShouldBe(tags.Count, string.Join("|", raw));
            var (again, againProblem) = FilmRules.NormalizeTags(tags, Bugs.None);
            againProblem.ShouldBeNull();
            again.ShouldBe(tags, string.Join("|", raw));
        });

    [Fact]
    public void A_valid_clip_is_always_inside_the_game_and_at_most_five_minutes() =>
        ForAll(5, r =>
        {
            var game = r.Next(1, 7_200_000);
            var start = r.Next(-1_000, game + 1_000);
            var end = r.Next(-1_000, game + 1_000);
            if (FilmRules.ClipProblem(start, end, game, Bugs.None) is null)
            {
                start.ShouldBeGreaterThanOrEqualTo(0);
                end.ShouldBeGreaterThan(start);
                end.ShouldBeLessThanOrEqualTo(game);
                (end - start).ShouldBeLessThanOrEqualTo(FilmRules.MaxClipMs);
            }
        });
}
