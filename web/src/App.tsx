import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ApiError, createApi, type Api } from "./lib/api";
import { bug } from "./lib/bugs";
import type { Clip, Game, Me } from "./lib/types";
import { ClipForm } from "./components/ClipForm";
import { ClipList } from "./components/ClipList";
import { ClipPlayer } from "./components/ClipPlayer";
import { PlaylistBuilder } from "./components/PlaylistBuilder";

const KEY = "filmroom.apiKey";

/** Sign in with an API key, then pick a game, watch clips and build a playlist. */
export function App({ makeApi = createApi }: { makeApi?: (key: string) => Api }) {
  const [key, setKey] = useState<string | null>(() => sessionStorage.getItem(KEY));
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const api = useMemo(() => (key ? makeApi(key) : null), [key, makeApi]);

  useEffect(() => {
    if (!api) return;
    api.me().then(setMe, (e) => {
      sessionStorage.removeItem(KEY);
      setKey(null);
      setError(e instanceof ApiError ? e.message : "Couldn't sign in.");
    });
  }, [api]);

  if (!api || !me) {
    return <SignIn busy={!!api && !error} error={error} onKey={(k) => { sessionStorage.setItem(KEY, k); setError(null); setKey(k); }} />;
  }
  return <Workspace api={api} me={me} onSignOut={() => { sessionStorage.removeItem(KEY); setMe(null); setKey(null); }} />;
}

function SignIn({ onKey, error, busy }: { onKey: (k: string) => void; error: string | null; busy: boolean }) {
  const [draft, setDraft] = useState("");
  const submit = (e: FormEvent) => { e.preventDefault(); if (draft.trim()) onKey(draft.trim()); };
  return (
    <main>
      <h1>Film room</h1>
      <form onSubmit={submit} aria-label="Sign in">
        <label>API key <input type="password" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
        <button type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

function Workspace({ api, me, onSignOut }: { api: Api; me: Me; onSignOut: () => void }) {
  const [games, setGames] = useState<Game[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [playing, setPlaying] = useState<Clip | null>(null);
  const [items, setItems] = useState<Clip[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const isCoach = bug("athlete-can-edit") ? true : me.role === "coach";

  useEffect(() => {
    api.games().then(setGames, (e) => setError(e instanceof ApiError ? e.message : "Couldn't load games."));
  }, [api]);

  const add = (c: Clip) => {
    if (!bug("playlist-dupes") && items.some((x) => x.id === c.id)) return setNotice(`${c.title} is already in the playlist.`);
    setItems([...items, c]);
    setNotice(`Added ${c.title}.`);
  };

  return (
    <main>
      <header>
        <h1>Film room</h1>
        <p>Signed in as a {me.role}. <button type="button" onClick={onSignOut}>Sign out</button></p>
      </header>
      <nav aria-labelledby="games-h">
        <h2 id="games-h">Games</h2>
        {error && <p role="alert">{error}</p>}
        {!error && games === null && <p role="status">Loading games…</p>}
        {games && games.length === 0 && <p>No games yet.{isCoach ? " Upload one to start cutting clips." : ""}</p>}
        {games && games.length > 0 && (
          <ul>
            {games.map((g) => (
              <li key={g.id}>
                <button type="button" aria-pressed={game?.id === g.id} onClick={() => { setGame(g); setPlaying(null); }}>{g.opponent}, {g.playedOn}</button>
              </li>
            ))}
          </ul>
        )}
      </nav>
      {game && (
        <>
          {playing && game.videoUrl && <ClipPlayer clip={playing} videoUrl={game.videoUrl} />}
          <ClipList api={api} game={game} onPlay={setPlaying} onAdd={add} refreshKey={refresh} />
          {isCoach && <ClipForm api={api} game={game} onCreated={(c) => { setRefresh((n) => n + 1); setNotice(`Saved ${c.title}.`); }} />}
        </>
      )}
      <PlaylistBuilder api={api} items={items} setItems={setItems} notice={notice} canSave={isCoach} />
    </main>
  );
}
