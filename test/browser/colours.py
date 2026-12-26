# Colours: of tiles, and of the background of the plan.
from helper import Grid, drag, mid, open_example, save, shot, situation


@situation()
def tile_colours(page):
    open_example(page)
    page.keyboard.press('f')
    tile = Grid(page).tile
    # many at once, from the button in the selection bar
    x, y = mid(page, 'Turnout sw1')
    drag(page, (x - tile * 0.9, y - tile * 0.4), mid(page, 'Turnout sw4'))
    page.mouse.up()
    selected = int(page.inner_text('#sel-title').split()[0])
    page.click('#sel-colour')
    page.click('#colours [aria-label=Yellow]')
    shot(page, '20-colour')
    assert page.locator('rect.tint').count() == selected
    assert page.inner_text('#show-changes') == f'Changes ({selected})', page.inner_text('#show-changes')
    page.keyboard.press('Escape')
    page.keyboard.press('Escape')
    # a block, in Properties
    page.mouse.click(*mid(page, 'Block bkStationWest2'))
    page.keyboard.press('Enter')
    page.click('#fields [aria-label=Blue]')
    page.click('#apply')
    # any other colour. The sensor was yellow
    page.mouse.click(*mid(page, 'Sensor fbSwitches'))
    page.keyboard.press('Enter')
    page.locator('#f-bg input').evaluate('e => { e.value = "#203040"; e.dispatchEvent(new Event("change")); }')
    shot(page, '21-colour-field')
    page.click('#apply')
    page.keyboard.press('Escape')
    shot(page, '22-colours')
    page.click('#show-changes')
    assert '#203040' in page.inner_text('#c-body')
    page.keyboard.press('Escape')
    saved = save(page)
    assert saved.count(b'bgred="255" bggreen="224" bgblue="102"') == selected - 1
    assert b'bgred="32" bggreen="48" bgblue="64"' in saved


@situation()
def dark_background(page):
    open_example(page)
    page.click('#swatches button[aria-label=Slate]')
    page.mouse.click(*mid(page, 'Block bkStationWest1'))
    shot(page, '9-dark')
    page.keyboard.press('Enter')
    page.click('#raw summary')
    shot(page, '10-single')


@situation(width=1280, height=800)
def a_background_that_is_no_longer_offered(page):
    # from an older version: it falls back to grey
    page.evaluate("localStorage.setItem('layout-editor-bg', '#123456')")
    page.reload()
    assert page.get_attribute('#swatches button[aria-label=Grey]', 'aria-pressed') == 'true'


@situation()
def the_colour_panel_follows_undo(page):
    open_example(page)
    page.mouse.click(*mid(page, 'Turnout sw1'))
    page.click('#sel-colour')
    pressed = '#colours button[aria-pressed=true]'
    assert page.inner_text(pressed) == 'None'
    page.click('#colours [aria-label=Red]')
    assert page.get_attribute(pressed, 'aria-label') == 'Red'
    page.keyboard.press('Control+z')
    assert page.inner_text(pressed) == 'None'
    page.keyboard.press('Control+y')
    assert page.get_attribute(pressed, 'aria-label') == 'Red'
