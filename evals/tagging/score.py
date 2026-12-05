"""Score predicted spans against labels, per tag.

A prediction matches a label of the same game and tag when their time overlap
is at least half their union (IoU >= 0.5), one to one, best overlaps first.
Matched pairs are true positives; leftover predictions are false positives and
leftover labels are false negatives. Timing error is how far a matched clip's
start is from the label's: a clip that starts 1 s late cuts into the play.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

from .model import TAGS, Span, iou

MIN_IOU = 0.5


@dataclass
class TagScore:
    tag: str
    true_positives: int = 0
    false_positives: int = 0
    false_negatives: int = 0
    start_errors_ms: list[int] = field(default_factory=list)

    @property
    def precision(self) -> float:
        found = self.true_positives + self.false_positives
        return self.true_positives / found if found else 0.0

    @property
    def recall(self) -> float:
        there = self.true_positives + self.false_negatives
        return self.true_positives / there if there else 0.0

    @property
    def f1(self) -> float:
        p, r = self.precision, self.recall
        return 2 * p * r / (p + r) if p + r else 0.0

    def start_error_ms(self, percentile: float) -> int:
        """Nearest-rank percentile of start errors; 0 with no matches."""
        if not self.start_errors_ms:
            return 0
        ordered = sorted(self.start_errors_ms)
        rank = max(1, math.ceil(percentile / 100 * len(ordered)))
        return ordered[rank - 1]

    def to_json(self) -> dict:
        return {
            "tag": self.tag,
            "truePositives": self.true_positives,
            "falsePositives": self.false_positives,
            "falseNegatives": self.false_negatives,
            "precision": round(self.precision, 4),
            "recall": round(self.recall, 4),
            "f1": round(self.f1, 4),
            "startErrorMsMedian": self.start_error_ms(50),
            "startErrorMsP90": self.start_error_ms(90),
        }


def score(labels: list[Span], predictions: list[Span]) -> dict[str, TagScore]:
    unknown = {p.tag for p in predictions} - set(TAGS)
    if unknown:
        raise ValueError(f"predictions use tags the eval doesn't know: {sorted(unknown)}")

    scores = {tag: TagScore(tag) for tag in TAGS}
    groups: dict[tuple[str, str], tuple[list[Span], list[Span]]] = {}
    for s in labels:
        groups.setdefault((s.game, s.tag), ([], []))[0].append(s)
    for s in predictions:
        groups.setdefault((s.game, s.tag), ([], []))[1].append(s)

    for (_, tag), (truth, guesses) in groups.items():
        pairs = sorted(
            ((iou(t, g), ti, gi) for ti, t in enumerate(truth) for gi, g in enumerate(guesses)
             if t.start_ms < g.end_ms and g.start_ms < t.end_ms),
            reverse=True,
        )
        used_t: set[int] = set()
        used_g: set[int] = set()
        result = scores[tag]
        for overlap, ti, gi in pairs:
            if overlap < MIN_IOU:
                break
            if ti in used_t or gi in used_g:
                continue
            used_t.add(ti)
            used_g.add(gi)
            result.true_positives += 1
            result.start_errors_ms.append(abs(guesses[gi].start_ms - truth[ti].start_ms))
        result.false_negatives += len(truth) - len(used_t)
        result.false_positives += len(guesses) - len(used_g)
    return scores
