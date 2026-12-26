# The tables: the switch, sorting, filtering, the keyboard, and going to the plan and back.
import os
import re

from helper import (
    BROKEN_HEADS, cell, cell_text, count_changes, edit_cell, element, focused_cell, german_is_complete, many_sensors, mid,
    open_cell, open_example, open_plan, pick_row, picked_rows, rows, scroll_place, shot, show_sensors, situation,
    sort_by, sorting,
)

BY_ID = ['fbEast1', 'fbEast2', 'fbSwitches', 'fbWest1', 'fbWest2', 'fbWest3', 'fbWest4']

@situation()
def the_switch(page):
    assert page.is_hidden('#view-switch'), 'there is nothing to switch without a plan'
    open_example(page)
    assert page.is_visible('#canvas') and page.is_hidden('#table-view')
    page.mouse.click(*mid(page, 'Turnout sw1'))
    before = page.locator('#layer').get_attribute('transform')
    keys = page.inner_text('#legend')
    page.click('#view-tables')
    for part in ('#palette', '#canvas', 'aside', '#levels'):
        assert page.is_hidden(part), part
    assert page.locator('#table-tabs button').all_inner_texts() == ['Blocks (6)', 'Sensors (7)', 'Routes (0)']
    assert page.inner_text('#legend') != keys
    shot(page, '60-blocks')
    page.click('#view-plan')
    # the plan is as it was: the selection, the zoom and the keys
    assert page.inner_text('#sel-title') == 'sw1'
    assert page.locator('#layer').get_attribute('transform') == before
    assert page.inner_text('#legend') == keys
    page.keyboard.press('Escape')
    assert page.is_hidden('#selection'), 'the keys work on the plan at once'


@situation()
def sorting_by_the_head(page):
    open_example(page)
    show_sensors(page)
    assert rows(page) == BY_ID
    assert sorting(page) == [['id', 'ascending']]
    sort_by(page, 'addr')
    assert rows(page) == ['fbEast1', 'fbEast2', 'fbWest1', 'fbWest2', 'fbWest3', 'fbWest4', 'fbSwitches']
    assert sorting(page) == [['addr', 'ascending']]
    sort_by(page, 'addr')
    assert rows(page)[0] == 'fbSwitches'
    assert sorting(page) == [['addr', 'descending']]
    # an edited row stays where it is until the next click on the head
    edit_cell(page, 'fbSwitches', 'addr', '0')
    assert rows(page)[0] == 'fbSwitches'
    sort_by(page, 'addr')
    assert rows(page)[0] == 'fbSwitches', 'now it is the first one, going up'
    sort_by(page, 'addr')
    assert rows(page)[-1] == 'fbSwitches'


@situation()
def filtering(page):
    open_example(page)
    show_sensors(page)
    page.keyboard.press('Control+f')
    assert focused_cell(page) == 'table-filter'
    page.keyboard.type('west')
    assert rows(page) == BY_ID[3:]
    assert '4 of 7 rows' in page.inner_text('#table-note')
    # a row that no longer matches stays until the filter changes
    page.fill('#table-filter', '4')
    assert rows(page) == ['fbWest2', 'fbWest4']
    edit_cell(page, 'fbWest2', 'addr', '9')
    assert rows(page) == ['fbWest2', 'fbWest4']
    page.fill('#table-filter', '4 ')
    assert rows(page) == ['fbWest4']
    page.fill('#table-filter', 'off')
    assert rows(page) == []
    assert page.is_visible('#table-empty')
    page.keyboard.press('Escape')
    assert rows(page) == BY_ID and page.input_value('#table-filter') == ''


@situation()
def with_the_keyboard(page):
    open_example(page)
    show_sensors(page)
    open_cell(page, 'fbEast1', 'iid')
    page.keyboard.type('a')
    page.keyboard.press('Tab')
    assert focused_cell(page) == ['fbEast1', 'bus'] and page.is_visible('#cell-input'), 'typing goes on in the next cell'
    page.keyboard.type('3')
    page.keyboard.press('Shift+Tab')
    assert focused_cell(page) == ['fbEast1', 'iid']
    page.keyboard.press('Escape')
    assert cell_text(page, 'fbEast1', 'iid') == 'a' and cell_text(page, 'fbEast1', 'bus') == '3'
    page.keyboard.press('ArrowDown')
    page.keyboard.press('ArrowRight')
    assert focused_cell(page) == ['fbEast2', 'bus']
    page.keyboard.press('Tab')
    assert focused_cell(page) == ['fbEast2', 'addr']
    page.keyboard.press('Tab')
    page.keyboard.press('Space')
    assert cell_text(page, 'fbEast2', 'activelow') == 'On'
    assert count_changes(page) == 3
    # from the last cell of a row to the box of the next one
    page.keyboard.press('Tab')
    assert focused_cell(page) == ['fbSwitches', 'pick']


@situation()
def keys_of_the_plan(page):
    # Delete, R, the arrows, Ctrl + A and the letters do nothing to the plan while the table is shown
    open_example(page)
    page.mouse.click(*mid(page, 'tx1'))
    title = page.inner_text('#sel-title')
    zoom = page.inner_text('#zoom')
    show_sensors(page)
    cell(page, 'fbEast1', 'addr').locator('.cell').focus()
    for place in ('fbEast1', None):
        if place is None:
            page.evaluate('document.activeElement.blur()')
        for key in ('Delete', 'Backspace', 'r', 'ArrowLeft', 'ArrowDown', 'Control+a', 'i', 'f', '+', 'Escape'):
            page.keyboard.press(key)
    assert count_changes(page) == 0
    assert page.is_hidden('#properties')
    page.click('#view-plan')
    assert page.inner_text('#sel-title') == title
    assert page.inner_text('#zoom') == zoom
    assert page.get_attribute('#show-ids', 'aria-pressed') == 'false'
    # and the plan has its keys again
    page.keyboard.press('Delete')
    assert count_changes(page) == 1


