# The table and spreadsheets: pasting, numbering, CSV, only differences, and the tab with all fields.
from helper import (
    BROKEN_HEADS, SET_FONT, cell, cell_text, count_changes, focused_cell, german_is_complete, open_cell, open_plan, pick_row, rows,
    save, shot, show_blocks, show_sensors, situation,
)

PLAN = (
    b'<plan><bklist><bk id="b1" x="1" y="1" len="5" locid="v200"/><bk id="b2" x="1" y="3" len="5" locid="v60"/>'
    b'<bk id="b3" x="1" y="5" len="5" desc="one&#10;two"/></bklist>'
    b'<fblist><fb id="f1" x="9" y="1" addr="3"/><fb id="f2" x="9" y="3" addr="8"/><fb id="f3" x="9" y="5"/></fblist></plan>'
)
PASTE = '''text => {
  const data = new DataTransfer();
  data.setData('text/plain', text);
  document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
}'''


def columns(page):
    return page.locator('#table-head th').evaluate_all('(all) => all.map((th) => th.dataset.name)')


def toast(page):
    return page.inner_text('#toast')


@situation()
def pasting(page):
    open_plan(page, 'tools.xml', PLAN)
    show_blocks(page)
    # into a cell that has the focus, and into one that is open
    cell(page, 'b1', 'len').locator('.cell').focus()
    page.evaluate(PASTE, '10\tOn\r\n20\tOff\r\n')
    assert [cell_text(page, b, 'len') for b in ('b1', 'b2', 'b3')] == ['10', '20', '5']
    assert '2 elements changed' in toast(page)
    open_cell(page, 'b2', 'len')
    page.evaluate(PASTE, '1\n2\n3')
    assert [cell_text(page, b, 'len') for b in ('b1', 'b2', 'b3')] == ['10', '1', '2']
    assert '1 pasted row' in toast(page)
    # one wrong value: nothing changes, and the message says where
    cell(page, 'b1', 'len').locator('.cell').focus()
    page.evaluate(PASTE, '4\nlong')
    assert 'b2' in toast(page) and cell_text(page, 'b1', 'len') == '10'
    # one value goes to the selected rows
    pick_row(page, 'b1')
    pick_row(page, 'b3')
    cell(page, 'b3', 'len').locator('.cell').focus()
    page.evaluate(PASTE, '7')
    assert [cell_text(page, b, 'len') for b in ('b1', 'b2', 'b3')] == ['7', '1', '7']
    for _ in range(3):
        page.click('#undo')
    assert count_changes(page) == 0 and save(page) == PLAN


@situation()
def pasting_with_the_column_names(page):
    open_plan(page, 'tools.xml', PLAN)
    show_blocks(page)
    page.check('#only-different')
    cell(page, 'b1', 'desc').locator('.cell').focus()
    # Length is hidden now, so its place says nothing.
    page.evaluate(PASTE, 'west\t1\nmid\t2')
    assert 'Only differences' in toast(page) and count_changes(page) == 0
    # With the names, neither the hidden columns nor the order of the rows matters, nor where the paste starts.
    page.evaluate(PASTE, 'ID\tMainline\tLength\nb3\tOn\t30\nb1\tOff\t10\n')
    assert '2 elements changed' in toast(page)
    page.uncheck('#only-different')
    assert [cell_text(page, b, 'len') for b in ('b1', 'b2', 'b3')] == ['10', '5', '30']
    page.click('#undo')
    # More columns than there is place for, and an ID that the table does not have.
    page.evaluate("document.querySelector('#table-body [data-i] .cell').focus()")
    page.evaluate(PASTE, '\t'.join('123456789'))
    assert 'more columns' in toast(page)
    page.evaluate(PASTE, 'ID\tLength\nb9\t3')
    assert 'b9' in toast(page)
    assert count_changes(page) == 0 and save(page) == PLAN
    # What was typed stays when nothing can be pasted.
    open_cell(page, 'b1', 'len')
    page.fill('#cell-input', '77')
    page.evaluate(PASTE, '4\nlong')
    assert page.input_value('#cell-input') == '77'


