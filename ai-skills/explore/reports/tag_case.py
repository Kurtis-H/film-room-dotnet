def repro(page, kit):
    team = kit.new_team()
    clip = kit.new_clip(team, kit.new_game(team), 1_000, 2_000)
    tagged = kit.request.post(f"/clips/{clip['id']}/tags", headers=kit.as_(team.coach_key), data={"tags": ["Press", "press"]})
    assert tagged.ok, f"tagging failed: {tagged.status}"
    assert tagged.json()["tags"] == ["press"], f"tags are {tagged.json()['tags']}"
