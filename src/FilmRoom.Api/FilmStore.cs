using System.Security.Cryptography;
using System.Text;
using Dapper;
using Npgsql;

namespace FilmRoom.Api;

/// <summary>
/// The database, in plain SQL through Dapper. Every query that reads a team's
/// film filters on the caller's team, so another team's ids find nothing (404),
/// the same answer as an id that doesn't exist.
/// </summary>
public sealed class FilmStore(NpgsqlDataSource db)
{
    // No CHECK constraints on clip times: the service is the only guard, as with
    // a real validation bug that reaches production.
    private const string Schema = """
        CREATE TABLE IF NOT EXISTS teams (
            id serial PRIMARY KEY,
            name text NOT NULL);
        CREATE TABLE IF NOT EXISTS members (
            id serial PRIMARY KEY,
            team_id int NOT NULL REFERENCES teams (id),
            name text NOT NULL,
            role text NOT NULL CHECK (role IN ('coach', 'athlete')),
            key_hash char(64) NOT NULL UNIQUE);
        CREATE TABLE IF NOT EXISTS games (
            id serial PRIMARY KEY,
            team_id int NOT NULL REFERENCES teams (id),
            opponent text NOT NULL,
            played_on date NOT NULL,
            duration_ms int NOT NULL,
            fps_num int NOT NULL,
            fps_den int NOT NULL);
        ALTER TABLE games ADD COLUMN IF NOT EXISTS video_url text;
        CREATE TABLE IF NOT EXISTS clips (
            id serial PRIMARY KEY,
            game_id int NOT NULL REFERENCES games (id),
            title text NOT NULL,
            start_ms int NOT NULL,
            end_ms int NOT NULL,
            created_by int NOT NULL REFERENCES members (id));
        CREATE TABLE IF NOT EXISTS clip_tags (
            clip_id int NOT NULL REFERENCES clips (id) ON DELETE CASCADE,
            tag text NOT NULL,
            PRIMARY KEY (clip_id, tag));
        CREATE TABLE IF NOT EXISTS playlists (
            id serial PRIMARY KEY,
            team_id int NOT NULL REFERENCES teams (id),
            name text NOT NULL);
        CREATE TABLE IF NOT EXISTS playlist_items (
            playlist_id int NOT NULL REFERENCES playlists (id) ON DELETE CASCADE,
            position int NOT NULL,
            clip_id int NOT NULL REFERENCES clips (id),
            PRIMARY KEY (playlist_id, position));
        """;

    // A clip with its game's frame rate and its tags, in one row.
    private const string ClipColumns = """
        c.id AS "Id", c.game_id AS "GameId", c.title AS "Title", c.start_ms AS "StartMs", c.end_ms AS "EndMs",
        g.fps_num AS "FpsNum", g.fps_den AS "FpsDen",
        COALESCE(array_agg(t.tag ORDER BY t.tag) FILTER (WHERE t.tag IS NOT NULL), '{}') AS "Tags"
        """;

    // Settable properties, not a positional record: Dapper matches a constructor
    // only when every column's reported type is exact, and Npgsql may report an
    // array column as Array rather than string[].
    internal sealed class ClipRow
    {
        public int Id { get; init; }
        public int GameId { get; init; }
        public string Title { get; init; } = "";
        public int StartMs { get; init; }
        public int EndMs { get; init; }
        public int FpsNum { get; init; }
        public int FpsDen { get; init; }
        public string[] Tags { get; init; } = [];
    }

    public async Task EnsureSchemaAsync()
    {
        await using var conn = await db.OpenConnectionAsync();
        await conn.ExecuteAsync(Schema);
    }

