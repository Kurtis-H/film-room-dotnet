"""The baseline tagger: rules over the event feed, the bar a model has to beat.

TAGGER_BUGS switches on regressions a tagger change could really bring, so CI
can prove the eval gate catches each one (prove_regressions.py):

  late-tags          every clip starts 600 ms late (a buffering change)
  fouls-need-free-throws  a whistle is a foul only if free throws follow
  greedy-fast-breaks  any shot within 12 s of getting the ball is a fast break
"""
from __future__ import annotations

import os

from .model import Span

KNOWN_BUGS = {"late-tags", "fouls-need-free-throws", "greedy-fast-breaks"}


def bugs_from_env() -> set[str]:
    names = {b.strip() for b in os.environ.get("TAGGER_BUGS", "").split(",") if b.strip()}
    if unknown := names - KNOWN_BUGS:
        raise ValueError(f"unknown tagger bugs {sorted(unknown)}; known: {sorted(KNOWN_BUGS)}")
    return names


def tag(events: list[dict], bugs: frozenset[str] | set[str] = frozenset()) -> list[Span]:
    out: list[Span] = []
    late = 600 if "late-tags" in bugs else 0
    fast_break_ms = 12_000 if "greedy-fast-breaks" in bugs else 7_000

    def add(game: str, name: str, start: int, end: int) -> None:
        out.append(Span(game, name, max(0, start + late), end + late))

    by_game: dict[str, list[dict]] = {}
    for e in events:
        by_game.setdefault(e["game"], []).append(e)

    for game, feed in by_game.items():
        feed.sort(key=lambda e: e["t"])
        possession_start: int | None = None
        for i, e in enumerate(feed):
            kind, t = e["type"], e["t"]
            if kind == "possession":
                possession_start = t
            elif kind == "shot":
                if possession_start is not None and t - possession_start <= fast_break_ms:
                    # Only off a turnover or a rebound: look back at what gave the ball up.
                    before = [x["type"] for x in feed[max(0, i - 3):i]]
                    if "turnover" in before or "rebound" in before:
                        add(game, "fast break", possession_start, t + 1_500)
            elif kind == "score":
                # The score lands a beat after the shot; the clip is built around the shot.
                add(game, "made shot", t - 4_300, t + 1_700)
            elif kind == "turnover":
                add(game, "turnover", t - 3_000, t + 3_000)
            elif kind == "whistle":
                reason = e.get("reason")
                if "fouls-need-free-throws" in bugs:
                    follows = [x for x in feed[i + 1:i + 6] if x["t"] - t <= 45_000]
                    is_foul = any(x["type"] == "free throw" for x in follows)
                elif reason is None:
                    # An unexplained whistle: a foul if free throws follow, or play stops long.
                    nxt = next((x for x in feed[i + 1:] if x["type"] == "possession"), None)
                    follows = [x for x in feed[i + 1:i + 6] if x["t"] - t <= 45_000]
                    is_foul = any(x["type"] == "free throw" for x in follows) or (nxt is not None and nxt["t"] - t > 20_000)
                else:
                    is_foul = reason == "foul"
                if is_foul:
                    add(game, "foul", t - 3_000, t + 2_000)
    return out
