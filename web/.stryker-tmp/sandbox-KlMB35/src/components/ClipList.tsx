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
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, type Api } from "../lib/api";
import { formatMs } from "../lib/time";
import type { Clip, Game } from "../lib/types";
interface Props {
  api: Api;
  game: Game;
  onPlay: (c: Clip) => void;
  onAdd: (c: Clip) => void;
  refreshKey?: number;
}

/** A game's clips, optionally filtered by one tag. */
export function ClipList({
  api,
  game,
  onPlay,
  onAdd,
  refreshKey = 0
}: Props) {
  if (stryMutAct_9fa48("192")) {
    {}
  } else {
    stryCov_9fa48("192");
    const [draft, setDraft] = useState(stryMutAct_9fa48("193") ? "Stryker was here!" : (stryCov_9fa48("193"), ""));
    const [tag, setTag] = useState(stryMutAct_9fa48("194") ? "Stryker was here!" : (stryCov_9fa48("194"), ""));
    const [clips, setClips] = useState<Clip[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    useEffect(() => {
      if (stryMutAct_9fa48("196")) {
        {}
      } else {
        stryCov_9fa48("196");
        let live = stryMutAct_9fa48("197") ? false : (stryCov_9fa48("197"), true);
        if (stryMutAct_9fa48("198")) {
          ;
        } else {
          stryCov_9fa48("198");
          setClips(null);
        }
        if (stryMutAct_9fa48("199")) {
          ;
        } else {
          stryCov_9fa48("199");
          setError(null);
        }
        api.clips(game.id, stryMutAct_9fa48("203") ? tag && undefined : stryMutAct_9fa48("202") ? false : stryMutAct_9fa48("201") ? true : (stryCov_9fa48("201", "202", "203"), tag || undefined)).then(stryMutAct_9fa48("204") ? () => undefined : (stryCov_9fa48("204"), c => stryMutAct_9fa48("207") ? live || setClips(c) : stryMutAct_9fa48("206") ? false : stryMutAct_9fa48("205") ? true : (stryCov_9fa48("205", "206", "207"), live && setClips(c))), stryMutAct_9fa48("208") ? () => undefined : (stryCov_9fa48("208"), e => stryMutAct_9fa48("211") ? live || setError(e instanceof ApiError ? e.message : "Couldn't load clips.") : stryMutAct_9fa48("210") ? false : stryMutAct_9fa48("209") ? true : (stryCov_9fa48("209", "210", "211"), live && setError(e instanceof ApiError ? e.message : stryMutAct_9fa48("212") ? "" : (stryCov_9fa48("212"), "Couldn't load clips.")))));
        return () => {
          if (stryMutAct_9fa48("213")) {
            {}
          } else {
            stryCov_9fa48("213");
            live = stryMutAct_9fa48("214") ? true : (stryCov_9fa48("214"), false);
          }
        };
      }
    }, stryMutAct_9fa48("215") ? [] : (stryCov_9fa48("215"), [api, game.id, tag, refreshKey]));
    const filter = (e: FormEvent) => {
      if (stryMutAct_9fa48("216")) {
        {}
      } else {
        stryCov_9fa48("216");
        if (stryMutAct_9fa48("217")) {
          ;
        } else {
          stryCov_9fa48("217");
          e.preventDefault();
        }
        setTag(stryMutAct_9fa48("220") ? draft.toLowerCase() : stryMutAct_9fa48("219") ? draft.trim().toUpperCase() : (stryCov_9fa48("219", "220"), draft.trim().toLowerCase()));
      }
    };
    return <section aria-labelledby="clips-h">
      <h2 id="clips-h">Clips from {game.opponent}, {game.playedOn}</h2>
      <form onSubmit={filter} role="search">
        <label>Filter by tag <input value={draft} onChange={stryMutAct_9fa48("221") ? () => undefined : (stryCov_9fa48("221"), e => setDraft(e.target.value))} /></label>
        <button type="submit">Filter</button>
        {stryMutAct_9fa48("224") ? tag || <button type="button" onClick={() => {
          setDraft("");
          setTag("");
        }}>Show all clips</button> : stryMutAct_9fa48("223") ? false : stryMutAct_9fa48("222") ? true : (stryCov_9fa48("222", "223", "224"), tag && <button type="button" onClick={() => {
          if (stryMutAct_9fa48("225")) {
            {}
          } else {
            stryCov_9fa48("225");
            setDraft(stryMutAct_9fa48("227") ? "Stryker was here!" : (stryCov_9fa48("227"), ""));
            setTag(stryMutAct_9fa48("229") ? "Stryker was here!" : (stryCov_9fa48("229"), ""));
          }
        }}>Show all clips</button>)}
      </form>
      {stryMutAct_9fa48("232") ? error || <p role="alert">{error}</p> : stryMutAct_9fa48("231") ? false : stryMutAct_9fa48("230") ? true : (stryCov_9fa48("230", "231", "232"), error && <p role="alert">{error}</p>)}
      {stryMutAct_9fa48("235") ? !error && clips === null || <p role="status">Loading clips…</p> : stryMutAct_9fa48("234") ? false : stryMutAct_9fa48("233") ? true : (stryCov_9fa48("233", "234", "235"), (stryMutAct_9fa48("237") ? !error || clips === null : stryMutAct_9fa48("236") ? true : (stryCov_9fa48("236", "237"), (stryMutAct_9fa48("238") ? error : (stryCov_9fa48("238"), !error)) && (stryMutAct_9fa48("240") ? clips !== null : stryMutAct_9fa48("239") ? true : (stryCov_9fa48("239", "240"), clips === null)))) && <p role="status">Loading clips…</p>)}
      {stryMutAct_9fa48("243") ? clips && clips.length === 0 || <p>{tag ? `No clips tagged "${tag}".` : "No clips yet."}</p> : stryMutAct_9fa48("242") ? false : stryMutAct_9fa48("241") ? true : (stryCov_9fa48("241", "242", "243"), (stryMutAct_9fa48("245") ? clips || clips.length === 0 : stryMutAct_9fa48("244") ? true : (stryCov_9fa48("244", "245"), clips && (stryMutAct_9fa48("247") ? clips.length !== 0 : stryMutAct_9fa48("246") ? true : (stryCov_9fa48("246", "247"), clips.length === 0)))) && <p>{tag ? stryMutAct_9fa48("248") ? `` : (stryCov_9fa48("248"), `No clips tagged "${tag}".`) : stryMutAct_9fa48("249") ? "" : (stryCov_9fa48("249"), "No clips yet.")}</p>)}
      {stryMutAct_9fa48("252") ? clips && clips.length > 0 || <ul aria-label="Clips">
          {clips.map(c => <li key={c.id} aria-label={c.title}>
              <strong>{c.title}</strong>{" "}
              <span>{formatMs(c.startMs)}–{formatMs(c.endMs)}</span>{" "}
              <span>({formatMs(c.endMs - c.startMs)}, {c.frameCount} frames)</span>
              {c.tags.length > 0 && <span> · {c.tags.join(", ")}</span>}
              <button type="button" onClick={() => onPlay(c)} disabled={!game.videoUrl} aria-label={`Watch ${c.title}`}>Watch</button>
              <button type="button" onClick={() => onAdd(c)} aria-label={`Add ${c.title} to playlist`}>Add</button>
            </li>)}
        </ul> : stryMutAct_9fa48("251") ? false : stryMutAct_9fa48("250") ? true : (stryCov_9fa48("250", "251", "252"), (stryMutAct_9fa48("254") ? clips || clips.length > 0 : stryMutAct_9fa48("253") ? true : (stryCov_9fa48("253", "254"), clips && (stryMutAct_9fa48("257") ? clips.length <= 0 : stryMutAct_9fa48("256") ? clips.length >= 0 : stryMutAct_9fa48("255") ? true : (stryCov_9fa48("255", "256", "257"), clips.length > 0)))) && <ul aria-label="Clips">
          {clips.map(stryMutAct_9fa48("258") ? () => undefined : (stryCov_9fa48("258"), c => <li key={c.id} aria-label={c.title}>
              <strong>{c.title}</strong>{stryMutAct_9fa48("259") ? "" : (stryCov_9fa48("259"), " ")}
              <span>{formatMs(c.startMs)}–{formatMs(c.endMs)}</span>{stryMutAct_9fa48("260") ? "" : (stryCov_9fa48("260"), " ")}
              <span>({formatMs(stryMutAct_9fa48("261") ? c.endMs + c.startMs : (stryCov_9fa48("261"), c.endMs - c.startMs))}, {c.frameCount} frames)</span>
              {stryMutAct_9fa48("264") ? c.tags.length > 0 || <span> · {c.tags.join(", ")}</span> : stryMutAct_9fa48("263") ? false : stryMutAct_9fa48("262") ? true : (stryCov_9fa48("262", "263", "264"), (stryMutAct_9fa48("267") ? c.tags.length <= 0 : stryMutAct_9fa48("266") ? c.tags.length >= 0 : stryMutAct_9fa48("265") ? true : (stryCov_9fa48("265", "266", "267"), c.tags.length > 0)) && <span> · {c.tags.join(stryMutAct_9fa48("268") ? "" : (stryCov_9fa48("268"), ", "))}</span>)}
              <button type="button" onClick={stryMutAct_9fa48("269") ? () => undefined : (stryCov_9fa48("269"), () => onPlay(c))} disabled={stryMutAct_9fa48("270") ? game.videoUrl : (stryCov_9fa48("270"), !game.videoUrl)} aria-label={stryMutAct_9fa48("271") ? `` : (stryCov_9fa48("271"), `Watch ${c.title}`)}>Watch</button>
              <button type="button" onClick={stryMutAct_9fa48("272") ? () => undefined : (stryCov_9fa48("272"), () => onAdd(c))} aria-label={stryMutAct_9fa48("273") ? `` : (stryCov_9fa48("273"), `Add ${c.title} to playlist`)}>Add</button>
            </li>))}
        </ul>)}
    </section>;
  }
}