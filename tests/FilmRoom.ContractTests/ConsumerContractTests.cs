using System.Text.Json.Nodes;
using PactNet;
using PactNet.Exceptions;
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

    private static FileInfo Contract(string consumer = "booking-rn") => new(Path.Join(RepoRoot(), "pacts", $"{consumer}-film-room-dotnet.json"));

    [Fact]
    public void The_service_honors_booking_rns_contract()
    {
        var pact = Contract();
        Assert.True(pact.Exists, $"No contract at {pact.FullName}");
        Verify(pact);
    }

    [Fact]
    public void The_service_honors_the_web_clients_contract()
    {
        // Written by web/pact/api.pact.test.ts from the React client's real API calls.
        var pact = Contract("film-room-web");
        Assert.True(pact.Exists, $"No contract at {pact.FullName}");
        Verify(pact);
    }

    [Fact]
    public void A_contract_the_service_doesnt_meet_fails()
    {
        // Proof the verification can fail: the same contract, but the app also reads a
        // "venue" on each game, which the API has never sent.
        var pact = JsonNode.Parse(File.ReadAllText(Contract().FullName))!;
        var games = pact["interactions"]!.AsArray()
            .Single(i => (string?)i!["description"] == "a request for the team's games")!;
        games["response"]!["body"]!["content"]![0]!["venue"] = "Arena";
        var broken = new FileInfo(Path.Join(Path.GetTempPath(), $"broken-contract-{Guid.NewGuid():N}.json"));
        File.WriteAllText(broken.FullName, pact.ToJsonString());

        try
        {
            Assert.Throws<PactVerificationFailedException>(() => Verify(broken));
        }
        finally
        {
            broken.Delete();
        }
    }

    private static void Verify(FileInfo pact)
    {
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
