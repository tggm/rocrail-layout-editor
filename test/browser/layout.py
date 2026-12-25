# The page as a whole: its width, the height of the top bar, and German words, which are longer.
import os

from helper import german_is_complete, open_example, shot, situation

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
