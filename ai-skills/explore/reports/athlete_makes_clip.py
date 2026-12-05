def repro(page, kit):
    team = kit.new_team()
    game = kit.new_game(team)
    made = kit.request.post(f"/games/{game}/clips", headers=kit.as_(team.athlete_key), data={"title": "Mine", "startMs": 1_000, "endMs": 2_000})
    assert made.status == 403, f"an athlete's clip got {made.status}"
