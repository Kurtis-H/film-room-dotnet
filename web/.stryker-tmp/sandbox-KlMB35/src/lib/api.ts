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
import { bug } from "./bugs";
import type { Clip, Game, Me, Playlist } from "./types";

/** An error the API explained (RFC 9457 problem details), or a network failure. */
export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = stryMutAct_9fa48("423") ? "" : (stryCov_9fa48("423"), "ApiError");
  }
}
export interface Api {
  me(): Promise<Me>;
  games(): Promise<Game[]>;
  clips(gameId: number, tag?: string): Promise<Clip[]>;
  createClip(gameId: number, body: {
    title: string;
    startMs: number;
    endMs: number;
    tags: string[];
  }): Promise<Clip>;
  createPlaylist(name: string, clipIds: number[]): Promise<Playlist>;
}
export function createApi(apiKey: string, base = stryMutAct_9fa48("424") ? `` : (stryCov_9fa48("424"), `${location.origin}/api`)): Api {
  if (stryMutAct_9fa48("425")) {
    {}
  } else {
    stryCov_9fa48("425");
    async function call<T>(path: string, init?: {
      method?: string;
      body?: unknown;
    }): Promise<T> {
      if (stryMutAct_9fa48("426")) {
        {}
      } else {
        stryCov_9fa48("426");
        let res: Response;
        try {
          if (stryMutAct_9fa48("427")) {
            {}
          } else {
            stryCov_9fa48("427");
            res = await fetch(stryMutAct_9fa48("428") ? base - path : (stryCov_9fa48("428"), base + path), stryMutAct_9fa48("429") ? {} : (stryCov_9fa48("429"), {
              method: stryMutAct_9fa48("430") ? init?.method && "GET" : (stryCov_9fa48("430"), (stryMutAct_9fa48("431") ? init.method : (stryCov_9fa48("431"), init?.method)) ?? (stryMutAct_9fa48("432") ? "" : (stryCov_9fa48("432"), "GET"))),
              headers: stryMutAct_9fa48("433") ? {} : (stryCov_9fa48("433"), {
                "Content-Type": stryMutAct_9fa48("434") ? "" : (stryCov_9fa48("434"), "application/json"),
                "X-Api-Key": apiKey
              }),
              body: (stryMutAct_9fa48("437") ? init?.body !== undefined : stryMutAct_9fa48("436") ? false : stryMutAct_9fa48("435") ? true : (stryCov_9fa48("435", "436", "437"), (stryMutAct_9fa48("438") ? init.body : (stryCov_9fa48("438"), init?.body)) === undefined)) ? undefined : JSON.stringify(init.body)
            }));
          }
        } catch {
          if (stryMutAct_9fa48("439")) {
            {}
          } else {
            stryCov_9fa48("439");
            throw new ApiError(0, stryMutAct_9fa48("441") ? "" : (stryCov_9fa48("441"), "Can't reach the film room. Check your connection and try again."));
          }
        }
        const json = (stryMutAct_9fa48("442") ? res.headers.get("content-type").includes("json") : (stryCov_9fa48("442"), res.headers.get(stryMutAct_9fa48("443") ? "" : (stryCov_9fa48("443"), "content-type"))?.includes(stryMutAct_9fa48("444") ? "" : (stryCov_9fa48("444"), "json")))) ? await res.json() : null;
        if (stryMutAct_9fa48("447") ? false : stryMutAct_9fa48("446") ? true : stryMutAct_9fa48("445") ? res.ok : (stryCov_9fa48("445", "446", "447"), !res.ok)) {
          if (stryMutAct_9fa48("448")) {
            {}
          } else {
            stryCov_9fa48("448");
            const detail = (stryMutAct_9fa48("451") ? json || typeof json.detail === "string" : stryMutAct_9fa48("450") ? false : stryMutAct_9fa48("449") ? true : (stryCov_9fa48("449", "450", "451"), json && (stryMutAct_9fa48("453") ? typeof json.detail !== "string" : stryMutAct_9fa48("452") ? true : (stryCov_9fa48("452", "453"), typeof json.detail === (stryMutAct_9fa48("454") ? "" : (stryCov_9fa48("454"), "string")))))) ? json.detail : stryMutAct_9fa48("455") ? `` : (stryCov_9fa48("455"), `The film room answered ${res.status}.`);
            throw new ApiError(res.status, (stryMutAct_9fa48("459") ? res.status !== 401 : stryMutAct_9fa48("458") ? false : stryMutAct_9fa48("457") ? true : (stryCov_9fa48("457", "458", "459"), res.status === 401)) ? stryMutAct_9fa48("460") ? "" : (stryCov_9fa48("460"), "That API key isn't recognised.") : detail);
          }
        }
        return json as T;
      }
    }
    const list = async <T,>(p: Promise<T[]>): Promise<T[]> => {
      if (stryMutAct_9fa48("461")) {
        {}
      } else {
        stryCov_9fa48("461");
        if (stryMutAct_9fa48("464") ? false : stryMutAct_9fa48("463") ? true : stryMutAct_9fa48("462") ? bug("errors-swallowed") : (stryCov_9fa48("462", "463", "464"), !bug(stryMutAct_9fa48("465") ? "" : (stryCov_9fa48("465"), "errors-swallowed")))) return p;
        try {
          if (stryMutAct_9fa48("466")) {
            {}
          } else {
            stryCov_9fa48("466");
            return await p;
          }
        } catch {
          if (stryMutAct_9fa48("467")) {
            {}
          } else {
            stryCov_9fa48("467");
            return stryMutAct_9fa48("468") ? ["Stryker was here"] : (stryCov_9fa48("468"), []);
          }
        }
      }
    };
    return stryMutAct_9fa48("469") ? {} : (stryCov_9fa48("469"), {
      me: stryMutAct_9fa48("470") ? () => undefined : (stryCov_9fa48("470"), () => call<Me>(stryMutAct_9fa48("471") ? "" : (stryCov_9fa48("471"), "/me"))),
      games: stryMutAct_9fa48("472") ? () => undefined : (stryCov_9fa48("472"), () => list(call<Game[]>(stryMutAct_9fa48("473") ? "" : (stryCov_9fa48("473"), "/games")))),
      clips: stryMutAct_9fa48("474") ? () => undefined : (stryCov_9fa48("474"), (gameId, tag) => list(call<Clip[]>(stryMutAct_9fa48("475") ? `` : (stryCov_9fa48("475"), `/games/${gameId}/clips${tag ? stryMutAct_9fa48("476") ? `` : (stryCov_9fa48("476"), `?tag=${encodeURIComponent(tag)}`) : stryMutAct_9fa48("477") ? "Stryker was here!" : (stryCov_9fa48("477"), "")}`)))),
      createClip: stryMutAct_9fa48("478") ? () => undefined : (stryCov_9fa48("478"), (gameId, body) => call<Clip>(stryMutAct_9fa48("479") ? `` : (stryCov_9fa48("479"), `/games/${gameId}/clips`), stryMutAct_9fa48("480") ? {} : (stryCov_9fa48("480"), {
        method: stryMutAct_9fa48("481") ? "" : (stryCov_9fa48("481"), "POST"),
        body
      }))),
      createPlaylist: stryMutAct_9fa48("482") ? () => undefined : (stryCov_9fa48("482"), (name, clipIds) => call<Playlist>(stryMutAct_9fa48("483") ? "" : (stryCov_9fa48("483"), "/playlists"), stryMutAct_9fa48("484") ? {} : (stryCov_9fa48("484"), {
        method: stryMutAct_9fa48("485") ? "" : (stryCov_9fa48("485"), "POST"),
        body: stryMutAct_9fa48("486") ? {} : (stryCov_9fa48("486"), {
          name,
          clipIds
        })
      })))
    });
  }
}