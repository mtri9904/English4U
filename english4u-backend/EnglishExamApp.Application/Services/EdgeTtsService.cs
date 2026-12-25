using System.Diagnostics;
using EnglishExamApp.Application.Interfaces;
using Microsoft.Extensions.Logging;

namespace EnglishExamApp.Application.Services;

public class EdgeTtsService(ILogger<EdgeTtsService> logger) : ITtsService
{
    public static void ClearLegacyCache(ILogger logger)
    {
        var directory = Path.Combine(AppContext.BaseDirectory, "AudioCache");
        if (!Directory.Exists(directory)) return;
        try
        {
            foreach (var path in Directory.EnumerateFiles(directory, "*.mp3"))
            {
                if (System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(path),
                    @"^([a-f0-9]{64}|[a-f0-9]{32}\.tmp)\.mp3$"))
                    File.Delete(path);
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.LogWarning(ex, "Unable to clear legacy dictation audio");
        }
    }

    public async Task<byte[]?> SynthesizeSpeechAsync(
        string text, string voice = "en-US-JennyNeural", CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;
        var (binary, prefix) = ResolveBinary();
        var start = new ProcessStartInfo(binary)
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            CreateNoWindow = true
        };
        if (prefix.Length > 0)
        {
            start.ArgumentList.Add("-m");
            start.ArgumentList.Add("edge_tts");
        }
        start.ArgumentList.Add("--text=" + text[..Math.Min(text.Length, 1000)]);
        start.ArgumentList.Add("--voice=" + voice);
        start.ArgumentList.Add("--write-media=-");

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(25));
        using var process = new Process { StartInfo = start };
        try
        {
            timeout.Token.ThrowIfCancellationRequested();
            process.Start();
            using var registration = timeout.Token.Register(() =>
            {
                try { if (!process.HasExited) process.Kill(entireProcessTree: true); }
                catch (Exception ex) { logger.LogWarning(ex, "Unable to stop dictation TTS"); }
            });
            using var audio = new MemoryStream();
            await Task.WhenAll(
                process.StandardOutput.BaseStream.CopyToAsync(audio, timeout.Token),
                process.StandardError.BaseStream.CopyToAsync(Stream.Null, timeout.Token),
                process.WaitForExitAsync(timeout.Token));
            if (process.ExitCode == 0 && audio.Length > 0) return audio.ToArray();
            logger.LogWarning("Dictation TTS failed with exit code {Code}", process.ExitCode);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { throw; }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Dictation TTS unavailable");
        }
        return null;
    }

    private static (string fileName, string argsPrefix) ResolveBinary()
    {
        var localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        var possibleEdgeTts = new[]
        {
            Path.Combine(localAppData, @"Programs\Python\Python311\Scripts\edge-tts.exe"),
            Path.Combine(localAppData, @"Programs\Python\Python312\Scripts\edge-tts.exe"),
            Path.Combine(localAppData, @"Programs\Python\Python310\Scripts\edge-tts.exe"),
            "edge-tts",
        };

        foreach (var path in possibleEdgeTts)
        {
            if (File.Exists(path))
            {
                return (path, string.Empty);
            }
        }

        var possiblePython = new[]
        {
            Path.Combine(localAppData, @"Programs\Python\Python311\python.exe"),
            Path.Combine(localAppData, @"Programs\Python\Python312\python.exe"),
            Path.Combine(localAppData, @"Programs\Python\Python310\python.exe"),
            "python",
        };

        foreach (var path in possiblePython)
        {
            if (File.Exists(path))
            {
                return (path, "-m edge_tts");
            }
        }

        return ("edge-tts", string.Empty);
    }
}

