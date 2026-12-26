# Languages: the switch, texts that were left out, and switching while a plan is open.
# Most of it uses a stand-in for German that marks every text, so that a text outside lang/ shows up.
import re

from helper import (
    EXAMPLE, cell, german_is_complete, mid, open_example, save, shot, show_sensors, situation, stand_in_german,
)

# Texts without a mark: what is visible outside the drawing, except names, numbers, IDs and the change log
UNMARKED = r'''() => {
  const out = [];
  const names = /^([A-Z]|EN|DE|GNU GPL|ETH \/ ERC20|0x\w+|[-+−×✕▲▼0-9 %.,:#()]*|.*\.xml)$/;
  const skipped = 'script, style, svg, [lang=en], #level-tabs, .choices strong, #find-list strong, #raw-list, ' +
    '#sel-title, #p-title, #table-body .link, #table-body .value, td:first-child, #c-body td:nth-child(n+3), dt, dd';
  const boxes = 'p, button, label, span, h1, h2, h3, li, td, th, option, summary';
  const all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (all.nextNode()) {
    const parent = all.currentNode.parentElement;
    const text = all.currentNode.textContent.trim();
    if (parent.closest(skipped) || !parent.checkVisibility()) continue;
    const box = parent.closest(boxes) || parent;
    if (!names.test(text) && !box.textContent.includes('⟦')) out.push(text);
  }
  for (const node of document.querySelectorAll('[title], [aria-label], [placeholder]'))
    for (const name of ['title', 'aria-label', 'placeholder']) {
      const text = node.getAttribute(name);
      if (text && !text.includes('⟦') && !node.closest('#language, #level-tabs, #file, #table-body td')) out.push(name + ': ' + text);
    }
  return out;
}'''
GERMAN_BROWSER = {'locale': 'de-DE', 'address': stand_in_german}


def check_marked(page, where):
    left = page.evaluate(UNMARKED)
    assert not left, (where, left)


def is_german(page):
    return page.get_attribute('html', 'lang') == 'de'


def place(page, name):
    return mid(page, re.compile(rf' {name}\b'))


@situation(width=1280, height=720)
def the_switch(page):
    # Until German is complete there is no switch.
    assert page.is_visible('#language') == german_is_complete()


@situation(**GERMAN_BROWSER)
def texts_of_the_start_page(page):
    assert is_german(page), 'a German browser starts in German'
    assert page.is_visible('#language')
    check_marked(page, 'welcome')
    page.click('#about-first')
    check_marked(page, 'about')
    assert page.locator('#about a[href*=gpl]').inner_text() == 'GNU GPL'
    assert '{' not in page.inner_text('#about')
    shot(page, '50-about')
    page.keyboard.press('Escape')
    page.click('#show-news')
    check_marked(page, 'change log')


@situation(**GERMAN_BROWSER)
def texts_of_the_plan_and_the_dialogs(page):
    open_example(page)
    page.wait_for_selector('#layer .el')
    check_marked(page, 'plan')
    shot(page, '51-plan')
    for name in ('bkStationWest1', 'fbSwitches', 'sw1', 'x1'):
        page.mouse.click(*place(page, name))
        check_marked(page, name)
        page.keyboard.press('Enter')
        check_marked(page, 'properties of ' + name)
        page.keyboard.press('Escape')
    page.mouse.click(*place(page, 'sw1'), button='right')
    check_marked(page, 'menu')
    page.keyboard.press('Escape')
    page.click('#light-up')
    check_marked(page, 'light up')
    page.keyboard.press('Control+a')
    check_marked(page, 'all')
    page.keyboard.press('Enter')
    check_marked(page, 'mass edit')
    shot(page, '52-mass')
    page.keyboard.press('Escape')
    page.click('#sel-colour')
    check_marked(page, 'colours')
    page.click('#sel-colour')
    page.fill('#find', 'st')
    check_marked(page, 'find')
    page.fill('#find', '')
    page.click('#level-new')
    check_marked(page, 'new level')
    assert page.input_value('#l-name') == 'Level 1', 'a name that goes into the file is not translated'
    page.keyboard.press('Escape')
    page.click('#level-delete')
    check_marked(page, 'toast')


@situation(**GERMAN_BROWSER)
def switching_with_an_open_plan(page):
    # keeps the plan, the selection and the undo history, and the language does not change the file

    def edit():
        page.keyboard.press('Escape')
        page.mouse.click(*place(page, 'bkStationWest1'))
        page.keyboard.press('Enter')
        page.fill('#f-desc', 'Gleis 1')
        page.click('#apply')

    open_example(page)
    # The note of Light up must change its language too.
    page.click('#light-up')
    edit()
    assert '⟦' in page.inner_text('#lit-note')
    page.click('#show-changes')
    check_marked(page, 'changes')
    page.keyboard.press('Escape')
    title = page.inner_text('#sel-title')
    page.click('#language button[data-lang=en]')
    assert not is_german(page)
    assert page.inner_text('#sel-title') == title
    assert page.is_enabled('#undo')
    assert page.inner_text('#undo') == 'Undo'
    assert '⟦' not in page.inner_text('body')
    assert 'not downloaded' in page.inner_text('#file')
    first = save(page)
    page.keyboard.press('Control+z')
    assert save(page) == EXAMPLE.read_bytes()
    edit()
    assert save(page) == first
    page.click('#language button[data-lang=de]')
    page.keyboard.press('Control+z')
    assert is_german(page)
    assert save(page) == EXAMPLE.read_bytes()
    edit()
    assert save(page) == first, 'the same bytes in both languages'


@situation(**GERMAN_BROWSER)
def the_choice_is_remembered(page):
    # German was chosen by hand here, and not only by the browser
    page.click('#language button[data-lang=en]')
    page.click('#language button[data-lang=de]')
    page.reload()
    assert is_german(page), 'the choice is remembered'
    page.click('#language button[data-lang=en]')
    page.reload()
    assert not is_german(page)
    assert page.is_visible('#welcome')
    page.click('#show-about')
    assert 'Version 0' in page.inner_text('#about')


@situation(**GERMAN_BROWSER)
def texts_of_the_tables(page):
    open_example(page)
    page.click('#view-tables')
    check_marked(page, 'blocks')
    for tab in ('sensors', 'wait', 'speed', 'signals', 'options'):
        page.click(f'#tab-{tab}')
        check_marked(page, tab)
    page.click('#tab-signals')
    # with all its options
    cell(page, 'bkStationEast1', 'signal').locator('select').focus()
    check_marked(page, 'a list of signals')
    show_sensors(page)
    check_marked(page, 'sensors')
    cell(page, 'fbEast1', 'addr').locator('.cell').click()
    page.keyboard.type('x')
    page.keyboard.press('Enter')
    check_marked(page, 'a wrong value')
    page.click('#download')
    check_marked(page, 'what to do first')
    page.fill('#cell-input', '2')
    page.keyboard.press('Enter')
    check_marked(page, 'the same address')
    page.click('#table-head input')
    page.fill('#table-filter', 'east')
    check_marked(page, 'selected and filtered')
    page.fill('#table-filter', 'nothing like it')
    check_marked(page, 'no rows')
