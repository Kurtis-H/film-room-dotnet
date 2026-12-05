namespace FilmRoom.Api;

// Requests. Fields are nullable so a missing one gets a clear 400 from the
// handler rather than a default value.
public sealed record CreateTeamRequest(string? Name);
public sealed record AddMemberRequest(string? Name, string? Role);
public sealed record CreateGameRequest(string? Opponent, string? PlayedOn, int? DurationMs, int? FpsNumerator, int? FpsDenominator, string? VideoUrl = null);
public sealed record CreateClipRequest(string? Title, int? StartMs, int? EndMs, string[]? Tags);
public sealed record AddTagsRequest(string[]? Tags);
public sealed record CreatePlaylistRequest(string? Name, int[]? ClipIds);

// Responses.
public sealed record TeamOut(int Id, string Name);
public sealed record MemberOut(int Id, int TeamId, string Name, string Role, string ApiKey);
public sealed record GameOut(int Id, string Opponent, string PlayedOn, int DurationMs, int FpsNumerator, int FpsDenominator, string? VideoUrl);
public sealed record ClipOut(
    int Id, int GameId, string Title, int StartMs, int EndMs,
    long StartFrame, long EndFrame, long FrameCount, IReadOnlyList<string> Tags);
public sealed record PlaylistOut(int Id, string Name, IReadOnlyList<ClipOut> Clips, int TotalMs);

/// <summary>Who is calling: a team member, found by their API key.</summary>
public sealed record Caller(int MemberId, int TeamId, string Role)
{
    public bool IsCoach => Role == "coach";
}
