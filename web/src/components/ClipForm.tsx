import { useState, type FormEvent } from "react";
import { ApiError, type Api } from "../lib/api";
import { clipProblem } from "../lib/rules";
import { secondsToMs } from "../lib/time";
import type { Clip, Game } from "../lib/types";

/** Coaches cut a clip: title, start and end in seconds, comma-separated tags. */
export function ClipForm({ api, game, onCreated }: { api: Api; game: Game; onCreated: (c: Clip) => void }) {
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [tags, setTags] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const startMs = secondsToMs(start), endMs = secondsToMs(end);
    if (!title.trim()) return setProblem("Give the clip a title.");
    if (startMs === null || endMs === null) return setProblem("Start and end are seconds, like 12 or 12.5.");
    const local = clipProblem(startMs, endMs, game.durationMs);
    if (local) return setProblem(local);
    setProblem(null);
    setSaving(true);
    try {
      const clip = await api.createClip(game.id, { title: title.trim(), startMs, endMs, tags: tags.split(",").map((t) => t.trim()).filter(Boolean) });
      onCreated(clip);
      setTitle(""); setStart(""); setEnd(""); setTags("");
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : "Couldn't save the clip.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} aria-label="New clip" noValidate>
      <label>Title <input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label>Start (seconds) <input inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} /></label>
      <label>End (seconds) <input inputMode="decimal" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      <label>Tags <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="red zone, blitz" /></label>
      <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save clip"}</button>
      {problem && <p role="alert">{problem}</p>}
    </form>
  );
}
