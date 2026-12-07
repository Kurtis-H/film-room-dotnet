import { useEffect, useState, type FormEvent } from "react";
import { ApiError, type Api } from "../lib/api";
import { formatMs } from "../lib/time";
import type { Clip, Game } from "../lib/types";

interface Props { api: Api; game: Game; onPlay: (c: Clip) => void; onAdd: (c: Clip) => void; refreshKey?: number }

/** A game's clips, optionally filtered by one tag. */
export function ClipList({ api, game, onPlay, onAdd, refreshKey = 0 }: Props) {
  const [draft, setDraft] = useState("");
  const [tag, setTag] = useState("");
  const [clips, setClips] = useState<Clip[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setClips(null); setError(null);
    api.clips(game.id, tag || undefined).then(
      (c) => live && setClips(c),
      (e) => live && setError(e instanceof ApiError ? e.message : "Couldn't load clips."),
    );
    return () => { live = false; };
  }, [api, game.id, tag, refreshKey]);

  const filter = (e: FormEvent) => { e.preventDefault(); setTag(draft.trim().toLowerCase()); };

  return (
    <section aria-labelledby="clips-h">
      <h2 id="clips-h">Clips from {game.opponent}, {game.playedOn}</h2>
      <form onSubmit={filter} role="search">
        <label>Filter by tag <input value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
        <button type="submit">Filter</button>
        {tag && <button type="button" onClick={() => { setDraft(""); setTag(""); }}>Show all clips</button>}
      </form>
      {error && <p role="alert">{error}</p>}
      {!error && clips === null && <p role="status">Loading clips…</p>}
      {clips && clips.length === 0 && <p>{tag ? `No clips tagged "${tag}".` : "No clips yet."}</p>}
      {clips && clips.length > 0 && (
        <ul aria-label="Clips">
          {clips.map((c) => (
            <li key={c.id} aria-label={c.title}>
              <strong>{c.title}</strong>{" "}
              <span>{formatMs(c.startMs)}–{formatMs(c.endMs)}</span>{" "}
              <span>({formatMs(c.endMs - c.startMs)}, {c.frameCount} frames)</span>
              {c.tags.length > 0 && <span> · {c.tags.join(", ")}</span>}
              <button type="button" onClick={() => onPlay(c)} disabled={!game.videoUrl} aria-label={`Watch ${c.title}`}>Watch</button>
              <button type="button" onClick={() => onAdd(c)} aria-label={`Add ${c.title} to playlist`}>Add</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
