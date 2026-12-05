# AI testing skills

Three agent skills for Playwright testing, each with a deterministic tool that CI tests, so the skills rest on something checkable rather than on an agent's say-so. The skills themselves are in [`.claude/skills/`](../.claude/skills/).

| Skill | What the agent does | The tool it relies on, and how CI proves it |
|---|---|---|
| [`explore-film-room`](../.claude/skills/explore-film-room/SKILL.md) | Explores the app against a charter and files bug reports with a Playwright repro | `explore/score_reports.py` replays each repro 3 times on a fixed build and 3 times on a buggy one. Only a repro that fails on the bug and passes on the fix, every time, scores. CI scores seven sample reports and requires each to get its known verdict. |
| [`triage-playwright-trace`](../.claude/skills/triage-playwright-trace/SKILL.md) | Says whether a failed test is a product bug, test bug, environment or flaky, with evidence | `trace_triage/summarize.py` turns a trace zip into the deciding evidence. CI makes a real .NET Playwright test fail on the buggy build and checks the summary shows the expectation and the `200` that gave the bug away. |
| [`review-playwright-tests`](../.claude/skills/review-playwright-tests/SKILL.md) | Reviews tests for flakiness and for whether they can fail at all | `test_review/lint.py` flags fixed sleeps, `Force`, XPath, positional selectors, read-once assertions, hard-coded URLs and tests with no assertion. CI checks it finds exactly the 8 problems planted in `examples/BadTests.cs`, and nothing in the real suite. |

## Scoring bug reports

An exploring agent can write a convincing report about a bug that isn't there. The scorer holds reports to one standard: **does the repro prove it?** Each repro asserts the correct behavior, so it should fail on the buggy build and pass on the fixed one.

| Verdict | Meaning | Sample |
|---|---|---|
| reproducible | fails on the bug every time, passes on the fix every time | `cross_team_clip`, `tag_case`, `athlete_makes_clip` |
| not a bug | fails on the fixed build too, so the expectation is wrong | `long_clip` (the 5-minute limit is a rule) |
| not reproducible | passes on the buggy build, so it doesn't show the problem | `playlist_total` (never puts a clip in twice) |
| flaky | mixed results on either build | (unit-tested) |
| broken repro | the repro itself errors | `wrong_label` (a label that doesn't exist) |
| incomplete | a required field is missing | `no_repro` |

The score is the share of reports that reproduce: 3 of 7 for the samples, by design.

## Run it

You need the service running twice, fixed and buggy (see the main README), and:

```sh
cd ai-skills
pip install -r requirements-dev.txt && python -m playwright install chromium
python -m pytest -q
FIXED_URL=http://localhost:5080 BUGGY_URL=http://localhost:5081 python -m explore.score_reports explore/reports
python trace_triage/summarize.py path/to/trace.zip
python test_review/lint.py ../tests/FilmRoom.E2ETests
```
