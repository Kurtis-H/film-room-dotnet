#!/usr/bin/env python3
"""Score a tagger against the frozen labels and hold it to the baseline.

    python3 run_eval.py                            # the baseline tagger, on the event feed
    python3 run_eval.py --predictions model.json   # any tagger's output: [{game, tag, startMs, endMs}]
    python3 run_eval.py --write-baseline           # after review: this report becomes the bar

Exits 1 if any tag regressed past the gate's tolerances (tagging/gate.py).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from tagging.gate import regressions
from tagging.model import Span
from tagging.score import MIN_IOU, score
from tagging.tagger import bugs_from_env, tag

HERE = Path(__file__).resolve().parent


def markdown(report: dict, problems: list[str]) -> str:
    lines = [
        f"### Play tagging: {report['labels']} labeled plays, {report['predictions']} predictions (IoU >= {MIN_IOU})",
        "",
        "| Tag | Precision | Recall | F1 | Start error, median | Start error, p90 | TP | FP | FN |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for r in report["tags"]:
        lines.append(
            f"| {r['tag']} | {r['precision']:.3f} | {r['recall']:.3f} | {r['f1']:.3f} | "
            f"{r['startErrorMsMedian']} ms | {r['startErrorMsP90']} ms | "
            f"{r['truePositives']} | {r['falsePositives']} | {r['falseNegatives']} |"
        )
    lines.append("")
    lines += [f"- **Regression:** {p}" for p in problems] or ["No regressions against the baseline."]
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--predictions", type=Path, help="a tagger's output; default: run the baseline tagger")
    parser.add_argument("--baseline", type=Path, default=HERE / "baseline.json")
    parser.add_argument("--report", type=Path, help="also write the report as JSON")
    parser.add_argument("--write-baseline", action="store_true")
    args = parser.parse_args()

    labels = [Span.from_json(r) for r in json.loads((HERE / "data" / "labels.json").read_text())]
    if args.predictions:
        predictions = [Span.from_json(r) for r in json.loads(args.predictions.read_text())]
    else:
        events = [json.loads(line) for line in (HERE / "data" / "events.jsonl").read_text().splitlines() if line]
        predictions = tag(events, bugs_from_env())

    scores = score(labels, predictions)
    report = {"labels": len(labels), "predictions": len(predictions), "tags": [s.to_json() for s in scores.values()]}
    if args.report:
        args.report.write_text(json.dumps(report, indent=2) + "\n")
    if args.write_baseline:
        args.baseline.write_text(json.dumps(report, indent=2) + "\n")
        print(f"wrote {args.baseline}")
        return 0

    problems = regressions(report, json.loads(args.baseline.read_text()))
    print(markdown(report, problems))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
