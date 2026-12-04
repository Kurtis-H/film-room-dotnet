namespace FilmRoom.VideoTests;

/// <summary>
/// A synthetic game video that says which frame is showing, and where its sound is.
///
/// Every frame carries its own number as 16 black or white blocks across the top,
/// over a stripe (white left, black right) that any real picture has and a black
/// frame doesn't. The audio is silent but for a 10 ms beep at the exact instant
/// every 30th frame starts. So a cut can be checked frame by frame, and its sound
/// against the picture, by reading pixels and samples: no OCR, no guessing.
/// </summary>
public static class TestVideo
{
    public const int Width = 320;
    public const int Height = 180;
    public const int FpsNumerator = 30_000;
    public const int FpsDenominator = 1_001;
    public const int Seconds = 70;
    public const int FrameCount = Seconds * FpsNumerator / FpsDenominator;
    public const int BeepEvery = 30;
    public const int SampleRate = 48_000;

    public static byte[] Frame(int number)
    {
        var pixels = new byte[Width * Height];
        Array.Fill(pixels, (byte)128);
        for (var bit = 0; bit < 16; bit++)
        {
            var value = (byte)(((number >> bit) & 1) == 1 ? 255 : 0);
            for (var y = 0; y < 60; y++)
            {
                Array.Fill(pixels, value, (y * Width) + (bit * 20), 20);
            }
        }
        for (var y = 60; y < 80; y++)
        {
            Array.Fill(pixels, (byte)255, y * Width, Width / 2);
            Array.Fill(pixels, (byte)0, (y * Width) + (Width / 2), Width / 2);
        }
        // A bar that moves one pixel a frame, so the encoder sees real motion.
        var x = number % (Width - 4);
        for (var y = 100; y < Height; y++)
        {
            Array.Fill(pixels, (byte)255, (y * Width) + x, 4);
        }
        return pixels;
    }

    /// <summary>When frame n starts, in seconds: n * 1001 / 30000, exactly.</summary>
    public static double StartOf(int frame) => frame * (double)FpsDenominator / FpsNumerator;

    public static async Task CreateAsync(string path)
    {
        var wav = Path.ChangeExtension(path, ".wav");
        await File.WriteAllBytesAsync(wav, Beeps());
        await Ffmpeg.RunAsync(
            [
                "-y", "-v", "error",
                "-f", "rawvideo", "-pix_fmt", "gray", "-s", $"{Width}x{Height}", "-framerate", $"{FpsNumerator}/{FpsDenominator}", "-i", "pipe:0",
                "-i", wav,
                // A keyframe every 60 frames, so a cut that snaps to keyframes would show.
                "-c:v", "libx264", "-crf", "18", "-g", "60", "-preset", "veryfast", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "128k", "-shortest", path,
            ],
            async input =>
            {
                for (var n = 0; n < FrameCount; n++)
                {
                    await input.WriteAsync(Frame(n));
                }
            });
    }

    /// <summary>A mono 16-bit WAV: silence, and a 1 kHz beep as each 30th frame starts.</summary>
    private static byte[] Beeps()
    {
        var samples = new short[SampleRate * Seconds];
        for (var n = 0; n < FrameCount; n += BeepEvery)
        {
            var first = (int)Math.Round(StartOf(n) * SampleRate);
            for (var k = 0; k < SampleRate / 100 && first + k < samples.Length; k++)
            {
                samples[first + k] = (short)(16_000 * Math.Sin(2 * Math.PI * 1_000 * k / SampleRate));
            }
        }

        using var wav = new MemoryStream();
        using var w = new BinaryWriter(wav);
        var dataBytes = samples.Length * 2;
        w.Write("RIFF"u8);
        w.Write(36 + dataBytes);
        w.Write("WAVEfmt "u8);
        w.Write(16);
        w.Write((short)1);          // PCM
        w.Write((short)1);          // mono
        w.Write(SampleRate);
        w.Write(SampleRate * 2);    // bytes a second
        w.Write((short)2);          // bytes a sample
        w.Write((short)16);         // bits a sample
        w.Write("data"u8);
        w.Write(dataBytes);
        foreach (var sample in samples)
        {
            w.Write(sample);
        }
        w.Flush();
        return wav.ToArray();
    }
}
