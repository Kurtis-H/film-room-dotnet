"""The deterministic tools behind the skills."""
from pathlib import Path

import pytest

from explore.score_reports import classify
from test_review.lint import lint, without_comment
from trace_triage.summarize import summarize

HERE = Path(__file__).resolve().parent.parent


@pytest.mark.parametrize(
    ("fixed", "buggy", "verdict"),
    [
        (["pass"] * 3, ["fail"] * 3, "reproducible"),
        (["fail"] * 3, ["fail"] * 3, "not a bug"),
        (["pass"] * 3, ["pass"] * 3, "not reproducible"),
        (["pass"] * 3, ["fail", "pass", "fail"], "flaky"),
        (["pass", "fail", "pass"], ["fail"] * 3, "flaky"),
        (["pass"] * 3, ["fail", "error", "fail"], "broken repro"),
    ],
)
def test_a_report_is_judged_by_both_builds_every_time(fixed, buggy, verdict):
    assert classify(fixed, buggy) == verdict


def test_a_count_shows_its_number_and_text_assertions_ignore_it():
    from trace_triage.summarize import _expected

    assert _expected({"expression": "to.have.count", "expectedNumber": 2}) == ["2"]
    assert _expected({"expression": "to.have.text", "expectedNumber": 0, "expectedText": [{"string": "Saved"}]}) == ["Saved"]


def test_the_summary_shows_what_was_expected_and_what_was_there():
    summary = summarize(HERE / "trace_triage" / "fixtures" / "expect-failed.zip")
    assert "- **Step:** Expect \"to_have_text\"" in summary
    assert "- **Locator:** `#msg`" in summary
    assert "- **Expected:** 'No clip with that id.'" in summary
    assert "- **Found instead:** \"Loaded 404\"" in summary
    assert "- `GET /missing.json` -> 404" in summary
    assert "error: load failed 404" in summary


def test_the_linter_finds_exactly_the_planted_problems():
    path = HERE / "test_review" / "examples" / "BadTests.cs"
    found = {(line, rule) for line, rule in lint(path)}
    rules = {rule for _, rule in found}
    assert rules == {"fixed-sleep", "forced-action", "xpath-selector", "positional-selector",
                     "snapshot-assertion", "hardcoded-url", "no-assertion"}
    assert len(found) == 8


@pytest.mark.parametrize(
    ("line", "code"),
    [
        ('await Page.GotoAsync("http://x/"); // note', 'await Page.GotoAsync("http://x/"); '),
        ('var a = "a // b";', 'var a = "a // b";'),
        ('var a = "say \\"hi\\" // still a string"; // gone', 'var a = "say \\"hi\\" // still a string"; '),
    ],
)
def test_a_comment_starts_only_outside_strings(line, code):
    assert without_comment(line) == code