@situation()
def numbering(page):
    open_plan(page, 'tools.xml', PLAN)
    show_sensors(page)
    open_cell(page, 'f1', 'addr')
    assert page.locator('#cell-number').count() == 0, 'only for several rows'
    page.keyboard.press('Escape')
    pick_row(page, 'f1')
    pick_row(page, 'f3')
    open_cell(page, 'f1', 'addr')
    page.fill('#cell-input', '40')
    shot(page, '71-number')
    page.click('#cell-number')
    assert [cell_text(page, f, 'addr') for f in ('f1', 'f2', 'f3')] == ['40', '8', '41']
    open_cell(page, 'f1', 'addr')
    page.fill('#cell-input', 'x')
    page.keyboard.press('Control+Enter')
    assert page.get_attribute('#cell-input', 'aria-invalid') == 'true'
    page.fill('#cell-input', '50')
    page.keyboard.press('Control+Enter')
    assert [cell_text(page, f, 'addr') for f in ('f1', 'f3')] == ['50', '51']
    assert focused_cell(page)


@situation()
def differences_and_all_fields(page):
    open_plan(page, 'tools.xml', PLAN)
    show_blocks(page)
    page.check('#only-different')
    assert columns(page) == ['id', 'desc'] and 'same in every row' in page.inner_text('#table-hint')
    page.click('#tab-all')
    assert columns(page) == ['id', 'desc', 'locid', 'y']
    page.uncheck('#only-different')
    assert columns(page) == ['id', 'desc', 'locid', 'x', 'y']
    page.locator('#field-search').press_sequentially('LOC')
    assert columns(page) == ['id', 'desc', 'locid'] and page.input_value('#field-search') == 'LOC'
    assert cell_text(page, 'b1', 'locid') == 'v200' and page.locator('#table .cell').count() == 3, 'only the descriptions'
    page.click('#tab-main')
    assert page.is_hidden('#field-search') and 'len' in columns(page), 'the search is only for all fields'
    # a column does not go away while someone works in it
    page.fill('#table-filter', 'b')
    open_cell(page, 'b1', 'len')
    page.fill('#cell-input', '6')
    page.keyboard.press('Enter')
    page.check('#only-different')
    open_cell(page, 'b1', 'len')
    page.fill('#cell-input', '5')
    page.keyboard.press('Enter')
    assert columns(page) == ['id', 'desc', 'len']


@situation()
def the_csv_file(page):
    open_plan(page, 'tools.xml', PLAN)
    show_blocks(page)
    page.fill('#table-filter', 'b2')
    with page.expect_download() as download:
        page.click('#table-csv')
    assert download.value.suggested_filename == 'tools-blocks.csv'
    with open(download.value.path(), 'rb') as file:
        text = file.read().decode('utf-8-sig')
    lines = text.split('\r\n')
    assert lines[0].startswith('ID') and lines[1].startswith('b2') and len(lines) == 3
    assert count_changes(page) == 0


@situation()
def line_breaks_in_properties(page):
    open_plan(page, 'tools.xml', PLAN)
    show_blocks(page)
    page.locator('#table-body').get_by_role('button', name='b3', exact=True).click()
    page.keyboard.press('Enter')
    assert page.input_value('#f-desc') == 'one\ntwo'
    page.fill('#f-desc', 'one\ntwo\nthree')
    page.click('#apply')
    assert b'desc="one&#10;two&#10;three"' in save(page), save(page)


@situation(width=1280)
def it_fits_in_german(page):
    open_plan(page, 'tools.xml', PLAN)
    if german_is_complete():
        page.click('#language [data-lang=de]')
    page.evaluate(SET_FONT, 'Arial')
    show_blocks(page)
    tops = set()
    for tab in ('main', 'sensors', 'wait', 'speed', 'signals', 'options'):
        page.click(f'#tab-{tab}')
        broken = page.evaluate(BROKEN_HEADS)
        assert broken == [], broken
        tops.add(round(page.locator('#table-view').bounding_box()['y']))
    assert len(tops) == 1, f'the table moves: {tops}'
    shot(page, '72-tools-de')
    shot(page, '74-options-de')
    page.click('#tab-all')
    shot(page, '73-all-de')
    assert rows(page) == ['b1', 'b2', 'b3']
