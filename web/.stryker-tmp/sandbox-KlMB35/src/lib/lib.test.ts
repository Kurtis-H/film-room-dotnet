// @ts-nocheck
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server, problem } from "../test/server";
import { ApiError, createApi } from "./api";
import { clipProblem, MAX_CLIP_MS } from "./rules";
import { formatMs, secondsToMs } from "./time";

describe("formatMs", () => {
  it.each([
    [0, "0:00.000"],
    [754, "0:00.754"],
    [10_500, "0:10.500"],
    [65_250, "1:05.250"],
    [MAX_CLIP_MS, "5:00.000"],
  ])("%i ms is %s", (ms, text) => expect(formatMs(ms)).toBe(text));

  it("shows a dash for nonsense instead of NaN", () => {
    expect(formatMs(-1)).toBe("–");
    expect(formatMs(Number.NaN)).toBe("–");
  });
});

describe("secondsToMs", () => {
  it.each([["12", 12_000], ["12.5", 12_500], [" 0.001 ", 1], ["7.25", 7_250]])("%s -> %i", (t, ms) => expect(secondsToMs(t)).toBe(ms));
  it.each(["", "abc", "-1", "1.2345", "1e3"])("rejects %j", (t) => expect(secondsToMs(t)).toBeNull());
});

describe("clipProblem mirrors the API's rules at each edge", () => {
  const game = 600_000;
  it("accepts a clip ending exactly at the game's end, and one exactly 5 minutes long", () => {
    expect(clipProblem(599_000, 600_000, game)).toBeNull();
    expect(clipProblem(0, MAX_CLIP_MS, game)).toBeNull();
  });
  it.each([
    [-1, 1000, "start before"],
    [5000, 5000, "end after it starts"],
    [5000, 4999, "end after it starts"],
    [0, 600_001, "end after the game"],
    [0, MAX_CLIP_MS + 1, "at most 5 minutes"],
  ])("rejects %i..%i (%s)", (s, e, words) => expect(clipProblem(s, e, game)).toMatch(new RegExp(words.split(" ").pop()!)));
});

describe("createApi", () => {
  it("sends the API key and returns the body", async () => {
    expect(await createApi("coach-key").me()).toEqual({ memberId: 1, teamId: 1, role: "coach" });
  });
  it("turns problem details into an error that carries the API's reason", async () => {
    const err = await createApi("coach-key").clips(999).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 404, message: "No game with that id." });
  });
  it("says plainly when the key is wrong", async () => {
    await expect(createApi("nope").me()).rejects.toThrow("That API key isn't recognised.");
  });
  it("names the status when an error has no detail", async () => {
    server.use(http.get("/api/games", () => new HttpResponse("oops", { status: 502 })));
    await expect(createApi("coach-key").games()).rejects.toThrow("The film room answered 502.");
  });
  it("reports a network failure as one, not as a crash", async () => {
    server.use(http.get("/api/games", () => HttpResponse.error()));
    await expect(createApi("coach-key").games()).rejects.toMatchObject({
      status: 0,
      name: "ApiError",
      message: "Can't reach the film room. Check your connection and try again.",
    });
  });
  // The three below were found by mutation testing (Stryker): each could break unnoticed.
  it("names the status when a JSON error has no detail", async () => {
    server.use(http.get("/api/games", () => HttpResponse.json({ title: "Bad Gateway" }, { status: 502 })));
    await expect(createApi("coach-key").games()).rejects.toThrow("The film room answered 502.");
  });
  it("accepts a success with no body and no content type", async () => {
    server.use(http.get("/api/me", () => new HttpResponse(null, { status: 204 })));
    await expect(createApi("coach-key").me()).resolves.toBeNull();
  });
  it("sends JSON as JSON, which the API needs to read a body", async () => {
    let type: string | null = "";
    server.use(http.post("/api/playlists", ({ request }) => { type = request.headers.get("content-type"); return HttpResponse.json({ id: 1, name: "x", clips: [], totalMs: 0 }, { status: 201 }); }));
    await createApi("coach-key").createPlaylist("x", []);
    expect(type).toBe("application/json");
  });
  it("does not hide a failed list as an empty one", async () => {
    server.use(http.get("/api/games/:id/clips", () => problem(500, "The database is down.")));
    await expect(createApi("coach-key").clips(1)).rejects.toThrow("The database is down.");
  });
  it("encodes the tag filter", async () => {
    let seen = "";
    server.use(http.get("/api/games/:id/clips", ({ request }) => { seen = new URL(request.url).search; return HttpResponse.json([]); }));
    await createApi("coach-key").clips(1, "red zone");
    expect(seen).toBe("?tag=red%20zone");
  });
});
