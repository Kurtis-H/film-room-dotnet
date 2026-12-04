namespace FilmRoom.VideoTests;

/// <summary>What a frame shows: its number if it carries one, and how dark it is.</summary>
public readonly record struct Shown(int? Number, double Brightness)
{
    public bool IsBlack => Brightness < 24;
}

/// <summary>Reads back what a video really contains, frame by frame and sample by sample.</summary>
public static class VideoProbe
{
    private const int W = TestVideo.Width;
    private const int H = TestVideo.Height;

    public static async Task<IReadOnlyList<Shown>> FramesAsync(string path)
    {
        var raw = await Ffmpeg.RunAsync(["-v", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "gray", "-s", $"{W}x{H}", "-fps_mode", "passthrough", "-"]);
        var frames = new List<Shown>(raw.Length / (W * H));
        for (var offset = 0; offset + (W * H) <= raw.Length; offset += W * H)
        {
            frames.Add(Read(raw.AsSpan(offset, W * H)));
        }
        return frames;
    }

    private static Shown Read(ReadOnlySpan<byte> frame)
    {
        double Mean(ReadOnlySpan<byte> f, int x0, int x1, int y0, int y1)
        {
            long sum = 0;
            for (var y = y0; y < y1; y++)
            {
                for (var x = x0; x < x1; x++)
                {
                    sum += f[(y * W) + x];
                }
            }
            return sum / (double)((x1 - x0) * (y1 - y0));
        }

        var brightness = Mean(frame, 0, W, 0, H);
        // No stripe, no number: a black frame, a blank one, or someone else's picture.
        if (Mean(frame, 20, 140, 64, 76) < 192 || Mean(frame, 180, 300, 64, 76) > 64)
        {
            return new Shown(null, brightness);
        }
        var number = 0;
        for (var bit = 0; bit < 16; bit++)
        {
            if (Mean(frame, (bit * 20) + 4, (bit * 20) + 16, 10, 50) > 128)
            {
                number |= 1 << bit;
            }
        }
        return new Shown(number, brightness);
    }

    /// <summary>When each beep starts, in seconds from the start of the video.</summary>
    public static async Task<IReadOnlyList<double>> BeepsAsync(string path)
    {
        var raw = await Ffmpeg.RunAsync(["-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", TestVideo.SampleRate.ToString(System.Globalization.CultureInfo.InvariantCulture), "-"]);
        var beeps = new List<double>();
        var quiet = int.MaxValue;
        for (var i = 0; i + 1 < raw.Length; i += 2)
        {
            var sample = (short)(raw[i] | (raw[i + 1] << 8));
            if (Math.Abs((int)sample) > 8_000)
            {
                // A beep starts after at least 20 ms of quiet.
                if (quiet >= TestVideo.SampleRate / 50)
                {
                    beeps.Add(i / 2 / (double)TestVideo.SampleRate);
                }
                quiet = 0;
            }
            else if (quiet < int.MaxValue)
            {
                quiet++;
            }
        }
        return beeps;
    }
}
