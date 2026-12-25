# IDs on the plan: off at first, the key and the button turn them on and off, and the choice for track stays.
from helper import open_example, shot, situation


@situation(width=1280, height=720)
def key_and_button(page):
    open_example(page)
    tag = page.locator('#layer text.id').first
    assert tag.is_hidden()
    page.keyboard.press('i')
    assert tag.is_visible()
    assert page.get_attribute('#show-ids', 'aria-pressed') == 'true'
    shot(page, '28-ids')
    page.click('#show-ids')
    assert tag.is_hidden()


@situation(width=1280, height=720)
def without_the_track(page):
    open_example(page)
    page.click('#show-ids')
    track = page.locator('#layer text.id.track').first
    other = page.locator('#layer text.id:not(.track)').first
    page.uncheck('#track-ids')
    assert track.is_hidden()
    assert other.is_visible()
    shot(page, '30-ids-no-track')
    page.keyboard.press('i')
    assert other.is_hidden()
    assert page.is_hidden('#track-ids')
    page.keyboard.press('i')
    assert track.is_hidden(), 'the choice for track stays'
    assert other.is_visible(), 'the choice for track stays'
    page.check('#track-ids')
    assert track.is_visible()
