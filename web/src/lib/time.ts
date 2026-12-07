import { bug } from "./bugs";

/** 754 -> "0:00.754", 65_250 -> "1:05.250". Clips are frame-exact, so keep the milliseconds. */
export function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "–";
  if (bug("duration-rounds")) {
    const s = Math.round(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  const whole = Math.floor(ms / 1000);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}.${String(Math.round(ms % 1000)).padStart(3, "0")}`;
}

/** "12.5" seconds typed by a coach -> 12500 ms; null when it isn't a number. */
export function secondsToMs(text: string): number | null {
  const t = text.trim();
  if (!/^\d+(\.\d{1,3})?$/.test(t)) return null;
  return Math.round(Number(t) * 1000);
}
