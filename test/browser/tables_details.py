# Tables: line breaks in a text, the keys of a list, ranges of rows, low windows, marks and notes.
import re

from helper import (
    cell, cell_text, count_changes, edit_cell, focused_cell, german_is_complete, mid, open_cell, open_example,
    open_plan, pick_row, picked_rows, rows, save, scroll_place, show_blocks, show_sensors, situation,
)

LINES = (
    b'<plan><bklist><bk id="b1" x="1" y="1" desc="one&#10;two" platform="x&#13;&#10;y"/>'
    b'<bk id="b2" x="1" y="3" desc="a\nb"/><bk id="b3" x="1" y="5" desc="other"/></bklist>'
    b'<fblist><fb id="f1" x="1" y="7" iid="i&#10;j"/></fblist></plan>'
)
SIGNALS = (
    b'<plan><bklist><bk id="b1" x="1" y="1" waitmode="fixed"/><bk id="b2" x="1" y="3" signal="s2"/></bklist>'
    b'<sglist><sg id="s1" x="9" y="1"/><sg id="s2" x="9" y="3"/></sglist></plan>'
)


def plan_of(prefix, count):
    blocks = ''.join(f'<bk id="{prefix}{n}" x="1" y="{n}"/>' for n in range(1, count + 1))
    sensors = ''.join(f'<fb id="f{n}" x="9" y="{n}"/>' for n in range(1, count + 1))
    return f'<plan><bklist>{blocks}</bklist><fblist>{sensors}</fblist></plan>'.encode()


def choice(page, name, column):
    return cell(page, name, column).locator('select')


@situation()
def line_breaks_stay(page):
    open_plan(page, 'lines.xml', LINES)
    # opening and leaving a cell changes nothing, whatever the key, and in no other selected row
    show_blocks(page)
    page.click('#table-head input')
    for name, column in (('b1', 'desc'), ('b1', 'platform'), ('b2', 'desc')):
        for key in ('Enter', 'Tab', 'Escape'):
            open_cell(page, name, column)
            page.keyboard.press(key)
            page.keyboard.press('Escape')
    open_cell(page, 'b1', 'desc')
    if german_is_complete():
        # also when the table is drawn again under it
        page.click('#language [data-lang=de]')
        page.click('#language [data-lang=en]')
    page.click('#table-filter')
    show_sensors(page)
    open_cell(page, 'f1', 'iid')
    page.keyboard.press('Enter')
    assert count_changes(page) == 0
    assert save(page) == LINES


@situation()
def editing_a_text_with_line_breaks(page):
    open_plan(page, 'lines.xml', LINES)
    show_blocks(page)
    open_cell(page, 'b1', 'desc')
    assert page.input_value('#cell-input') == 'one\ntwo'
    assert 'several lines' in page.inner_text('#cell-note')
    page.keyboard.press('Control+End')
    page.keyboard.type('!')
    page.keyboard.press('Shift+Enter')
    page.keyboard.type('three')
    page.keyboard.press('Enter')
    assert focused_cell(page) == ['b1', 'desc']
    # the kind of line break stays too
    open_cell(page, 'b1', 'platform')
    page.keyboard.press('Control+End')
    page.keyboard.type('z')
    page.keyboard.press('Enter')
    assert save(page) == LINES.replace(b'one&#10;two', b'one&#10;two!&#10;three').replace(b'10;y"', b'10;yz"')
    page.keyboard.press('Control+z')
    page.keyboard.press('Control+z')
    assert save(page) == LINES


@situation()
def a_signal_that_a_block_uses_now(page):

    def id_is_locked(name):
        page.mouse.click(*mid(page, re.compile(rf'\b{name}\b')))
        page.keyboard.press('Enter')
        locked = page.is_disabled('#f-id')
        page.keyboard.press('Escape')
        return locked

    open_plan(page, 'signals.xml', SIGNALS)
    show_blocks(page, 'signals')
    for name, value in (('b1', 's1'), ('b2', '')):
        choice(page, name, 'signal').focus()
        choice(page, name, 'signal').select_option(value)
    page.click('#view-plan')
    assert id_is_locked('s1') and not id_is_locked('s2')
    # and it asks before it deletes one
    asked = []
    page.on('dialog', lambda dialog: (asked.append(dialog.message), dialog.dismiss()))
    for name in ('s1', 's2'):
        page.mouse.click(*mid(page, re.compile(rf'\b{name}\b')))
        page.keyboard.press('Delete')
    assert len(asked) == 1 and 's1' in asked[0], asked


