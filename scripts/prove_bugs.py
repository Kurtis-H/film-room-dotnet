#!/usr/bin/env python3
"""Prove every planted bug is caught, by exactly the tests written for it.

For each bug in EXPECTED, run the whole suite with APP_BUGS set to that bug and
read the TRX results. The run must fail exactly the expected tests: a bug no
test catches, or one that breaks tests written for something else, fails CI.
Then the same check for a clean run: nothing may fail.

    python3 scripts/prove_bugs.py          # after: dotnet build -c Release
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

EXPECTED: dict[str, set[str]] = {
    "clip-end-before-start": {"A_clip_must_end_after_it_starts", "A_clip_that_ends_before_it_starts_is_refused"},
    "frame-count-off-by-one": {"Frame_count_is_end_frame_minus_start_frame", "A_clip_reports_its_frames"},
    "cross-team-film": {"Another_team_cannot_see_a_clip"},
    "playlist-duplicates": {"A_clip_can_only_be_in_a_playlist_once", "A_playlist_total_counts_each_clip_once"},
    "tag-case": {"Tags_ignore_case", "Tags_are_stored_once_whatever_the_case"},
    "athlete-can-edit": {"An_athlete_cannot_make_clips"},
    "reel-end-frame-inclusive": {"A_reel_has_exactly_its_clips_frames_in_order"},
    "reel-audio-at-thirty-fps": {"Every_beep_plays_on_its_own_frame"},
    # Black padding is both extra frames and black ones; its silence keeps sound in sync.
    "reel-black-gap": {"A_reel_has_exactly_its_clips_frames_in_order", "Joins_have_no_black_frames"},
}

TRX = "{http://microsoft.com/schemas/VisualStudio/TeamTest/2010}"


def failed_tests(results: Path) -> tuple[set[str], int]:
    """Method names of the failed tests in every TRX file, and how many tests ran."""
    failed: set[str] = set()
    total = 0
    for trx in results.rglob("*.trx"):
        for result in ET.parse(trx).getroot().iter(f"{TRX}UnitTestResult"):
            total += 1
            if result.get("outcome") != "Passed":
                # "FilmRoom.UnitTests.FilmRulesTests.A_clip_must_end(start: 1, end: 0)" -> "A_clip_must_end"
                failed.add(result.get("testName", "").split("(")[0].split(".")[-1])
    return failed, total


def run(bug: str | None) -> tuple[set[str], int]:
    results = Path("results") / (bug or "clean")
    shutil.rmtree(results, ignore_errors=True)
    env = {**os.environ, "APP_BUGS": bug or ""}
    subprocess.run(
        ["dotnet", "test", "--solution", "FilmRoom.slnx", "--no-build", "-c", "Release",
         "--report-xunit-trx", "--results-directory", str(results.resolve())],
        env=env, stdout=subprocess.DEVNULL, check=False,
    )
    return failed_tests(results)


def main() -> int:
    ok = True
    for bug in [None, *EXPECTED]:
        failed, total = run(bug)
        expected = EXPECTED.get(bug, set()) if bug else set()
        if total == 0:
            print(f"BROKEN   {bug or 'clean run'}: no test results found")
            ok = False
        elif failed == expected:
            print(f"caught   {bug}: exactly {sorted(failed)} of {total} tests failed" if bug else f"clean    all {total} tests pass")
        else:
            ok = False
            print(f"MISSED   {bug or 'clean run'} ({total} tests)")
            if missing := expected - failed:
                print(f"         should have failed: {sorted(missing)}")
            if extra := failed - expected:
                print(f"         failed but shouldn't have: {sorted(extra)}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
