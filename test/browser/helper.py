# What the browser tests share: the list of situations, opening plans, saving, and finding things on the page.
import functools
import json
import os
import pathlib
import subprocess
import tempfile
from contextlib import contextmanager

ROOT = pathlib.Path(__file__).resolve().parents[2]
EXAMPLE = ROOT / 'src' / 'example-station.xml'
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
    page.click('#example')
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


def shot(page, name):
    """Keeps a picture, when run.py got a folder for them."""
    if screenshots:
        page.screenshot(path=os.path.join(screenshots, f'{name}.png'))
