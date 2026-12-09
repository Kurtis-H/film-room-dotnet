// @ts-nocheck
function stryNS_9fa48() {
  var g = typeof globalThis === 'object' && globalThis && globalThis.Math === Math && globalThis || new Function("return this")();
  var ns = g.__stryker__ || (g.__stryker__ = {});
  if (ns.activeMutant === undefined && g.process && g.process.env && g.process.env.__STRYKER_ACTIVE_MUTANT__) {
    ns.activeMutant = g.process.env.__STRYKER_ACTIVE_MUTANT__;
  }
  function retrieveNS() {
    return ns;
  }
  stryNS_9fa48 = retrieveNS;
  return retrieveNS();
}
stryNS_9fa48();
function stryCov_9fa48() {
  var ns = stryNS_9fa48();
  var cov = ns.mutantCoverage || (ns.mutantCoverage = {
    static: {},
    perTest: {}
  });
  function cover() {
    var c = cov.static;
    if (ns.currentTestId) {
      c = cov.perTest[ns.currentTestId] = cov.perTest[ns.currentTestId] || {};
    }
    var a = arguments;
    for (var i = 0; i < a.length; i++) {
      c[a[i]] = (c[a[i]] || 0) + 1;
    }
  }
  stryCov_9fa48 = cover;
  cover.apply(null, arguments);
}
function stryMutAct_9fa48(id) {
  var ns = stryNS_9fa48();
  function isActive(id) {
    if (ns.activeMutant === id) {
      if (ns.hitCount !== void 0 && ++ns.hitCount > ns.hitLimit) {
        throw new Error('Stryker: Hit count limit reached (' + ns.hitCount + ')');
      }
      return true;
    }
    return false;
  }
  stryMutAct_9fa48 = isActive;
  return isActive(id);
}
import { useEffect, useRef, useState } from "react";
import { bug } from "../lib/bugs";
import { formatMs } from "../lib/time";
import type { Clip } from "../lib/types";

/**
 * Plays one clip out of the full game video: starts at the clip's first frame and
 * stops on its last. Every control works from the keyboard and has a name.
 */
