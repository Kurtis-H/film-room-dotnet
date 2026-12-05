"""The metric math, on cases small enough to check by hand."""
import pytest

from tagging.gate import regressions
from tagging.model import Span, iou
from tagging.score import score


def s(start, end, tag="turnover", game="g"):
    return Span(game, tag, start, end)


def test_iou_is_overlap_over_union():
    assert iou(s(0, 10), s(5, 15)) == pytest.approx(5 / 15)
    assert iou(s(0, 10), s(0, 10)) == 1
    assert iou(s(0, 10), s(10, 20)) == 0


def test_a_close_prediction_is_a_true_positive_with_its_start_error():
    result = score([s(1_000, 7_000)], [s(1_400, 7_400)])["turnover"]
    assert (result.true_positives, result.false_positives, result.false_negatives) == (1, 0, 0)
    assert result.start_errors_ms == [400]


def test_too_little_overlap_is_a_miss_and_a_false_alarm():
    result = score([s(0, 6_000)], [s(4_000, 10_000)])["turnover"]  # IoU 0.2
    assert (result.true_positives, result.false_positives, result.false_negatives) == (0, 1, 1)


def test_one_prediction_cant_match_two_plays():
    result = score([s(0, 6_000), s(500, 6_500)], [s(200, 6_200)])["turnover"]
    assert (result.true_positives, result.false_negatives) == (1, 1)


def test_matching_takes_the_best_overlaps_first():
    # Taking each label's first good-enough guess pairs label 0 with guess 0 (IoU 0.54),
    # leaving label 1 only guess 1 (IoU 0.36): one match. Best overlaps first finds two.
    labels = [s(0, 10_000), s(4_000, 14_000)]
    guesses = [s(3_000, 13_000), s(0, 9_000)]
    result = score(labels, guesses)["turnover"]
    assert result.true_positives == 2


def test_tags_and_games_never_match_each_other():
    result = score([s(0, 6_000, game="a")], [s(0, 6_000, game="b")])["turnover"]
    assert (result.true_positives, result.false_positives, result.false_negatives) == (0, 1, 1)
    scores = score([s(0, 6_000, tag="foul")], [s(0, 6_000, tag="turnover")])
    assert scores["foul"].false_negatives == 1 and scores["turnover"].false_positives == 1


def test_precision_recall_and_f1():
    result = score([s(0, 6_000), s(10_000, 16_000)], [s(0, 6_000), s(30_000, 36_000), s(50_000, 56_000)])["turnover"]
    assert result.precision == pytest.approx(1 / 3)
    assert result.recall == pytest.approx(1 / 2)
    assert result.f1 == pytest.approx(0.4)


def test_nothing_predicted_scores_zero_not_an_error():
    result = score([s(0, 6_000)], [])["turnover"]
    assert (result.precision, result.recall, result.f1) == (0, 0, 0)


def test_p90_is_a_nearest_rank_percentile():
    result = score([s(i * 10_000, i * 10_000 + 6_000) for i in range(10)],
                   [s(i * 10_000 + 100 * i, i * 10_000 + 6_000 + 100 * i) for i in range(10)])["turnover"]
    assert result.start_error_ms(50) == 400
    assert result.start_error_ms(90) == 800


def test_an_unknown_tag_is_an_error_not_ignored():
    with pytest.raises(ValueError, match="dunk"):
        score([], [s(0, 1_000, tag="dunk")])


def test_a_backwards_span_is_refused():
    with pytest.raises(ValueError, match="end after it starts"):
        Span.from_json({"game": "g", "tag": "foul", "startMs": 5, "endMs": 5})


def row(tag="foul", f1=0.9, precision=0.9, recall=0.9, p90=200):
    return {"tag": tag, "f1": f1, "precision": precision, "recall": recall, "startErrorMsP90": p90}


def test_the_gate_lets_small_wobbles_through():
    assert regressions({"tags": [row(f1=0.885, p90=340)]}, {"tags": [row()]}) == []


def test_the_gate_names_the_tag_and_metric_that_fell():
    problems = regressions({"tags": [row(recall=0.8, p90=400)]}, {"tags": [row()]})
    assert problems == ["foul: recall fell from 0.900 to 0.800", "foul: p90 start error rose from 200 ms to 400 ms"]


def test_a_tag_that_disappears_is_a_regression():
    assert regressions({"tags": []}, {"tags": [row()]}) == ["foul: no longer scored"]
