from playwright.sync_api import expect


def repro(page, kit):
    ours, theirs = kit.new_team("Wildcats"), kit.new_team("Eagles")
    clip = kit.new_clip(ours, kit.new_game(ours), 1_000, 2_000, title="Our secret play")
    kit.sign_in(page, theirs.coach_key)
    page.goto(f"/#/clips/{clip['id']}")
    expect(page.locator("#clip-error-view")).to_have_text("No clip with that id.")
    expect(page.get_by_text("Our secret play")).to_have_count(0)
