# Changing values in the tables: one cell or several rows, wrong values, and a cell that is still open.
from helper import (
    EXAMPLE, answering, cell, cell_text, count_changes, edit_cell, focused_cell, german_is_complete, many_sensors,
    open_cell, open_example, open_plan, pick_row, picked_rows, rows, save, shot, show_sensors, situation,
)

BY_ID = ['fbEast1', 'fbEast2', 'fbSwitches', 'fbWest1', 'fbWest2', 'fbWest3', 'fbWest4']
# A type and a wait that the editor does not know, a Block ID of nothing, and two sensors with one address.
STRANGE = (
    b'<plan><bklist><bk id="b1" x="1" y="1" type="maglev" electrified="perhaps"/></bklist>'
    b'<fblist><fb id="f1" x="1" y="3" addr="5" blockid="gone"/><fb id="f2" x="2" y="3" addr="5"/></fblist></plan>'
)


@situation()
def editing_a_cell(page):
    open_example(page)
    original = EXAMPLE.read_bytes()
    show_sensors(page)
    # Escape puts the old value back, and leaving a cell without a new value writes nothing
    edit_cell(page, 'fbEast1', 'desc', 'nothing', 'Escape')
    assert cell_text(page, 'fbEast1', 'desc') == ''
    assert focused_cell(page) == ['fbEast1', 'desc']
    page.keyboard.press('F2')
    page.keyboard.press('Enter')
    assert count_changes(page) == 0
    assert page.is_disabled('#undo')
    edit_cell(page, 'fbEast1', 'desc', 'Gleis <1> & "ä"')
    assert cell_text(page, 'fbEast1', 'desc') == 'Gleis <1> & "ä"'
    assert focused_cell(page) == ['fbEast1', 'desc']
    assert count_changes(page) == 1
    # leaving the cell with the mouse keeps the value, and the same click opens the next cell
    open_cell(page, 'fbEast1', 'addr')
    page.keyboard.type('21')
    open_cell(page, 'fbEast2', 'addr')
    assert cell_text(page, 'fbEast1', 'addr') == '21'
    page.keyboard.press('Escape')
    # yes/no is one click
    cell(page, 'fbEast2', 'activelow').locator('input').click()
    assert cell_text(page, 'fbEast2', 'activelow') == 'On'
    assert 'differs' in cell(page, 'fbEast2', 'activelow').get_attribute('class')
    assert count_changes(page) == 3
    shot(page, '61-sensors')
    saved = save(page)
    assert 'desc="Gleis &lt;1> &amp; &quot;ä&quot;"'.encode() in saved
    assert b'addr="21"' in saved
    for _ in range(3):
        page.keyboard.press('Control+z')
    assert cell_text(page, 'fbEast1', 'addr') == '1'
    assert save(page) == original


@situation()
def block_id_from_the_list(page):
    open_example(page)
    show_sensors(page)
    cell(page, 'fbWest1', 'blockid').locator('.cell').click()
    page.wait_for_selector('#cell-input-list')
    shot(page, '62-block-id')
    page.click('#cell-input-list li:has-text("bkStationWest1")')
    assert cell_text(page, 'fbWest1', 'blockid') == 'bkStationWest1'
    assert page.locator('#cell-input').count() == 0
    # with the keyboard: Enter takes the marked one, and Escape closes the list before the cell
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    page.keyboard.type('west2')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    assert cell_text(page, 'fbWest2', 'blockid') == 'bkStationWest2'
    page.keyboard.press('Enter')
    page.keyboard.press('Escape')
    assert page.is_hidden('#cell-input-list') and page.is_visible('#cell-input')
    page.keyboard.press('Escape')
    assert page.locator('#cell-input').count() == 0
    # a sensor cannot point to itself
    edit_cell(page, 'fbWest3', 'blockid', 'fbWest3', 'Tab')
    assert 'own ID' in page.inner_text('#cell-note')
    page.keyboard.press('Escape')
    page.keyboard.press('Escape')
    assert count_changes(page) == 2


