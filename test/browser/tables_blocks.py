# The table of blocks: its tabs, the columns that stay in place, signals, sensors, and values that are not used.
import os

from helper import (
    BROKEN_HEADS, answering, cell, cell_text, count_changes, edit_cell, focused_cell, german_is_complete, open_cell,
    open_example, open_plan, pick_row, picked_rows, rows, save, scroll_place, shot, show_blocks, show_sensors,
    situation, sort_by, sorting,
)

# Four sensor events in one block, one of them of a sensor that is gone, and a signal that is gone.
BLOCKS = (
    b'<plan><bklist><bk id="b1" x="1" y="1" len="9" signal="s2" wsignal="gone" speed="percent">'
    b'<fbevent id="f1" action="enter" from="all"/><fbevent id="f2" action="in" from="all"/>'
    b'<fbevent id="f2" action="enter" from="all-reverse"/><fbevent id="lost" action="in" from="b2"/></bk>'
    b'<bk id="b2" x="1" y="3" len="5"/><bk id="b3" x="1" y="5" len="7" wait="false" desc="west"/></bklist>'
    b'<fblist><fb id="f1" x="7" y="1" blockid="b1"/><fb id="f2" x="8" y="1" blockid="b1"/>'
    b'<fb id="f3" x="7" y="5" blockid="b3"/></fblist>'
    b'<sglist><sg id="s10" x="9" y="1"/><sg id="s2" x="9" y="3"/></sglist></plan>'
)
TABS = ['main', 'sensors', 'wait', 'speed', 'signals', 'options']


def many_blocks(count):
    blocks = ''.join(f'<bk id="bk{n}" x="{n % 40 * 5}" y="{n // 40}" len="{n}"/>' for n in range(1, count + 1))
    return f'<plan><bklist>{blocks}</bklist><sglist><sg id="s1" x="1" y="99"/></sglist></plan>'.encode()


def choose(page, name, column, value):
    """Chooses from a list, which gets its options when it has the focus."""
    node = cell(page, name, column).locator('select')
    node.focus()
    node.select_option(value)


def chosen_tab(page):
    return page.locator('#block-tabs [aria-selected=true]').get_attribute('data-tab')


def left_of(page, name, column):
    return round(cell(page, name, column).bounding_box()['x'])


@situation()
def the_tabs(page):
    open_plan(page, 'blocks.xml', BLOCKS)
    page.click('#view-tables')
    tabs = page.locator('#block-tabs [role=tab]')
    assert tabs.all_inner_texts() == ['Blocks', 'Sensors and events', 'Wait', 'Speed', 'Signals', 'Options', 'All fields']
    assert chosen_tab(page) == 'main'
    # sorting, the filter and the selected rows are the same in every tab
    sort_by(page, 'len')
    pick_row(page, 'b2')
    assert rows(page) == ['b2', 'b3', 'b1']
    page.click('#tab-wait')
    assert focused_cell(page) == 'tab-wait'
    assert rows(page) == ['b1', 'b2', 'b3'] and sorting(page) == [['id', 'ascending']], 'there is no Length here'
    assert picked_rows(page) == ['b2']
    page.click('#tab-main')
    assert rows(page) == ['b2', 'b3', 'b1'] and sorting(page) == [['len', 'ascending']]
    sort_by(page, 'len')
    page.click('#tab-speed')
    assert rows(page) == ['b1', 'b2', 'b3'], 'by ID from top to bottom, also when Length was not'
    page.fill('#table-filter', 'b')
    page.click('#tab-signals')
    assert page.input_value('#table-filter') == 'b'
    # the tab stays when the user goes away and comes back
    show_sensors(page)
    assert page.is_hidden('#block-tabs')
    assert page.get_attribute('#table-view', 'role') is None
    page.click('#table-tabs [data-tag=bk]')
    assert chosen_tab(page) == 'signals'
    page.click('#view-plan')
    assert page.is_hidden('#block-bar')
    page.click('#view-tables')
    assert chosen_tab(page) == 'signals'
    assert page.get_attribute('#table-view', 'aria-labelledby') == 'tab-signals'


