// @ts-nocheck
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";
import { db, server } from "./server";

// jsdom has no media playback. These stand-ins behave like a real element for what
// the player relies on: play() and pause() fire their events, and currentTime and
// paused can be read back.
type Media = HTMLMediaElement & { _t?: number; _paused?: boolean };
Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
  configurable: true,
  get(this: Media) { return this._t ?? 0; },
  set(this: Media, v: number) { this._t = v; },
});
Object.defineProperty(HTMLMediaElement.prototype, "paused", { configurable: true, get(this: Media) { return this._paused ?? true; } });
HTMLMediaElement.prototype.play = function (this: Media) { this._paused = false; this.dispatchEvent(new Event("play")); return Promise.resolve(); };
HTMLMediaElement.prototype.pause = function (this: Media) { this._paused = true; this.dispatchEvent(new Event("pause")); };

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => { db.reset(); sessionStorage.clear(); });
afterEach(() => { cleanup(); server.resetHandlers(); });
afterAll(() => server.close());

// axe probes canvas to spot icon fonts; jsdom has none, and saying so is fine.
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
