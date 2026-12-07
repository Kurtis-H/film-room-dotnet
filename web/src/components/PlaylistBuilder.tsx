import { useState } from "react";
import { ApiError, type Api } from "../lib/api";
import { formatMs } from "../lib/time";
import type { Clip, Playlist } from "../lib/types";

interface Props { api: Api; items: Clip[]; setItems: (c: Clip[]) => void; notice: string | null; canSave: boolean }

/** Order clips, see the total running time, and save the playlist (coaches). */
export function PlaylistBuilder({ api, items, setItems, notice, canSave }: Props) {
  const [name, setName] = useState("");
  const [saved, setSaved] = useState<Playlist | null>(null);
  const [error, setError] = useState<string | null>(null);
  const total = items.reduce((ms, c) => ms + (c.endMs - c.startMs), 0);

  const move = (i: number, by: number) => {
    const next = items.slice();
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setItems(next);
  };
  async function save() {
    if (!name.trim()) return setError("Name the playlist first.");
    setError(null);
    try {
      setSaved(await api.createPlaylist(name.trim(), items.map((c) => c.id)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save the playlist.");
    }
  }

  return (
    <section aria-labelledby="pl-h">
      <h2 id="pl-h">Playlist</h2>
      <p aria-live="polite">{notice}</p>
      {items.length === 0 ? <p>Add clips to build a playlist.</p> : (
        <ol aria-label="Playlist clips">
          {items.map((c, i) => (
            <li key={c.id}>
              {c.title} ({formatMs(c.endMs - c.startMs)})
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${c.title} up`}>Up</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${c.title} down`}>Down</button>
              <button type="button" onClick={() => setItems(items.filter((x) => x.id !== c.id))} aria-label={`Remove ${c.title}`}>Remove</button>
            </li>
          ))}
        </ol>
      )}
      <p>Total running time: <strong data-testid="total">{formatMs(total)}</strong></p>
      {canSave && items.length > 0 && (
        <div>
          <label>Playlist name <input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <button type="button" onClick={save}>Save playlist</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">Saved "{saved.name}": {saved.clips.length} clips, {formatMs(saved.totalMs)}.</p>}
    </section>
  );
}