@situation()
def the_tabs_with_the_keyboard(page):
    open_plan(page, 'blocks.xml', BLOCKS)
    page.click('#view-tables')
    page.focus('#tab-main')
    for key, tab in (
        ('ArrowRight', 'sensors'), ('End', 'all'), ('ArrowRight', 'main'), ('ArrowLeft', 'all'), ('Home', 'main'),
    ):
        page.keyboard.press(key)
        assert chosen_tab(page) == tab and focused_cell(page) == f'tab-{tab}', key
    assert page.locator('#block-tabs [tabindex="0"]').count() == 1
    page.keyboard.press('Tab')
    assert focused_cell(page) != 'tab-sensors', 'Tab goes on to the table'
    # a wrong value must be corrected first, and one that is right is kept
    edit_cell(page, 'b1', 'len', 'x')
    page.click('#tab-wait')
    assert chosen_tab(page) == 'main' and focused_cell(page) == ['b1', 'len']
    page.fill('#cell-input', '12')
    page.click('#tab-wait')
    assert chosen_tab(page) == 'wait' and count_changes(page) == 1
    page.keyboard.press('Control+z')
    page.click('#tab-main')
    assert cell_text(page, 'b1', 'len') == '9'


@situation(width=1000, height=600)
def columns_that_stay_in_place(page):
    open_plan(page, 'many.xml', many_blocks(60))
    show_blocks(page, 'main')
    cell(page, 'bk3', 'desc').locator('.cell').click()
    page.keyboard.type('a')
    page.keyboard.press('Enter')
    before = [left_of(page, 'bk3', name) for name in ('id', 'desc')]
    page.evaluate('document.querySelector("#table-view").scrollTo(9999, 400)')
    assert [left_of(page, 'bk12', name) for name in ('id', 'desc')] == before
    assert left_of(page, 'bk12', 'len') < before[1], 'the others move under them'
    head = page.locator('#table-head th[data-name=id]').bounding_box()
    assert round(head['x']) == before[0]
    assert abs(head['y'] - page.locator('#table-view').bounding_box()['y']) < 2, 'the head stays at the top'
    # what is under them cannot be seen, also in a selected row
    pick_row(page, 'bk12')
    for name in ('bk12', 'bk13'):
        for column in ('id', 'desc'):
            colour = cell(page, name, column).evaluate('(td) => getComputedStyle(td).backgroundColor')
            assert colour.startswith('rgb('), colour
            box = cell(page, name, column).bounding_box()
            on_top = page.evaluate(
                '([x, y]) => document.elementFromPoint(x, y).closest("th, td").cellIndex',
                [box['x'] + box['width'] - 3, box['y'] + box['height'] / 2],
            )
            assert on_top == {'id': 1, 'desc': 2}[column]
    shot(page, '70-in-place')
    # a cell that gets the focus, or is opened, is not under them
    edge = cell(page, 'bk12', 'desc').bounding_box()
    edge = edge['x'] + edge['width']
    cell(page, 'bk12', 'electrified').locator('input').focus()
    for column in ('allowchgdir', 'terminalstation', 'len'):
        page.keyboard.press('ArrowLeft')
        assert focused_cell(page) == ['bk12', column]
        assert left_of(page, 'bk12', column) >= round(edge), column
    page.evaluate('document.querySelector("#table-view").scrollLeft = 40')
    top = scroll_place(page)
    box = cell(page, 'bk12', 'len').bounding_box()
    page.mouse.click(box['x'] + box['width'] - 12, box['y'] + 20)
    page.wait_for_selector('#cell-input')
    assert left_of(page, 'bk12', 'len') >= round(edge) and scroll_place(page) == top
    page.keyboard.type('x')
    page.keyboard.press('Enter')
    note = page.locator('#cell-note').bounding_box()
    assert note['x'] >= edge
    assert page.evaluate(
        '([x, y]) => document.elementFromPoint(x, y).id', [note['x'] + 5, note['y'] + note['height'] / 2]
    ) == 'cell-note'


@situation(width=1280)
def a_note_at_the_right_edge(page):
    open_plan(page, 'blocks.xml', BLOCKS)
    show_blocks(page, 'speed')
    edit_cell(page, 'b1', 'maxkmh', 'fast')
    note = page.locator('#cell-note').bounding_box()
    assert note['x'] + note['width'] <= 1280, note
    assert page.evaluate('document.querySelector("#table-view").scrollLeft') == 0


