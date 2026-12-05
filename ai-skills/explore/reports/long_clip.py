def repro(page, kit):
    # The 5-minute limit is a product rule, so this fails on every build.
    team = kit.new_team()
    made = kit.request.post(f"/games/{kit.new_game(team)}/clips", headers=kit.as_(team.coach_key), data={"title": "Whole quarter", "startMs": 0, "endMs": 360_000})
    assert made.status == 201, f"got {made.status}"
