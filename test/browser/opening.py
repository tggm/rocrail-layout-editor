# The start page, opening and closing plans, and files that cannot be opened.
import re

from helper import (
    DEMO, EXAMPLE, ROOT, SAMPLES, answering, cell_text, choose_tool, count_changes, element, mid, open_cell, open_example,
    open_plan, save, shot, show_sensors, situation,
)

ACCESSORY = b'<plan><swlist><sw id="sw1" type="accessory" accnr="54" x="2" y="2"/></swlist></plan>'


@situation()
def one_script_with_the_licence(page):
    # one classic script, with the licence and the credit for the symbols
    scripts = page.evaluate(
        '[...document.scripts].map(s => [s.hasAttribute("type") || s.hasAttribute("src"), s.textContent])'
    )
    assert len(scripts) == 1
    is_special, source = scripts[0]
    assert not is_special
    assert 'Rob Versluis' in source
    assert 'GPL-2.0-or-later' in source
    assert 'Copyright (C) 2026 Tiago Matias and contributors' in source
    assert 'GPL-3.0-or-later' in source
    shot(page, '1-welcome')


@situation()
def about(page):
    page.click('#about-first')
    assert 'Version 0' in page.inner_text('#about')
    assert page.inner_text('#eth') == '0x0165C7afd359B85a6F7f1D22d6EC7FB183f3b446'
    # Only this file uses the clipboard. Files run at the same time and there is one clipboard: keep it that way.
    page.click('#copy-eth')
    page.wait_for_selector('#copy-eth:not(:text-is("Copy"))')
    page.evaluate('getSelection().removeAllRanges()')
    shot(page, '1-about')
    page.keyboard.press('Escape')
    page.wait_for_selector('#about', state='hidden')
    # The button gets its text back a moment later, also when the window is closed.
    page.wait_for_selector('#copy-eth:text-is("Copy")', state='attached')


@situation()
def change_log(page):
    page.click('#show-news')
    assert 'version 0' in page.inner_text('#news')
    assert 'Route IDs' in page.inner_text('#news')
    assert '/*' not in page.inner_text('#news')
    shot(page, '1-news')
    page.keyboard.press('Escape')
    page.wait_for_selector('#news', state='hidden')


@situation()
def plans_save_the_same_bytes(page):
    names = (
        'gbert-railroad.xml', 'microsrcp-raspberrypi.xml', 'all-elements.xml', 'all-types.xml', 'rocrail-2014-demo.xml',
    )
    for name in names:
        # The plans are not in the repository.
        if not (SAMPLES / name).exists():
            continue
        page.set_input_files('#picker', SAMPLES / name)
        page.wait_for_selector(f'#file-name:text-is("{name}")')
        assert save(page) == (SAMPLES / name).read_bytes(), name
        shot(page, '2-' + name[:5])
    page.set_input_files('#picker', EXAMPLE)
    page.wait_for_selector('#file-name:text-is("example-station.xml")')
    assert save(page) == EXAMPLE.read_bytes()


@situation()
def pasting_from_the_real_clipboard(page):
    # Here and not with the tables, see the note about the clipboard above.
    open_plan(page, 'sensors.xml', b'<plan><fblist><fb id="f1" x="1" y="1"/><fb id="f2" x="1" y="3"/></fblist></plan>')
    show_sensors(page)
    page.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    page.evaluate("navigator.clipboard.writeText('21\\n22')")
    open_cell(page, 'f1', 'addr')
    page.keyboard.press('Control+v')
    assert [cell_text(page, f, 'addr') for f in ('f1', 'f2')] == ['21', '22']


@situation()
def the_example_of_the_welcome_screen(page):
    page.click('#example')
    page.wait_for_selector('#file-name:text-is("demo-plan.xml")')
    assert element(page, re.compile(r'^Block block1\b')).count() == 1
    shot(page, '75-demo')
    page.get_by_role('button', name='Hidden yard', exact=True).click()
    assert element(page, re.compile(r'^Block block11\b')).count() == 1, 'the second level'
    shot(page, '76-demo-hidden-yard')
    assert save(page) == DEMO.read_bytes()


@situation()
def a_file_that_is_no_plan(page):
    open_plan(page, 'accessory.xml', ACCESSORY)
    page.set_input_files('#picker', ROOT / 'README.md')
    page.wait_for_selector('#toast.bad')
    assert 'could not be opened' in page.inner_text('#toast')
    # Another plan still opens after that.
    page.set_input_files('#picker', EXAMPLE)
    page.wait_for_selector('#file-name:text-is("example-station.xml")')


