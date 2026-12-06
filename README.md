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
| UI and API, deployed | Playwright for .NET | The service started as in production, driven through its page by role and label, and over HTTP. A failing test leaves a trace. |
| Contract | Pact (PactNet) | The mobile app's own Pact tests record exactly what it sends and reads ([booking-rn](https://github.com/Kurtis-H/booking-rn)); CI replays that contract against the running service, so a change that breaks the app fails here first. |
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
tests/FilmRoom.ContractTests/  Pact verification of consumer contracts in pacts/
load/smoke.js              k6 smoke test
evals/                     play-tagging eval harness and its regression gate
ai-skills/                 tools behind the agent skills in .claude/skills/
scripts/prove_bugs.py      the planted-bug gate
stryker-config.json        mutation testing: what's mutated and the score floor
docs/                      notes, including mutation testing
```

## License

MIT
