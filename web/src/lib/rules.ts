// The same clip rules the API enforces (FilmRules.cs), checked before sending so a
// coach sees the problem at once. The API stays the real guard.
export const MAX_CLIP_MS = 5 * 60 * 1000;

export function clipProblem(startMs: number, endMs: number, gameDurationMs: number): string | null {
  if (startMs < 0) return "A clip can't start before the game video does.";
  if (endMs <= startMs) return "A clip must end after it starts.";
  if (endMs > gameDurationMs) return "A clip can't end after the game video does.";
  if (endMs - startMs > MAX_CLIP_MS) return "A clip can be at most 5 minutes long.";
  return null;
}