@situation()
def wrong_values(page):
    open_example(page)
    show_sensors(page)
    edit_cell(page, 'fbEast1', 'addr', 'abc')
    assert 'whole number' in page.inner_text('#cell-note')
    assert page.get_attribute('#cell-input', 'aria-invalid') == 'true'
    assert count_changes(page) == 0
    shot(page, '63-wrong')
    # nothing that needs the finished plan goes on, and the value is still there
    for part in (
        '#download', '#open', '#view-plan', '#table-tabs [data-tag=bk]', '#table-head [data-name=addr] button',
        '#table-head input', '#table-body tr:nth-child(3) th button', '#table-body tr:nth-child(3) .yes-no input',
    ):
        page.click(part)
        assert focused_cell(page) == ['fbEast1', 'addr'], part
        assert page.input_value('#cell-input') == 'abc', part
        assert 'marked in red' in page.inner_text('#toast'), part
    page.click('#close')
    assert page.is_hidden('#welcome')
    page.focus('#table-filter')
    page.keyboard.type('w')
    assert page.input_value('#table-filter') == ''
    assert len(rows(page)) == 7 and count_changes(page) == 0
    # the note goes away as soon as the value is right
    page.fill('#cell-input', '12')
    assert page.is_hidden('#cell-note')
    page.keyboard.press('Enter')
    assert cell_text(page, 'fbEast1', 'addr') == '12'


@situation()
def a_cell_that_is_still_open(page):
    # leaving it keeps the value, whatever is clicked
    open_example(page)
    show_sensors(page)
    number = 100
    for part in (
        '#table-head [data-name=desc] button', '#table-tabs [data-tag=bk]', '#view-plan', '#language [data-lang=de]',
        '#language [data-lang=en]', '#show-changes',
    ):
        if part.startswith('#language') and not german_is_complete():
            continue
        number += 1
        show_sensors(page)
        open_cell(page, 'fbEast1', 'addr')
        page.keyboard.type(str(number))
        page.click(part)
        if part == '#show-changes':
            assert str(number) in page.inner_text('#c-body')
            page.keyboard.press('Escape')
        show_sensors(page)
        assert cell_text(page, 'fbEast1', 'addr') == str(number), part
    # Undo takes the value back that was just typed, and Redo has it
    open_cell(page, 'fbEast1', 'addr')
    page.keyboard.type('200')
    page.click('#undo')
    assert cell_text(page, 'fbEast1', 'addr') == str(number)
    page.click('#redo')
    assert cell_text(page, 'fbEast1', 'addr') == '200'
    open_cell(page, 'fbEast1', 'addr')
    page.keyboard.type('201')
    assert b'id="fbEast1" x="1" y="3" z="0" desc="" iid="" bus="0" addr="201"' in save(page)
    # also when the button is pressed without leaving the cell first
    open_cell(page, 'fbEast1', 'addr')
    page.keyboard.type('202')
    with page.expect_download() as download:
        page.evaluate('document.querySelector("#download").click()')
    assert b'addr="202"' in open(download.value.path(), 'rb').read()


@situation()
def leaving_the_page_with_an_open_cell(page):
    asks = '() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }))'
    open_example(page)
    show_sensors(page)
    open_cell(page, 'fbEast1', 'desc')
    assert not page.evaluate(asks), 'nothing was typed'
    page.keyboard.type('new')
    assert page.evaluate(asks)
    with answering(page, accept=False) as asked:
        page.click('#close')
    assert 'not downloaded' in asked[0]
    assert cell_text(page, 'fbEast1', 'desc') == 'new'
    with answering(page, accept=True):
        page.click('#close')
    assert page.is_visible('#welcome') and page.is_hidden('#table-view')
    open_example(page)
    assert page.is_visible('#canvas'), 'another plan starts with the plan view'
    page.click('#view-tables')
    assert page.locator('#table-tabs [aria-pressed=true]').inner_text() == 'Blocks (6)', 'and forgets the tables'


@situation()
def several_rows(page):
    open_example(page)
    show_sensors(page)
    pick_row(page, 'fbEast1')
    pick_row(page, 'fbSwitches', ['Shift'])
    assert picked_rows(page) == BY_ID[:3]
    pick_row(page, 'fbWest4')
    assert '4 rows selected' in page.inner_text('#table-note')
    # opening a cell and leaving it does not give its value to the other rows
    edit_cell(page, 'fbEast1', 'bus', '7')
    assert '4 elements changed' in page.inner_text('#toast')
    assert count_changes(page) == 4
    assert [cell_text(page, name, 'bus') for name in BY_ID] == ['7', '7', '7', '0', '0', '0', '7']
    open_cell(page, 'fbEast1', 'addr')
    page.keyboard.press('Enter')
    assert count_changes(page) == 4
    # a row that is not selected changes alone
    edit_cell(page, 'fbWest1', 'bus', '8')
    assert count_changes(page) == 5
    page.keyboard.press('Control+z')
    page.keyboard.press('Control+z')
    assert count_changes(page) == 0, 'one undo step for all rows'
    assert picked_rows(page) == [*BY_ID[:3], 'fbWest4']
    # a selected row that the filter hides stays as it is
    page.fill('#table-filter', 'east')
    assert '2 rows selected' in page.inner_text('#table-note') and '2 more are hidden' in page.inner_text('#table-note')
    cell(page, 'fbEast1', 'activelow').locator('input').click()
    assert count_changes(page) == 2
    page.fill('#table-filter', '')
    assert [cell_text(page, name, 'activelow') for name in BY_ID] == ['On', 'On', *['Off'] * 5]
    # a sensor among them that would point to itself is left out
    edit_cell(page, 'fbEast1', 'blockid', 'fbSwitches')
    assert 'fbSwitches itself is left out' in page.inner_text('#toast')
    assert cell_text(page, 'fbWest4', 'blockid') == 'fbSwitches' and cell_text(page, 'fbSwitches', 'blockid') == ''
    shot(page, '64-several')


