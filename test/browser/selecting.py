# Selecting with the mouse and the keyboard, the menu of the right button, and moving the view.
from helper import choose_tool, mid, open_example, open_plan, select_junction, shot, situation


@situation()
def rectangle_and_menu(page):
    open_example(page)
    # over the junction
    select_junction(page)
    shot(page, '3-marquee')
    page.mouse.up()
    detail = page.inner_text('#sel-detail')
    assert '4 turnouts' in detail, detail
    assert '1 sensor' in detail, detail
    page.mouse.click(*mid(page, 'Turnout sw1'), button='right')
    page.wait_for_selector('#menu button')
    shot(page, '4-menu')
    page.click('#menu button:first-child')
    page.wait_for_selector('#properties', state='visible')


@situation()
def clicks_shift_and_keys(page):
    open_example(page)
    page.mouse.click(*mid(page, 'Block bkStationWest1'))
    page.keyboard.down('Shift')
    page.mouse.click(*mid(page, 'Block bkStationWest2'))
    page.keyboard.up('Shift')
    assert page.inner_text('#sel-title') == '2 selected'
    page.keyboard.press('Enter')
    page.select_option('#f-terminalstation', 'true')
    page.click('#apply')
    assert '4 dead-end' in page.inner_text('#checks')
    page.click('#checks button:has-text("these 4"):below(:text("dead-end"))')
    page.keyboard.press('Control+a')
    assert page.inner_text('#sel-title').startswith('6')
    page.keyboard.press('Escape')
    assert page.is_hidden('#selection')


@situation()
def zoom_and_moving_the_view(page):
    open_example(page)
    # the wheel keeps the point under the cursor
    page.keyboard.press('f')
    before = mid(page, 'Sensor fbSwitches')
    page.mouse.move(*before)
    zoom = page.inner_text('#zoom')
    page.mouse.wheel(0, -300)
    page.wait_for_selector(f'#zoom:not(:text-is("{zoom}"))')
    zoomed = mid(page, 'Sensor fbSwitches')
    assert abs(before[0] - zoomed[0]) < 1
    assert abs(before[1] - zoomed[1]) < 1
    # the middle button moves the view
    page.mouse.down(button='middle')
    page.mouse.move(before[0] + 60, before[1] + 30)
    page.mouse.up(button='middle')
    moved = mid(page, 'Sensor fbSwitches')
    assert abs(moved[0] - zoomed[0] - 60) < 1
    # and so does Space with the left button, which selects nothing then
    page.keyboard.down(' ')
    page.mouse.down()
    page.mouse.move(*before)
    page.mouse.up()
    page.keyboard.up(' ')
    back = mid(page, 'Sensor fbSwitches')
    assert abs(back[0] - zoomed[0]) < 1
    assert page.is_hidden('#selection')


@situation()
def the_menu_closes_when_the_plan_changes(page):
    open_example(page)
    page.mouse.click(*mid(page, 'tx2'), button='right')
    page.wait_for_selector('#menu button')
    page.keyboard.press('Delete')
    assert page.is_hidden('#menu')
    assert page.is_hidden('#selection')
    page.keyboard.press('Control+z')
    # another file, while the menu is open
    page.mouse.click(*mid(page, 'tx2'), button='right')
    page.wait_for_selector('#menu button')
    open_plan(page, 'other.xml', b'<plan><tklist><tk id="tk1" type="straight" x="1" y="1"/></tklist></plan>')
    assert page.is_hidden('#menu')


@situation()
def a_key_closes_the_menu_and_still_works(page):
    open_example(page)
    page.mouse.click(*mid(page, 'Turnout sw1'), button='right')
    page.wait_for_selector('#menu button')
    page.keyboard.press('Control+a')
    assert page.is_hidden('#menu')
    assert '60' in page.inner_text('#sel-title')
    page.keyboard.press('ArrowDown')
    assert page.is_enabled('#undo')


@situation()
def arrow_keys_after_a_button(page):
    open_example(page)
    page.mouse.click(*mid(page, 'tx2'))
    for button in ('#undo', '#zoom-in', '#language button[data-lang=de]', '#swatches button >> nth=0'):
        page.keyboard.press('ArrowDown')
        assert page.is_enabled('#undo'), f'before {button}'
        page.click(button)
        if button != '#undo':
            page.click('#undo')
        assert page.is_disabled('#undo'), button
    page.keyboard.press('ArrowDown')
    assert page.is_enabled('#undo')


@situation()
def selecting_puts_the_piece_away(page):
    open_example(page)
    choose_tool(page, 'Curve')
    assert page.locator('#canvas.building').count() == 1
    page.keyboard.press('Control+a')
    assert page.is_visible('#selection')
    assert page.locator('#canvas.building').count() == 0
    choose_tool(page, 'Curve')
    page.locator('#checks button').first.click()
    assert page.is_visible('#selection')
    assert page.locator('#canvas.building').count() == 0