@situation()
def to_the_plan_and_back(page):
    open_plan(page, 'many.xml', many_sensors(200))
    show_sensors(page)
    page.fill('#table-filter', 'fb1')
    sort_by(page, 'addr')
    sort_by(page, 'addr')
    pick_row(page, 'fb150')
    order = rows(page)
    cell(page, 'fb120', 'id').locator('button').scroll_into_view_if_needed()
    place = scroll_place(page)
    assert place > 0
    cell(page, 'fb120', 'id').locator('button').click()
    assert page.is_visible('#canvas') and page.inner_text('#sel-title') == 'fb120'
    page.keyboard.press('Delete')
    page.keyboard.press('Control+z')
    page.click('#view-tables')
    assert page.locator('#table-tabs [aria-pressed=true]').inner_text() == 'Sensors (200)'
    assert page.input_value('#table-filter') == 'fb1'
    assert sorting(page) == [['addr', 'descending']]
    assert rows(page) == order and picked_rows(page) == ['fb150']
    assert scroll_place(page) == place
    # each table keeps its own
    page.click('#table-tabs [data-tag=bk]')
    assert page.input_value('#table-filter') == '' and rows(page) == ['b1']
    page.click('#table-tabs [data-tag=fb]')
    assert page.input_value('#table-filter') == 'fb1' and scroll_place(page) == place


@situation()
def an_element_on_another_level(page):
    open_plan(
        page,
        'levels.xml',
        b'<plan><zlevel title="Main"/><zlevel title="Yard" z="1"/><fblist><fb id="a" x="1" y="1"/>'
        b'<fb id="b" x="2" y="2" z="1"/></fblist></plan>',
    )
    page.click('#view-tables')
    assert rows(page) == ['a', 'b'], 'a plan without blocks starts with the sensors, of all levels'
    assert cell_text(page, 'b', 'level') == 'Yard'
    cell(page, 'b', 'id').locator('button').click()
    assert page.inner_text('#level-tabs [aria-pressed=true]') == 'Yard'
    assert page.inner_text('#sel-title') == 'b'
    assert element(page, re.compile(r'\bb\b')).count() == 1


@situation()
def rows_that_undo_takes_away(page):
    open_example(page)
    page.mouse.click(*mid(page, 'Sensor fbWest2'))
    page.keyboard.press('Delete')
    show_sensors(page)
    page.click('#table-head input')
    assert len(rows(page)) == 6
    # the change of a cell first, then the row comes back in its place, and the plan has it too
    edit_cell(page, 'fbWest3', 'addr', '55', 'Enter')
    page.keyboard.press('Control+z')
    page.keyboard.press('Control+z')
    assert rows(page) == BY_ID
    assert page.locator('#table-tabs [data-tag=fb]').inner_text() == 'Sensors (7)'
    assert focused_cell(page) == ['fbWest3', 'addr']
    cell(page, 'fbWest2', 'addr').locator('.cell').focus()
    page.keyboard.press('Control+y')
    assert rows(page) == [name for name in BY_ID if name != 'fbWest2']
    assert focused_cell(page) == ['fbWest3', 'addr'], 'the row in its place has the focus'
    page.click('#view-plan')
    assert element(page, 'Sensor fbWest2').count() == 0
    page.keyboard.press('Control+z')
    assert element(page, 'Sensor fbWest2').count() == 1


@situation(width=1280)
def language_with_an_open_table(page):
    if not german_is_complete():
        return
    open_plan(page, 'many.xml', many_sensors(200))
    show_sensors(page)
    page.fill('#table-filter', 'fb1')
    sort_by(page, 'addr')
    pick_row(page, 'fb110')
    cell(page, 'fb140', 'addr').locator('.cell').scroll_into_view_if_needed()
    edit_cell(page, 'fb140', 'addr', 'x')
    order, place = rows(page), scroll_place(page)
    page.click('#language [data-lang=de]')
    assert rows(page) == order and picked_rows(page) == ['fb110'] and scroll_place(page) == place
    assert page.input_value('#table-filter') == 'fb1' and sorting(page) == [['addr', 'ascending']]
    assert page.input_value('#cell-input') == 'x' and 'ganze Zahl' in page.inner_text('#cell-note')
    page.focus('#cell-input')
    page.keyboard.press('Escape')
    # everything fits, and no word of the head breaks. Only on Windows, because the fonts of Linux are wider
    if os.name == 'nt':
        assert page.evaluate('document.querySelector("#table-view").scrollWidth <= innerWidth')
        assert page.evaluate(BROKEN_HEADS) == []
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


@situation()
def a_plan_with_a_thousand_sensors(page):
    open_plan(page, 'big.xml', many_sensors(1000))
    seconds = '''async (action) => {
      const start = performance.now();
      document.querySelector(action).click();
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      return (performance.now() - start) / 1000;
    }'''
    # Far above what a slow computer needs, only to notice when the time grows with the square of the rows.
    page.click('#view-tables')
    assert page.evaluate(seconds, '#table-tabs [data-tag=fb]') < 3
    assert len(rows(page)) == 1000
    assert page.evaluate(seconds, '#table-body .yes-no input') < 1
    assert count_changes(page) == 1
