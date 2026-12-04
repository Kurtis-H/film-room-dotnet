using FilmRoom.Api;

namespace FilmRoom.VideoTests;

[Collection(ReelCollection.Name)]
public class ReelTests(ReelFixture video)
{
    private static long FrameAt(int ms) => FilmRules.FrameAt(ms, TestVideo.FpsNumerator, TestVideo.FpsDenominator);

    [Fact]
    public void The_test_video_says_which_frame_is_showing()
    {
        // The probe is only worth trusting if it reads the source perfectly.
        video.GameFrames.Count.ShouldBe(TestVideo.FrameCount);
        var wrong = Enumerable.Range(0, video.GameFrames.Count).Where(i => video.GameFrames[i].Number != i).Take(5).ToArray();
        wrong.ShouldBeEmpty($"these frames don't read as their own number: {string.Join(", ", wrong)}");
    }

    [Fact]
    public void A_reel_has_exactly_its_clips_frames_in_order()
    {
        // The frames the API reports for each clip: from its start frame up to, not including, its end frame.
        var expected = ReelFixture.Clips
            .SelectMany(c => Enumerable.Range((int)FrameAt(c.StartMs), (int)(FrameAt(c.EndMs) - FrameAt(c.StartMs))))
            .Select(n => (int?)n)
            .ToArray();

        video.ReelFrames.Select(f => f.Number).ToArray().ShouldBe(expected);
    }

    [Fact]
    public void Joins_have_no_black_frames()
    {
        var black = video.ReelFrames.Select((shown, i) => (shown, i)).Where(f => f.shown.IsBlack).Select(f => f.i).ToArray();
        black.ShouldBeEmpty($"black frames at reel positions {string.Join(", ", black)}");
    }

    [Fact]
    public void Every_beep_plays_on_its_own_frame()
    {
        // In the source, a beep starts exactly as each 30th frame does. In the reel it must
        // too: when that frame shows, wherever the cut moved it to. Half a frame is the
        // most it can be off and still be heard on the right frame.
        var halfFrame = TestVideo.StartOf(1) / 2;
        var due = video.ReelFrames
            .Select((shown, position) => (shown.Number, position))
            .Where(f => f.Number is { } n && n % TestVideo.BeepEvery == 0)
            .Select(f => (f.Number, At: TestVideo.StartOf(f.position)))
            .ToArray();

        due.ShouldNotBeEmpty("every clip in the reel holds a beep");
        video.ReelBeeps.Count.ShouldBe(due.Length);
        foreach (var (number, at) in due)
        {
            var nearest = video.ReelBeeps.MinBy(b => Math.Abs(b - at));
            Math.Abs(nearest - at).ShouldBeLessThan(halfFrame,
                $"the beep for frame {number} is {(nearest - at) * 1000:F1} ms off its frame");
        }
    }
}
