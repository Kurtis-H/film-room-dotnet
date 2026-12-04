// k6 smoke: a few coaches and athletes using the film room at once, for 30 s.
// It fails the build on errors or slow answers, not on raw throughput.
//
//   FILMROOM_BASE_URL=http://localhost:5080 FILMROOM_ADMIN_KEY=... k6 run load/smoke.js
import http from "k6/http";
import { check, group, sleep } from "k6";

const BASE = __ENV.FILMROOM_BASE_URL || "http://localhost:5080";
const ADMIN = __ENV.FILMROOM_ADMIN_KEY || "e2e-admin-key";

export const options = {
  scenarios: {
    athletes: { executor: "constant-vus", vus: 8, duration: "30s", exec: "watchFilm" },
    coaches: { executor: "constant-vus", vus: 2, duration: "30s", exec: "cutClips" },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{kind:read}": ["p(95)<200"],
    "http_req_duration{kind:write}": ["p(95)<400"],
    checks: ["rate>0.99"],
  },
};

const json = (key) => ({ headers: { "Content-Type": "application/json", "X-Api-Key": key } });

// One team with a game, 20 clips and a playlist, shared by every virtual user.
export function setup() {
  const admin = { headers: { "Content-Type": "application/json", "X-Admin-Key": ADMIN } };
  const team = http.post(`${BASE}/admin/teams`, JSON.stringify({ name: "Load test" }), admin).json();
  const member = (role) =>
    http.post(`${BASE}/admin/teams/${team.id}/members`, JSON.stringify({ name: role, role }), admin).json().apiKey;
  const coach = member("coach");
  const athlete = member("athlete");

  const game = http.post(`${BASE}/games`, JSON.stringify({
    opponent: "Eagles", playedOn: "2026-11-21", durationMs: 90 * 60 * 1000, fpsNumerator: 30000, fpsDenominator: 1001,
  }), json(coach)).json();
  const clipIds = [];
  for (let i = 0; i < 20; i++) {
    const clip = http.post(`${BASE}/games/${game.id}/clips`, JSON.stringify({
      title: `Play ${i + 1}`, startMs: i * 60_000, endMs: i * 60_000 + 8_000, tags: [i % 2 ? "defense" : "offense"],
    }), json(coach)).json();
    clipIds.push(clip.id);
  }
  const playlist = http.post(`${BASE}/playlists`, JSON.stringify({ name: "Offense", clipIds: clipIds.filter((_, i) => i % 2 === 0) }), json(coach)).json();
  if (!playlist.id) throw new Error(`setup failed: ${JSON.stringify(playlist)}`);
  return { coach, athlete, gameId: game.id, clipIds, playlistId: playlist.id };
}

export function watchFilm(data) {
  const params = { ...json(data.athlete), tags: { kind: "read" } };
  group("athlete watches film", () => {
    const clips = http.get(`${BASE}/games/${data.gameId}/clips?tag=offense`, params);
    check(clips, { "tag search finds 10 clips": (r) => r.status === 200 && r.json().length === 10 });

    const id = data.clipIds[Math.floor(Math.random() * data.clipIds.length)];
    const clip = http.get(`${BASE}/clips/${id}`, params);
    check(clip, { "a clip is 8 s, 240 frames or so": (r) => r.status === 200 && Math.abs(r.json().frameCount - 240) <= 1 });

    const playlist = http.get(`${BASE}/playlists/${data.playlistId}`, params);
    check(playlist, { "the playlist runs 80 s": (r) => r.status === 200 && r.json().totalMs === 80_000 });
  });
  sleep(0.5);
}

export function cutClips(data) {
  const params = { ...json(data.coach), tags: { kind: "write" } };
  group("coach cuts and tags a clip", () => {
    const start = Math.floor(Math.random() * 80) * 60_000;
    const clip = http.post(`${BASE}/games/${data.gameId}/clips`, JSON.stringify({ title: "Live cut", startMs: start, endMs: start + 5_000 }), params);
    check(clip, { "clip saved": (r) => r.status === 201 || r.status === 200 });
    if (clip.status < 300) {
      const tagged = http.post(`${BASE}/clips/${clip.json().id}/tags`, JSON.stringify({ tags: ["Review"] }), params);
      check(tagged, { "tag stored lower-case": (r) => r.status === 200 && r.json().tags.includes("review") });
    }
  });
  sleep(1);
}