@situation()
def signals(page):
    open_plan(page, 'blocks.xml', BLOCKS)
    show_blocks(page, 'signals')
    assert page.inner_text('#table-hint') == ''
    first = cell(page, 'b1', 'signal').locator('select')
    gone = cell(page, 'b1', 'wsignal').locator('select')
    first.focus()
    assert first.locator('option').all_inner_texts() == ['No signal', 's2', 's10']
    # one that is not in the plan is shown, and stays until the user changes it
    gone.focus()
    assert gone.locator('option').all_inner_texts() == ['gone', 'No signal', 's2', 's10']
    assert gone.input_value() == 'gone'
    assert 'not in the plan' in gone.get_attribute('aria-label')
    assert cell(page, 'b1', 'wsignal').locator('.mark').inner_text() == 'not in the plan'
    assert save(page) == BLOCKS
    gone.select_option('s10')
    assert b'signal="s2" wsignal="s10"' in save(page)
    gone.select_option('')
    assert b'wsignal=""' in save(page)
    page.keyboard.press('Control+z')
    page.keyboard.press('Control+z')
    assert gone.input_value() == 'gone' and save(page) == BLOCKS
    # one signal for several blocks is one step
    page.click('#table-head input')
    choose(page, 'b2', 'signalR', 's2')
    assert count_changes(page) == 3
    page.keyboard.press('Control+z')
    assert count_changes(page) == 0
    shot(page, '71-signals')


@situation()
def a_plan_without_signals(page):
    open_example(page)
    show_blocks(page, 'signals')
    assert 'no signals' in page.inner_text('#table-hint')
    page.click('#tab-main')
    assert page.inner_text('#table-hint') == ''


@situation()
def sensors_and_events(page):
    open_plan(page, 'blocks.xml', BLOCKS)
    show_blocks(page, 'sensors')
    items = cell(page, 'b1', 'events').locator('li')
    assert [' '.join(text.split()) for text in items.all_inner_texts()] == [
        'f1 enter (all)', 'f2 in (all)', 'f2 enter (all-reverse)', 'lost in (b2) not in the plan',
    ]
    assert cell(page, 'b1', 'sensors').locator('li button').all_inner_texts() == ['f1', 'f2']
    assert items.nth(3).locator('button').count() == 0, 'there is nothing to show on the plan'
    # nothing is cut
    assert items.evaluate_all('(all) => all.every((li) => li.scrollWidth <= li.clientWidth)')
    shot(page, '72-events')
    # the keys go through every sensor, and over blocks without any
    cell(page, 'b1', 'sensors').locator('button').first.focus()
    for _ in range(3):
        page.keyboard.press('ArrowRight')
    assert page.evaluate('document.activeElement.textContent') == 'f2'
    assert focused_cell(page) == ['b1', 'events']
    cell(page, 'b1', 'sensors').locator('button').first.focus()
    page.keyboard.press('ArrowDown')
    assert focused_cell(page) == ['b3', 'sensors']
    # to the plan and back
    items.nth(1).locator('button').click()
    assert page.is_visible('#canvas') and page.inner_text('#sel-title') == 'f2'
    page.click('#view-tables')
    assert chosen_tab(page) == 'sensors'
    # one that is deleted on the plan is marked, and undo brings it back, here too
    items.nth(1).locator('button').click()
    with answering(page, accept=True):
        page.keyboard.press('Delete')
    page.click('#view-tables')
    assert cell(page, 'b1', 'sensors').locator('li').all_inner_texts() == ['f1']
    assert 'not in the plan' in items.nth(1).inner_text() and items.nth(1).locator('button').count() == 0
    page.keyboard.press('Control+z')
    assert items.nth(1).locator('button').inner_text() == 'f2' and 'not in' not in items.nth(1).inner_text()
    assert save(page) == BLOCKS


