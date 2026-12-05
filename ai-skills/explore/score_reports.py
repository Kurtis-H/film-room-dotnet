#!/usr/bin/env python3
"""Score exploratory bug reports by whether they reproduce.

An exploring agent (or person) files reports with a Playwright repro. A report
earns credit only if its repro fails on the buggy build and passes on the
fixed one, every time. Each repro runs RUNS times against each build:

  reproducible      fails on buggy every time, passes on fixed every time
  not a bug         fails on the fixed build too: the expectation is wrong
  not reproducible  passes on the buggy build: it doesn't show the problem
  flaky             mixed results on either build: can't be trusted yet
  broken repro      the repro itself errors (setup failed, bad locator API...)
  incomplete        the report is missing a required field

    FIXED_URL=http://localhost:5080 BUGGY_URL=http://localhost:5081 \\
      python3 -m explore.score_reports explore/reports [--expect explore/reports/expected.json]
"""
from __future__ import annotations

import importlib.util
import json
import os
import sys
from pathlib import Path

RUNS = 3
REQUIRED = ("title", "severity", "steps", "expected", "actual", "repro")


def classify(fixed: list[str], buggy: list[str]) -> str:
    """Each list holds 'pass', 'fail' (assertion) or 'error' (anything else) per run."""
    if "error" in fixed or "error" in buggy:
        return "broken repro"
    if len(set(fixed)) > 1 or len(set(buggy)) > 1:
        return "flaky"
    if fixed[0] == "fail":
        return "not a bug"
    if buggy[0] == "pass":
        return "not reproducible"
    return "reproducible"


def load_repro(path: Path):
    spec = importlib.util.spec_from_file_location(f"repro_{path.stem}", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.repro


def run_once(browser, base_url: str, repro) -> tuple[str, str]:
    from explore.kit import Kit

    context = browser.new_context(base_url=base_url)
    context.set_default_timeout(5_000)
    try:
        repro(context.new_page(), Kit(context.request))
        return "pass", ""
    except AssertionError as e:
        return "fail", str(e).splitlines()[0] if str(e) else "assertion failed"
    except Exception as e:  # noqa: BLE001 - any other failure means the repro is broken
        return "error", f"{type(e).__name__}: {str(e).splitlines()[0] if str(e) else ''}"
    finally:
        context.close()


def main(argv: list[str]) -> int:
    from playwright.sync_api import sync_playwright

    folder = Path(argv[0])
    expect_file = Path(argv[argv.index("--expect") + 1]) if "--expect" in argv else None
    fixed_url = os.environ.get("FIXED_URL", "http://localhost:5080")
    buggy_url = os.environ.get("BUGGY_URL", "http://localhost:5081")

    verdicts: dict[str, str] = {}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for path in sorted(folder.glob("*.json")):
            if path.name == "expected.json":
                continue
            report = json.loads(path.read_text())
            if missing := [f for f in REQUIRED if not report.get(f)]:
                verdicts[path.stem] = "incomplete"
                print(f"{path.stem:28} incomplete: missing {', '.join(missing)}")
                continue
            repro = load_repro(folder / report["repro"])
            fixed = [run_once(browser, fixed_url, repro) for _ in range(RUNS)]
            buggy = [run_once(browser, buggy_url, repro) for _ in range(RUNS)]
            verdict = classify([o for o, _ in fixed], [o for o, _ in buggy])
            verdicts[path.stem] = verdict
            why = next((m for o, m in buggy + fixed if m), "")
            print(f"{path.stem:28} {verdict:17} {report['title']}" + (f"\n{'':46}{why}" if why and verdict != "reproducible" else ""))
        browser.close()

    good = sum(v == "reproducible" for v in verdicts.values())
    print(f"\nScore: {good} of {len(verdicts)} reports reproduce.")
    if expect_file:
        expected = json.loads(expect_file.read_text())
        if verdicts != expected:
            for name in sorted(set(expected) | set(verdicts)):
                if expected.get(name) != verdicts.get(name):
                    print(f"WRONG    {name}: expected {expected.get(name)}, got {verdicts.get(name)}")
            return 1
        print("Every verdict is the expected one.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
