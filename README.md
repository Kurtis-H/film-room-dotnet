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
| UI and API, deployed | Playwright for .NET | The service started as in production, driven through its page by role and label, and over HTTP. A failing test leaves a trace. |
| Smoke load | k6 | 8 athletes and 2 coaches for 30 s: no errors, reads under 200 ms and writes under 400 ms at p95, and the answers still right. |
| Planted bugs | `scripts/prove_bugs.py` | That the tests catch what they claim to catch (below). |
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

CI runs the whole suite once per bug and requires that **exactly** the expected tests fail. A bug no test catches fails the build, and so does a bug that breaks tests written for something else, because that means a test is checking more than its name says.

Building the gate turned up a bug in the gate itself: the step piped the script into `tee`, and without `pipefail` a failing script still passed. It runs under `shell: bash` now, so it can fail.

## Run it

You need the .NET 10 SDK and Docker (the API tests start Postgres themselves).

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
src/FilmRoom.Api/          the service: rules, SQL store, endpoints, page, planted bugs
tests/FilmRoom.UnitTests/  the rules, no I/O
tests/FilmRoom.ApiTests/   HTTP against the real app and a real Postgres
tests/FilmRoom.E2ETests/   Playwright against the running service
load/smoke.js              k6 smoke test
scripts/prove_bugs.py      the planted-bug gate
```

## License

MIT
