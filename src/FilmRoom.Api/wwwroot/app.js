// Film room page: plain JS against the same API the tests call.
"use strict";

const $ = (id) => document.getElementById(id);
const KEY = "filmroom.apiKey";
let me = null;
let games = [];
let currentGame = null;

// 83_000 -> "1:23.000"; 3_723_004 -> "1:02:03.004"
function timecode(ms) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const rest = String(ms % 1000).padStart(3, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}.${rest}` : `${m}:${ss}.${rest}`;
}

function frameRate(num, den) {
  const fps = num / den;
  return `${Number.isInteger(fps) ? fps : fps.toFixed(2)} fps`;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", "X-Api-Key": sessionStorage.getItem(KEY) ?? "" },
  });
  const body = response.headers.get("content-type")?.includes("json") ? await response.json() : null;
  return { ok: response.ok, status: response.status, body };
}

function problem(result) {
  return result.body?.detail ?? `Something went wrong (${result.status}).`;
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

async function signIn(key) {
  sessionStorage.setItem(KEY, key);
  const result = await api("/me");
  if (!result.ok) {
    sessionStorage.removeItem(KEY);
    $("sign-in-error").textContent = result.status === 401 ? "That API key isn't valid." : problem(result);
    return;
  }
  me = result.body;
  $("sign-in").hidden = true;
  $("room").hidden = false;
  $("who").hidden = false;
  $("who").textContent = me.role === "coach" ? "Coach" : "Athlete";
  $("sign-out").hidden = false;
  await loadGames();
  await route();
}

async function loadGames() {
  const result = await api("/games");
  games = result.ok ? result.body : [];
  const list = $("game-list");
  list.replaceChildren(...games.map((g) => {
    const button = el("button", { type: "button", textContent: `${g.opponent}, ${g.playedOn}` });
    button.dataset.gameId = g.id;
    button.addEventListener("click", () => { location.hash = `#/games/${g.id}`; });
    return el("li", {}, button);
  }));
  $("no-games").hidden = games.length > 0;
}

async function showGame(gameId, tag = "") {
  currentGame = games.find((g) => g.id === gameId) ?? null;
  $("clip").hidden = true;
  for (const b of $("game-list").querySelectorAll("button")) {
    b.setAttribute("aria-current", String(Number(b.dataset.gameId) === gameId));
  }
  if (!currentGame) {
    $("game").hidden = true;
    return;
  }
  $("game").hidden = false;
  $("game-title").textContent = `${currentGame.opponent}, ${currentGame.playedOn}`;
  $("game-meta").textContent = `${timecode(currentGame.durationMs)} of video at ${frameRate(currentGame.fpsNumerator, currentGame.fpsDenominator)}`;
  $("clip-form").hidden = me.role !== "coach";

  const query = tag ? `?tag=${encodeURIComponent(tag)}` : "";
  const result = await api(`/games/${gameId}/clips${query}`);
  const clips = result.ok ? result.body : [];

  $("timeline").replaceChildren(...clips.map((c) => {
    const segment = el("a", { href: `#/clips/${c.id}` });
    segment.setAttribute("role", "listitem");
    segment.setAttribute("aria-label", `${c.title}, ${timecode(c.startMs)} to ${timecode(c.endMs)}`);
    segment.style.left = `${(c.startMs / currentGame.durationMs) * 100}%`;
    segment.style.width = `${((c.endMs - c.startMs) / currentGame.durationMs) * 100}%`;
    return segment;
  }));

  $("clip-rows").replaceChildren(...clips.map((c) => el("tr", {},
    el("td", {}, el("a", { href: `#/clips/${c.id}`, textContent: c.title })),
    el("td", { textContent: timecode(c.startMs) }),
    el("td", { textContent: timecode(c.endMs) }),
    el("td", { className: "num", textContent: String(c.frameCount) }),
    el("td", {}, ...c.tags.map((t) => el("span", { className: "tag", textContent: t }))),
  )));
  $("no-clips").hidden = clips.length > 0;
}

// The player works in frames. A frame is shown from its start time until the
// next frame's; seeking to the middle of it (not its start) lands on it even
// when the container has rounded its timestamps to the millisecond.
const player = { clip: null, game: null, frame: null };

function frameMiddle(frame) {
  return ((frame + 0.5) * player.game.fpsDenominator) / player.game.fpsNumerator;
}

function frameStart(frame) {
  return (frame * player.game.fpsDenominator) / player.game.fpsNumerator;
}

