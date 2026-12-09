# Film room

A film-room service for sports teams, written in C# on .NET 10, built to show how I test one. Coaches upload games and cut clips with exact start and end times, tag them, and build playlists. Athletes watch.

The interesting part is the testing, so most of this README is about that.

## What the service does

| | |
|---|---|
| Games | An opponent, the date, the video length, and its exact frame rate as a fraction (`30000/1001` for broadcast 29.97 fps). |
| Clips | A start and end time inside the game, and the frames they cover. Up to 5 minutes and 10 tags each. |
| Tags | Trimmed, lower-cased and de-duplicated. Clips can be searched by tag. |
| Playlists | An ordered list of a team's own clips, each at most once, with the total running time. |
| Access | An API key per member. Coaches edit and athletes watch. Another team's film is a `404`, the same as film that doesn't exist, so ids can't be probed. |

Errors are [RFC 9457 problem details](https://www.rfc-editor.org/rfc/rfc9457) with a reason a person can act on, such as `A clip must end after it starts.`

Stack: ASP.NET Core minimal API, Postgres through Npgsql and Dapper in plain SQL. The database has no `CHECK` constraints on clip times on purpose: the service is the only guard, as it would be with a real validation bug.

## How it's tested

| Layer | Tools | What it proves |
|---|---|---|
| Unit | xUnit.net v4 on Microsoft.Testing.Platform, Shouldly | The rules on both sides of every edge, including the frame arithmetic at 29.97 and 59.94 fps over a 3-hour game, where float math drifts. |
| API | `WebApplicationFactory`, Testcontainers | The real HTTP pipeline against a real Postgres in Docker. Each test makes its own team through the admin API, so tests never share data. |
| Video | ffmpeg, a numbered test video | Highlight reels are frame-exact: each clip is exactly the frames the API reports, with no black frames at the joins, and every sound lands on its own frame (below). |
| AI tagging eval | Python, stdlib only | An automatic play tagger is scored per tag (precision, recall, F1, start error) against frozen labels, and CI fails if any tag regresses. See [evals/](evals/README.md). |
| AI testing skills | Claude skills, Python Playwright | Agent skills for exploratory testing, trace triage and test review, each backed by a tool CI proves: bug reports only score if their repro fails on the bug and passes on the fix. See [ai-skills/](ai-skills/README.md). |
| React client | Vitest, Testing Library, MSW, axe-core | A React and TypeScript client for the same API (below), tested the way a user uses it: by role and label, against a fake API that answers with the service's own problem details. 57 tests, 98% line coverage, no WCAG 2.1 A or AA violations, and six planted UI bugs it must catch. |
| UI and API, deployed | Playwright for .NET | The service started as in production, driven through its page by role and label, and over HTTP. A failing test leaves a trace. |
| Contract | Pact (PactNet, pact-js) | Two consumers record exactly what they send and read: the mobile app ([booking-rn](https://github.com/Kurtis-H/booking-rn)) and this repo's own React client ([`web/pact/`](web/pact/api.pact.test.ts), from its real API client, including making clips and playlists and showing the API's error text). CI replays both contracts against the running service, so an API change that breaks either client fails here first. |
| Smoke load | k6 | 8 athletes and 2 coaches for 30 s: no errors, reads under 200 ms and writes under 400 ms at p95, and the answers still right. |
| Planted bugs | `scripts/prove_bugs.py` | That the tests catch what they claim to catch (below). |
| Mutation | Stryker.NET (Microsoft Testing Platform runner) | That the unit and video tests notice small changes to the rules and the reel command. It scores 93%, and CI fails below 85%. See [docs/mutation-testing.md](docs/mutation-testing.md). |
| Static analysis | CodeQL, warnings as errors, `dotnet format` | Security and quality findings, and a clean build. |

### Planted bugs

The service carries six real-looking bugs, each switched off unless `APP_BUGS` names it:

| Bug | What goes wrong | Caught by |
|---|---|---|
| `clip-end-before-start` | A clip can end before it starts | a unit test and an API test |
| `frame-count-off-by-one` | Frame counts include one extra frame | a unit test and an API test |
| `cross-team-film` | Any team can read any clip | an API test |
| `playlist-duplicates` | A clip can be in a playlist twice, doubling its time | a unit test and an API test |
| `tag-case` | `Turnover` and `turnover` are stored as different tags | a unit test and an API test |
| `athlete-can-edit` | Athletes can make clips | an API test |
| `reel-end-frame-inclusive` | Each reel clip runs one frame long | the frame-by-frame reel test |
| `reel-audio-at-thirty-fps` | Reel audio is cut on a 30 fps clock under 29.97 fps video | the audio sync test |
| `reel-black-gap` | Black "transition" frames between clips | the frame test and the black-frame test |

CI runs the whole suite once per bug and requires that **exactly** the expected tests fail. A bug no test catches fails the build, and so does a bug that breaks tests written for something else, because that means a test is checking more than its name says.

Building the gate turned up a bug in the gate itself: the step piped the script into `tee`, and without `pipefail` a failing script still passed. It runs under `shell: bash` now, so it can fail.

## Testing video without looking at it

A highlight reel is easy to get almost right. A clip can start one frame late, or audio can drift a few frames from the picture, and nobody notices until a coach does. These checks don't need anyone to watch the reel.

The tests make a 70 s test game at 29.97 fps (`30000/1001`) in which every frame carries its own number, drawn as 16 black or white blocks across the top. A stripe beneath the blocks is white on the left and black on the right in every real frame; a black or blank frame has no stripe. The audio is silent except for a 10 ms beep exactly as every 30th frame starts.

A reel is cut from that game (three clips, out of order) with ffmpeg, then decoded back to pixels and samples:

- **Frames.** The reel's frames, read in order, must be exactly the frames the API reports for each clip, from its start frame up to but not including its end frame. One frame off fails.
- **Joins.** No frame may be black.
- **Sync.** Each beep must start within half a frame of the frame it belongs to, wherever the cut moved that frame. Under the 30 fps bug, the clip at 60 s sounds 60 ms (almost 2 frames) late; the correct cut is within 0.1 ms.

Video is trimmed by frame number, so no floating-point time decides the first frame. Audio is trimmed at the exact instant each of those frames starts (`frame * 1001 / 30000`, as a decimal).

## The React client

`web/` is a React 19 and TypeScript client for the same API, the stack a product team would ship. Coaches and athletes sign in with their key, pick a game, filter its clips by tag, watch a clip, and build a playlist; coaches also cut clips.

The parts worth testing are the ones users feel:

- **The clip player** plays one clip out of the full game video: it opens on the clip's first frame and stops on its last, so a clip never runs into the next play. Its state follows the video element's own `play` and `pause` events, so a play the browser refuses never leaves the button saying Pause. Every control has a name and works from the keyboard, and the slider reads out "0:03.200 of 0:10.500".
- **Times are exact.** Durations keep their milliseconds, and the clip form checks the API's own rules at each edge (end after start, inside the game, at most 5 minutes) before sending, while the API stays the real guard.
- **Errors are said, not hidden.** A failed request shows the API's reason, never an empty list that looks like "no clips yet".
- **Roles.** Athletes never see the new-clip form or playlist saving.

The tests use [Testing Library](https://testing-library.com/) queries by role and label, and [MSW](https://mswjs.io/) as a fake API that follows the service's rules: problem details, 401 for an unknown key, 403 when an athlete tries to edit. axe-core checks the player and the whole signed-in workspace for WCAG 2.1 A and AA violations.

Six planted bugs, switched on by `VITE_BUGS`, prove the tests catch what they claim to. `npm run prove-bugs` runs the suite clean (it must pass) and once per bug (it must fail):

| Planted bug | What a user would see | Caught by |
| --- | --- | --- |
| `duration-rounds` | 10.5 s shows as 0:11 | 11 tests |
| `playlist-dupes` | the same clip twice in a playlist | 1 test |
| `player-overruns` | the clip plays on into the next play | 2 tests |
| `errors-swallowed` | "No clips yet" when the API is down | 6 tests |
| `div-button` | Play is a clickable div: no keyboard, no name | 5 tests |
| `athlete-can-edit` | athletes get the new-clip form | 1 test |

```sh
cd web && npm ci
npm run coverage      # component tests; fails below 90% lines
npm run prove-bugs    # every planted bug caught
npm run dev           # against the service on :5080, through Vite's /api proxy
```

## Run it

You need the .NET 10 SDK, Docker (the API tests start Postgres themselves) and ffmpeg (the video tests).

```sh
dotnet test --solution FilmRoom.slnx                   # unit and API tests
APP_BUGS=cross-team-film dotnet test --solution FilmRoom.slnx   # watch one bug get caught
dotnet build -c Release && python3 scripts/prove_bugs.py
```

The Playwright and k6 suites need the service running (next section) and the same admin key:

```sh
export FILMROOM_BASE_URL=http://localhost:5080 FILMROOM_ADMIN_KEY=change-me
pwsh tests/FilmRoom.E2ETests/bin/Debug/net10.0/playwright.ps1 install chromium   # once, after a build
dotnet test --project tests/FilmRoom.E2ETests
k6 run load/smoke.js
```

To run the service, give it a Postgres connection string and an admin key:

```sh
ConnectionStrings__FilmRoom="Host=localhost;Username=postgres;Password=postgres;Database=filmroom" \
FILMROOM_ADMIN_KEY=change-me dotnet run --project src/FilmRoom.Api --urls http://localhost:5080
```

Then open http://localhost:5080 and sign in with a member's API key from `POST /admin/teams/{id}/members`.

## Layout

```
src/FilmRoom.Api/          the service: rules, SQL store, endpoints, page, reel cutting, planted bugs
tests/FilmRoom.UnitTests/  the rules, no I/O
tests/FilmRoom.ApiTests/   HTTP against the real app and a real Postgres
tests/FilmRoom.VideoTests/ highlight reels, checked frame by frame and beep by beep
tests/FilmRoom.E2ETests/   Playwright against the running service
tests/FilmRoom.ContractTests/  Pact verification of both consumer contracts in pacts/
load/smoke.js              k6 smoke test
evals/                     play-tagging eval harness and its regression gate
ai-skills/                 tools behind the agent skills in .claude/skills/
scripts/prove_bugs.py      the planted-bug gate
web/                       React client and its component tests
stryker-config.json        mutation testing: what's mutated and the score floor
docs/                      notes, including mutation testing
```

## License

MIT
