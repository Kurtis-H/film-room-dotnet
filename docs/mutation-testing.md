# Mutation testing

Stryker.NET changes the rules one small piece at a time (a `<` becomes `<=`, a message becomes empty, a `-` becomes `+`) and runs the tests against each change. A change the tests don't notice is a gap: the code could break that way and CI would stay green.

## What it covers

- `src/FilmRoom.Api/FilmRules.cs`, the clip, frame, tag and playlist rules.
- `src/FilmRoom.Api/Reels/`, the ffmpeg command that cuts a highlight reel.

These two are the logic. Endpoints, SQL and the page are covered by the API, contract and Playwright tests, which are too slow to run once per mutant.

The tests used are the unit tests and the video tests. Both run on xUnit.net v3 with Microsoft Testing Platform, so Stryker uses its MTP runner (`"test-runner": "mtp"`). The default VSTest runner can't find a test host for these projects.

## Running it

CI runs it weekly, on demand, and on any pull request that touches the covered code or its tests (`.github/workflows/mutation.yml`). The run fails if the score drops below the `break` threshold in `stryker-config.json`. The full HTML report is kept as an artifact. The step after Stryker lists every surviving mutant in the log, with file, line and change, so the gaps can be read without downloading anything.

Locally, with the .NET 10 SDK and ffmpeg:

```
dotnet tool restore
cd tests/FilmRoom.UnitTests
dotnet stryker --config-file ../../stryker-config.json
```

Stryker runs from the unit test project's folder. At the repo root it finds `FilmRoom.slnx` and switches to solution mode, which would also run every other test project against every mutant.

## Score

| Run | Score | Note |
|---|---|---|
| First run | 80.15% | 109 of 136 tested mutants killed. |
| After the first fixes | 91.91% | 125 of 136. The floor went up to 85%. |
| After pinning the encoder options | 93.38% | 127 of 136. All 9 left are planted-bug branches. |

The first run's survivors were three kinds:

- **Messages never checked.** Tests asserted that a problem was reported, not what it said, so an empty message passed. They now assert the exact words.
- **Edges one step off.** `fpsNumerator <= 0 || fpsDenominator <= 0` survived as `&&` and as `< 0`, and a frame rate of exactly 1 fps wasn't tested. Each half of the check now has its own case, along with 1/1 and 999/1000.
- **The reel command never pinned.** The video tests build the reel once, in a fixture, so Stryker can't tie that work to a test. The new `ReelPlanTests` check the command's text for a two-clip reel at 29.97 fps, along with the encoder options that make the reel playable in browsers and on phones.

## Expected survivors

The 9 mutants left are all inside planted-bug branches (`bugs.Has(...) ? ... : ...`), in `FrameCount` and in the reel's audio clock, end frame and black gap. Unit tests run with no bugs switched on, so a change inside a bug's branch changes nothing they can see. `scripts/prove_bugs.py` proves those branches are caught, with each bug switched on in turn.

## The web client (StrykerJS)

The React client in `web/` has its own run: [`mutation-web.yml`](../.github/workflows/mutation-web.yml) runs StrykerJS against the component and client tests (about 7 minutes) weekly, on demand, and on pull requests that touch `web/src`. It fails below 80% (`web/stryker.config.json`).

The first run killed 380 of 511 mutants (74%). Most survivors were in five places, and each became a test:

- **The clip form.** Trimming the title, cleaning up the tags (`" red zone, ,blitz ,"` is sent as two tags), the "Saving…" state and clearing the form afterwards could each be removed with every test passing. A form that fails now also keeps what the coach typed, and that's tested too.
- **The API client's error paths.** A JSON error with no `detail`, a success with no body, and the `Content-Type: application/json` header the API needs in order to read a body.
- **A race in the clip list.** If a coach opens one game and then another, a slow answer for the first must not replace the second game's clips. The guard was there but nothing tested it. Without it, the new test fails.
- **Small things that are easy to break:**
  - staying signed in after a reload;
  - ignoring a key that's only spaces;
  - marking the selected game;
  - showing a clip's tags;
  - the "no games" and "no clips tagged" messages.

After those tests the client scores 424 of 511 (83%). Most of what survives is display text and markup, along with planted-bug branches, as on the API side.
