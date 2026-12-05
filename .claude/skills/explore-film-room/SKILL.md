---
name: explore-film-room
description: Explore the film room app for bugs like a tester with a charter, and file only reports whose Playwright repro fails on the bug and passes on the fix. Use when asked to explore, bug-hunt or do exploratory testing on the film room.
---

# Explore the film room

You are exploring a sports film app: coaches cut clips from game video, tag them and build playlists; athletes watch. Your output is bug reports, and **a report counts only if its repro proves it.** `ai-skills/explore/score_reports.py` replays each repro 3 times against a fixed build and 3 times against the build under test, and gives it a verdict. Aim for every report to be `reproducible`.

## 1. Pick a charter

Explore one area for one risk at a time, and write the charter down first:

- **Access:** can one team see or change another team's film? Can an athlete do a coach's job? Try ids that aren't yours, keys that aren't valid, and the API directly, not just the page.
- **Time and frames:** clips at 0 ms, at the video's end, exactly 5 minutes, backwards, zero length. Frame rates like 30000/1001 far from the start of a game, where 29.97 and 30 fps disagree.
- **Tags and playlists:** case, spaces, duplicates, 10 and 11 tags, the same clip twice in a playlist, a playlist of another team's clip.
- **The page:** what a wrong key shows, what an athlete sees, what a link to someone else's clip shows, error messages that reach the user.

## 2. Explore

Use the running app (`FILMROOM_BASE_URL`, default http://localhost:5080) through Playwright. Make your own team with the admin API (`X-Admin-Key: $FILMROOM_ADMIN_KEY`, `POST /admin/teams`, then `POST /admin/teams/{id}/members`), so you never touch anyone else's data. Note every surprise, then decide which ones are bugs: check what the rule should be (the README's tables and the API's error messages say), and don't report a rule you merely disagree with as a bug.

## 3. Write the report

One JSON file per bug in `ai-skills/explore/reports/`:

```json
{
  "title": "What goes wrong, in a sentence a coach would understand",
  "severity": "critical | major | minor",
  "steps": ["Each action, in order"],
  "expected": "What should happen, and the rule that says so",
  "actual": "What happens instead, exactly (status codes, messages)",
  "repro": "same_name.py"
}
```

And the repro, `same_name.py`:

```python
def repro(page, kit):
    team = kit.new_team()                      # always your own team
    game = kit.new_game(team)
    clip = kit.new_clip(team, game, 1_000, 2_000)
    ...                                        # drive kit.request (the API) or page (the UI)
    assert <what should be true>, "<what was true instead>"
```

Rules for repros:
- **Assert the correct behavior,** so the repro passes once the bug is fixed. A repro that asserts the bug is wrong.
- Wait for state with `expect(locator)...` in the UI, not sleeps.
- Set up everything it needs through the kit. Never depend on data from an earlier run.
- An `AssertionError` means "bug shown". Any other exception means the repro is broken and scores nothing.

## 4. Check before you file

Run the scorer against your report folder with both builds up. Fix or drop anything that isn't `reproducible`:
- `not a bug`: it fails on the fixed build too. Your expectation is wrong, so re-read the rule.
- `not reproducible`: it passes on the buggy build. It doesn't do what triggered the bug.
- `flaky`: mixed results. It's racing something; wait for state.
- `broken repro`: it errored. Read the message.

```sh
FIXED_URL=http://localhost:5080 BUGGY_URL=http://localhost:5081 \
  python3 -m explore.score_reports explore/reports      # from ai-skills/
```

Finish with the scorer's output and one line per report.
