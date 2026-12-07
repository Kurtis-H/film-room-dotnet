import { bug } from "./bugs";
import type { Clip, Game, Me, Playlist } from "./types";

/** An error the API explained (RFC 9457 problem details), or a network failure. */
export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export interface Api {
  me(): Promise<Me>;
  games(): Promise<Game[]>;
  clips(gameId: number, tag?: string): Promise<Clip[]>;
  createClip(gameId: number, body: { title: string; startMs: number; endMs: number; tags: string[] }): Promise<Clip>;
  createPlaylist(name: string, clipIds: number[]): Promise<Playlist>;
}

export function createApi(apiKey: string, base = `${location.origin}/api`): Api {
  async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
    let res: Response;
    try {
      res = await fetch(base + path, {
        method: init?.method ?? "GET",
        headers: { "Content-Type": "application/json", "X-Api-Key": apiKey },
        body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      });
    } catch {
      throw new ApiError(0, "Can't reach the film room. Check your connection and try again.");
    }
    const json = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
    if (!res.ok) {
      const detail = json && typeof json.detail === "string" ? json.detail : `The film room answered ${res.status}.`;
      throw new ApiError(res.status, res.status === 401 ? "That API key isn't recognised." : detail);
    }
    return json as T;
  }
  const list = async <T>(p: Promise<T[]>): Promise<T[]> => {
    if (!bug("errors-swallowed")) return p;
    try { return await p; } catch { return []; }
  };
  return {
    me: () => call<Me>("/me"),
    games: () => list(call<Game[]>("/games")),
    clips: (gameId, tag) => list(call<Clip[]>(`/games/${gameId}/clips${tag ? `?tag=${encodeURIComponent(tag)}` : ""}`)),
    createClip: (gameId, body) => call<Clip>(`/games/${gameId}/clips`, { method: "POST", body }),
    createPlaylist: (name, clipIds) => call<Playlist>("/playlists", { method: "POST", body: { name, clipIds } }),
  };
}