@situation()
def a_plan_with_an_unknown_element(page):
    open_plan(page, 'accessory.xml', ACCESSORY)
    future = b'<plan><swlist><sw id="sw9" type="future" x="3" y="4"/></swlist></plan>'
    page.set_input_files('#picker', {'name': 'future.xml', 'mimeType': 'text/xml', 'buffer': future})
    page.wait_for_selector('#unknown[open]')
    assert 'sw9' in page.inner_text('#u-body')
    assert 'column 3, row 4' in page.inner_text('#u-body')
    shot(page, '24-unknown')
    page.keyboard.press('Escape')
    assert page.inner_text('#file').startswith('accessory.xml'), 'the plan before stays open'


@situation()
def close_without_changes(page):
    # Close empties the editor and returns to the welcome screen, where the start options still work
    open_plan(page, 'accessory.xml', ACCESSORY)
    page.mouse.click(*mid(page, 'Accessory sw1'))
    page.keyboard.press('r')
    assert count_changes(page) >= 1
    page.keyboard.press('Control+z')
    page.click('#close')
    page.wait_for_selector('#welcome', state='visible')
    assert page.inner_text('#file') == ''
    assert page.is_disabled('#download')
    assert page.is_disabled('#show-changes')
    assert page.is_hidden('#close')
    page.click('#new-plan')
    page.wait_for_selector('#file-name:text-is("plan.xml")')
    assert page.is_hidden('#welcome')


@situation()
def close_asks_first_when_there_are_changes(page):
    open_example(page)
    page.keyboard.press('Control+a')
    page.keyboard.press('Delete')
    assert 'not downloaded' in page.inner_text('#file')
    with answering(page, accept=False):
        page.click('#close')
    assert page.is_hidden('#welcome'), 'Cancel keeps the plan'
    assert 'not downloaded' in page.inner_text('#file'), 'Cancel keeps the plan'
    with answering(page, accept=True):
        page.click('#close')
    assert page.is_visible('#welcome')
    assert page.inner_text('#file') == ''


@situation()
def another_plan_asks_first_when_there_are_changes(page):
    open_example(page)
    page.keyboard.press('Control+a')
    page.keyboard.press('Delete')
    with answering(page, accept=True):
        open_plan(page, 'accessory.xml', ACCESSORY)
    assert page.locator('#layer .el').count() == 1, 'the new plan is drawn'


@situation()
def another_plan_puts_the_piece_away(page):
    page.click('#new-plan')
    choose_tool(page, 'Straight')
    assert page.locator('#palette [aria-pressed=true]').count() == 1
    open_plan(page, 'accessory.xml', ACCESSORY)
    assert page.locator('#palette [aria-pressed=true]').count() == 0


@situation()
def another_plan_fits_in_the_window(page):
    # The first plan has one small element, so its zoom does not suit the second one.
    open_plan(page, 'accessory.xml', ACCESSORY)
    page.mouse.click(*mid(page, 'Accessory sw1'))
    assert page.is_visible('#selection')
    page.set_input_files('#picker', EXAMPLE)
    page.wait_for_selector('#file-name:text-is("example-station.xml")')
    assert page.is_hidden('#selection'), 'nothing is selected in the new plan'
    page.mouse.click(*mid(page, 'Block bkStationWest1'))
    assert page.inner_text('#sel-title') == 'bkStationWest1'


@situation()
def undo_after_a_download(page):
    # the plan is no longer the same as the file, so closing it asks
    open_example(page)
    page.mouse.click(*mid(page, 'tx2'))
    page.keyboard.press('ArrowDown')
    save(page)
    assert page.inner_text('#file-state') == ''
    page.keyboard.press('Control+z')
    assert page.inner_text('#file-state') == 'not downloaded yet'
    with answering(page, accept=False):
        page.click('#close')
    assert page.is_visible('#canvas')
    page.keyboard.press('Control+y')
    assert page.inner_text('#file-state') == ''
    page.click('#close')
    assert page.is_visible('#welcome')


@situation()
def an_old_message_does_not_stay_behind_the_next_file(page):
    page.set_input_files('#picker', {'name': 'bad.xml', 'mimeType': 'text/xml', 'buffer': b'nothing'})
    page.wait_for_selector('#toast.bad')
    unknown = b'<plan><tklist><tk id="tk1" type="spiral" x="1" y="1"/></tklist></plan>'
    page.set_input_files('#picker', {'name': 'unknown.xml', 'mimeType': 'text/xml', 'buffer': unknown})
    page.wait_for_selector('#unknown[open]')
    assert page.is_hidden('#toast')


@situation()
def closing_while_the_mouse_button_is_down(page):
    open_example(page)
    page.mouse.move(*mid(page, 'Turnout sw1'))
    page.mouse.down()
    page.evaluate('document.getElementById("close").click()')
    page.mouse.up()
    assert page.is_visible('#welcome')