function seekToFrame(frame) {
  const video = $("player");
  const first = player.clip.startFrame;
  const last = player.clip.endFrame - 1;
  const target = Math.min(Math.max(frame, first), last);
  return new Promise((resolve) => {
    video.addEventListener("seeked", () => {
      player.frame = target;
      $("frame-readout").textContent = `Frame ${target}`;
      resolve();
    }, { once: true });
    video.currentTime = frameMiddle(target);
  });
}

async function loadPlayer(clip) {
  player.clip = clip;
  player.game = games.find((g) => g.id === clip.gameId) ?? null;
  const box = $("player-box");
  if (!player.game?.videoUrl) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const video = $("player");
  $("frame-readout").textContent = "";
  if (video.getAttribute("src") !== player.game.videoUrl) {
    const loaded = new Promise((resolve) => video.addEventListener("loadedmetadata", resolve, { once: true }));
    video.src = player.game.videoUrl;
    await loaded;
  }
  await seekToFrame(clip.startFrame);
}

// Plays from the first frame and stops on the last. Pausing is late by a frame
// or two in any browser, so it watches each frame as it's shown and, once the
// last one is due, pauses and snaps back to it exactly.
async function playClip() {
  const video = $("player");
  const last = player.clip.endFrame - 1;
  await seekToFrame(player.clip.startFrame);
  $("frame-readout").textContent = "Playing";
  const done = new Promise((resolve) => {
    const watch = (_now, shown) => {
      if (shown.mediaTime >= frameStart(last) - 0.001 || video.ended) {
        video.pause();
        resolve();
      } else {
        video.requestVideoFrameCallback(watch);
      }
    };
    video.requestVideoFrameCallback(watch);
  });
  await video.play();
  await done;
  await seekToFrame(last);
}

async function showClip(clipId) {
  $("game").hidden = true;
  $("clip").hidden = false;
  const result = await api(`/clips/${clipId}`);
  if (!result.ok) {
    $("player-box").hidden = true;
    $("clip-title-view").textContent = "Clip not found";
    $("clip-facts").replaceChildren();
    $("clip-error-view").textContent = problem(result);
    return;
  }
  const c = result.body;
  $("clip-error-view").textContent = "";
  $("clip-title-view").textContent = c.title;
  const fact = (term, value) => [el("dt", { textContent: term }), el("dd", { textContent: value })];
  $("clip-facts").replaceChildren(
    ...fact("In", timecode(c.startMs)),
    ...fact("Out", timecode(c.endMs)),
    ...fact("Frames", `${c.startFrame} to ${c.endFrame} (${c.frameCount})`),
    ...fact("Tags", c.tags.join(", ") || "None"),
  );
  await loadPlayer(c);
}

async function route() {
  const [, kind, id] = location.hash.split("/");
  if (kind === "clips" && id) {
    await showClip(Number(id));
  } else if (kind === "games" && id) {
    await showGame(Number(id));
  } else if (games.length > 0) {
    location.hash = `#/games/${games[0].id}`;
  }
}

$("sign-in-form").addEventListener("submit", (event) => {
  event.preventDefault();
  signIn($("api-key").value.trim());
});

$("sign-out").addEventListener("click", () => {
  sessionStorage.removeItem(KEY);
  location.hash = "";
  location.reload();
});

$("filter-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (currentGame) showGame(currentGame.id, $("tag-filter").value.trim());
});

$("clip-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("clip-error").textContent = "";
  const form = new FormData(event.target);
  const seconds = (name) => Math.round(Number(form.get(name)) * 1000);
  const result = await api(`/games/${currentGame.id}/clips`, {
    method: "POST",
    body: JSON.stringify({
      title: form.get("title"),
      startMs: seconds("start"),
      endMs: seconds("end"),
      tags: String(form.get("tags")).split(",").map((t) => t.trim()).filter(Boolean),
    }),
  });
  if (!result.ok) {
    $("clip-error").textContent = problem(result);
    return;
  }
  event.target.reset();
  await showGame(currentGame.id);
  $("status").textContent = `Saved clip "${result.body.title}".`;
});

$("play-clip").addEventListener("click", () => playClip());
$("next-frame").addEventListener("click", () => seekToFrame(player.frame + 1));
$("prev-frame").addEventListener("click", () => seekToFrame(player.frame - 1));

window.addEventListener("hashchange", () => { if (me) route(); });

const saved = sessionStorage.getItem(KEY);
if (saved) signIn(saved);