@situation()
def the_keys_of_a_list(page):
    open_plan(page, 'signals.xml', SIGNALS)
    show_blocks(page, 'wait')
    mode = choice(page, 'b1', 'waitmode')
    mode.focus()
    # closed, no key changes the value, and the arrows go to the next cell
    for key in ('l', 'R', 'Home', 'End', 'PageDown', 'PageUp', 'Shift+ArrowDown', 'Control+ArrowDown'):
        page.keyboard.press(key)
        assert focused_cell(page) == ['b1', 'waitmode'] and mode.input_value() == 'fixed', key
    for key, place in (
        ('ArrowDown', ['b2', 'waitmode']), ('ArrowUp', ['b1', 'waitmode']), ('ArrowRight', ['b1', 'waittime']),
        ('ArrowLeft', ['b1', 'waitmode']), ('ArrowLeft', ['b1', 'wait']),
    ):
        page.keyboard.press(key)
        assert focused_cell(page) == place, key
    assert count_changes(page) == 0
    # these open the list, and there the keys are those of the browser
    for key in ('Enter', 'Space', 'Alt+ArrowDown'):
        mode.focus()
        page.keyboard.press(key)
        assert mode.evaluate('(list) => list.matches(":open")'), key
        page.keyboard.press('ArrowDown')
        page.keyboard.press('Enter')
        page.wait_for_selector('#undo:enabled')
        assert mode.input_value() == 'loc' and focused_cell(page) == ['b1', 'waitmode'], key
        page.keyboard.press('Control+z')
        assert mode.input_value() == 'fixed', key
        # Esc keeps the old value, also after moving in the list
        page.keyboard.press(key)
        page.keyboard.press('ArrowDown')
        page.keyboard.press('Escape')
        assert mode.input_value() == 'fixed' and count_changes(page) == 0, key
        assert focused_cell(page) == ['b1', 'waitmode']
    # but after a choice it does nothing
    page.keyboard.press('Enter')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    page.keyboard.press('Escape')
    assert mode.input_value() == 'loc' and count_changes(page) == 1


@situation()
def where_a_range_starts(page):
    open_plan(page, 'a.xml', plan_of('a', 9))
    show_blocks(page)
    pick_row(page, 'a2')
    # the other table has a start of its own
    show_sensors(page)
    pick_row(page, 'f7')
    show_blocks(page)
    pick_row(page, 'a5', ['Shift'])
    assert picked_rows(page) == ['a2', 'a3', 'a4', 'a5']
    show_sensors(page)
    pick_row(page, 'f9', ['Shift'])
    assert picked_rows(page) == ['f7', 'f8', 'f9']
    # a row that the filter hides is no start
    show_blocks(page)
    pick_row(page, 'a1')
    page.fill('#table-filter', '9')
    pick_row(page, 'a9', ['Shift'])
    page.fill('#table-filter', '')
    assert picked_rows(page) == ['a1', 'a2', 'a3', 'a4', 'a5', 'a9']
    # and nothing is left for another plan
    open_plan(page, 'b.xml', plan_of('b', 9))
    show_blocks(page)
    pick_row(page, 'b8', ['Shift'])
    assert picked_rows(page) == ['b8']


@situation(width=910, height=430)
def low_windows(page):
    # as on a small laptop with a high zoom: the table keeps room for some rows, and the page scrolls
    open_plan(page, 'a.xml', plan_of('a', 60))
    for width, height in ((910, 430), (853, 433), (683, 320), (640, 450)):
        page.set_viewport_size({'width': width, 'height': height})
        show_blocks(page, 'wait')
        assert page.locator('#table-view').bounding_box()['height'] >= 259, (width, height)
        page.evaluate('scrollTo(0, 9999)')
        legend = page.locator('#legend').bounding_box()
        assert legend['y'] + legend['height'] <= height + 1, 'everything can be reached'
        cell(page, 'a60', 'waittime').locator('.cell').focus()
        box = cell(page, 'a60', 'waittime').bounding_box()
        assert 0 <= box['y'] and box['y'] + box['height'] <= height, (width, height)
    # with enough room, only the table scrolls
    page.set_viewport_size({'width': 1280, 'height': 700})
    show_blocks(page, 'wait')
    assert page.evaluate('document.documentElement.scrollHeight <= innerHeight')


