# Takes the pictures of the example plan again, after a change to how the editor looks. Build first.
#   python website/make-pictures.py
import pathlib

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
PAGE = (HERE.parent / 'dist' / 'layout-editor.html').as_uri()
# share.png is for links to the website, and has the size that such pictures need. editor.png is for the README.
PICTURES = {'share.png': (1200, 630), 'editor.png': (1280, 800)}

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel='chrome')
    for name, (width, height) in PICTURES.items():
        page = browser.new_page(viewport={'width': width, 'height': height}, locale='en-GB')
        page.goto(PAGE)
        page.click('#example')
        page.wait_for_selector('#layer .el')
        page.click('#fit')
        page.wait_for_timeout(300)
        page.screenshot(path=HERE / name)
    browser.close()
