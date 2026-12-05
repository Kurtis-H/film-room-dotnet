# Play-tagging eval

Scores an automatic play tagger against labeled plays, and fails CI when a change makes it worse.

A tagger here is anything that outputs tagged clips: a vision model reading game video, a rules engine reading a stats feed, or a person. The harness doesn't care which. It needs a predictions file:

```json
[{"game": "game-01", "tag": "fast break", "startMs": 412300, "endMs": 418900}]
```

## What it measures

For each tag (`made shot`, `turnover`, `fast break`, `foul`):

- **Precision:** of the clips the tagger made, how many are real plays.
- **Recall:** of the real plays, how many the tagger found.
- **F1**, which combines the two.
- **Start error:** how far a found clip's start is from the play's, as a median and a p90. A clip that starts a second late cuts off the play, even though it "found" it.

A predicted clip matches a labeled play of the same game and tag when their overlap is at least half their combined span (IoU ≥ 0.5). Matching is one to one, best overlaps first, so one long clip can't take credit for two plays.

## The gate

`baseline.json` is the current bar. A report fails when any tag's F1 falls by more than 0.02, its precision or recall by more than 0.03, or its p90 start error rises by more than 150 ms. Small run-to-run wobble passes. Every failure names the tag and the metric. When a change is reviewed and accepted, `run_eval.py --write-baseline` records the new bar in the same PR, so moving it is a visible decision.

## The eval set

`data/` is frozen and committed: 12 synthetic basketball games, with 1,658 labeled plays and the event feed a tagger reads. The feed is imperfect on purpose:
- timestamps jitter
- 3% of events never arrive
- a score lands a beat after its shot
- a third of whistles don't say why they blew

`python3 -m tagging.generate` rebuilds it from a fixed seed, and CI checks that it regenerates byte for byte, so the set can't drift without a diff.

The data is synthetic because this repo has no licensed game film. The harness, the metrics and the gate are the same for a real model on real video; only the predictions file changes.

## The baseline tagger, and proof the gate works

`tagging/tagger.py` is a rules tagger over the event feed. It's the bar a model has to beat:

| Tag | Precision | Recall | F1 | Start error p90 |
|---|---:|---:|---:|---:|
| made shot | 1.000 | 0.968 | 0.984 | 218 ms |
| turnover | 1.000 | 0.967 | 0.983 | 135 ms |
| fast break | 1.000 | 0.916 | 0.956 | 139 ms |
| foul | 0.986 | 0.958 | 0.972 | 133 ms |

`TAGGER_BUGS` switches on three regressions a real tagger change could bring. `prove_regressions.py` requires the gate to fail on exactly the expected tag and metric for each:

| Regression | Gate fails on |
|---|---|
| `late-tags`: every clip 600 ms late | p90 start error, every tag |
| `fouls-need-free-throws`: a whistle is a foul only if free throws follow | foul recall, precision and F1 |
| `greedy-fast-breaks`: any shot within 12 s of getting the ball | fast break precision and F1 |

`late-tags` is the reason timing is gated. Clips 600 ms late still overlap their plays enough to match, so precision and recall don't move at all. An eval that only counted matches would pass a tagger that clips the start off every play.

## Run it

```sh
cd evals
pip install -r requirements-dev.txt
python3 -m pytest -q                                # the metric math
python3 run_eval.py                                 # score the baseline tagger and gate it
python3 run_eval.py --predictions my-model.json     # score anything else
TAGGER_BUGS=late-tags python3 run_eval.py           # watch the gate catch a regression
python3 prove_regressions.py
```
