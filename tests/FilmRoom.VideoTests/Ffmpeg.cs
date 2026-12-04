using System.Diagnostics;

namespace FilmRoom.VideoTests;

/// <summary>Runs ffmpeg with an argument list (never a shell string).</summary>
public static class Ffmpeg
{
    public static async Task<byte[]> RunAsync(IEnumerable<string> arguments, Func<Stream, Task>? writeInput = null)
    {
        var start = new ProcessStartInfo("ffmpeg")
        {
            RedirectStandardInput = writeInput is not null,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        foreach (var argument in arguments)
        {
            start.ArgumentList.Add(argument);
        }

        using var process = Process.Start(start) ?? throw new InvalidOperationException("Couldn't start ffmpeg. Is it on the PATH?");
        using var output = new MemoryStream();
        var reading = process.StandardOutput.BaseStream.CopyToAsync(output);
        var errors = process.StandardError.ReadToEndAsync();
        if (writeInput is not null)
        {
            await writeInput(process.StandardInput.BaseStream);
            process.StandardInput.Close();
        }
        await reading;
        await process.WaitForExitAsync();
        if (process.ExitCode != 0)
        {
            throw new InvalidOperationException($"ffmpeg failed ({process.ExitCode}): {await errors}");
        }
        return output.ToArray();
    }
}
