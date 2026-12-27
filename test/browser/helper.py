# What the browser tests share: the list of situations, opening plans, saving, and finding things on the page.
import functools
import json
import os
import pathlib
import subprocess
import tempfile
from contextlib import contextmanager

ROOT = pathlib.Path(__file__).resolve().parents[2]
EXAMPLE = ROOT / 'test' / 'example-station.xml'
DEMO = ROOT / 'src' / 'demo-plan.xml'
# Real plans to try, next to this repository. The tests work without them.
SAMPLES = ROOT.parent / 'docs' / 'samples'

# The situations of the file that is running, in the order of the file.
situations = []
# The folder for pictures, or None. one_file.py sets it.
screenshots = None


def real_page():
    return (ROOT / 'dist' / 'layout-editor.html').as_uri()


def situation(width=1440, height=900, locale=None, address=real_page):
    """Marks a function as a test. It gets its own page, with nothing remembered, that shows the welcome screen."""

    def add(function):
        window = {'viewport': {'width': width, 'height': height}, 'locale': locale}
        situations.append((function, window, address))
        return function

    return add


# Texts


def read_texts(language):
    return json.loads((ROOT / 'src' / 'lang' / f'{language}.json').read_text(encoding='utf-8'))


def german_is_complete():
    """Until German is complete there is no switch, and everything is in English."""
    texts = read_texts('de').values()
    return all(text if isinstance(text, str) else text['one'] and text['other'] for text in texts)


@functools.cache
def stand_in_german():
    """Builds a page with a stand-in for German: every text is marked, and 30% longer, to find texts outside lang/."""

    def mark(text):
        return '⟦' + text + 'ä' * round(len(text) * 0.3) + '⟧'

    english = read_texts('en')
    german = {}
    for key, text in english.items():
        german[key] = mark(text) if isinstance(text, str) else {form: mark(part) for form, part in text.items()}
    folder = pathlib.Path(tempfile.mkdtemp())
    for language, texts in (('en', english), ('de', german)):
        (folder / f'{language}.json').write_text(json.dumps(texts), encoding='utf-8')
    trial = folder / 'trial.html'
    build = ['node', str(ROOT / 'build.js'), '--lang', str(folder), '--out', str(trial)]
    subprocess.run(build, check=True, stdout=subprocess.DEVNULL)
    return trial.as_uri()


# Plans


def open_example(page):
    page.set_input_files('#picker', EXAMPLE)
    page.wait_for_selector('#file-name:text-is("example-station.xml")')


def open_plan(page, name, content):
    page.set_input_files('#picker', {'name': name, 'mimeType': 'text/xml', 'buffer': content})
    page.wait_for_selector(f'#file-name:text-is("{name}")')


def save(page):
    with page.expect_download() as download:
        page.click('#download')
    return pathlib.Path(download.value.path()).read_bytes()


def count_changes(page):
    """The number on the button: Changes (3)."""
    return int(page.inner_text('#show-changes').split('(')[1][:-1])


@contextmanager
def answering(page, accept):
    """Answers the question that the page asks inside the with block, and fails when it does not ask."""
    asked = []

    def answer(dialog):
        asked.append(dialog.message)
        if accept:
            dialog.accept()
        else:
            dialog.dismiss()

    page.once('dialog', answer)
    yield asked
    assert asked, 'the page did not ask'


# Places on the page


def element(page, title):
    """An element of the plan, by a part of its title such as 'Turnout sw1', or by a pattern. Only one may match."""
    return page.locator('g.el', has=page.locator('title', has_text=title))


def tile_box(page, title):
    return element(page, title).locator('.hit').bounding_box()


def mid(page, title):
    box = tile_box(page, title)
    return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2


def width_to_height(page, title):
    box = tile_box(page, title)
    return round(box['width'] / box['height'], 1)


def canvas_top(page):
    # With a wide font the top bar wraps to a second row when the plan has changes, and moves the canvas down.
    # Compare heights from here.
    return page.locator('#canvas').bounding_box()['y']


class Grid:
    """Where the tiles of the example are on the screen, at the zoom of this moment."""

    def __init__(self, page):
        self.page = page
        self.left, first_row = mid(page, 'Sensor fbEast1')
        self.first_row = first_row - canvas_top(page)
        # fbEast1 is in column 1, row 3, and fbWest1 is 25 tiles to its right.
        self.tile = (mid(page, 'Sensor fbWest1')[0] - self.left) / 25

    def at(self, column, row):
        x = self.left + (column - 1) * self.tile
        y = canvas_top(self.page) + self.first_row + (row - 3) * self.tile
        return x, y


