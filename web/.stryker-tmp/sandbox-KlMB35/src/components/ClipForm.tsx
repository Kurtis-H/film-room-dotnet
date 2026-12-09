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
import { useState, type FormEvent } from "react";
import { ApiError, type Api } from "../lib/api";
import { clipProblem } from "../lib/rules";
import { secondsToMs } from "../lib/time";
import type { Clip, Game } from "../lib/types";

/** Coaches cut a clip: title, start and end in seconds, comma-separated tags. */
export function ClipForm({
  api,
  game,
  onCreated
}: {
  api: Api;
  game: Game;
  onCreated: (c: Clip) => void;
}) {
  if (stryMutAct_9fa48("135")) {
    {}
  } else {
    stryCov_9fa48("135");
    const [title, setTitle] = useState(stryMutAct_9fa48("136") ? "Stryker was here!" : (stryCov_9fa48("136"), ""));
    const [start, setStart] = useState(stryMutAct_9fa48("137") ? "Stryker was here!" : (stryCov_9fa48("137"), ""));
    const [end, setEnd] = useState(stryMutAct_9fa48("138") ? "Stryker was here!" : (stryCov_9fa48("138"), ""));
    const [tags, setTags] = useState(stryMutAct_9fa48("139") ? "Stryker was here!" : (stryCov_9fa48("139"), ""));
    const [problem, setProblem] = useState<string | null>(null);
    const [saving, setSaving] = useState(stryMutAct_9fa48("140") ? true : (stryCov_9fa48("140"), false));
    async function submit(e: FormEvent) {
      if (stryMutAct_9fa48("141")) {
        {}
      } else {
        stryCov_9fa48("141");
        if (stryMutAct_9fa48("142")) {
          ;
        } else {
          stryCov_9fa48("142");
          e.preventDefault();
        }
        const startMs = secondsToMs(start),
          endMs = secondsToMs(end);
        if (stryMutAct_9fa48("145") ? false : stryMutAct_9fa48("144") ? true : stryMutAct_9fa48("143") ? title.trim() : (stryCov_9fa48("143", "144", "145"), !(stryMutAct_9fa48("146") ? title : (stryCov_9fa48("146"), title.trim())))) return setProblem(stryMutAct_9fa48("147") ? "" : (stryCov_9fa48("147"), "Give the clip a title."));
        if (stryMutAct_9fa48("150") ? startMs === null && endMs === null : stryMutAct_9fa48("149") ? false : stryMutAct_9fa48("148") ? true : (stryCov_9fa48("148", "149", "150"), (stryMutAct_9fa48("152") ? startMs !== null : stryMutAct_9fa48("151") ? false : (stryCov_9fa48("151", "152"), startMs === null)) || (stryMutAct_9fa48("154") ? endMs !== null : stryMutAct_9fa48("153") ? false : (stryCov_9fa48("153", "154"), endMs === null)))) return setProblem(stryMutAct_9fa48("155") ? "" : (stryCov_9fa48("155"), "Start and end are seconds, like 12 or 12.5."));
        const local = clipProblem(startMs, endMs, game.durationMs);
        if (stryMutAct_9fa48("157") ? false : stryMutAct_9fa48("156") ? true : (stryCov_9fa48("156", "157"), local)) return setProblem(local);
        if (stryMutAct_9fa48("158")) {
          ;
        } else {
          stryCov_9fa48("158");
          setProblem(null);
        }
        setSaving(stryMutAct_9fa48("160") ? false : (stryCov_9fa48("160"), true));
        try {
          if (stryMutAct_9fa48("161")) {
            {}
          } else {
            stryCov_9fa48("161");
            const clip = await api.createClip(game.id, stryMutAct_9fa48("162") ? {} : (stryCov_9fa48("162"), {
              title: stryMutAct_9fa48("163") ? title : (stryCov_9fa48("163"), title.trim()),
              startMs,
              endMs,
              tags: stryMutAct_9fa48("164") ? tags.split(",").map(t => t.trim()) : (stryCov_9fa48("164"), tags.split(stryMutAct_9fa48("165") ? "" : (stryCov_9fa48("165"), ",")).map(stryMutAct_9fa48("166") ? () => undefined : (stryCov_9fa48("166"), t => stryMutAct_9fa48("167") ? t : (stryCov_9fa48("167"), t.trim()))).filter(Boolean))
            }));
            if (stryMutAct_9fa48("168")) {
              ;
            } else {
              stryCov_9fa48("168");
              onCreated(clip);
            }
            setTitle(stryMutAct_9fa48("170") ? "Stryker was here!" : (stryCov_9fa48("170"), ""));
            setStart(stryMutAct_9fa48("172") ? "Stryker was here!" : (stryCov_9fa48("172"), ""));
            setEnd(stryMutAct_9fa48("174") ? "Stryker was here!" : (stryCov_9fa48("174"), ""));
            setTags(stryMutAct_9fa48("176") ? "Stryker was here!" : (stryCov_9fa48("176"), ""));
          }
        } catch (err) {
          if (stryMutAct_9fa48("177")) {
            {}
          } else {
            stryCov_9fa48("177");
            setProblem(err instanceof ApiError ? err.message : stryMutAct_9fa48("179") ? "" : (stryCov_9fa48("179"), "Couldn't save the clip."));
          }
        } finally {
          if (stryMutAct_9fa48("180")) {
            {}
          } else {
            stryCov_9fa48("180");
            setSaving(stryMutAct_9fa48("182") ? true : (stryCov_9fa48("182"), false));
          }
        }
      }
    }
    return <form onSubmit={submit} aria-label="New clip" noValidate>
      <label>Title <input value={title} onChange={stryMutAct_9fa48("183") ? () => undefined : (stryCov_9fa48("183"), e => setTitle(e.target.value))} /></label>
      <label>Start (seconds) <input inputMode="decimal" value={start} onChange={stryMutAct_9fa48("184") ? () => undefined : (stryCov_9fa48("184"), e => setStart(e.target.value))} /></label>
      <label>End (seconds) <input inputMode="decimal" value={end} onChange={stryMutAct_9fa48("185") ? () => undefined : (stryCov_9fa48("185"), e => setEnd(e.target.value))} /></label>
      <label>Tags <input value={tags} onChange={stryMutAct_9fa48("186") ? () => undefined : (stryCov_9fa48("186"), e => setTags(e.target.value))} placeholder="red zone, blitz" /></label>
      <button type="submit" disabled={saving}>{saving ? stryMutAct_9fa48("187") ? "" : (stryCov_9fa48("187"), "Saving…") : stryMutAct_9fa48("188") ? "" : (stryCov_9fa48("188"), "Save clip")}</button>
      {stryMutAct_9fa48("191") ? problem || <p role="alert">{problem}</p> : stryMutAct_9fa48("190") ? false : stryMutAct_9fa48("189") ? true : (stryCov_9fa48("189", "190", "191"), problem && <p role="alert">{problem}</p>)}
    </form>;
  }
}