@situation()
def values_that_are_not_used(page):

    def grey(column, name='b1'):
        return 'unused' in (cell(page, name, column).get_attribute('class') or '')

    open_plan(page, 'blocks.xml', BLOCKS)
    show_blocks(page, 'speed')
    assert not grey('speedpercent') and grey('exitspeedpercent') and grey('speedpercent', 'b2')
    assert 'Departure speed is not Percent' in cell(page, 'b1', 'exitspeedpercent').get_attribute('title')
    assert 'Not used' in cell(page, 'b1', 'exitspeedpercent').locator('button').get_attribute('aria-label')
    assert 'Percent' in page.get_attribute('#table-head [data-name=exitspeedpercent]', 'title')
    # it can be changed all the same, and becomes normal together with the speed
    edit_cell(page, 'b1', 'exitspeedpercent', '55')
    assert cell_text(page, 'b1', 'exitspeedpercent') == '55' and grey('exitspeedpercent')
    choose(page, 'b1', 'exitspeed', 'percent')
    assert not grey('exitspeedpercent')
    page.keyboard.press('Control+z')
    assert grey('exitspeedpercent')
    page.click('#tab-wait')
    assert grey('minwaittime') and not grey('waittime')
    assert grey('waitmode', 'b3') and grey('waittime', 'b3')
    choose(page, 'b1', 'waitmode', 'random')
    assert grey('waittime') and not grey('minwaittime')


@situation()
def bold_is_for_settings(page):
    open_plan(page, 'blocks.xml', BLOCKS)

    def bold(name, column):
        return int(cell(page, name, column).evaluate('(td) => getComputedStyle(td).fontWeight')) >= 700

    show_blocks(page, 'main')
    assert bold('b1', 'len') and not bold('b3', 'desc') and not bold('b1', 'commuter')
    page.click('#tab-speed')
    assert bold('b1', 'speed') and not bold('b2', 'speed')
    page.click('#tab-signals')
    assert not bold('b1', 'signal')
    show_sensors(page)
    assert not bold('f1', 'blockid')


@situation(width=1280)
def every_tab_fits(page):
    open_plan(page, 'many.xml', many_blocks(60))
    if not german_is_complete() or os.name != 'nt':
        # The fonts of Linux are wider.
        return
    tops = set()
    for language, tab in [(language, tab) for language in ('en', 'de') for tab in [*TABS, None]]:
        page.click(f'#language [data-lang={language}]')
        if tab is None:
            show_sensors(page)
            assert page.evaluate(BROKEN_HEADS) == [], language
            continue
        show_blocks(page, tab)
        assert page.evaluate('(() => { const v = document.querySelector("#table-view"); return v.scrollWidth <= v.clientWidth })()'), tab
        assert page.evaluate(BROKEN_HEADS) == [], (language, tab)
        tops.add(page.locator('#table-view').bounding_box()['y'])
    assert len(tops) == 1, 'the table stays at its place'


@situation()
def the_same_rows_in_the_next_tab(page):
    open_plan(page, 'many.xml', many_blocks(200))
    show_blocks(page, 'main')
    page.evaluate('document.querySelector("#table-view").scrollTop = 3000')
    page.click('#tab-wait')
    assert scroll_place(page) == 3000
    page.click('#view-plan')
    page.click('#view-tables')
    assert scroll_place(page) == 3000 and chosen_tab(page) == 'wait'


@situation(width=800, height=700)
def a_narrow_window(page):
    # the table keeps inside its part of the page, where every row can be reached
    open_plan(page, 'many.xml', many_blocks(60))
    show_blocks(page, 'speed')
    view, legend = page.locator('#table-view').bounding_box(), page.locator('#legend').bounding_box()
    assert view['y'] + view['height'] <= legend['y'] + 1
    cell(page, 'bk60', 'maxkmh').locator('.cell').focus()
    box = cell(page, 'bk60', 'maxkmh').bounding_box()
    assert box['y'] + box['height'] <= legend['y'] and box['x'] + box['width'] <= 800
    assert left_of(page, 'bk60', 'id') < 100, 'the ID stays, and the description makes room'
    assert left_of(page, 'bk60', 'desc') < left_of(page, 'bk60', 'id')


@situation()
def the_description_keeps_its_width(page):
    open_plan(page, 'blocks.xml', BLOCKS)
    for width in (1280, 1440, 1920):
        page.set_viewport_size({'width': width, 'height': 900})
        found = set()
        for tab in TABS:
            show_blocks(page, tab)
            found.add(round(page.locator('#table-head [data-name=desc]').bounding_box()['width']))
            assert page.evaluate('(v => v.scrollWidth <= v.clientWidth)(document.getElementById("table-view"))'), tab
        show_sensors(page)
        found.add(round(page.locator('#table-head [data-name=desc]').bounding_box()['width']))
        assert len(found) == 1 and min(found) >= 145, f'{width}: {found}'
        page.click('#view-plan')
