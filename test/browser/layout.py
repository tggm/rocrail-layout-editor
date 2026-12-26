# The page as a whole: its width, the height of the top bar, and German words, which are longer.
import os
import re

from helper import german_is_complete, mid, open_example, open_plan, shot, situation, tile_box

GERMAN_BROWSER = {'width': 1280, 'height': 800, 'locale': 'de-DE'}
SET_FONT = '''font => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`* { font-family: ${font}, 'Liberation Sans' !important }`);
  document.adoptedStyleSheets = [sheet];
}'''
# Opens the whole palette and returns each text with a word that starts and ends on different lines.
BROKEN_WORDS = r'''() => {
  const out = [];
  document.querySelectorAll('#palette details').forEach((group) => { group.open = true; });
  const top = (node, at) => {
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + 1);
    return Math.round([...range.getClientRects()].pop()?.top ?? 0);
  };
  const texts = document.createTreeWalker(document.querySelector('#palette'), NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const node = texts.currentNode;
    if (node.parentElement.closest('svg')) continue;
    for (const word of node.data.matchAll(/[^\s\u00ad-]+/g))
      if (top(node, word.index) !== top(node, word.index + word[0].length - 1)) out.push(node.data);
  }
  return out;
}'''


def header_height(page):
    return page.locator('header').bounding_box()['height']


def check_german(page, font=None):
    # the real German at 1280 px: the top bar stays on one row, and no word in the palette breaks without a hyphen
    if not german_is_complete():
        return
    open_example(page)
    if font:
        page.evaluate(SET_FONT, font)
    assert header_height(page) < 80, (font, header_height(page))
    broken = page.evaluate(BROKEN_WORDS)
    assert not broken, broken


@situation(**GERMAN_BROWSER)
def german_in_arial(page):
    # Measured in Arial, because the fonts of Linux are much wider
    check_german(page, 'Arial')


@situation(**GERMAN_BROWSER)
def german_in_its_own_font(page):
    # Only on Windows, for the same reason
    if os.name == 'nt':
        check_german(page)


@situation(width=1280, height=800)
def the_top_bar_keeps_its_height(page):
    # when the plan changes
    open_example(page)
    before = header_height(page)
    page.click('#level-new')
    page.click('#l-ok')
    assert 'not downloaded' in page.inner_text('#file')
    assert header_height(page) == before, before
    shot(page, '53-header')


@situation()
def never_wider_than_the_window(page):
    open_example(page)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.set_viewport_size({'width': 800, 'height': 900})
    page.click('#fit')
    shot(page, '11-narrow')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


@situation(width=1100, height=800)
def fit_leaves_room_for_the_buttons(page):
    rows = ''.join(f'<tk id="tk{y}" type="straight" ori="north" x="3" y="{y}"/>' for y in range(60))
    open_plan(page, 'tall.xml', f'<plan><tklist>{rows}</tklist></plan>'.encode())
    page.click('#fit')
    buttons = page.locator('.bar').bounding_box()
    assert buttons['height'] > 60, 'this test needs a bar with two rows'
    last = tile_box(page, re.compile(r'\btk59\b'))
    assert last['y'] + last['height'] <= buttons['y'], (last, buttons)
    # and for the panel of the selection
    page.keyboard.press('Control+a')
    page.click('#fit')
    panel = page.locator('#selection').bounding_box()
    first, last = tile_box(page, re.compile(r'\btk0\b')), tile_box(page, re.compile(r'\btk59\b'))
    assert first['y'] >= panel['y'] + panel['height'], (first, panel)
    assert last['y'] + last['height'] <= buttons['y'], (last, buttons)


@situation(width=1100, height=800)
def messages_leave_the_buttons_free(page):
    open_example(page)
    page.mouse.click(*mid(page, 'tx2'))
    page.keyboard.press('Delete')
    message, buttons = page.locator('#toast').bounding_box(), page.locator('.bar').bounding_box()
    assert message['y'] + message['height'] <= buttons['y'], (message, buttons)
    # and they go away when they are no longer true
    page.keyboard.press('Control+z')
    assert page.is_hidden('#toast')


@situation(width=1100, height=800)
def the_menu_is_above_a_message(page):
    open_example(page)
    page.mouse.click(*mid(page, 'tx2'))
    page.keyboard.press('Delete')
    message = page.locator('#toast').bounding_box()
    page.mouse.click(message['x'] + 20, message['y'] - 20, button='right')
    page.wait_for_selector('#menu button')
    menu = page.locator('#menu').bounding_box()
    assert menu['y'] + menu['height'] > message['y'], 'this test needs a menu that reaches the message'
    on_top = 'at => !!document.elementFromPoint(...at).closest("#menu")'
    assert page.evaluate(on_top, [message['x'] + 30, message['y'] + 10])
