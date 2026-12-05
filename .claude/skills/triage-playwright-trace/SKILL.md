---
name: triage-playwright-trace
description: Triage a failed Playwright test from its trace zip into product bug, test bug, environment or flaky, with the evidence. Use when a Playwright test fails in CI or locally and there is a trace, or when asked why a test failed.
---

# Triage a Playwright trace

A failed test is one of four things, and each needs a different person to act. Your job is to say which one, with evidence, so nobody has to open the trace to agree with you.

## 1. Summarize the trace

```sh
python3 ai-skills/trace_triage/summarize.py path/to/trace.zip
```

This gives you the failed step (what it expected, what it found, the element), the steps before it, console errors and the API calls with status codes. The film room suite saves traces of failed tests to `traces/` next to the test binaries, and CI uploads them as `playwright-traces`. Open the full trace (`playwright show-trace`) only if the summary leaves the question open.

## 2. Decide

| Verdict | The evidence looks like |
|---|---|
| **Product bug** | The app did the wrong thing. An API call returned the wrong status or data (`GET /clips/12 -> 200` where another team's clip should be `404`), or the page showed wrong content from right data. The test's expectation matches a documented rule. |
| **Test bug** | The app was right and the test was wrong: a stale locator ("never found" after a label changed), an expectation that contradicts the rule, data from another test, an assertion that doesn't wait. |
| **Environment** | The app couldn't be reached or wasn't ready: connection refused, a `5xx` on everything, a missing file under `/media/`, a browser that didn't launch. Nothing about this test in particular. |
| **Flaky** | It passes on a re-run with nothing changed, or the trace shows a race: the expected value appeared just after the timeout, or an action ran before the page settled. Name the race. Flaky is a finding, not a verdict to stop at: say what to wait for instead. |

Check the rule before calling a product bug: the README's tables, the API's error messages, and the unit tests in `tests/FilmRoom.UnitTests` say what the product promises.

## 3. Report

```
Verdict: <product bug | test bug | environment | flaky>
Test: <test name>
What failed: <step, expected vs found, in one line>
Evidence: <the 2 or 3 lines from the summary that decide it, quoted>
Next step: <who does what: the fix, the test change, the infra check, or what to wait for>
```

Keep it short. Quote the evidence; don't paraphrase status codes or messages.
