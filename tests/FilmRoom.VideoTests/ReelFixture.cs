using FilmRoom.Api;
using FilmRoom.Api.Reels;

namespace FilmRoom.VideoTests;

/// <summary>The test game video, and a three-clip reel cut from it, made once per run.</summary>
public sealed class ReelFixture : IAsyncLifetime
{
    /// <summary>Clips out of order, of different lengths, each holding a beep.</summary>
    public static readonly IReadOnlyList<ReelClip> Clips =
    [
        new(1_000, 2_000),      // frames 29 to 58
        new(60_000, 63_000),    // frames 1798 to 1887, far from 0, where 29.97 vs 30 shows
        new(10_000, 10_500),    // frames 299 to 313
    ];

    private readonly string dir = Directory.CreateTempSubdirectory("film-room-video-").FullName;

    public string Game => Path.Combine(dir, "game.mp4");
    public string Reel => Path.Combine(dir, "reel.mp4");
    public IReadOnlyList<Shown> GameFrames { get; private set; } = [];
    public IReadOnlyList<Shown> ReelFrames { get; private set; } = [];
    public IReadOnlyList<double> ReelBeeps { get; private set; } = [];

    public async ValueTask InitializeAsync()
    {
        await TestVideo.CreateAsync(Game);
        await Ffmpeg.RunAsync(ReelPlan.FfmpegArguments(
            Game, Reel, TestVideo.FpsNumerator, TestVideo.FpsDenominator, Clips, Bugs.FromEnvironment()));
        GameFrames = await VideoProbe.FramesAsync(Game);
        ReelFrames = await VideoProbe.FramesAsync(Reel);
        ReelBeeps = await VideoProbe.BeepsAsync(Reel);
    }

    public ValueTask DisposeAsync()
    {
        Directory.Delete(dir, recursive: true);
        return ValueTask.CompletedTask;
    }
}

[CollectionDefinition(Name)]
public sealed class ReelCollection : ICollectionFixture<ReelFixture>
{
    public const string Name = "reel";
}
