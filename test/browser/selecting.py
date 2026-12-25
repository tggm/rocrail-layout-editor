# Selecting with the mouse and the keyboard, the menu of the right button, and moving the view.
from helper import mid, open_example, select_junction, shot, situation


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
