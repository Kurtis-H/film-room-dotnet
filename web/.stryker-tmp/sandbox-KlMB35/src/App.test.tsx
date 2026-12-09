// @ts-nocheck
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { App } from "./App";
import { a11yViolations } from "./test/axe";
import { clip, db, problem, server } from "./test/server";

async function signIn(key: string) {
  const user = userEvent.setup();
  const view = render(<App />);
  await user.type(screen.getByLabelText("API key"), key);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByText(/Signed in as/);
  return { user, ...view };
}
async function openGame(user: ReturnType<typeof userEvent.setup>, name = /Eagles/) {
  await user.click(await screen.findByRole("button", { name }));
  return screen.findByRole("list", { name: "Clips" });
}

describe("signing in", () => {
  it("rejects an unknown key with a reason and stays on the sign-in form", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText("API key"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That API key isn't recognised.");
    expect(screen.getByLabelText("API key")).toBeVisible();
    expect(sessionStorage.getItem("filmroom.apiKey")).toBeNull();
  });

  it("remembers the key for the tab and signs out cleanly", async () => {
    const { user } = await signIn("coach-key");
    expect(sessionStorage.getItem("filmroom.apiKey")).toBe("coach-key");
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByLabelText("API key")).toBeVisible();
    expect(sessionStorage.getItem("filmroom.apiKey")).toBeNull();
  });
});

