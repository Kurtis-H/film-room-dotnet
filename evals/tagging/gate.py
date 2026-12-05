"""The regression gate: a new report may not be meaningfully worse than the baseline.

Small wobbles pass; real drops fail, per tag, with a reason that names the tag
and the metric. Getting better passes, and `run_eval.py --write-baseline`
records the new bar once a change is reviewed.
"""
from __future__ import annotations

# How much worse a metric may get before it counts as a regression.
MAX_F1_DROP = 0.02
MAX_PRECISION_DROP = 0.03
MAX_RECALL_DROP = 0.03
MAX_P90_START_ERROR_RISE_MS = 150


def regressions(report: dict, baseline: dict) -> list[str]:
    problems: list[str] = []
    now = {row["tag"]: row for row in report["tags"]}
    for old in baseline["tags"]:
        tag = old["tag"]
        new = now.get(tag)
        if new is None:
            problems.append(f"{tag}: no longer scored")
            continue
        for metric, allowed in (("f1", MAX_F1_DROP), ("precision", MAX_PRECISION_DROP), ("recall", MAX_RECALL_DROP)):
            if new[metric] < old[metric] - allowed:
                problems.append(f"{tag}: {metric} fell from {old[metric]:.3f} to {new[metric]:.3f}")
        rise = new["startErrorMsP90"] - old["startErrorMsP90"]
        if rise > MAX_P90_START_ERROR_RISE_MS:
            problems.append(f"{tag}: p90 start error rose from {old['startErrorMsP90']} ms to {new['startErrorMsP90']} ms")
    return problems
