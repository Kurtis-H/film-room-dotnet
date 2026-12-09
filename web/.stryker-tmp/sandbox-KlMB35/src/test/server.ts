// @ts-nocheck
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { Clip, Game } from "../lib/types";

// An in-memory stand-in for the API that follows its rules: problem details on
// errors, 401 for an unknown key, 403 when an athlete tries to edit.
const problem = (status: number, detail: string) => HttpResponse.json({ status, detail }, { status, headers: { "content-type": "application/problem+json" } });

export const db = {
  games: [] as Game[],
  clips: [] as Clip[],
  reset() {
    this.games = [
      { id: 1, opponent: "Eagles", playedOn: "2026-11-21", durationMs: 600_000, fpsNumerator: 30000, fpsDenominator: 1001, videoUrl: "/video/1.mp4" },
      { id: 2, opponent: "Hawks", playedOn: "2026-11-28", durationMs: 600_000, fpsNumerator: 30, fpsDenominator: 1, videoUrl: null },
    ];
    this.clips = [
      clip(10, 1, "Red zone stop", 10_000, 20_500, ["red zone", "defense"]),
      clip(11, 1, "Blitz pickup", 30_000, 36_000, ["blitz"]),
    ];
  },
};
export function clip(id: number, gameId: number, title: string, startMs: number, endMs: number, tags: string[] = []): Clip {
  const f = (ms: number) => Math.floor((ms * 30000) / 1001 / 1000);
  return { id, gameId, title, startMs, endMs, startFrame: f(startMs), endFrame: f(endMs), frameCount: f(endMs) - f(startMs), tags };
}
const ROLES: Record<string, "coach" | "athlete"> = { "coach-key": "coach", "athlete-key": "athlete" };
const who = (req: Request) => ROLES[req.headers.get("x-api-key") ?? ""];

export const handlers = [
  http.get("/api/me", ({ request }) => (who(request) ? HttpResponse.json({ memberId: 1, teamId: 1, role: who(request) }) : problem(401, "Unknown key."))),
  http.get("/api/games", ({ request }) => (who(request) ? HttpResponse.json(db.games) : problem(401, "Unknown key."))),
  http.get("/api/games/:id/clips", ({ request, params }) => {
    const tag = new URL(request.url).searchParams.get("tag");
    const id = Number(params.id);
    if (!db.games.some((g) => g.id === id)) return problem(404, "No game with that id.");
    return HttpResponse.json(db.clips.filter((c) => c.gameId === id && (!tag || c.tags.includes(tag))));
  }),
  http.post("/api/games/:id/clips", async ({ request, params }) => {
    if (who(request) !== "coach") return problem(403, "Only coaches can cut clips.");
    const b = (await request.json()) as { title: string; startMs: number; endMs: number; tags: string[] };
    const c = clip(100 + db.clips.length, Number(params.id), b.title, b.startMs, b.endMs, b.tags);
    db.clips.push(c);
    return HttpResponse.json(c, { status: 201 });
  }),
  http.post("/api/playlists", async ({ request }) => {
    if (who(request) !== "coach") return problem(403, "Only coaches can make playlists.");
    const b = (await request.json()) as { name: string; clipIds: number[] };
    if (new Set(b.clipIds).size !== b.clipIds.length) return problem(400, "A playlist can hold each clip only once.");
    const clips = b.clipIds.map((id) => db.clips.find((c) => c.id === id)!);
    return HttpResponse.json({ id: 1, name: b.name, clips, totalMs: clips.reduce((s, c) => s + c.endMs - c.startMs, 0) }, { status: 201 });
  }),
];
export const server = setupServer(...handlers);
export { problem };
