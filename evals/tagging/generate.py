"""Make the frozen eval set: synthetic basketball games, as labels and an event feed.

The labels are the plays a person would tag. The event feed is what a tagger
gets to see, and it's imperfect like a real one: timestamps jitter, some events
never arrive, a score lands a moment after its shot, and a whistle doesn't
always say why it blew.

    python3 -m tagging.generate      # rewrites data/; the set is committed, so review the diff
"""
from __future__ import annotations

import json
import random
from pathlib import Path

from .model import Span

GAME_MS = 48 * 60 * 1000
SEED = 20261204
DATA = Path(__file__).resolve().parent.parent / "data"


def game(name: str, rng: random.Random) -> tuple[list[Span], list[dict]]:
    labels: list[Span] = []
    events: list[dict] = []

    def emit(t: int, kind: str, **extra) -> None:
        if rng.random() < 0.03:  # the feed drops a few events
            return
        events.append({"game": name, "t": max(0, t + rng.randint(-150, 150)), "type": kind, **extra})

    t = rng.randint(2_000, 6_000)
    team = 0
    transition = False  # did this possession start off a turnover or a defensive rebound?
    while t < GAME_MS - 30_000:
        start = t
        emit(start, "possession", team=team)
        # Off a turnover or a rebound, a team often runs before the defense sets.
        fast = transition and rng.random() < 0.55
        length = rng.randint(2_500, 6_500) if fast else rng.randint(9_000, 22_000)
        end = start + length
        outcome = rng.choices(["made", "missed", "turnover", "foul"], weights=[45, 33, 14, 8])[0]

        if outcome in ("made", "missed"):
            emit(end, "shot", team=team)
            if fast:
                labels.append(Span(name, "fast break", start, end + 1_500))
            if outcome == "made":
                labels.append(Span(name, "made shot", end - 4_000, end + 2_000))
                emit(end + rng.randint(200, 500), "score", team=team)
                transition = False
            else:
                emit(end + rng.randint(600, 1_500), "rebound", team=1 - team)
                transition = True
            t = end + rng.randint(2_000, 5_000)
        elif outcome == "turnover":
            labels.append(Span(name, "turnover", end - 3_000, end + 3_000))
            emit(end, "turnover", team=team)
            transition = True
            t = end + rng.randint(500, 2_000)
        else:
            labels.append(Span(name, "foul", end - 3_000, end + 2_000))
            # A third of whistles don't say why they blew.
            emit(end, "whistle", reason="foul" if rng.random() < 0.67 else None)
            if rng.random() < 0.6:
                emit(end + rng.randint(20_000, 40_000), "free throw", team=1 - team)
            transition = False
            t = end + rng.randint(25_000, 45_000)
        team = 1 - team

        # Out-of-bounds whistles: no foul, and some don't say so.
        if rng.random() < 0.08:
            emit(t - 500, "whistle", reason="out of bounds" if rng.random() < 0.67 else None)

    events.sort(key=lambda e: e["t"])
    return labels, events


def main() -> None:
    rng = random.Random(SEED)
    labels: list[Span] = []
    events: list[dict] = []
    for i in range(1, 13):
        game_labels, game_events = game(f"game-{i:02d}", rng)
        labels += game_labels
        events += game_events
    DATA.mkdir(exist_ok=True)
    # One play a line, so a change to the set reads as a clean diff.
    rows = ",\n".join(json.dumps(s.to_json(), separators=(",", ":")) for s in labels)
    (DATA / "labels.json").write_text(f"[\n{rows}\n]\n")
    (DATA / "events.jsonl").write_text("".join(json.dumps(e, separators=(",", ":")) + "\n" for e in events))
    print(f"{len(labels)} labeled plays, {len(events)} events")


if __name__ == "__main__":
    main()
