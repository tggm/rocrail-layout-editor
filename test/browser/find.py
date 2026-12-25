# Find: the keyboard, the list, and other fields than the ID.
from helper import open_example, shot, situation


@situation(width=1280, height=720)
def by_id_by_text_and_in_other_fields(page):
    open_example(page)
    page.keyboard.press('Control+f')
    page.keyboard.type('fbSwitches')
    assert page.locator('#find-list button').count() == 1
    assert page.inner_text('#find-note') == '1 found'
    page.keyboard.press('Enter')
    assert page.inner_text('#sel-title') == 'fbSwitches'
    # Ctrl+F again: typing replaces the last search
    page.keyboard.press('Control+f')
    page.keyboard.type('station')
    found = page.locator('#find-list button').count()
    assert found > 2
    shot(page, '29-find')
    page.click('#find-all')
    assert page.inner_text('#sel-title') == f'{found} selected'
    # the text stays while the field changes
    page.select_option('#find-in', 'addr')
    assert page.inner_text('#find-note') == 'Nothing found'
    page.select_option('#find-in', 'all')
    page.fill('#find', 'rectcrossing')
    assert page.inner_text('#find-note') == 'Nothing found'
    page.focus('#find')
    page.keyboard.press('Escape')
    assert page.input_value('#find') == ''
    assert page.is_hidden('#find-note')