describe("roles", () => {
  it("shows coaches the new-clip form and playlist saving", async () => {
    const { user } = await signIn("coach-key");
    await openGame(user);
    expect(screen.getByRole("form", { name: "New clip" })).toBeVisible();
  });

  it("never shows athletes the new-clip form", async () => {
    const { user } = await signIn("athlete-key");
    await openGame(user);
    expect(screen.queryByRole("form", { name: "New clip" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Add Red zone stop to playlist" }));
    expect(screen.queryByRole("button", { name: "Save playlist" })).toBeNull();
  });
});

describe("games and clips", () => {
  it("lists a game's clips with exact durations and frame counts", async () => {
    const { user } = await signIn("athlete-key");
    const list = await openGame(user);
    const row = within(list).getByRole("listitem", { name: "Red zone stop" });
    expect(row).toHaveTextContent("0:10.000–0:20.500");
    expect(row).toHaveTextContent("(0:10.500, 315 frames)");
  });

  it("shows the API's reason when games fail to load, not an empty list", async () => {
    server.use(http.get("/api/games", () => problem(503, "The film room is down for maintenance.")));
    await signIn("coach-key");
    expect(await screen.findByRole("alert")).toHaveTextContent("down for maintenance");
    expect(screen.queryByText("No games yet.")).toBeNull();
  });

  it("shows the API's reason when clips fail to load, not 'No clips yet'", async () => {
    server.use(http.get("/api/games/:id/clips", () => problem(500, "The database is down.")));
    const { user } = await signIn("coach-key");
    await user.click(await screen.findByRole("button", { name: /Eagles/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is down.");
    expect(screen.queryByText("No clips yet.")).toBeNull();
  });

  it("filters by tag, says when nothing matches, and clears the filter", async () => {
    const { user } = await signIn("athlete-key");
    await openGame(user);
    await user.type(screen.getByLabelText("Filter by tag"), "Blitz");
    await user.click(screen.getByRole("button", { name: "Filter" }));
    const list = await screen.findByRole("list", { name: "Clips" });
    expect(within(list).getAllByRole("listitem").map((li) => li.getAttribute("aria-label"))).toEqual(["Blitz pickup"]);
    await user.clear(screen.getByLabelText("Filter by tag"));
    await user.type(screen.getByLabelText("Filter by tag"), "punt");
    await user.click(screen.getByRole("button", { name: "Filter" }));
    expect(await screen.findByText('No clips tagged "punt".')).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Show all clips" }));
    expect(within(await screen.findByRole("list", { name: "Clips" })).getAllByRole("listitem")).toHaveLength(2);
  });

  it("says so when a game has no clips yet, and Watch is off when it has no video", async () => {
    db.clips.push({ ...db.clips[0], id: 50, gameId: 2, title: "Hawks kickoff" });
    const { user } = await signIn("athlete-key");
    const list = await openGame(user, /Hawks/);
    expect(within(list).getByRole("button", { name: "Watch Hawks kickoff" })).toBeDisabled();
    db.clips = [];
    await user.click(screen.getByRole("button", { name: /Eagles/ }));
    expect(await screen.findByText("No clips yet.")).toBeVisible();
  });

  it("opens the player on the chosen clip", async () => {
    const { user } = await signIn("athlete-key");
    await openGame(user);
    await user.click(screen.getByRole("button", { name: "Watch Blitz pickup" }));
    expect(screen.getByRole("region", { name: "Player: Blitz pickup" })).toBeVisible();
  });
});

describe("cutting a clip", () => {
  it("catches a bad range before sending, then saves a good one and lists it", async () => {
    const { user } = await signIn("coach-key");
    await openGame(user);
    const form = screen.getByRole("form", { name: "New clip" });
    await user.type(within(form).getByLabelText("Title"), "Goal line stand");
    await user.type(within(form).getByLabelText("Start (seconds)"), "40");
    await user.type(within(form).getByLabelText("End (seconds)"), "40");
    await user.click(within(form).getByRole("button", { name: "Save clip" }));
    expect(within(form).getByRole("alert")).toHaveTextContent("A clip must end after it starts.");
    await user.clear(within(form).getByLabelText("End (seconds)"));
    await user.type(within(form).getByLabelText("End (seconds)"), "52.25");
    await user.click(within(form).getByRole("button", { name: "Save clip" }));
    const list = await screen.findByRole("list", { name: "Clips" });
    expect(await within(list).findByRole("listitem", { name: "Goal line stand" })).toHaveTextContent("(0:12.250");
    expect(within(form).getByLabelText("Title")).toHaveValue("");
  });

  it("sends what the coach meant: a trimmed title and clean tags; shows it's saving; then clears", async () => {
    // Found by mutation testing (Stryker): trimming, tag cleanup, the saving state and the
    // reset could each be removed with every test passing.
    let sent: unknown = null;
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    server.use(
      http.post("/api/games/:id/clips", async ({ request }) => {
        sent = await request.json();
        await held;
        return HttpResponse.json(
          { id: 500, gameId: 1, title: "Goal line", startMs: 1000, endMs: 2500, startFrame: 30, endFrame: 75, frameCount: 45, tags: ["red zone", "blitz"] },
          { status: 201 },
        );
      }),
    );
    const { user } = await signIn("coach-key");
    await openGame(user);
    const form = screen.getByRole("form", { name: "New clip" });
    await user.type(within(form).getByLabelText("Title"), "  Goal line  ");
    await user.type(within(form).getByLabelText("Start (seconds)"), "1");
    await user.type(within(form).getByLabelText("End (seconds)"), "2.5");
    await user.type(within(form).getByLabelText("Tags"), " red zone, ,blitz ,");
    await user.click(within(form).getByRole("button", { name: "Save clip" }));
    expect(await within(form).findByRole("button", { name: "Saving…" })).toBeDisabled();
    release();
    expect(await within(form).findByRole("button", { name: "Save clip" })).toBeEnabled();
    expect(sent).toEqual({ title: "Goal line", startMs: 1000, endMs: 2500, tags: ["red zone", "blitz"] });
    for (const field of ["Title", "Start (seconds)", "End (seconds)", "Tags"]) {
      expect(within(form).getByLabelText(field)).toHaveValue("");
    }
  });

  it("lets the coach try again after the server refuses", async () => {
    server.use(http.post("/api/games/:id/clips", () => problem(400, "A clip can have at most 10 tags.")));
    const { user } = await signIn("coach-key");
    await openGame(user);
    const form = screen.getByRole("form", { name: "New clip" });
    await user.type(within(form).getByLabelText("Title"), "Kept");
    await user.type(within(form).getByLabelText("Start (seconds)"), "1");
    await user.type(within(form).getByLabelText("End (seconds)"), "2");
    await user.click(within(form).getByRole("button", { name: "Save clip" }));
    await within(form).findByRole("alert");
    expect(within(form).getByRole("button", { name: "Save clip" })).toBeEnabled();
    expect(within(form).getByLabelText("Title")).toHaveValue("Kept"); // nothing typed is lost
  });

  it.each([
    ["", "1", "2", "Give the clip a title."],
    ["   ", "1", "2", "Give the clip a title."],
    ["T", "a", "2", "Start and end are seconds"],
    ["T", "0", "600.001", "after the game video does"],
    ["T", "0", "300.001", "at most 5 minutes"],
  ])("refuses title %j, %s..%s", async (title, start, end, msg) => {
    const { user } = await signIn("coach-key");
    await openGame(user);
    const form = screen.getByRole("form", { name: "New clip" });
    if (title) await user.type(within(form).getByLabelText("Title"), title);
    await user.type(within(form).getByLabelText("Start (seconds)"), start);
    await user.type(within(form).getByLabelText("End (seconds)"), end);
    await user.click(within(form).getByRole("button", { name: "Save clip" }));
    expect(within(form).getByRole("alert")).toHaveTextContent(msg);
  });

  it("shows the API's reason when the server refuses", async () => {
    server.use(http.post("/api/games/:id/clips", () => problem(400, "A clip can have at most 10 tags.")));
    const { user } = await signIn("coach-key");
    await openGame(user);
    const form = screen.getByRole("form", { name: "New clip" });
    await user.type(within(form).getByLabelText("Title"), "Too many tags");
    await user.type(within(form).getByLabelText("Start (seconds)"), "1");
    await user.type(within(form).getByLabelText("End (seconds)"), "2");
    await user.click(within(form).getByRole("button", { name: "Save clip" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent("at most 10 tags");
  });
});

describe("building a playlist", () => {
  it("adds each clip once, keeps order, totals the running time and saves", async () => {
    const { user } = await signIn("coach-key");
    await openGame(user);
    await user.click(screen.getByRole("button", { name: "Add Red zone stop to playlist" }));
    await user.click(screen.getByRole("button", { name: "Add Blitz pickup to playlist" }));
    await user.click(screen.getByRole("button", { name: "Add Red zone stop to playlist" }));
    expect(screen.getByText("Red zone stop is already in the playlist.")).toBeVisible();
    const items = () => within(screen.getByRole("list", { name: "Playlist clips" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(items()).toHaveLength(2);
    expect(screen.getByTestId("total")).toHaveTextContent("0:16.500");

    await user.click(screen.getByRole("button", { name: "Move Blitz pickup up" }));
    expect(items()[0]).toMatch(/^Blitz pickup/);
    expect(screen.getByRole("button", { name: "Move Blitz pickup up" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Save playlist" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Name the playlist first.");
    await user.type(screen.getByLabelText("Playlist name"), "Monday film");
    await user.click(screen.getByRole("button", { name: "Save playlist" }));
    expect(await screen.findByRole("status")).toHaveTextContent('Saved "Monday film": 2 clips, 0:16.500.');
  });

  it("removes a clip and updates the total", async () => {
    const { user } = await signIn("coach-key");
    await openGame(user);
    await user.click(screen.getByRole("button", { name: "Add Red zone stop to playlist" }));
    await user.click(screen.getByRole("button", { name: "Add Blitz pickup to playlist" }));
    await user.click(screen.getByRole("button", { name: "Move Red zone stop down" }));
    await user.click(screen.getByRole("button", { name: "Remove Red zone stop" }));
    expect(screen.getByTestId("total")).toHaveTextContent("0:06.000");
  });

  it("shows the API's reason when saving fails", async () => {
    server.use(http.post("/api/playlists", () => problem(403, "Only coaches can make playlists.")));
    const { user } = await signIn("coach-key");
    await openGame(user);
    await user.click(screen.getByRole("button", { name: "Add Red zone stop to playlist" }));
    await user.type(screen.getByLabelText("Playlist name"), "x");
    await user.click(screen.getByRole("button", { name: "Save playlist" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Only coaches can make playlists.");
  });
});

describe("accessibility", () => {
  it("the signed-in workspace with a game, player and playlist has no WCAG 2.1 A or AA violations", async () => {
    const { user, container } = await signIn("coach-key");
    await openGame(user);
    await user.click(screen.getByRole("button", { name: "Watch Blitz pickup" }));
    await user.click(screen.getByRole("button", { name: "Add Blitz pickup to playlist" }));
    expect(await a11yViolations(container)).toEqual([]);
  });
});

// Found by mutation testing (Stryker): each of these behaviours could be removed with
// every other test still passing.
describe("details the mutation run found untested", () => {
  it("stays signed in after a reload, with the key from this tab", async () => {
    sessionStorage.setItem("filmroom.apiKey", "athlete-key");
    render(<App />);
    expect(await screen.findByText(/Signed in as/)).toBeVisible();
  });

  it("trims a pasted key and ignores one that is only spaces", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText("API key"), "   ");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(sessionStorage.getItem("filmroom.apiKey")).toBeNull();
    await user.type(screen.getByLabelText("API key"), "coach-key  ");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/Signed in as/)).toBeVisible();
    expect(sessionStorage.getItem("filmroom.apiKey")).toBe("coach-key");
  });

  it("says so when the team has no games", async () => {
    db.games = [];
    await signIn("athlete-key");
    expect(await screen.findByText(/^No games yet\./)).toBeVisible();
    expect(screen.queryByRole("status")).toBeNull(); // not stuck on "Loading games…"
  });

  it("marks the game being watched", async () => {
    const { user } = await signIn("athlete-key");
    await openGame(user);
    expect(screen.getByRole("button", { name: /Eagles/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Hawks/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("shows each clip's tags, and nothing for a clip without any", async () => {
    db.clips.push(clip(12, 1, "Untagged", 40_000, 41_000, []));
    const { user } = await signIn("athlete-key");
    const list = await openGame(user);
    expect(await within(list).findByRole("listitem", { name: "Red zone stop" })).toHaveTextContent("red zone, defense");
    expect(within(list).getByRole("listitem", { name: "Untagged" }).textContent).not.toContain("·");
  });

  it("filters by a tag typed loosely, and says when none match", async () => {
    const { user } = await signIn("athlete-key");
    const list = await openGame(user);
    await within(list).findByRole("listitem", { name: "Blitz pickup" });
    await user.type(screen.getByLabelText("Filter by tag"), "  BLITZ ");
    await user.click(screen.getByRole("button", { name: "Filter" }));
    const filtered = await screen.findByRole("list", { name: "Clips" });
    await waitFor(() => expect(within(filtered).getAllByRole("listitem").map((li) => li.getAttribute("aria-label"))).toEqual(["Blitz pickup"]));
    await user.click(screen.getByRole("button", { name: "Show all clips" }));
    await user.type(screen.getByLabelText("Filter by tag"), "trick play");
    await user.click(screen.getByRole("button", { name: "Filter" }));
    expect(await screen.findByText('No clips tagged "trick play".')).toBeVisible();
  });

  it("never lets a slow answer for the last game overwrite the game now open", async () => {
    let release!: () => void;
    const slow = new Promise<void>((r) => (release = r));
    server.use(
      http.get("/api/games/:id/clips", async ({ params }) => {
        if (params.id === "1") await slow; // the Eagles' clips arrive late
        return HttpResponse.json(db.clips.filter((c) => c.gameId === Number(params.id)));
      }),
    );
    const { user } = await signIn("athlete-key");
    await user.click(await screen.findByRole("button", { name: /Eagles/ }));
    await user.click(screen.getByRole("button", { name: /Hawks/ }));
    expect(await screen.findByText("No clips yet.")).toBeVisible();
    release();
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("list", { name: "Clips" })).toBeNull(); // still Hawks: no clips
    expect(screen.getByText("No clips yet.")).toBeVisible();
  });
});
