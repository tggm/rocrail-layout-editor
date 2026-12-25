# The tooltips of the buttons below the plan.
from helper import mid, open_example, shot, situation

IDS = ('#show-ids', '#tip-ids')
TRACK = ('#track-ids', '#tip-track')
LIGHT_UP = ('#light-up', '#tip-light')


def hover(page, button_and_tip):
    button, tip = button_and_tip
    page.hover(button)
    page.wait_for_selector(tip, state='visible')


def check_inside(page, tip, width):
    box = page.locator(tip).bounding_box()
    stage = page.locator('#stage').bounding_box()
    assert box['x'] >= stage['x'], (width, tip, box, stage)
    assert box['x'] + box['width'] <= stage['x'] + stage['width'], (width, tip, box, stage)


@situation(width=1280, height=800)
def one_at_a_time(page):
    open_example(page)
    page.click('#light-up')
    page.mouse.click(*mid(page, 'Sensor fbSwitches'))
    hover(page, IDS)
    hover(page, LIGHT_UP)
    shot(page, '38-tip')
    # the box for track is only there while the IDs show
    page.click('#show-ids')
    hover(page, TRACK)
    assert page.is_hidden('#tip-light')
    shot(page, '39-tip-track')


@situation(width=1280, height=800)
def inside_the_plan_area_at_every_width(page):
    # One page for each width, and the mouse waits on all of them at once: every tooltip takes a while to open.
    pages = {}
    for width in (800, 850, 900, 950, 1000, 1100, 1180, 1280):
        pages[width] = page.context.new_page()
        pages[width].goto(page.url)
        open_example(pages[width])
        # The first page turns the IDs on, and the others remember it.
        if width == 800:
            pages[width].click('#show-ids')
        pages[width].set_viewport_size({'width': width, 'height': 800})
    for button, tip in (IDS, TRACK, LIGHT_UP):
        for each in pages.values():
            each.hover(button)
        for width, each in pages.items():
            each.wait_for_selector(tip, state='visible')
            check_inside(each, tip, width)
    shot(pages[900], '40-tip-900')


@situation(width=1280, height=800)
def inside_the_plan_area_after_the_window_gets_narrower(page):
    # The place of a tooltip that was already open once is worked out again.
    open_example(page)
    page.click('#show-ids')
    for width in (1280, 800):
        page.set_viewport_size({'width': width, 'height': 800})
        for button_and_tip in (IDS, TRACK, LIGHT_UP):
            hover(page, button_and_tip)
            check_inside(page, button_and_tip[1], width)


@situation(width=1280, height=800)
def closing(page):
    # Esc hides them, and a click does not leave one open
    open_example(page)
    page.click('#show-ids')
    hover(page, LIGHT_UP)
    page.keyboard.press('Escape')
    assert page.is_hidden('#tip-light')
    page.click('#show-ids')
    page.mouse.move(600, 400)
    page.keyboard.press('i')
    # as long as a tooltip needs to open
    page.wait_for_timeout(400)
    assert page.is_hidden('#tip-ids')
