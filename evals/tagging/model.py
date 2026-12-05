"""The shapes everything shares: a tagged span of game time."""
from __future__ import annotations

from dataclasses import dataclass

TAGS = ("made shot", "turnover", "fast break", "foul")


@dataclass(frozen=True)
class Span:
    """A tag on a stretch of one game's video, in milliseconds."""

    game: str
    tag: str
    start_ms: int
    end_ms: int

    def to_json(self) -> dict:
        return {"game": self.game, "tag": self.tag, "startMs": self.start_ms, "endMs": self.end_ms}

    @staticmethod
    def from_json(row: dict) -> "Span":
        span = Span(str(row["game"]), str(row["tag"]), int(row["startMs"]), int(row["endMs"]))
        if span.end_ms <= span.start_ms:
            raise ValueError(f"a span must end after it starts: {row}")
        return span


def iou(a: Span, b: Span) -> float:
    """Overlap over union of two spans' time; 0 when they don't touch."""
    overlap = min(a.end_ms, b.end_ms) - max(a.start_ms, b.start_ms)
    if overlap <= 0:
        return 0.0
    union = max(a.end_ms, b.end_ms) - min(a.start_ms, b.start_ms)
    return overlap / union
