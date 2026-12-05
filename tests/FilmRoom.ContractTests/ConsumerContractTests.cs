using PactNet;
using PactNet.Infrastructure.Outputters;
using PactNet.Verifier;

namespace FilmRoom.ContractTests;

/// <summary>
/// Replays each consumer's recorded expectations against the running service.
/// The contract in pacts/ is written by the consumer's own tests (booking-rn's
/// Pact tests, from its real API client), so a change here that breaks a field
/// the app reads fails this build, before the app ever sees it.
/// </summary>
public class ConsumerContractTests
{
    private static readonly string BaseUrl = Environment.GetEnvironmentVariable("FILMROOM_BASE_URL") ?? "http://localhost:5080";

    private static string RepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Join(dir.FullName, "FilmRoom.slnx")))
        {
            dir = dir.Parent;
        }
        return dir?.FullName ?? throw new InvalidOperationException("Couldn't find the repository root (FilmRoom.slnx).");
    }

    [Fact]
    public void The_service_honors_booking_rns_contract()
    {
        var pact = new FileInfo(Path.Join(RepoRoot(), "pacts", "booking-rn-film-room-dotnet.json"));
        Assert.True(pact.Exists, $"No contract at {pact.FullName}");

        using var verifier = new PactVerifier("film-room-dotnet", new PactVerifierConfig
        {
            Outputters = [new XunitOutput()],
            LogLevel = PactLogLevel.Information,
        });

        verifier
            .WithHttpEndpoint(new Uri(BaseUrl))
            .WithFileSource(pact)
            .WithProviderStateUrl(new Uri(new Uri(BaseUrl), "/pact/provider-states"))
            .Verify();
    }

    /// <summary>The verifier's report, in the test output.</summary>
    private sealed class XunitOutput : IOutput
    {
        public void WriteLine(string line) => TestContext.Current.TestOutputHelper?.WriteLine(line);
    }
}
