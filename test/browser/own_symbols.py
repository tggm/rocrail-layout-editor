# The user's own symbols: size, drawing, memory, and files that are not symbols.
import pathlib
import tempfile

from helper import open_plan, save, shot, situation, width_to_height

FILES = {
    'accessory-60-off.svg': '<svg width="100%" viewBox="0 0 160 64" xmlns="http://www.w3.org/2000/svg">'
    '<rect width="160" height="64" fill="#c00"/></svg>',
    'accessory-60-on.svg': '<svg viewBox="0 0 32 32"/>',
    'button-9-off.svg': '<svg width="64" height="32"><circle cx="32" cy="16" r="14" fill="#080"/>'
    '<script>document.title="bad"</script></svg>',
    'accessory-61-off.svg': 'not svg',
    'notes.txt': 'x',
}
PLAN = (
    b'<plan><swlist><sw id="sw1" type="accessory" accnr="60" x="1" y="1"/>'
    b'<sw id="sw2" type="accessory" accnr="60" x="8" y="1" ori="south"/></swlist>'
    b'<colist><co id="co1" svgtype="9" x="1" y="5"/></colist></plan>'
)


@situation()
def load_remember_and_remove(page):
    folder = pathlib.Path(tempfile.mkdtemp())
    for name, content in FILES.items():
        (folder / name).write_text(content)
    open_plan(page, 'own.xml', PLAN)
    assert '3 symbols from your own theme' in page.inner_text('#checks')
    assert width_to_height(page, 'Accessory sw1') == 1
    page.click('#own summary')
    page.set_input_files('#folder', folder)
    page.wait_for_selector('#toast:has-text("2 symbols loaded, 1 could not be read")')
    assert 'own theme' not in page.inner_text('#checks')
    assert width_to_height(page, 'Accessory sw1') == 2.5
    assert width_to_height(page, 'Accessory sw2') == 0.4
    page.wait_for_timeout(200)
    shot(page, '26-own')
    assert page.locator('#own .tools button').count() == 2
    assert page.title() != 'bad', 'a script in a symbol does not run'
    # remembered for the next visit
    page.reload()
    open_plan(page, 'own.xml', PLAN)
    assert width_to_height(page, 'Accessory sw1') == 2.5
    assert save(page) == PLAN
    page.click('#own summary')
    page.click('#own-remove')
    assert width_to_height(page, 'Accessory sw1') == 1
    assert 'own theme' in page.inner_text('#checks')


@situation()
def damaged_memory_is_left_out(page):
    page.evaluate("""() => {
      const href = 'data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E';
      const sizes = [[2, 1], [500, 1], [1.5, 1]];
      const symbols = sizes.map(([w, h], n) => [`accessory-${70 + n}`, { w, h, href }]);
      localStorage.setItem('layout-editor-symbols', JSON.stringify(symbols));
    }""")
    page.reload()
    page.click('#example')
    page.locator('#own').evaluate('e => { e.open = true; }')
    assert '1 symbol' in page.inner_text('#own')