# Actions


def drag(page, start, end, steps=4):
    """Drags from one point to another and keeps the button down: end it with page.mouse.up()."""
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(*end, steps=steps)


def choose_tool(page, name):
    page.click(f'#palette .tools button:has(span:text-is("{name}"))')


def select_junction(page):
    """Drags over the four turnouts of the example and the sensor between them, and keeps the button down."""
    left, y = mid(page, 'Turnout sw1')
    unit = mid(page, 'Sensor fbSwitches')[0] - left
    drag(page, (left - unit * 1.2, y - unit * 0.3), mid(page, 'Turnout sw4'), steps=5)


# Tables


def show_sensors(page):
    """Goes to the table of sensors, from any view."""
    page.click('#view-tables')
    page.click('#table-tabs [data-tag=fb]')


def show_blocks(page, tab='main'):
    """Goes to a tab of the table of blocks, from any view."""
    page.click('#view-tables')
    page.click('#table-tabs [data-tag=bk]')
    page.click(f'#tab-{tab}')


def cell(page, name, column):
    """A cell of the table that is shown, by the ID of its row and the name of its column, such as addr."""
    head = page.locator('#table-head > tr > *')
    number = head.evaluate_all('(all, name) => all.findIndex((th) => th.dataset.name === name)', column)
    assert number > 0, f'no column {column}'
    row = page.locator('#table-body tr', has=page.locator(f'th :text-is("{name}")'))
    return row.locator(':scope > *').nth(number)


def rows(page):
    """The IDs of the rows of the table, from top to bottom."""
    return page.locator('#table-body th').all_inner_texts()


def many_sensors(count):
    """A plan with one block and this many sensors: fb1, fb2 and so on, with the address of their number."""
    sensors = ''.join(f'<fb id="fb{n}" x="{n % 50}" y="{n // 50}" addr="{n}"/>' for n in range(1, count + 1))
    return f'<plan><bklist><bk id="b1" x="60" y="1"/></bklist><fblist>{sensors}</fblist></plan>'.encode()


def cell_text(page, name, column):
    return cell(page, name, column).inner_text().strip()


def open_cell(page, name, column):
    cell(page, name, column).locator('.cell').click()
    page.wait_for_selector('#cell-input')


def edit_cell(page, name, column, value, key='Enter'):
    open_cell(page, name, column)
    page.keyboard.type(value)
    page.keyboard.press(key)


def pick_row(page, name, modifiers=None):
    row = page.locator('#table-body tr', has=page.locator(f'th :text-is("{name}")'))
    row.locator('.pick input').click(modifiers=modifiers)


def picked_rows(page):
    return page.locator('#table-body tr.picked th').all_inner_texts()


def sort_by(page, column):
    page.click(f'#table-head [data-name={column}] button')


def sorting(page):
    return page.locator('#table-head th[aria-sort]').evaluate_all(
        'all => all.map((th) => [th.dataset.name, th.getAttribute("aria-sort")])'
    )


def focused_cell(page):
    """The ID of the row and the column that have the focus, or the ID of another part of the page."""
    return page.evaluate('''() => {
      const at = document.activeElement;
      const cell = at.closest('#table-body tr > *');
      if (!cell) return at.id;
      const head = document.querySelector('#table-head tr').children[cell.cellIndex];
      return [cell.parentNode.querySelector('th').textContent, head.dataset.name ?? 'pick'];
    }''')


# For tests that measure texts: the fonts of Linux are much wider than those of Windows.
SET_FONT = '''font => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`* { font-family: ${font}, 'Liberation Sans' !important }`);
  document.adoptedStyleSheets = [sheet];
}'''
# The words in the head of the table that start and end on different lines.
BROKEN_HEADS = r'''() => [...document.querySelectorAll('#table-head th button span:first-child')].flatMap((span) => {
  const range = document.createRange();
  const top = (at) => {
    range.setStart(span.firstChild, at);
    range.setEnd(span.firstChild, at + 1);
    return Math.round(range.getBoundingClientRect().top);
  };
  return [...span.textContent.matchAll(/[^\s-]+/g)]
    .filter((word) => top(word.index) !== top(word.index + word[0].length - 1)).map((word) => word[0]);
})'''


def scroll_place(page):
    return page.evaluate('document.querySelector("#table-view").scrollTop')


# Pictures


def shot(page, name):
    """Keeps a picture, when run.py got a folder for them."""
    if screenshots:
        page.screenshot(path=os.path.join(screenshots, f'{name}.png'))
