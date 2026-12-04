namespace FilmRoom.E2ETests;

/// <summary>
/// A fresh browser context per test, traced. A failing test leaves its trace in
/// traces/, which `playwright show-trace` (or trace.playwright.dev) opens.
/// </summary>
[Collection(FilmRoomServerCollection.Name)]
public abstract class PageTest(FilmRoomServer server) : IAsyncLifetime
{
    protected FilmRoomServer Server { get; } = server;
    protected IPage Page { get; private set; } = null!;
    private IBrowserContext context = null!;

    public async ValueTask InitializeAsync()
    {
        context = await Server.Browser.NewContextAsync(new() { BaseURL = FilmRoomServer.BaseUrl });
        context.SetDefaultTimeout(10_000);
        await context.Tracing.StartAsync(new() { Screenshots = true, Snapshots = true, Sources = true });
        Page = await context.NewPageAsync();
    }

    public async ValueTask DisposeAsync()
    {
        var state = TestContext.Current.TestState;
        if (state?.Result == TestResult.Failed)
        {
            var name = TestContext.Current.Test?.TestDisplayName ?? "test";
            var file = string.Concat(name.Select(c => char.IsLetterOrDigit(c) ? c : '_'));
            await context.Tracing.StopAsync(new() { Path = Path.Combine("traces", $"{file}.zip") });
        }
        else
        {
            await context.Tracing.StopAsync();
        }
        await context.DisposeAsync();
        GC.SuppressFinalize(this);
    }

    protected async Task SignInAsync(string apiKey)
    {
        await Page.GotoAsync("/");
        await Page.GetByLabel("API key").FillAsync(apiKey);
        await Page.GetByRole(AriaRole.Button, new() { Name = "Sign in" }).ClickAsync();
    }
}