    public static string HashKey(string key) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(key)));

    public async Task<Caller?> FindCallerAsync(string apiKey)
    {
        await using var conn = await db.OpenConnectionAsync();
        return await conn.QuerySingleOrDefaultAsync<Caller>(
            """SELECT id AS "MemberId", team_id AS "TeamId", role AS "Role" FROM members WHERE key_hash = @Hash""",
            new { Hash = HashKey(apiKey) });
    }

    public async Task<TeamOut> CreateTeamAsync(string name)
    {
        await using var conn = await db.OpenConnectionAsync();
        return await conn.QuerySingleAsync<TeamOut>(
            """INSERT INTO teams (name) VALUES (@Name) RETURNING id AS "Id", name AS "Name" """, new { Name = name });
    }

    /// <summary>Adds a member and returns their new API key; only its hash is stored.</summary>
    public Task<MemberOut?> AddMemberAsync(int teamId, string name, string role) =>
        AddMemberWithKeyAsync(teamId, name, role, Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(24)));

    /// <summary>A member with a key chosen by the caller: for contract tests, whose requests carry a fixed key.</summary>
    public async Task<MemberOut?> AddMemberWithKeyAsync(int teamId, string name, string role, string key)
    {
        await using var conn = await db.OpenConnectionAsync();
        var teamExists = await conn.ExecuteScalarAsync<bool>("SELECT EXISTS (SELECT 1 FROM teams WHERE id = @TeamId)", new { TeamId = teamId });
        if (!teamExists)
        {
            return null;
        }
        var id = await conn.ExecuteScalarAsync<int>(
            "INSERT INTO members (team_id, name, role, key_hash) VALUES (@TeamId, @Name, @Role, @Hash) RETURNING id",
            new { TeamId = teamId, Name = name, Role = role, Hash = HashKey(key) });
        return new MemberOut(id, teamId, name, role, key);
    }

    private const string GameColumns = """
        id AS "Id", opponent AS "Opponent", played_on::text AS "PlayedOn", duration_ms AS "DurationMs",
        fps_num AS "FpsNumerator", fps_den AS "FpsDenominator", video_url AS "VideoUrl"
        """;

    public async Task<GameOut> CreateGameAsync(int teamId, string opponent, DateOnly playedOn, int durationMs, int fpsNum, int fpsDen, string? videoUrl)
    {
        await using var conn = await db.OpenConnectionAsync();
        return await conn.QuerySingleAsync<GameOut>(
            $"""
            INSERT INTO games (team_id, opponent, played_on, duration_ms, fps_num, fps_den, video_url)
            VALUES (@TeamId, @Opponent, CAST(@PlayedOn AS date), @DurationMs, @FpsNum, @FpsDen, @VideoUrl)
            RETURNING {GameColumns}
            """,
            new { TeamId = teamId, Opponent = opponent, PlayedOn = playedOn.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture), DurationMs = durationMs, FpsNum = fpsNum, FpsDen = fpsDen, VideoUrl = videoUrl });
    }

    public async Task<IReadOnlyList<GameOut>> ListGamesAsync(int teamId)
    {
        await using var conn = await db.OpenConnectionAsync();
        var games = await conn.QueryAsync<GameOut>(
            $"SELECT {GameColumns} FROM games WHERE team_id = @TeamId ORDER BY played_on DESC, id DESC", new { TeamId = teamId });
        return games.ToList();
    }

    public async Task<GameOut?> FindGameAsync(int teamId, int gameId)
    {
        await using var conn = await db.OpenConnectionAsync();
        return await conn.QuerySingleOrDefaultAsync<GameOut>(
            $"SELECT {GameColumns} FROM games WHERE id = @Id AND team_id = @TeamId", new { Id = gameId, TeamId = teamId });
    }

    public async Task<int> CreateClipAsync(int gameId, string title, int startMs, int endMs, int memberId, IReadOnlyList<string> tags)
    {
        await using var conn = await db.OpenConnectionAsync();
        await using var tx = await conn.BeginTransactionAsync();
        var id = await conn.ExecuteScalarAsync<int>(
            "INSERT INTO clips (game_id, title, start_ms, end_ms, created_by) VALUES (@GameId, @Title, @StartMs, @EndMs, @MemberId) RETURNING id",
            new { GameId = gameId, Title = title, StartMs = startMs, EndMs = endMs, MemberId = memberId }, tx);
        await InsertTagsAsync(conn, tx, id, tags);
        await tx.CommitAsync();
        return id;
    }

    public async Task<IReadOnlyList<ClipOut>> ListClipsAsync(int teamId, int gameId, string? tag, Bugs bugs)
    {
        await using var conn = await db.OpenConnectionAsync();
        var rows = await conn.QueryAsync<ClipRow>(
            $"""
            SELECT {ClipColumns}
            FROM clips c JOIN games g ON g.id = c.game_id LEFT JOIN clip_tags t ON t.clip_id = c.id
            WHERE c.game_id = @GameId AND g.team_id = @TeamId
              AND (CAST(@Tag AS text) IS NULL OR EXISTS (SELECT 1 FROM clip_tags x WHERE x.clip_id = c.id AND x.tag = @Tag))
            GROUP BY c.id, g.fps_num, g.fps_den
            ORDER BY c.start_ms, c.id
            """,
            new { GameId = gameId, TeamId = teamId, Tag = tag });
        return rows.Select(r => ToOut(r, bugs)).ToList();
    }

    /// <summary>A clip the caller's team owns; with the cross-team-film bug, any team's.</summary>
    public async Task<ClipOut?> FindClipAsync(int teamId, int clipId, Bugs bugs)
    {
        await using var conn = await db.OpenConnectionAsync();
        var row = await conn.QuerySingleOrDefaultAsync<ClipRow>(
            $"""
            SELECT {ClipColumns}
            FROM clips c JOIN games g ON g.id = c.game_id LEFT JOIN clip_tags t ON t.clip_id = c.id
            WHERE c.id = @Id AND (g.team_id = @TeamId OR @AnyTeam)
            GROUP BY c.id, g.fps_num, g.fps_den
            """,
            new { Id = clipId, TeamId = teamId, AnyTeam = bugs.Has(Bug.CrossTeamFilm) });
        return row is null ? null : ToOut(row, bugs);
    }

    public async Task AddTagsAsync(int clipId, IReadOnlyList<string> tags)
    {
        await using var conn = await db.OpenConnectionAsync();
        await using var tx = await conn.BeginTransactionAsync();
        await InsertTagsAsync(conn, tx, clipId, tags);
        await tx.CommitAsync();
    }

    private static async Task InsertTagsAsync(NpgsqlConnection conn, NpgsqlTransaction tx, int clipId, IReadOnlyList<string> tags)
    {
        foreach (var tag in tags)
        {
            await conn.ExecuteAsync(
                "INSERT INTO clip_tags (clip_id, tag) VALUES (@ClipId, @Tag) ON CONFLICT DO NOTHING",
                new { ClipId = clipId, Tag = tag }, tx);
        }
    }

    /// <summary>The team's clips among these ids; any other id is missing from the result.</summary>
    public async Task<IReadOnlyList<ClipOut>> FindClipsAsync(int teamId, IReadOnlyList<int> clipIds, Bugs bugs)
    {
        await using var conn = await db.OpenConnectionAsync();
        var rows = await conn.QueryAsync<ClipRow>(
            $"""
            SELECT {ClipColumns}
            FROM clips c JOIN games g ON g.id = c.game_id LEFT JOIN clip_tags t ON t.clip_id = c.id
            WHERE c.id = ANY(@Ids) AND g.team_id = @TeamId
            GROUP BY c.id, g.fps_num, g.fps_den
            """,
            new { Ids = clipIds.Distinct().ToArray(), TeamId = teamId });
        return rows.Select(r => ToOut(r, bugs)).ToList();
    }

    public async Task<int> CreatePlaylistAsync(int teamId, string name, IReadOnlyList<int> clipIds)
    {
        await using var conn = await db.OpenConnectionAsync();
        await using var tx = await conn.BeginTransactionAsync();
        var id = await conn.ExecuteScalarAsync<int>(
            "INSERT INTO playlists (team_id, name) VALUES (@TeamId, @Name) RETURNING id", new { TeamId = teamId, Name = name }, tx);
        for (var i = 0; i < clipIds.Count; i++)
        {
            await conn.ExecuteAsync(
                "INSERT INTO playlist_items (playlist_id, position, clip_id) VALUES (@Id, @Position, @ClipId)",
                new { Id = id, Position = i, ClipId = clipIds[i] }, tx);
        }
        await tx.CommitAsync();
        return id;
    }

    public async Task<PlaylistOut?> FindPlaylistAsync(int teamId, int playlistId, Bugs bugs)
    {
        await using var conn = await db.OpenConnectionAsync();
        var name = await conn.ExecuteScalarAsync<string?>(
            "SELECT name FROM playlists WHERE id = @Id AND team_id = @TeamId", new { Id = playlistId, TeamId = teamId });
        if (name is null)
        {
            return null;
        }
        var order = (await conn.QueryAsync<int>(
            "SELECT clip_id FROM playlist_items WHERE playlist_id = @Id ORDER BY position", new { Id = playlistId })).ToList();
        var clips = (await FindClipsAsync(teamId, order, bugs)).ToDictionary(c => c.Id);
        var inOrder = order.Select(id => clips[id]).ToList();
        return new PlaylistOut(playlistId, name, inOrder, FilmRules.TotalMs(inOrder.Select(c => (c.StartMs, c.EndMs))));
    }

    private static ClipOut ToOut(ClipRow r, Bugs bugs) => new(
        r.Id, r.GameId, r.Title, r.StartMs, r.EndMs,
        FilmRules.FrameAt(r.StartMs, r.FpsNum, r.FpsDen),
        FilmRules.FrameAt(r.EndMs, r.FpsNum, r.FpsDen),
        FilmRules.FrameCount(r.StartMs, r.EndMs, r.FpsNum, r.FpsDen, bugs),
        r.Tags);
}
