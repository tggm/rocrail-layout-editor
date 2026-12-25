# The Properties window: many elements at once, addresses, new IDs and the list of Block IDs. And the list of changes.
from helper import EXAMPLE, count_changes, element, mid, open_example, save, select_junction, shot, situation


@situation()
def many_at_once(page):
    open_example(page)
    select_junction(page)
    page.mouse.up()
    page.mouse.click(*mid(page, 'Turnout sw1'), button='right')
    page.click('#menu button:first-child')
    # one Block ID for all of them. The sensor cannot name itself
    assert page.locator('#fields .field').count() == 3
    page.fill('#f-blockid', 'bkSwitches')
    assert page.is_disabled('#apply')
    shot(page, '5-error')
    page.fill('#f-blockid', 'fbSwitches')
    assert 'left out' in page.inner_text('#f-blockid-note')
    shot(page, '6-mass')
    page.keyboard.press('Enter')
    page.wait_for_selector('#properties', state='hidden')
    # addresses that count up, only for the turnouts
    page.click('#sel-props')
    page.click('#tabs button:has-text("Turnouts")')
    page.fill('#f-addr1', '5')
    assert 'from 5 to 8' in page.inner_text('#f-addr1-note')
    shot(page, '7-count')
    page.click('#apply')
    assert 'without an address' not in page.inner_text('#checks')
    # the list of changes: 4 addresses, and a Block ID for all but the sensor
    changes = count_changes(page)
    selected = int(page.inner_text('#sel-title').split()[0])
    assert changes == 4 + selected - 1, changes
    page.click('#show-changes')
    assert page.locator('#c-body tr').count() == changes
    shot(page, '8-changes')
    page.keyboard.press('Escape')
    assert 'not downloaded' in page.inner_text('#file')
    # the file has these changes and says so
    saved = save(page)
    assert saved != EXAMPLE.read_bytes()
    assert saved.count(b'addr1="0"') == 1
    assert b'addr1="8"' in saved
    assert saved.count(b'blockid="fbSwitches"') == changes - 4
    assert 'not downloaded' not in page.inner_text('#file')
    # undo brings the file back, and redo the changes
    page.keyboard.press('Control+z')
    page.keyboard.press('Control+z')
    assert save(page) == EXAMPLE.read_bytes()
    page.keyboard.press('Control+y')
    assert '(0)' not in page.inner_text('#show-changes')


@situation()
def a_new_id(page):
    open_example(page)
    page.mouse.click(*mid(page, 'Sensor fbSwitches'))
    page.keyboard.press('Enter')
    # fbEast1 belongs to another sensor
    page.fill('#f-id', 'fbEast1')
    assert page.is_disabled('#apply')
    page.fill('#f-id', 'fbJunction')
    shot(page, '16-rename')
    page.click('#apply')
    assert b'id="fbJunction"' in save(page)


@situation(width=1280, height=720)
def address_of_a_crossing(page):
    # a crossing with an address is drawn as a double slip, and as a plain crossing again without it
    open_example(page)

    def count_links():
        path = element(page, 'Crossing x1').locator('path.thin').get_attribute('d')
        return (path or '').count('M')

    def set_address(address):
        page.mouse.click(*mid(page, 'Crossing x1'))
        page.keyboard.press('Enter')
        assert 'one motor' in page.inner_text('#f-addr1-note')
        page.fill('#f-addr1', address)
        page.click('#apply')

    assert count_links() == 0
    set_address('9')
    assert count_links() == 2, count_links()
    shot(page, '27-slip')
    set_address('0')
    assert count_links() == 0


@situation(width=1280, height=720)
def list_of_block_ids(page):
    # shows the IDs, filters, works with the mouse and the keyboard, and Esc closes only the list
    open_example(page)
    page.mouse.click(*mid(page, 'Crossing x1'))
    page.keyboard.press('Enter')
    choices = page.locator('#f-blockid-list li')
    assert page.is_hidden('#f-blockid-list')
    page.click('#f-blockid')
    assert choices.count() > 10
    assert 'bkStationEast1' in choices.first.inner_text()
    list_width = page.locator('#f-blockid-list').bounding_box()['width']
    field_width = page.locator('#f-blockid').bounding_box()['width']
    assert abs(list_width - field_width) < 1
    shot(page, '31-block-id')
    page.keyboard.press('Escape')
    assert page.is_hidden('#f-blockid-list')
    assert page.is_visible('#properties')
    # with the mouse
    page.keyboard.type('west')
    assert 0 < choices.count() < 10
    choices.nth(1).click()
    assert page.input_value('#f-blockid') == 'bkStationWest2'
    assert page.is_hidden('#f-blockid-list')
    assert page.is_enabled('#apply')
    # with the keyboard: the first Enter takes the ID, the second one applies it
    page.fill('#f-blockid', 'fbsw')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    assert page.input_value('#f-blockid') == 'fbSwitches'
    assert page.is_visible('#properties')
    page.keyboard.press('Enter')
    page.wait_for_selector('#properties', state='hidden')
