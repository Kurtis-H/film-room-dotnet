// @ts-nocheck
// Planted bugs, off unless VITE_BUGS names them (comma-separated). Each one is a
// mistake a real React client could ship; scripts/prove-bugs.mjs checks that the
// component tests catch every one of them.
export const BUGS = [
  "duration-rounds", // durations drop their milliseconds: 10.5 s shows as 0:11
  "playlist-dupes", // the same clip can be added to a playlist twice
  "player-overruns", // the player keeps playing past the clip's end
  "errors-swallowed", // a failed request shows an empty list instead of the error
  "div-button", // the play control is a clickable div: no keyboard, no name
  "athlete-can-edit", // athletes are shown the new-clip form
] as const;
export type BugName = (typeof BUGS)[number];

const active = new Set(
  String(import.meta.env.VITE_BUGS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);
export const bug = (name: BugName): boolean => active.has(name);
