#!/usr/bin/env python3
"""Prove the eval gate catches each planted tagger regression, and only where it should.

For each bug, the gate must fail on exactly the expected (tag, metric) pairs.
The clean tagger must pass.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from tagging.gate import regressions
from tagging.model import Span
from tagging.score import score
from tagging.tagger import tag

HERE = Path(__file__).resolve().parent
TIMING = "p90 start error"

EXPECTED: dict[str | None, set[tuple[str, str]]] = {
    None: set(),
    # IoU still matches clips 600 ms late, so precision and recall don't move: only timing catches it.
    "late-tags": {(t, TIMING) for t in ("made shot", "turnover", "fast break", "foul")},
    "fouls-need-free-throws": {("foul", "f1"), ("foul", "precision"), ("foul", "recall")},
    "greedy-fast-breaks": {("fast break", "f1"), ("fast break", "precision")},
}


def main() -> int:
    labels = [Span.from_json(r) for r in json.loads((HERE / "data" / "labels.json").read_text())]
    events = [json.loads(line) for line in (HERE / "data" / "events.jsonl").read_text().splitlines() if line]
    baseline = json.loads((HERE / "baseline.json").read_text())
    ok = True
    for bug, expected in EXPECTED.items():
        report = {"tags": [s.to_json() for s in score(labels, tag(events, {bug} if bug else set())).values()]}
        found = set()
        for problem in regressions(report, baseline):
            match = re.match(r"(?P<tag>[^:]+): (?P<metric>p90 start error|f1|precision|recall|no longer scored)", problem)
            found.add((match["tag"], match["metric"]) if match else (problem, "?"))
        name = bug or "clean tagger"
        if found == expected:
            print(f"caught   {name}: {sorted(found)}" if bug else "clean    the baseline tagger passes the gate")
        else:
            ok = False
            print(f"MISSED   {name}")
            if missing := expected - found:
                print(f"         should have failed: {sorted(missing)}")
            if extra := found - expected:
                print(f"         failed but shouldn't have: {sorted(extra)}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
