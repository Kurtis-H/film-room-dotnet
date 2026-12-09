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
import { useState } from "react";
import { ApiError, type Api } from "../lib/api";
import { formatMs } from "../lib/time";
import type { Clip, Playlist } from "../lib/types";
interface Props {
  api: Api;
  items: Clip[];
  setItems: (c: Clip[]) => void;
  notice: string | null;
  canSave: boolean;
}

/** Order clips, see the total running time, and save the playlist (coaches). */
export function PlaylistBuilder({
  api,
  items,
  setItems,
  notice,
  canSave
}: Props) {
  if (stryMutAct_9fa48("359")) {
    {}
  } else {
    stryCov_9fa48("359");
    const [name, setName] = useState(stryMutAct_9fa48("360") ? "Stryker was here!" : (stryCov_9fa48("360"), ""));
    const [saved, setSaved] = useState<Playlist | null>(null);
    const [error, setError] = useState<string | null>(null);
    const total = items.reduce(stryMutAct_9fa48("361") ? () => undefined : (stryCov_9fa48("361"), (ms, c) => stryMutAct_9fa48("362") ? ms - (c.endMs - c.startMs) : (stryCov_9fa48("362"), ms + (stryMutAct_9fa48("363") ? c.endMs + c.startMs : (stryCov_9fa48("363"), c.endMs - c.startMs)))), 0);
    const move = (i: number, by: number) => {
      if (stryMutAct_9fa48("364")) {
        {}
      } else {
        stryCov_9fa48("364");
        const next = stryMutAct_9fa48("365") ? items : (stryCov_9fa48("365"), items.slice());
        [next[i], next[stryMutAct_9fa48("366") ? i - by : (stryCov_9fa48("366"), i + by)]] = stryMutAct_9fa48("367") ? [] : (stryCov_9fa48("367"), [next[stryMutAct_9fa48("368") ? i - by : (stryCov_9fa48("368"), i + by)], next[i]]);
        if (stryMutAct_9fa48("369")) {
          ;
        } else {
          stryCov_9fa48("369");
          setItems(next);
        }
      }
    };
    async function save() {
      if (stryMutAct_9fa48("370")) {
        {}
      } else {
        stryCov_9fa48("370");
        if (stryMutAct_9fa48("373") ? false : stryMutAct_9fa48("372") ? true : stryMutAct_9fa48("371") ? name.trim() : (stryCov_9fa48("371", "372", "373"), !(stryMutAct_9fa48("374") ? name : (stryCov_9fa48("374"), name.trim())))) return setError(stryMutAct_9fa48("375") ? "" : (stryCov_9fa48("375"), "Name the playlist first."));
        if (stryMutAct_9fa48("376")) {
          ;
        } else {
          stryCov_9fa48("376");
          setError(null);
        }
        try {
          if (stryMutAct_9fa48("377")) {
            {}
          } else {
            stryCov_9fa48("377");
            setSaved(await api.createPlaylist(stryMutAct_9fa48("379") ? name : (stryCov_9fa48("379"), name.trim()), items.map(stryMutAct_9fa48("380") ? () => undefined : (stryCov_9fa48("380"), c => c.id))));
          }
        } catch (e) {
          if (stryMutAct_9fa48("381")) {
            {}
          } else {
            stryCov_9fa48("381");
            setError(e instanceof ApiError ? e.message : stryMutAct_9fa48("383") ? "" : (stryCov_9fa48("383"), "Couldn't save the playlist."));
          }
        }
      }
    }
    return <section aria-labelledby="pl-h">
      <h2 id="pl-h">Playlist</h2>
      <p aria-live="polite">{notice}</p>
      {(stryMutAct_9fa48("386") ? items.length !== 0 : stryMutAct_9fa48("385") ? false : stryMutAct_9fa48("384") ? true : (stryCov_9fa48("384", "385", "386"), items.length === 0)) ? <p>Add clips to build a playlist.</p> : <ol aria-label="Playlist clips">
          {items.map(stryMutAct_9fa48("387") ? () => undefined : (stryCov_9fa48("387"), (c, i) => <li key={c.id}>
              {c.title} ({formatMs(stryMutAct_9fa48("388") ? c.endMs + c.startMs : (stryCov_9fa48("388"), c.endMs - c.startMs))})
              <button type="button" onClick={stryMutAct_9fa48("389") ? () => undefined : (stryCov_9fa48("389"), () => move(i, stryMutAct_9fa48("390") ? +1 : (stryCov_9fa48("390"), -1)))} disabled={stryMutAct_9fa48("393") ? i !== 0 : stryMutAct_9fa48("392") ? false : stryMutAct_9fa48("391") ? true : (stryCov_9fa48("391", "392", "393"), i === 0)} aria-label={stryMutAct_9fa48("394") ? `` : (stryCov_9fa48("394"), `Move ${c.title} up`)}>Up</button>
              <button type="button" onClick={stryMutAct_9fa48("395") ? () => undefined : (stryCov_9fa48("395"), () => move(i, 1))} disabled={stryMutAct_9fa48("398") ? i !== items.length - 1 : stryMutAct_9fa48("397") ? false : stryMutAct_9fa48("396") ? true : (stryCov_9fa48("396", "397", "398"), i === (stryMutAct_9fa48("399") ? items.length + 1 : (stryCov_9fa48("399"), items.length - 1)))} aria-label={stryMutAct_9fa48("400") ? `` : (stryCov_9fa48("400"), `Move ${c.title} down`)}>Down</button>
              <button type="button" onClick={stryMutAct_9fa48("401") ? () => undefined : (stryCov_9fa48("401"), () => setItems(stryMutAct_9fa48("402") ? items : (stryCov_9fa48("402"), items.filter(stryMutAct_9fa48("403") ? () => undefined : (stryCov_9fa48("403"), x => stryMutAct_9fa48("406") ? x.id === c.id : stryMutAct_9fa48("405") ? false : stryMutAct_9fa48("404") ? true : (stryCov_9fa48("404", "405", "406"), x.id !== c.id))))))} aria-label={stryMutAct_9fa48("407") ? `` : (stryCov_9fa48("407"), `Remove ${c.title}`)}>Remove</button>
            </li>))}
        </ol>}
      <p>Total running time: <strong data-testid="total">{formatMs(total)}</strong></p>
      {stryMutAct_9fa48("410") ? canSave && items.length > 0 || <div>
          <label>Playlist name <input value={name} onChange={e => setName(e.target.value)} /></label>
          <button type="button" onClick={save}>Save playlist</button>
        </div> : stryMutAct_9fa48("409") ? false : stryMutAct_9fa48("408") ? true : (stryCov_9fa48("408", "409", "410"), (stryMutAct_9fa48("412") ? canSave || items.length > 0 : stryMutAct_9fa48("411") ? true : (stryCov_9fa48("411", "412"), canSave && (stryMutAct_9fa48("415") ? items.length <= 0 : stryMutAct_9fa48("414") ? items.length >= 0 : stryMutAct_9fa48("413") ? true : (stryCov_9fa48("413", "414", "415"), items.length > 0)))) && <div>
          <label>Playlist name <input value={name} onChange={stryMutAct_9fa48("416") ? () => undefined : (stryCov_9fa48("416"), e => setName(e.target.value))} /></label>
          <button type="button" onClick={save}>Save playlist</button>
        </div>)}
      {stryMutAct_9fa48("419") ? error || <p role="alert">{error}</p> : stryMutAct_9fa48("418") ? false : stryMutAct_9fa48("417") ? true : (stryCov_9fa48("417", "418", "419"), error && <p role="alert">{error}</p>)}
      {stryMutAct_9fa48("422") ? saved || <p role="status">Saved "{saved.name}": {saved.clips.length} clips, {formatMs(saved.totalMs)}.</p> : stryMutAct_9fa48("421") ? false : stryMutAct_9fa48("420") ? true : (stryCov_9fa48("420", "421", "422"), saved && <p role="status">Saved "{saved.name}": {saved.clips.length} clips, {formatMs(saved.totalMs)}.</p>)}
    </section>;
  }
}