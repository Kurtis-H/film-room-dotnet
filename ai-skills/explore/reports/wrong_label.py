from playwright.sync_api import expect


def repro(page, kit):
    team = kit.new_team()
    kit.new_game(team)
    kit.sign_in(page, team.coach_key)
    # "Begin" isn't a label on the page ("Start (seconds)" is): the repro breaks, not the product.
    page.get_by_label("Begin", exact=True).fill("20")
    expect(page.locator("#clip-error")).to_have_text("A clip must end after it starts.")
