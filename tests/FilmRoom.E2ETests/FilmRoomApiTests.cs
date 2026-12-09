namespace FilmRoom.E2ETests;

/// <summary>The deployed API over real HTTP, with Playwright's request client.</summary>
[Collection(FilmRoomServerCollection.Name)]
public class FilmRoomApiTests(FilmRoomServer server)
{
    [Fact]
    public async Task The_page_is_served_with_a_strict_content_policy()
    {
        var api = await server.Api();
        var response = await api.GetAsync("/");

        response.Status.ShouldBe(200);
        var headers = response.Headers;
        headers["content-security-policy"].ShouldContain("default-src 'self'");
        headers["content-security-policy"].ShouldContain("frame-ancestors 'none'");
        headers["x-content-type-options"].ShouldBe("nosniff");
    }

    [Theory]
    [InlineData("/")]
    [InlineData("/health")]
    [InlineData("/games")]
    public async Task Other_sites_may_not_embed_what_the_service_serves(string path)
    {
        // Found by ZAP's API scan (Dec 2026): no Cross-Origin-Resource-Policy header was sent.
        var api = await server.Api();
        var response = await api.GetAsync(path);

        response.Headers["cross-origin-resource-policy"].ShouldBe("same-origin");
    }

    [Fact]
    public async Task Errors_are_problem_details()
    {
        var api = await server.Api(new() { ["X-Api-Key"] = "wrong" });
        var response = await api.GetAsync("/games");

        response.Status.ShouldBe(401);
        response.Headers["content-type"].ShouldStartWith("application/problem+json");
        (await response.JsonAsync())!.Value.GetProperty("detail").GetString().ShouldBe("Send a valid API key in X-Api-Key.");
    }

    [Fact]
    public async Task Me_says_who_the_key_belongs_to()
    {
        var team = await server.NewTeamAsync();
        var me = await FilmRoomServer.Json(await team.Athlete.GetAsync("/me"));

        me.GetProperty("teamId").GetInt32().ShouldBe(team.Id);
        me.GetProperty("role").GetString().ShouldBe("athlete");
    }

    [Fact]
    public async Task A_clip_made_over_http_reads_back_the_same()
    {
        var team = await server.NewTeamAsync();
        var clipId = await team.AddClipAsync(await team.AddGameAsync(), "Zone press", 1_000, 2_000, "Press", "press");

        var clip = await FilmRoomServer.Json(await team.Athlete.GetAsync($"/clips/{clipId}"));

        clip.GetProperty("frameCount").GetInt64().ShouldBe(30);
        clip.GetProperty("tags").EnumerateArray().Select(t => t.GetString()).ShouldBe(new[] { "press" });
    }
}
