def repro(page, kit):
    # The reporter saw a wrong total once, but this repro doesn't put a clip in
    # twice, which is what actually breaks it, so it can't show the problem.
    team = kit.new_team()
    game = kit.new_game(team)
    a, b = kit.new_clip(team, game, 1_000, 3_000), kit.new_clip(team, game, 5_000, 6_000)
    playlist = kit.request.post("/playlists", headers=kit.as_(team.coach_key), data={"name": "Two", "clipIds": [a["id"], b["id"]]})
    assert playlist.json()["totalMs"] == 3_000