@situation(width=1280)
def a_missing_id_can_be_read(page):
    open_plan(
        page,
        'gone.xml',
        b'<plan><bklist><bk id="b1" x="1" y="1" signal="sgStationWest1" type="maglev"/></bklist>'
        b'<fblist><fb id="f1" x="1" y="3" blockid="bkStationWest1"/><fb id="f2" x="1" y="4"/></fblist></plan>',
    )
    for language in ('en', 'de') if german_is_complete() else ('en',):
        page.click(f'#language [data-lang={language}]')
        show_sensors(page)
        value = cell(page, 'f1', 'blockid').locator('.value')
        assert value.evaluate('(text) => text.scrollWidth <= text.clientWidth'), language
        mark = cell(page, 'f1', 'blockid').locator('.mark').bounding_box()
        assert mark['y'] >= value.bounding_box()['y'] + value.bounding_box()['height'] - 2, 'below the ID'
        heights = [cell(page, name, 'blockid').bounding_box()['height'] for name in ('f1', 'f2')]
        assert heights[0] == heights[1], 'all rows are equally high'
        show_blocks(page, 'signals')
        assert choice(page, 'b1', 'signal').locator('option').inner_text() == 'sgStationWest1'
        assert cell(page, 'b1', 'signal').locator('.mark').is_visible()


@situation()
def borders_of_the_cells(page):
    open_example(page)
    show_blocks(page)
    contrast = '''(node) => {
      const light = (colour) => {
        const [r, g, b] = colour.match(/\\d+/g).map((v) => v / 255)
          .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [a, b] = [getComputedStyle(node).borderTopColor, getComputedStyle(node.closest('td')).backgroundColor]
        .map(light);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }'''
    for picked in (False, True):
        if picked:
            page.click('#table-head input')
        assert cell(page, 'bkStationWest1', 'len').locator('.cell').evaluate(contrast) >= 3
        assert choice(page, 'bkStationWest1', 'type').evaluate(contrast) >= 3


@situation()
def another_language_with_a_filter(page):
    if not german_is_complete():
        return
    open_plan(
        page,
        'kinds.xml',
        '<plan><bklist><bk id="b1" x="1" y="1" type="goods"/><bk id="b2" x="1" y="3" type="post"/>'
        '<bk id="b3" x="1" y="5" type="goods"/></bklist></plan>'.encode(),
    )
    show_blocks(page)
    page.click('#table-head input')
    page.fill('#table-filter', 'freight')
    assert rows(page) == ['b1', 'b3']
    page.click('#language [data-lang=de]')
    assert rows(page) == [] and page.is_visible('#table-empty')
    page.fill('#table-filter', 'güter')
    assert rows(page) == ['b1', 'b3']
    # an open cell stays with its text, although its row no longer has the text of the filter
    edit_cell(page, 'b3', 'len', 'x')
    page.click('#language [data-lang=en]')
    assert rows(page) == ['b3'] and page.input_value('#cell-input') == 'x'
    page.focus('#cell-input')
    page.keyboard.press('Escape')
    page.fill('#table-filter', '')
    assert rows(page) == picked_rows(page) == ['b1', 'b2', 'b3']


@situation()
def another_language_keeps_the_place(page):
    if not german_is_complete():
        return
    open_plan(page, 'a.xml', plan_of('a', 60))
    show_blocks(page, 'speed')
    page.evaluate('document.querySelector("#table-view").scrollTop = 900')
    page.click('#language [data-lang=de]')
    assert scroll_place(page) == 900 and len(rows(page)) == 60


@situation()
def why_a_value_is_grey(page):
    open_plan(page, 'signals.xml', SIGNALS)
    show_blocks(page, 'speed')
    # with the mouse and with the keyboard
    open_cell(page, 'b1', 'speedpercent')
    assert 'Arrival speed is not Percent' in page.inner_text('#cell-note')
    page.keyboard.type('x')
    page.keyboard.press('Enter')
    assert 'whole number' in page.inner_text('#cell-note')
    page.keyboard.press('Escape')
    page.keyboard.press('Enter')
    assert 'not Percent' in page.inner_text('#cell-note')
    page.keyboard.press('Escape')
    open_cell(page, 'b1', 'maxkmh')
    assert page.is_hidden('#cell-note')
    page.keyboard.press('Escape')
    # a list says it as soon as it has the focus
    page.click('#tab-wait')
    box = cell(page, 'b1', 'wait').locator('input')
    box.click()
    assert cell_text(page, 'b1', 'wait') == 'Off'
    page.keyboard.press('ArrowRight')
    note = page.locator('#table-body .cell-note')
    assert focused_cell(page) == ['b1', 'waitmode'] and 'Wait is off' in note.inner_text()
    # and no longer after undo
    page.keyboard.press('Control+z')
    assert note.count() == 0
    page.keyboard.press('Control+y')
    page.keyboard.press('ArrowLeft')
    assert note.count() == 0
