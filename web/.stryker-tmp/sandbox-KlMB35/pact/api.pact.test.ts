// @ts-nocheck
// Consumer contract for the film-room web client, recorded from its real API client
// (src/lib/api.ts). Running it writes pacts/film-room-web-film-room-dotnet.json at the
// repository root; the .NET build replays that file against the running service, so a
// change to the API that breaks a field this client reads fails there first.
//
//   npm run pact
import path from "node:path";
import { MatchersV3, PactV4 } from "@pact-foundation/pact";
import { describe, expect, it } from "vitest";
import { ApiError, createApi } from "../src/lib/api";

const { integer, eachLike, string, regex, fromProviderState } = MatchersV3;

const COACH = "a coach on a team with a game that has a clip";
const KEY = "pact-coach-key";

const pact = new PactV4({
  consumer: "film-room-web",
  provider: "film-room-dotnet",
  dir: path.resolve(__dirname, "../../pacts"),
  logLevel: "warn",
});

const json = { "Content-Type": "application/json", "X-Api-Key": KEY };
const clip = {
  id: integer(1),
  gameId: integer(7),
  title: string("Steal"),
  startMs: integer(1500),
  endMs: integer(4250),
  startFrame: integer(44),
  endFrame: integer(127),
  frameCount: integer(83),
  tags: eachLike("turnover", 0),
};

describe("the web client's contract with the film room API", () => {
  it("reads who the key belongs to", () =>
    pact
      .addInteraction()
      .given(COACH)
      .uponReceiving("a coach asking who this key is")
      .withRequest("GET", "/me", (b) => b.headers(json))
      .willRespondWith(200, (b) =>
        b.jsonBody({ memberId: integer(3), teamId: integer(2), role: regex("coach|athlete", "coach") }),
      )
      .executeTest(async (server) => {
        const me = await createApi(KEY, server.url).me();
        expect(me.role).toBe("coach");
      }));

  it("lists the team's games", () =>
    pact
      .addInteraction()
      .given(COACH)
      .uponReceiving("a coach asking for the team's games")
      .withRequest("GET", "/games", (b) => b.headers(json))
      .willRespondWith(200, (b) =>
        b.jsonBody(
          eachLike({
            id: integer(7),
            opponent: string("Eagles"),
            playedOn: regex("\\d{4}-\\d{2}-\\d{2}", "2026-11-21"),
            durationMs: integer(5_400_000),
            fpsNumerator: integer(30_000),
            fpsDenominator: integer(1_001),
            videoUrl: null,
          }),
        ),
      )
      .executeTest(async (server) => {
        const games = await createApi(KEY, server.url).games();
        expect(games[0].opponent).toBe("Eagles");
      }));

  it("lists a game's clips", () =>
    pact
      .addInteraction()
      .given(COACH)
      .uponReceiving("a coach asking for a game's clips")
      .withRequest("GET", fromProviderState("/games/${gameId}/clips", "/games/7/clips"), (b) => b.headers(json))
      .willRespondWith(200, (b) => b.jsonBody(eachLike(clip)))
      .executeTest(async (server) => {
        const clips = await createApi(KEY, server.url).clips(7);
        expect(clips[0].frameCount).toBe(83);
      }));

  it("makes a clip", () =>
    pact
      .addInteraction()
      .given(COACH)
      .uponReceiving("a coach making a clip")
      .withRequest("POST", fromProviderState("/games/${gameId}/clips", "/games/7/clips"), (b) =>
        b.headers(json).jsonBody({ title: "Fast break", startMs: 10_000, endMs: 14_500, tags: ["transition"] }),
      )
      .willRespondWith(201, (b) => b.jsonBody({ ...clip, title: string("Fast break"), tags: eachLike("transition") }))
      .executeTest(async (server) => {
        const made = await createApi(KEY, server.url).createClip(7, {
          title: "Fast break",
          startMs: 10_000,
          endMs: 14_500,
          tags: ["transition"],
        });
        expect(made.title).toBe("Fast break");
      }));

  it("shows the API's reason when a clip is refused", () =>
    pact
      .addInteraction()
      .given(COACH)
      .uponReceiving("a coach making a clip that ends before it starts")
      .withRequest("POST", fromProviderState("/games/${gameId}/clips", "/games/7/clips"), (b) =>
        b.headers(json).jsonBody({ title: "Backwards", startMs: 5_000, endMs: 1_000, tags: [] }),
      )
      // The client shows "detail" to the coach, so the contract needs it to be a string.
      .willRespondWith(400, (b) =>
        b
          .jsonBody({ status: integer(400), detail: string("A clip must end after it starts.") })
          // Problem details (RFC 9457); the client only needs JSON of some kind.
          .headers({ "Content-Type": regex("application/(problem\\+)?json.*", "application/problem+json") }),
      )
      .executeTest(async (server) => {
        const refused = createApi(KEY, server.url).createClip(7, { title: "Backwards", startMs: 5_000, endMs: 1_000, tags: [] });
        await expect(refused).rejects.toMatchObject({ status: 400, message: "A clip must end after it starts." });
      }));

  it("makes a playlist from the team's clips", () =>
    pact
      .addInteraction()
      .given(COACH)
      .uponReceiving("a coach making a playlist")
      .withRequest("POST", "/playlists", (b) =>
        b.headers(json).jsonBody({ name: "Defense", clipIds: [fromProviderState("${clipId}", 1)] }),
      )
      .willRespondWith(201, (b) =>
        b.jsonBody({ id: integer(4), name: string("Defense"), clips: eachLike(clip), totalMs: integer(2750) }),
      )
      .executeTest(async (server) => {
        const list = await createApi(KEY, server.url).createPlaylist("Defense", [1]);
        expect(list.clips).toHaveLength(1);
        expect(list.totalMs).toBe(2750);
      }));

  it("explains a key the API doesn't know", () =>
    pact
      .addInteraction()
      .uponReceiving("the web client sending a key the API doesn't know")
      .withRequest("GET", "/me", (b) => b.headers({ ...json, "X-Api-Key": "not-a-real-key" }))
      .willRespondWith(401)
      .executeTest(async (server) => {
        const refused = createApi("not-a-real-key", server.url).me();
        await expect(refused).rejects.toBeInstanceOf(ApiError);
        await expect(refused).rejects.toMatchObject({ status: 401, message: "That API key isn't recognised." });
      }));
});

