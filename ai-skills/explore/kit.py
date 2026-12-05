"""What a repro script gets: a signed-in way to set up film, and the page.

A repro is a Python file with `def repro(page, kit)`. It sets up what it needs
through the kit, drives the page or the API, and asserts what *should* happen.
On the buggy build its assertion fails (AssertionError); on the fixed build it
passes. Anything else it raises means the repro itself is broken.
"""
from __future__ import annotations

import os
from dataclasses import dataclass

from playwright.sync_api import APIRequestContext, Page


@dataclass
class Team:
    id: int
    coach_key: str
    athlete_key: str


class Kit:
    def __init__(self, request: APIRequestContext):
        self.request = request
        self.admin = {"X-Admin-Key": os.environ.get("FILMROOM_ADMIN_KEY", "e2e-admin-key")}

    def _ok(self, response) -> dict:
        if not response.ok:
            raise RuntimeError(f"setup failed: {response.status} {response.url}: {response.text()}")
        return response.json()

    def new_team(self, name: str = "Explorers") -> Team:
        team = self._ok(self.request.post("/admin/teams", data={"name": name}, headers=self.admin))
        member = lambda role: self._ok(self.request.post(f"/admin/teams/{team['id']}/members", data={"name": role, "role": role}, headers=self.admin))["apiKey"]
        return Team(team["id"], member("coach"), member("athlete"))

    def as_(self, key: str) -> dict:
        return {"X-Api-Key": key}

    def new_game(self, team: Team, duration_ms: int = 90 * 60 * 1000) -> int:
        return self._ok(self.request.post("/games", headers=self.as_(team.coach_key), data={
            "opponent": "Eagles", "playedOn": "2026-11-21", "durationMs": duration_ms, "fpsNumerator": 30000, "fpsDenominator": 1001,
        }))["id"]

    def new_clip(self, team: Team, game_id: int, start_ms: int, end_ms: int, title: str = "Play", tags: list[str] | None = None) -> dict:
        return self._ok(self.request.post(f"/games/{game_id}/clips", headers=self.as_(team.coach_key), data={
            "title": title, "startMs": start_ms, "endMs": end_ms, "tags": tags or [],
        }))

    def sign_in(self, page: Page, key: str) -> None:
        page.goto("/")
        page.get_by_label("API key").fill(key)
        page.get_by_role("button", name="Sign in").click()
        page.locator("#who").wait_for()
