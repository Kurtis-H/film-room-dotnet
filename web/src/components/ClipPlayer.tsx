import { useEffect, useRef, useState } from "react";
import { bug } from "../lib/bugs";
import { formatMs } from "../lib/time";
import type { Clip } from "../lib/types";

/**
 * Plays one clip out of the full game video: starts at the clip's first frame and
 * stops on its last. Every control works from the keyboard and has a name.
 */
export function ClipPlayer({ clip, videoUrl }: { clip: Clip; videoUrl: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [posMs, setPosMs] = useState(0); // position inside the clip
  const [error, setError] = useState<string | null>(null);
  const lengthMs = clip.endMs - clip.startMs;

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.currentTime = clip.startMs / 1000;
    setPosMs(0);
    setPlaying(false);
    const onTime = () => {
      const at = v.currentTime * 1000;
      if (!bug("player-overruns") && at >= clip.endMs) {
        v.pause();
        v.currentTime = clip.endMs / 1000;
        setPosMs(lengthMs);
        return;
      }
      setPosMs(Math.max(0, Math.min(lengthMs, at - clip.startMs)));
    };
    // State follows the element, so a play() the browser refuses never shows "Pause".
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onError = () => setError("This video can't be played. Try again later, or ask a coach to check the upload.");
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("error", onError);
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("error", onError);
    };
  }, [clip.id, clip.startMs, clip.endMs, lengthMs]);

  const toggle = () => {
    const v = video.current!;
    if (!v.paused) return v.pause();
    if (v.currentTime * 1000 >= clip.endMs) v.currentTime = clip.startMs / 1000; // replay from the top
    v.play().catch(() => setError("Playback was blocked. Press Play again."));
  };
  const seek = (ms: number) => {
    video.current!.currentTime = (clip.startMs + ms) / 1000;
    setPosMs(ms);
  };
  const label = playing ? `Pause ${clip.title}` : `Play ${clip.title}`;

  return (
    <section className="player" aria-label={`Player: ${clip.title}`}>
      <video ref={video} src={videoUrl} preload="metadata" aria-label={`${clip.title}, ${formatMs(lengthMs)}`} />
      <div className="controls">
        {bug("div-button") ? (
          <div className="play" onClick={toggle}>{playing ? "Pause" : "Play"}</div>
        ) : (
          <button type="button" onClick={toggle} aria-label={label}>{playing ? "Pause" : "Play"}</button>
        )}
        <input
          type="range"
          aria-label="Position in clip"
          min={0}
          max={lengthMs}
          step={100}
          value={posMs}
          aria-valuetext={`${formatMs(posMs)} of ${formatMs(lengthMs)}`}
          onChange={(e) => seek(Number(e.target.value))}
        />
        <output aria-live="off">{formatMs(posMs)} / {formatMs(lengthMs)}</output>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
