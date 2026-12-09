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
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ApiError, createApi, type Api } from "./lib/api";
import { bug } from "./lib/bugs";
import type { Clip, Game, Me } from "./lib/types";
import { ClipForm } from "./components/ClipForm";
import { ClipList } from "./components/ClipList";
import { ClipPlayer } from "./components/ClipPlayer";
import { PlaylistBuilder } from "./components/PlaylistBuilder";
const KEY = stryMutAct_9fa48("0") ? "" : (stryCov_9fa48("0"), "filmroom.apiKey");

/** Sign in with an API key, then pick a game, watch clips and build a playlist. */
export function App({
  makeApi = createApi
}: {
  makeApi?: (key: string) => Api;
}) {
  if (stryMutAct_9fa48("1")) {
    {}
  } else {
    stryCov_9fa48("1");
    const [key, setKey] = useState<string | null>(stryMutAct_9fa48("2") ? () => undefined : (stryCov_9fa48("2"), () => sessionStorage.getItem(KEY)));
    const [me, setMe] = useState<Me | null>(null);
    const [error, setError] = useState<string | null>(null);
    const api = useMemo(stryMutAct_9fa48("3") ? () => undefined : (stryCov_9fa48("3"), () => key ? makeApi(key) : null), stryMutAct_9fa48("4") ? [] : (stryCov_9fa48("4"), [key, makeApi]));
    useEffect(() => {
      if (stryMutAct_9fa48("6")) {
        {}
      } else {
        stryCov_9fa48("6");
        if (stryMutAct_9fa48("9") ? false : stryMutAct_9fa48("8") ? true : stryMutAct_9fa48("7") ? api : (stryCov_9fa48("7", "8", "9"), !api)) return;
        api.me().then(setMe, e => {
          if (stryMutAct_9fa48("11")) {
            {}
          } else {
            stryCov_9fa48("11");
            if (stryMutAct_9fa48("12")) {
              ;
            } else {
              stryCov_9fa48("12");
              sessionStorage.removeItem(KEY);
            }
            if (stryMutAct_9fa48("13")) {
              ;
            } else {
              stryCov_9fa48("13");
              setKey(null);
            }
            setError(e instanceof ApiError ? e.message : stryMutAct_9fa48("15") ? "" : (stryCov_9fa48("15"), "Couldn't sign in."));
          }
        });
      }
    }, stryMutAct_9fa48("16") ? [] : (stryCov_9fa48("16"), [api]));
    if (stryMutAct_9fa48("19") ? !api && !me : stryMutAct_9fa48("18") ? false : stryMutAct_9fa48("17") ? true : (stryCov_9fa48("17", "18", "19"), (stryMutAct_9fa48("20") ? api : (stryCov_9fa48("20"), !api)) || (stryMutAct_9fa48("21") ? me : (stryCov_9fa48("21"), !me)))) {
      if (stryMutAct_9fa48("22")) {
        {}
      } else {
        stryCov_9fa48("22");
        return <SignIn busy={stryMutAct_9fa48("25") ? !!api || !error : stryMutAct_9fa48("24") ? false : stryMutAct_9fa48("23") ? true : (stryCov_9fa48("23", "24", "25"), (stryMutAct_9fa48("26") ? !api : (stryCov_9fa48("26"), !(stryMutAct_9fa48("27") ? api : (stryCov_9fa48("27"), !api)))) && (stryMutAct_9fa48("28") ? error : (stryCov_9fa48("28"), !error)))} error={error} onKey={k => {
          if (stryMutAct_9fa48("29")) {
            {}
          } else {
            stryCov_9fa48("29");
            if (stryMutAct_9fa48("30")) {
              ;
            } else {
              stryCov_9fa48("30");
              sessionStorage.setItem(KEY, k);
            }
            if (stryMutAct_9fa48("31")) {
              ;
            } else {
              stryCov_9fa48("31");
              setError(null);
            }
            if (stryMutAct_9fa48("32")) {
              ;
            } else {
              stryCov_9fa48("32");
              setKey(k);
            }
          }
        }} />;
      }
    }
    return <Workspace api={api} me={me} onSignOut={() => {
      if (stryMutAct_9fa48("33")) {
        {}
      } else {
        stryCov_9fa48("33");
        if (stryMutAct_9fa48("34")) {
          ;
        } else {
          stryCov_9fa48("34");
          sessionStorage.removeItem(KEY);
        }
        if (stryMutAct_9fa48("35")) {
          ;
        } else {
          stryCov_9fa48("35");
          setMe(null);
        }
        if (stryMutAct_9fa48("36")) {
          ;
        } else {
          stryCov_9fa48("36");
          setKey(null);
        }
      }
    }} />;
  }
}
function SignIn({
  onKey,
  error,
  busy
}: {
  onKey: (k: string) => void;
  error: string | null;
  busy: boolean;
}) {
  if (stryMutAct_9fa48("37")) {
    {}
  } else {
    stryCov_9fa48("37");
    const [draft, setDraft] = useState(stryMutAct_9fa48("38") ? "Stryker was here!" : (stryCov_9fa48("38"), ""));
    const submit = (e: FormEvent) => {
      if (stryMutAct_9fa48("39")) {
        {}
      } else {
        stryCov_9fa48("39");
        if (stryMutAct_9fa48("40")) {
          ;
        } else {
          stryCov_9fa48("40");
          e.preventDefault();
        }
        if (stryMutAct_9fa48("43") ? draft : stryMutAct_9fa48("42") ? false : stryMutAct_9fa48("41") ? true : (stryCov_9fa48("41", "42", "43"), draft.trim())) onKey(stryMutAct_9fa48("45") ? draft : (stryCov_9fa48("45"), draft.trim()));
      }
    };
    return <main>
      <h1>Film room</h1>
      <form onSubmit={submit} aria-label="Sign in">
        <label>API key <input type="password" autoComplete="off" value={draft} onChange={stryMutAct_9fa48("46") ? () => undefined : (stryCov_9fa48("46"), e => setDraft(e.target.value))} /></label>
        <button type="submit" disabled={busy}>{busy ? stryMutAct_9fa48("47") ? "" : (stryCov_9fa48("47"), "Signing in…") : stryMutAct_9fa48("48") ? "" : (stryCov_9fa48("48"), "Sign in")}</button>
      </form>
      {stryMutAct_9fa48("51") ? error || <p role="alert">{error}</p> : stryMutAct_9fa48("50") ? false : stryMutAct_9fa48("49") ? true : (stryCov_9fa48("49", "50", "51"), error && <p role="alert">{error}</p>)}
    </main>;
  }
}
function Workspace({
  api,
  me,
  onSignOut
}: {
  api: Api;
  me: Me;
  onSignOut: () => void;
}) {
  if (stryMutAct_9fa48("52")) {
    {}
  } else {
    stryCov_9fa48("52");
    const [games, setGames] = useState<Game[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [game, setGame] = useState<Game | null>(null);
    const [playing, setPlaying] = useState<Clip | null>(null);
    const [items, setItems] = useState<Clip[]>(stryMutAct_9fa48("53") ? ["Stryker was here"] : (stryCov_9fa48("53"), []));
    const [notice, setNotice] = useState<string | null>(null);
    const [refresh, setRefresh] = useState(0);
    const isCoach = bug(stryMutAct_9fa48("54") ? "" : (stryCov_9fa48("54"), "athlete-can-edit")) ? stryMutAct_9fa48("55") ? false : (stryCov_9fa48("55"), true) : stryMutAct_9fa48("58") ? me.role !== "coach" : stryMutAct_9fa48("57") ? false : stryMutAct_9fa48("56") ? true : (stryCov_9fa48("56", "57", "58"), me.role === (stryMutAct_9fa48("59") ? "" : (stryCov_9fa48("59"), "coach")));
    useEffect(() => {
      if (stryMutAct_9fa48("61")) {
        {}
      } else {
        stryCov_9fa48("61");
        api.games().then(setGames, stryMutAct_9fa48("63") ? () => undefined : (stryCov_9fa48("63"), e => setError(e instanceof ApiError ? e.message : stryMutAct_9fa48("64") ? "" : (stryCov_9fa48("64"), "Couldn't load games."))));
      }
    }, stryMutAct_9fa48("65") ? [] : (stryCov_9fa48("65"), [api]));
    const add = (c: Clip) => {
      if (stryMutAct_9fa48("66")) {
        {}
      } else {
        stryCov_9fa48("66");
        if (stryMutAct_9fa48("69") ? !bug("playlist-dupes") || items.some(x => x.id === c.id) : stryMutAct_9fa48("68") ? false : stryMutAct_9fa48("67") ? true : (stryCov_9fa48("67", "68", "69"), (stryMutAct_9fa48("70") ? bug("playlist-dupes") : (stryCov_9fa48("70"), !bug(stryMutAct_9fa48("71") ? "" : (stryCov_9fa48("71"), "playlist-dupes")))) && (stryMutAct_9fa48("72") ? items.every(x => x.id === c.id) : (stryCov_9fa48("72"), items.some(stryMutAct_9fa48("73") ? () => undefined : (stryCov_9fa48("73"), x => stryMutAct_9fa48("76") ? x.id !== c.id : stryMutAct_9fa48("75") ? false : stryMutAct_9fa48("74") ? true : (stryCov_9fa48("74", "75", "76"), x.id === c.id))))))) return setNotice(stryMutAct_9fa48("77") ? `` : (stryCov_9fa48("77"), `${c.title} is already in the playlist.`));
        setItems(stryMutAct_9fa48("79") ? [] : (stryCov_9fa48("79"), [...items, c]));
        setNotice(stryMutAct_9fa48("81") ? `` : (stryCov_9fa48("81"), `Added ${c.title}.`));
      }
    };
    return <main>
      <header>
        <h1>Film room</h1>
        <p>Signed in as a {me.role}. <button type="button" onClick={onSignOut}>Sign out</button></p>
      </header>
      <nav aria-labelledby="games-h">
        <h2 id="games-h">Games</h2>
        {stryMutAct_9fa48("84") ? error || <p role="alert">{error}</p> : stryMutAct_9fa48("83") ? false : stryMutAct_9fa48("82") ? true : (stryCov_9fa48("82", "83", "84"), error && <p role="alert">{error}</p>)}
        {stryMutAct_9fa48("87") ? !error && games === null || <p role="status">Loading games…</p> : stryMutAct_9fa48("86") ? false : stryMutAct_9fa48("85") ? true : (stryCov_9fa48("85", "86", "87"), (stryMutAct_9fa48("89") ? !error || games === null : stryMutAct_9fa48("88") ? true : (stryCov_9fa48("88", "89"), (stryMutAct_9fa48("90") ? error : (stryCov_9fa48("90"), !error)) && (stryMutAct_9fa48("92") ? games !== null : stryMutAct_9fa48("91") ? true : (stryCov_9fa48("91", "92"), games === null)))) && <p role="status">Loading games…</p>)}
        {stryMutAct_9fa48("95") ? games && games.length === 0 || <p>No games yet.{isCoach ? " Upload one to start cutting clips." : ""}</p> : stryMutAct_9fa48("94") ? false : stryMutAct_9fa48("93") ? true : (stryCov_9fa48("93", "94", "95"), (stryMutAct_9fa48("97") ? games || games.length === 0 : stryMutAct_9fa48("96") ? true : (stryCov_9fa48("96", "97"), games && (stryMutAct_9fa48("99") ? games.length !== 0 : stryMutAct_9fa48("98") ? true : (stryCov_9fa48("98", "99"), games.length === 0)))) && <p>No games yet.{isCoach ? stryMutAct_9fa48("100") ? "" : (stryCov_9fa48("100"), " Upload one to start cutting clips.") : stryMutAct_9fa48("101") ? "Stryker was here!" : (stryCov_9fa48("101"), "")}</p>)}
        {stryMutAct_9fa48("104") ? games && games.length > 0 || <ul>
            {games.map(g => <li key={g.id}>
                <button type="button" aria-pressed={game?.id === g.id} onClick={() => {
              setGame(g);
              setPlaying(null);
            }}>{g.opponent}, {g.playedOn}</button>
              </li>)}
          </ul> : stryMutAct_9fa48("103") ? false : stryMutAct_9fa48("102") ? true : (stryCov_9fa48("102", "103", "104"), (stryMutAct_9fa48("106") ? games || games.length > 0 : stryMutAct_9fa48("105") ? true : (stryCov_9fa48("105", "106"), games && (stryMutAct_9fa48("109") ? games.length <= 0 : stryMutAct_9fa48("108") ? games.length >= 0 : stryMutAct_9fa48("107") ? true : (stryCov_9fa48("107", "108", "109"), games.length > 0)))) && <ul>
            {games.map(stryMutAct_9fa48("110") ? () => undefined : (stryCov_9fa48("110"), g => <li key={g.id}>
                <button type="button" aria-pressed={stryMutAct_9fa48("113") ? game?.id !== g.id : stryMutAct_9fa48("112") ? false : stryMutAct_9fa48("111") ? true : (stryCov_9fa48("111", "112", "113"), (stryMutAct_9fa48("114") ? game.id : (stryCov_9fa48("114"), game?.id)) === g.id)} onClick={() => {
              if (stryMutAct_9fa48("115")) {
                {}
              } else {
                stryCov_9fa48("115");
                if (stryMutAct_9fa48("116")) {
                  ;
                } else {
                  stryCov_9fa48("116");
                  setGame(g);
                }
                if (stryMutAct_9fa48("117")) {
                  ;
                } else {
                  stryCov_9fa48("117");
                  setPlaying(null);
                }
              }
            }}>{g.opponent}, {g.playedOn}</button>
              </li>))}
          </ul>)}
      </nav>
      {stryMutAct_9fa48("120") ? game || <>
          {playing && game.videoUrl && <ClipPlayer clip={playing} videoUrl={game.videoUrl} />}
          <ClipList api={api} game={game} onPlay={setPlaying} onAdd={add} refreshKey={refresh} />
          {isCoach && <ClipForm api={api} game={game} onCreated={c => {
          setRefresh(n => n + 1);
          setNotice(`Saved ${c.title}.`);
        }} />}
        </> : stryMutAct_9fa48("119") ? false : stryMutAct_9fa48("118") ? true : (stryCov_9fa48("118", "119", "120"), game && <>
          {stryMutAct_9fa48("123") ? playing && game.videoUrl || <ClipPlayer clip={playing} videoUrl={game.videoUrl} /> : stryMutAct_9fa48("122") ? false : stryMutAct_9fa48("121") ? true : (stryCov_9fa48("121", "122", "123"), (stryMutAct_9fa48("125") ? playing || game.videoUrl : stryMutAct_9fa48("124") ? true : (stryCov_9fa48("124", "125"), playing && game.videoUrl)) && <ClipPlayer clip={playing} videoUrl={game.videoUrl} />)}
          <ClipList api={api} game={game} onPlay={setPlaying} onAdd={add} refreshKey={refresh} />
          {stryMutAct_9fa48("128") ? isCoach || <ClipForm api={api} game={game} onCreated={c => {
          setRefresh(n => n + 1);
          setNotice(`Saved ${c.title}.`);
        }} /> : stryMutAct_9fa48("127") ? false : stryMutAct_9fa48("126") ? true : (stryCov_9fa48("126", "127", "128"), isCoach && <ClipForm api={api} game={game} onCreated={c => {
          if (stryMutAct_9fa48("129")) {
            {}
          } else {
            stryCov_9fa48("129");
            setRefresh(stryMutAct_9fa48("131") ? () => undefined : (stryCov_9fa48("131"), n => stryMutAct_9fa48("132") ? n - 1 : (stryCov_9fa48("132"), n + 1)));
            setNotice(stryMutAct_9fa48("134") ? `` : (stryCov_9fa48("134"), `Saved ${c.title}.`));
          }
        }} />)}
        </>)}
      <PlaylistBuilder api={api} items={items} setItems={setItems} notice={notice} canSave={isCoach} />
    </main>;
  }
}