export function ClipPlayer({
  clip,
  videoUrl
}: {
  clip: Clip;
  videoUrl: string;
}) {
  if (stryMutAct_9fa48("274")) {
    {}
  } else {
    stryCov_9fa48("274");
    const video = useRef<HTMLVideoElement>(null);
    const [playing, setPlaying] = useState(stryMutAct_9fa48("275") ? true : (stryCov_9fa48("275"), false));
    const [posMs, setPosMs] = useState(0); // position inside the clip
    const [error, setError] = useState<string | null>(null);
    const lengthMs = stryMutAct_9fa48("276") ? clip.endMs + clip.startMs : (stryCov_9fa48("276"), clip.endMs - clip.startMs);
    useEffect(() => {
      if (stryMutAct_9fa48("278")) {
        {}
      } else {
        stryCov_9fa48("278");
        const v = video.current;
        if (stryMutAct_9fa48("281") ? false : stryMutAct_9fa48("280") ? true : stryMutAct_9fa48("279") ? v : (stryCov_9fa48("279", "280", "281"), !v)) return;
        v.currentTime = stryMutAct_9fa48("282") ? clip.startMs * 1000 : (stryCov_9fa48("282"), clip.startMs / 1000);
        if (stryMutAct_9fa48("283")) {
          ;
        } else {
          stryCov_9fa48("283");
          setPosMs(0);
        }
        setPlaying(stryMutAct_9fa48("285") ? true : (stryCov_9fa48("285"), false));
        const onTime = () => {
          if (stryMutAct_9fa48("286")) {
            {}
          } else {
            stryCov_9fa48("286");
            const at = stryMutAct_9fa48("287") ? v.currentTime / 1000 : (stryCov_9fa48("287"), v.currentTime * 1000);
            if (stryMutAct_9fa48("290") ? !bug("player-overruns") || at >= clip.endMs : stryMutAct_9fa48("289") ? false : stryMutAct_9fa48("288") ? true : (stryCov_9fa48("288", "289", "290"), (stryMutAct_9fa48("291") ? bug("player-overruns") : (stryCov_9fa48("291"), !bug(stryMutAct_9fa48("292") ? "" : (stryCov_9fa48("292"), "player-overruns")))) && (stryMutAct_9fa48("295") ? at < clip.endMs : stryMutAct_9fa48("294") ? at > clip.endMs : stryMutAct_9fa48("293") ? true : (stryCov_9fa48("293", "294", "295"), at >= clip.endMs)))) {
              if (stryMutAct_9fa48("296")) {
                {}
              } else {
                stryCov_9fa48("296");
                if (stryMutAct_9fa48("297")) {
                  ;
                } else {
                  stryCov_9fa48("297");
                  v.pause();
                }
                v.currentTime = stryMutAct_9fa48("298") ? clip.endMs * 1000 : (stryCov_9fa48("298"), clip.endMs / 1000);
                if (stryMutAct_9fa48("299")) {
                  ;
                } else {
                  stryCov_9fa48("299");
                  setPosMs(lengthMs);
                }
                return;
              }
            }
            setPosMs(stryMutAct_9fa48("301") ? Math.min(0, Math.min(lengthMs, at - clip.startMs)) : (stryCov_9fa48("301"), Math.max(0, stryMutAct_9fa48("302") ? Math.max(lengthMs, at - clip.startMs) : (stryCov_9fa48("302"), Math.min(lengthMs, stryMutAct_9fa48("303") ? at + clip.startMs : (stryCov_9fa48("303"), at - clip.startMs))))));
          }
        };
        // State follows the element, so a play() the browser refuses never shows "Pause".
        const onPlay = stryMutAct_9fa48("304") ? () => undefined : (stryCov_9fa48("304"), (() => {
          const onPlay = () => setPlaying(stryMutAct_9fa48("305") ? false : (stryCov_9fa48("305"), true));
          return onPlay;
        })());
        const onPause = stryMutAct_9fa48("306") ? () => undefined : (stryCov_9fa48("306"), (() => {
          const onPause = () => setPlaying(stryMutAct_9fa48("307") ? true : (stryCov_9fa48("307"), false));
          return onPause;
        })());
        const onError = stryMutAct_9fa48("308") ? () => undefined : (stryCov_9fa48("308"), (() => {
          const onError = () => setError(stryMutAct_9fa48("309") ? "" : (stryCov_9fa48("309"), "This video can't be played. Try again later, or ask a coach to check the upload."));
          return onError;
        })());
        v.addEventListener(stryMutAct_9fa48("311") ? "" : (stryCov_9fa48("311"), "timeupdate"), onTime);
        v.addEventListener(stryMutAct_9fa48("313") ? "" : (stryCov_9fa48("313"), "play"), onPlay);
        v.addEventListener(stryMutAct_9fa48("315") ? "" : (stryCov_9fa48("315"), "pause"), onPause);
        v.addEventListener(stryMutAct_9fa48("317") ? "" : (stryCov_9fa48("317"), "error"), onError);
        return () => {
          if (stryMutAct_9fa48("318")) {
            {}
          } else {
            stryCov_9fa48("318");
            v.removeEventListener(stryMutAct_9fa48("320") ? "" : (stryCov_9fa48("320"), "timeupdate"), onTime);
            v.removeEventListener(stryMutAct_9fa48("322") ? "" : (stryCov_9fa48("322"), "play"), onPlay);
            v.removeEventListener(stryMutAct_9fa48("324") ? "" : (stryCov_9fa48("324"), "pause"), onPause);
            v.removeEventListener(stryMutAct_9fa48("326") ? "" : (stryCov_9fa48("326"), "error"), onError);
          }
        };
      }
    }, stryMutAct_9fa48("327") ? [] : (stryCov_9fa48("327"), [clip.id, clip.startMs, clip.endMs, lengthMs]));
    const toggle = () => {
      if (stryMutAct_9fa48("328")) {
        {}
      } else {
        stryCov_9fa48("328");
        const v = video.current!;
        if (stryMutAct_9fa48("331") ? false : stryMutAct_9fa48("330") ? true : stryMutAct_9fa48("329") ? v.paused : (stryCov_9fa48("329", "330", "331"), !v.paused)) return v.pause();
        if (stryMutAct_9fa48("335") ? v.currentTime * 1000 < clip.endMs : stryMutAct_9fa48("334") ? v.currentTime * 1000 > clip.endMs : stryMutAct_9fa48("333") ? false : stryMutAct_9fa48("332") ? true : (stryCov_9fa48("332", "333", "334", "335"), (stryMutAct_9fa48("336") ? v.currentTime / 1000 : (stryCov_9fa48("336"), v.currentTime * 1000)) >= clip.endMs)) v.currentTime = stryMutAct_9fa48("337") ? clip.startMs * 1000 : (stryCov_9fa48("337"), clip.startMs / 1000); // replay from the top
        v.play().catch(stryMutAct_9fa48("339") ? () => undefined : (stryCov_9fa48("339"), () => setError(stryMutAct_9fa48("340") ? "" : (stryCov_9fa48("340"), "Playback was blocked. Press Play again."))));
      }
    };
    const seek = (ms: number) => {
      if (stryMutAct_9fa48("341")) {
        {}
      } else {
        stryCov_9fa48("341");
        video.current!.currentTime = stryMutAct_9fa48("342") ? (clip.startMs + ms) * 1000 : (stryCov_9fa48("342"), (stryMutAct_9fa48("343") ? clip.startMs - ms : (stryCov_9fa48("343"), clip.startMs + ms)) / 1000);
        if (stryMutAct_9fa48("344")) {
          ;
        } else {
          stryCov_9fa48("344");
          setPosMs(ms);
        }
      }
    };
    const label = playing ? stryMutAct_9fa48("345") ? `` : (stryCov_9fa48("345"), `Pause ${clip.title}`) : stryMutAct_9fa48("346") ? `` : (stryCov_9fa48("346"), `Play ${clip.title}`);
    return <section className="player" aria-label={stryMutAct_9fa48("347") ? `` : (stryCov_9fa48("347"), `Player: ${clip.title}`)}>
      <video ref={video} src={videoUrl} preload="metadata" aria-label={stryMutAct_9fa48("348") ? `` : (stryCov_9fa48("348"), `${clip.title}, ${formatMs(lengthMs)}`)} />
      <div className="controls">
        {bug(stryMutAct_9fa48("349") ? "" : (stryCov_9fa48("349"), "div-button")) ? <div className="play" onClick={toggle}>{playing ? stryMutAct_9fa48("350") ? "" : (stryCov_9fa48("350"), "Pause") : stryMutAct_9fa48("351") ? "" : (stryCov_9fa48("351"), "Play")}</div> : <button type="button" onClick={toggle} aria-label={label}>{playing ? stryMutAct_9fa48("352") ? "" : (stryCov_9fa48("352"), "Pause") : stryMutAct_9fa48("353") ? "" : (stryCov_9fa48("353"), "Play")}</button>}
        <input type="range" aria-label="Position in clip" min={0} max={lengthMs} step={100} value={posMs} aria-valuetext={stryMutAct_9fa48("354") ? `` : (stryCov_9fa48("354"), `${formatMs(posMs)} of ${formatMs(lengthMs)}`)} onChange={stryMutAct_9fa48("355") ? () => undefined : (stryCov_9fa48("355"), e => seek(Number(e.target.value)))} />
        <output aria-live="off">{formatMs(posMs)} / {formatMs(lengthMs)}</output>
      </div>
      {stryMutAct_9fa48("358") ? error || <p role="alert">{error}</p> : stryMutAct_9fa48("357") ? false : stryMutAct_9fa48("356") ? true : (stryCov_9fa48("356", "357", "358"), error && <p role="alert">{error}</p>)}
    </section>;
  }
}