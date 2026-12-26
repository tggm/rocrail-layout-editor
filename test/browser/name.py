# The name of the editor, and what search engines and shared links read.
from helper import german_is_complete, open_example, real_page, shot, situation


@situation()
def the_name(page):
    assert page.title() == 'RocTiles – unofficial layout editor for Rocrail plans'
    assert page.inner_text('h1') == 'RocTiles'
    assert 'unofficial' in page.inner_text('#welcome')
    shot(page, '70-welcome')
    if german_is_complete():
        page.click('#language [data-lang=de]')
        assert page.title() == 'RocTiles – inoffizieller Gleisplan-Editor für Rocrail'
        assert page.inner_text('h1') == 'RocTiles'
        page.click('#language [data-lang=en]')
    open_example(page)
    assert page.title() == 'example-station.xml - RocTiles'
    if german_is_complete():
        page.click('#language [data-lang=de]')
        assert page.title() == 'example-station.xml - RocTiles', 'the name of the plan stays'
    page.click('#show-about')
    assert page.inner_text('#a-title') == 'RocTiles'


@situation()
def without_javascript(page):
    context = page.context.browser.new_context(java_script_enabled=False)
    try:
        plain = context.new_page()
        plain.goto(real_page())
        assert plain.title() == 'RocTiles – unofficial layout editor for Rocrail plans'
        assert plain.locator('meta[name=description]').get_attribute('content').startswith('Edit your Rocrail plan.xml')
        assert plain.inner_text('#welcome h2') == 'Open your Rocrail plan'
        assert plain.locator('#open').get_attribute('data-t') and plain.inner_text('#open') == 'Open file'
        assert 'GNU GPL, version 3 or later' in plain.locator('#about').text_content()
        assert 'Version 0' in plain.locator('#about').text_content()
        assert plain.locator('#canvas').get_attribute('aria-label')
    finally:
        context.close()


@situation()
def nothing_is_loaded(page):
    asked = []
    page.on('request', lambda request: asked.append(request.url))
    page.reload()
    open_example(page)
    page.wait_for_timeout(300)
    assert [url for url in asked if not url.startswith(('file:', 'data:', 'blob:'))] == []
    assert len([url for url in asked if url.startswith('file:')]) == 1, 'only the page itself'