@situation()
def the_box_for_all_rows(page):
    open_example(page)
    show_sensors(page)
    page.fill('#table-filter', 'west')
    page.click('#table-head input')
    assert picked_rows(page) == BY_ID[3:]
    page.fill('#table-filter', '')
    assert picked_rows(page) == BY_ID[3:]
    assert page.evaluate('document.querySelector("#table-head input").indeterminate')
    page.click('#table-head input')
    assert picked_rows(page) == BY_ID
    page.click('#table-head input')
    assert picked_rows(page) == [] and page.inner_text('#table-note') == ''


@situation()
def undo_in_a_field(page):
    # Ctrl + Z in a cell that is being typed in is about the typing, not about the plan
    open_example(page)
    show_sensors(page)
    edit_cell(page, 'fbEast1', 'desc', 'one')
    open_cell(page, 'fbEast2', 'desc')
    page.keyboard.type('two')
    page.keyboard.press('Control+z')
    assert page.is_visible('#cell-input')
    assert cell_text(page, 'fbEast1', 'desc') == 'one'
    page.keyboard.press('Escape')
    page.keyboard.press('Control+z')
    assert cell_text(page, 'fbEast1', 'desc') == ''
    page.keyboard.press('Control+y')
    assert cell_text(page, 'fbEast1', 'desc') == 'one'
    assert focused_cell(page) == ['fbEast2', 'desc'], 'the focus stays'


@situation()
def problems_and_unknown_values(page):
    open_plan(page, 'strange.xml', STRANGE)
    page.click('#view-tables')
    # unknown values are shown and stay in the file
    assert cell(page, 'b1', 'type').locator('select').input_value() == 'maglev'
    assert cell_text(page, 'b1', 'electrified') == 'perhaps'
    assert page.evaluate('document.querySelectorAll(".yes-no input")[2].indeterminate')
    show_sensors(page)
    assert cell_text(page, 'f1', 'addr').split() == ['5', 'used', 'twice']
    assert 'not in the plan' in cell_text(page, 'f1', 'blockid')
    assert 'same address' in cell(page, 'f2', 'addr').locator('button').get_attribute('aria-label')
    assert save(page) == STRANGE
    # correcting one also changes the other
    edit_cell(page, 'f1', 'addr', '6')
    assert cell_text(page, 'f2', 'addr') == '5'
    page.click('#table-tabs [data-tag=bk]')
    kind = cell(page, 'b1', 'type').locator('select')
    kind.focus()
    assert kind.locator('option').count() == 11, 'the unknown one can be kept'
    kind.select_option('goods')
    assert b'type="goods" electrified="perhaps"' in save(page)
    page.keyboard.press('Control+z')
    assert kind.input_value() == 'maglev'
    page.keyboard.press('Control+y')
    page.click('#show-changes')
    assert 'Train type' in page.inner_text('#c-body') and 'Freight' in page.inner_text('#c-body')


@situation(width=1280)
def room_for_a_wrong_value_in_the_last_row(page):
    open_plan(page, 'many.xml', many_sensors(200))
    show_sensors(page)
    cell(page, 'fb200', 'addr').locator('.cell').scroll_into_view_if_needed()
    edit_cell(page, 'fb200', 'addr', 'x')
    page.click('#download')
    note, message = page.locator('#cell-note').bounding_box(), page.locator('#toast').bounding_box()
    assert note['y'] + note['height'] <= message['y'], (note, message)
    assert message['y'] + message['height'] <= page.locator('#legend').bounding_box()['y']
