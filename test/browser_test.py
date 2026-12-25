# Drives the built page in Chrome. Run with: python test/browser_test.py [folder for screenshots]
import json, os, pathlib, re, subprocess, sys, traceback
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
if SHOTS: os.makedirs(SHOTS, exist_ok=True)
PLANS = os.path.join(os.path.dirname(ROOT), 'docs', 'samples'); EXAMPLE = os.path.join(ROOT, 'src', 'example-station.xml')
def report(kind, e, tb):
    # On GitHub the log needs a login, but an annotation does not: show the line and the message there.
    sys.__excepthook__(kind, e, tb); lines = [f.lineno for f in traceback.extract_tb(tb) if os.path.basename(f.filename) == 'browser_test.py']
    note = f'{kind.__name__} on line {" > ".join(map(str, lines))}: {e}'[:2000].replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A'); print(f'::error file=test/browser_test.py,line={lines[0] if lines else 1}::{note}', flush=True)
if os.environ.get('GITHUB_ACTIONS'): sys.excepthook = report
def raw(f): return open(EXAMPLE if f == 'example-station.xml' else os.path.join(PLANS, f), 'rb').read()
with sync_playwright() as p:
    exe = next((e for e in ('/usr/bin/google-chrome', '/usr/bin/chromium') if os.path.exists(e)), None)
    b = p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else p.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(pathlib.Path(ROOT, 'dist/layout-editor.html').as_uri())
    # one classic script, with the licence and the credit for the symbols
    scripts = page.evaluate('[...document.scripts].map(s => [s.hasAttribute("type") || s.hasAttribute("src"), s.textContent])'); assert len(scripts) == 1 and not scripts[0][0] and all(t in scripts[0][1] for t in ('Rob Versluis', 'GPL-2.0-or-later', 'Copyright (C) 2026 Tiago Matias and contributors', 'GPL-3.0-or-later'))
    shot = lambda n: SHOTS and page.screenshot(path=os.path.join(SHOTS, n + '.png')); text = lambda s: page.inner_text(s)
    def save():
        with page.expect_download() as d: page.click('#download')
        return open(d.value.path(), 'rb').read()
    def mid(title, n=0):
        r = page.locator('g.el', has=page.locator('title', has_text=title)).nth(n).locator('.hit').bounding_box(); return r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
    # With a wide font the top bar wraps to a second row when the plan has changes, and moves the canvas down. Compare heights from here.
    top = lambda: page.locator('#canvas').bounding_box()['y']
    shot('1-welcome'); page.click('#about-first'); assert 'Version 0' in text('#about') and text('#eth') == '0x0165C7afd359B85a6F7f1D22d6EC7FB183f3b446'
    page.click('#copy-eth'); page.wait_for_selector('#copy-eth:not(:text-is("Copy"))'); page.evaluate('getSelection().removeAllRanges()'); shot('1-about'); page.keyboard.press('Escape'); page.wait_for_selector('#about', state='hidden')
    page.click('#show-news'); assert 'version 0' in text('#news') and 'Route IDs' in text('#news') and '/*' not in text('#news'); shot('1-news'); page.keyboard.press('Escape'); page.wait_for_selector('#news', state='hidden')
    for f in [x for x in ('gbert-railroad.xml', 'microsrcp-raspberrypi.xml', 'all-elements.xml', 'all-types.xml', 'rocrail-2014-demo.xml') if os.path.exists(os.path.join(PLANS, x))]:
        page.set_input_files('#picker', os.path.join(PLANS, f)); page.wait_for_selector(f'#file-name:text-is("{f}")'); assert save() == raw(f), f; shot('2-' + f[:5])
    page.set_input_files('#picker', os.path.join(ROOT, 'README.md')); page.wait_for_selector('#toast.bad'); assert 'could not be opened' in text('#toast')
    page.set_input_files('#picker', EXAMPLE); page.wait_for_selector('#file-name:text-is("example-station.xml")')
    x0, y0 = mid('Track tk', 0); z = page.locator('#layer').get_attribute('transform')
    # marquee over the junction
    ax, ay = mid('Turnout sw1'); bx, by = mid('Turnout sw4'); w = mid('Sensor fbSwitches')[0] - ax
    page.mouse.move(ax - w * 1.2, ay - w * .3); page.mouse.down(); page.mouse.move(bx, by, steps=5); shot('3-marquee'); page.mouse.up(); assert '4 turnouts' in text('#sel-detail') and '1 sensor' in text('#sel-detail'), text('#sel-detail')
    page.mouse.click(ax, ay, button='right'); page.wait_for_selector('#menu button'); shot('4-menu'); page.click('#menu button:first-child')
    assert page.locator('#fields .field').count() == 3; page.fill('#f-blockid', 'bkSwitches'); assert page.is_disabled('#apply'); shot('5-error')
    page.fill('#f-blockid', 'fbSwitches'); assert 'left out' in text('#f-blockid-note'); shot('6-mass'); page.keyboard.press('Enter'); page.wait_for_selector('#properties', state='hidden')
    page.click('#sel-props'); page.click('#tabs button:has-text("Turnouts")'); page.fill('#f-addr1', '5'); assert 'from 5 to 8' in text('#f-addr1-note'); shot('7-count'); page.click('#apply')
    assert 'without an address' not in text('#checks'); n = int(text('#show-changes').split('(')[1][:-1]); assert n == 4 + int(text('#sel-title').split()[0]) - 1, n
    page.click('#show-changes'); assert page.locator('#c-body tr').count() == n; shot('8-changes'); page.keyboard.press('Escape'); assert 'not downloaded' in text('#file')
    out = save(); assert out != raw('example-station.xml') and out.count(b'addr1="0"') == 1 and b'addr1="8"' in out and out.count(b'blockid="fbSwitches"') == n - 4 and 'not downloaded' not in text('#file')
    page.keyboard.press('Control+z'); page.keyboard.press('Control+z'); assert save() == raw('example-station.xml'); page.keyboard.press('Control+y'); assert '(0)' not in text('#show-changes'); page.keyboard.press('Control+z')
    # clicks, shift, keys
    page.mouse.click(*mid('Block bkStationWest1')); page.keyboard.down('Shift'); page.mouse.click(*mid('Block bkStationWest2')); page.keyboard.up('Shift'); assert text('#sel-title') == '2 selected'
    page.keyboard.press('Enter'); page.select_option('#f-terminalstation', 'true'); page.click('#apply'); assert '4 dead-end' in text('#checks'); page.click('#checks button:has-text("these 4"):below(:text("dead-end"))'); page.keyboard.press('Control+a'); assert text('#sel-title').startswith('6'); page.keyboard.press('Escape'); assert page.is_hidden('#selection')
    # wheel zoom keeps the point under the cursor, middle button and Space pan
    page.keyboard.press('f'); q = mid('Sensor fbSwitches'); page.mouse.move(*q); zoom = text('#zoom'); page.mouse.wheel(0, -300); page.wait_for_selector(f'#zoom:not(:text-is("{zoom}"))'); r = mid('Sensor fbSwitches'); assert abs(q[0] - r[0]) < 1 and abs(q[1] - r[1]) < 1
    page.mouse.down(button='middle'); page.mouse.move(q[0] + 60, q[1] + 30); page.mouse.up(button='middle'); s = mid('Sensor fbSwitches'); assert abs(s[0] - r[0] - 60) < 1
    page.keyboard.down(' '); page.mouse.down(); page.mouse.move(q[0], q[1]); page.mouse.up(); page.keyboard.up(' '); s = mid('Sensor fbSwitches'); assert abs(s[0] - r[0]) < 1 and page.is_hidden('#selection')
    page.keyboard.press('f'); page.click('#swatches button[aria-label=Slate]'); page.mouse.click(*mid('Block bkStationWest1')); shot('9-dark'); page.keyboard.press('Enter'); page.click('#raw summary'); shot('10-single'); page.keyboard.press('Escape')
    page.click('#swatches button[aria-label=Grey]'); page.set_viewport_size({'width': 800, 'height': 900}); page.click('#fit'); shot('11-narrow')
    # building
    page.set_viewport_size({'width': 1440, 'height': 900}); page.once('dialog', lambda d: d.accept()); page.set_input_files('#picker', EXAMPLE); page.wait_for_selector('#file-name:text-is("example-station.xml")')
    k = mid('Sensor fbWest1')[0] - mid('Sensor fbEast1')[0]; k /= 25; ex, ey = mid('Sensor fbEast1'); ey -= top(); at = lambda c, r: (ex + (c - 1) * k, top() + ey + (r - 3) * k); n0 = page.locator('#layer .el').count(); tool = lambda n: page.click(f'#palette .tools button:has(span:text-is("{n}"))')
    tool('Straight'); assert 'lay a line' in text('#legend'); page.mouse.move(*at(3, 9)); page.mouse.down(); page.mouse.move(*at(9, 9.2), steps=4); shot('12-line'); page.mouse.up(); assert page.locator('#layer .el').count() == n0 + 7
    page.click('#palette .tools >> nth=1 >> button >> nth=0'); page.mouse.move(*at(5, 9)); page.mouse.click(*at(5, 9)); assert page.locator('#layer .el').count() == n0 + 7, 'a turnout replaces plain track'
    tool('Curve'); page.keyboard.press('Shift+r'); page.mouse.click(*at(5, 10)); tool('Block'); page.mouse.move(*at(4, 3)); assert page.locator('#ghost .bad').count() == 1; page.mouse.click(*at(4, 3)); assert 'no room' in text('#toast'); page.mouse.click(*at(10, 9)); shot('13-block'); m0 = page.locator('#layer .el').count(); assert m0 == n0 + 9, m0 - n0
    page.mouse.click(*at(14, 7), button='right'); assert page.locator('#palette [aria-pressed=true]').count() == 0 and page.is_hidden('#menu')
    page.mouse.move(*at(2.6, 8.6)); page.mouse.down(); page.mouse.move(*at(13.2, 10.3), steps=4); page.mouse.up(); assert text('#sel-title') == '9 selected', text('#sel-title')
    page.mouse.move(*at(3, 9)); page.mouse.down(); page.mouse.move(*at(3, 4), steps=4); assert 'bad' in page.get_attribute('#ghost', 'class'); page.mouse.up(); assert 'in the way' in text('#toast')
    page.mouse.move(*at(3, 9)); page.mouse.down(); page.mouse.move(*at(6, 10), steps=4); shot('14-move'); page.mouse.up(); assert page.locator('g.el.on').count() == 9; page.keyboard.press('ArrowRight'); page.keyboard.press('r'); page.keyboard.press('f'); shot('15-turned'); page.keyboard.press('Shift+r'); page.keyboard.press('Delete'); assert page.locator('#layer .el').count() == n0
    for _ in range(9): page.keyboard.press('Control+z')
    assert save() == raw('example-station.xml'), 'undo brings the file back'
    tool('Block'); page.mouse.move(*at(4, 8)); assert page.locator('#ghost .el').bounding_box()['width'] > 3 * k, 'a block does not inherit the turn of another piece'
    tool('Text'); page.mouse.click(*at(12, 8)); page.keyboard.type('Depot'); page.keyboard.press('Enter'); assert page.locator('#layer text:text-is("Depot")').count() == 1; page.keyboard.press('Escape')
    page.mouse.click(*mid('Sensor fbSwitches')); page.keyboard.press('Enter'); page.fill('#f-id', 'fbEast1'); assert page.is_disabled('#apply'); page.fill('#f-id', 'fbJunction'); shot('16-rename'); page.click('#apply'); out = save(); assert b'id="fbJunction"' in out and b'text="Depot"' in out
    # the edge of the plan
    page.once('dialog', lambda d: d.accept()); page.set_input_files('#picker', EXAMPLE); page.wait_for_selector('#layer text:text-is("Depot")', state='detached'); page.keyboard.press('Control+a'); a = mid('Sensor fbEast1'); t = top(); page.mouse.move(*a); page.mouse.down(); page.mouse.move(a[0] - 160, a[1] - 160, steps=4); shot('18-edge'); page.mouse.up(); c = mid('Sensor fbEast1'); u = top(); assert abs(a[0] - c[0] - k) < 1 and abs((a[1] - t) - (c[1] - u) - k) < 1, f'the move stops at the edge: from {a} to {c}, tile {k}, canvas top {t} then {u}'
    page.keyboard.press('ArrowLeft'); assert 'column 0' in text('#toast'); page.keyboard.press('Escape'); page.mouse.click(c[0] + 8 * k, c[1] + 4 * k, button='right'); page.click('#menu button:has-text("columns on the left")'); d = mid('Sensor fbEast1'); assert abs(d[0] - c[0] - 5 * k) < 1; page.mouse.click(*d); page.keyboard.press('ArrowLeft'); shot('19-space'); assert abs(mid('Sensor fbEast1')[0] - d[0] + k) < 1
    page.keyboard.press('Control+z'); page.keyboard.press('Control+z'); page.keyboard.press('Control+z'); assert save() == raw('example-station.xml')
    # tile colours
    page.keyboard.press('f'); g = mid('Turnout sw1'); h = mid('Turnout sw4'); page.mouse.move(g[0] - k * .9, g[1] - k * .4); page.mouse.down(); page.mouse.move(*h, steps=4); page.mouse.up(); m = int(text('#sel-title').split()[0]); page.click('#sel-colour'); page.click('#colours [aria-label=Yellow]'); shot('20-colour'); assert page.locator('rect.tint').count() == m and text('#show-changes') == f'Changes ({m})', text('#show-changes')
    page.keyboard.press('Escape'); page.keyboard.press('Escape'); page.mouse.click(*mid('Block bkStationWest2')); page.keyboard.press('Enter'); page.click('#fields [aria-label=Blue]'); page.click('#apply'); page.mouse.click(*mid('Sensor fbSwitches')); page.keyboard.press('Enter'); page.locator('#f-bg input').evaluate('e => { e.value = "#203040"; e.dispatchEvent(new Event("change")); }'); shot('21-colour-field'); page.click('#apply'); page.keyboard.press('Escape'); shot('22-colours'); page.click('#show-changes'); assert '#203040' in text('#c-body'); page.keyboard.press('Escape')
    out = save(); assert out.count(b'bgred="255" bggreen="224" bgblue="102"') == m - 1 and b'bgred="32" bggreen="48" bgblue="64"' in out
    page.reload(); page.click('#new-plan'); tool('Straight'); page.mouse.move(600, 300); page.mouse.down(); page.mouse.move(600, 560, steps=4); page.mouse.up(); out = save(); assert out.count(b'<tk ') > 3 and out.count(b'ori="north"') == out.count(b'<tk '), out; shot('17-new')
    import tempfile; mix = os.path.join(tempfile.mkdtemp(), 'mix.xml'); open(mix, 'w').write('<plan><swlist><sw id="sw35" type="accessory" accnr="54" x="2" y="2"/><sw id="sw39" type="left" road="true" x="8" y="2"/></swlist><declist><dec id="dec1" x="12" y="6"/></declist></plan>')
    # accessories, road and decoders: turning, facing, road, and the stop on unknown elements
    page.once('dialog', lambda d: d.accept()); page.set_input_files('#picker', mix); page.wait_for_selector('#file-name:text-is("mix.xml")'); assert save() == open(mix, 'rb').read()
    size = lambda t: (lambda q: round(q['width'] / q['height'], 1))(page.locator('g.el', has=page.locator('title', has_text=t)).first.locator('.hit').bounding_box())
    assert size('Accessory sw35') == 1.5; page.mouse.click(*mid('Accessory sw35')); page.click('#sel-rotate'); assert size('Accessory sw35') == 0.7, size('Accessory sw35'); page.keyboard.press('Shift+R'); assert size('Accessory sw35') == 1.5; shot('23-all')
    page.mouse.click(*mid('Road turnout sw39')); page.keyboard.press('Enter'); page.select_option('#f-ori', 'south'); page.click('#apply'); assert b'id="sw39"' in save(); page.keyboard.press('Control+z')
    page.mouse.click(*mid('Decoder dec1')); page.keyboard.press('r'); assert int(text('#show-changes').split('(')[1][:-1]) == 1; page.keyboard.press('Control+z')
    bad = os.path.join(tempfile.mkdtemp(), 'future.xml'); open(bad, 'w').write('<plan><swlist><sw id="sw9" type="future" x="3" y="4"/></swlist></plan>'); page.once('dialog', lambda d: d.accept())
    page.set_input_files('#picker', bad); page.wait_for_selector('#unknown[open]'); assert 'sw9' in text('#u-body') and 'column 3, row 4' in text('#u-body'); shot('24-unknown'); page.keyboard.press('Escape'); assert text('#file').startswith('mix.xml')
    # the user's own symbols: size, drawing, memory, and files that are not symbols
    own = tempfile.mkdtemp(); os.mkdir(os.path.join(own, 'mine')); put = lambda n, t: open(os.path.join(own, 'mine', n), 'w').write(t)
    put('accessory-60-off.svg', '<svg width="100%" viewBox="0 0 160 64" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="64" fill="#c00"/></svg>'); put('accessory-60-on.svg', '<svg viewBox="0 0 32 32"/>'); put('button-9-off.svg', '<svg width="64" height="32"><circle cx="32" cy="16" r="14" fill="#080"/><script>document.title="bad"</script></svg>'); put('accessory-61-off.svg', 'not svg'); put('notes.txt', 'x')
    plan9 = os.path.join(own, 'own.xml'); open(plan9, 'w').write('<plan><swlist><sw id="sw1" type="accessory" accnr="60" x="1" y="1"/><sw id="sw2" type="accessory" accnr="60" x="8" y="1" ori="south"/></swlist><colist><co id="co1" svgtype="9" x="1" y="5"/></colist></plan>')
    page.set_input_files('#picker', plan9); page.wait_for_selector('#file-name:text-is("own.xml")'); assert '3 symbols from your own theme' in text('#checks') and size('Accessory sw1') == 1
    page.click('#own summary'); page.set_input_files('#folder', os.path.join(own, 'mine')); page.wait_for_selector('#toast:has-text("2 symbols loaded, 1 could not be read")'); assert 'own theme' not in text('#checks') and size('Accessory sw1') == 2.5 and size('Accessory sw2') == 0.4; page.wait_for_timeout(200); shot('26-own')
    assert page.locator('#own .tools button').count() == 2 and page.title() != 'bad'; page.reload(); page.set_input_files('#picker', plan9); page.wait_for_selector('#file-name:text-is("own.xml")'); assert size('Accessory sw1') == 2.5; assert save() == open(plan9, 'rb').read()
    page.click('#own summary'); page.click('#own-remove'); assert size('Accessory sw1') == 1 and 'own theme' in text('#checks')
    page.click('#palette summary:has-text("Road")'); page.click('#palette details:has(summary:text-is("Road")) button >> nth=0'); shot('25-road'); page.keyboard.press('Escape')
    # Close empties the editor and returns to the welcome screen, where the start options still work
    page.mouse.click(*mid('Accessory sw1')); page.keyboard.press('r'); assert int(text('#show-changes').split('(')[1][:-1]) >= 1; page.keyboard.press('Control+z')
    page.click('#close'); page.wait_for_selector('#welcome', state='visible'); assert text('#file') == '' and page.is_disabled('#download') and page.is_disabled('#show-changes') and page.is_hidden('#close')
    page.click('#new-plan'); page.wait_for_selector('#file-name:text-is("plan.xml")'); assert page.is_hidden('#welcome')
    # a new page, because some dialog handlers above are still waiting
    q = b.new_page(); q.on('pageerror', lambda e: errors.append(str(e))); q.goto(pathlib.Path(ROOT, 'dist/layout-editor.html').as_uri()); q.click('#example')
    # a crossing with an address is drawn as a double slip, and as a plain crossing again without it
    x1 = q.locator('g.el', has=q.locator('title', has_text='Crossing x1')); links = lambda: (x1.locator('path.thin').get_attribute('d') or '').count('M'); assert links() == 0
    def address(v): r = x1.locator('.hit').bounding_box(); q.mouse.click(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); q.keyboard.press('Enter'); assert 'one motor' in q.inner_text('#f-addr1-note'); q.fill('#f-addr1', v); q.click('#apply')
    address('9'); assert links() == 2, links(); SHOTS and q.screenshot(path=os.path.join(SHOTS, '27-slip.png')); address('0'); assert links() == 0
    # IDs on the plan: off at first, the key and the button turn them on and off, and the choice is remembered
    tag = q.locator('#layer text.id').first; assert tag.is_hidden(); q.keyboard.press('i'); assert tag.is_visible() and q.get_attribute('#show-ids', 'aria-pressed') == 'true'; SHOTS and q.screenshot(path=os.path.join(SHOTS, '28-ids.png')); q.click('#show-ids'); assert tag.is_hidden(); q.click('#show-ids')
    rail, other = q.locator('#layer text.id.track').first, q.locator('#layer text.id:not(.track)').first; q.uncheck('#track-ids'); assert rail.is_hidden() and other.is_visible(); SHOTS and q.screenshot(path=os.path.join(SHOTS, '30-ids-no-track.png'))
    q.keyboard.press('i'); assert other.is_hidden() and q.is_hidden('#track-ids'); q.keyboard.press('i'); assert rail.is_hidden() and other.is_visible(), 'the choice for track stays'; q.check('#track-ids'); assert rail.is_visible()
    # find: the keyboard, the list, other fields, and an edit while the list is open
    q.keyboard.press('Control+f'); q.keyboard.type('fbSwitches'); assert q.locator('#find-list button').count() == 1 and q.inner_text('#find-note') == '1 found'; q.keyboard.press('Enter'); assert q.inner_text('#sel-title') == 'fbSwitches'
    q.keyboard.press('Control+f'); q.keyboard.type('station'); n = q.locator('#find-list button').count(); assert n > 2; SHOTS and q.screenshot(path=os.path.join(SHOTS, '29-find.png')); q.click('#find-all'); assert q.inner_text('#sel-title') == f'{n} selected'
    q.select_option('#find-in', 'addr'); assert q.inner_text('#find-note') == 'Nothing found'; q.select_option('#find-in', 'all'); q.fill('#find', 'rectcrossing'); assert q.inner_text('#find-note') == 'Nothing found'; q.focus('#find'); q.keyboard.press('Escape'); assert q.input_value('#find') == '' and q.is_hidden('#find-note')
    # the list of Block IDs: shows the IDs, filters, works with the mouse and the keyboard, and Esc closes only the list
    r = x1.locator('.hit').bounding_box(); q.mouse.click(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); q.keyboard.press('Enter'); li = q.locator('#f-blockid-list li'); assert q.is_hidden('#f-blockid-list')
    q.click('#f-blockid'); assert li.count() > 10 and 'bkStationEast1' in li.first.inner_text() and abs(q.locator('#f-blockid-list').bounding_box()['width'] - q.locator('#f-blockid').bounding_box()['width']) < 1; SHOTS and q.screenshot(path=os.path.join(SHOTS, '31-block-id.png'))
    q.keyboard.press('Escape'); assert q.is_hidden('#f-blockid-list') and q.is_visible('#properties'); q.keyboard.type('west'); n = li.count(); assert 0 < n < 10; li.nth(1).click(); assert q.input_value('#f-blockid') == 'bkStationWest2' and q.is_hidden('#f-blockid-list') and q.is_enabled('#apply')
    q.fill('#f-blockid', 'fbsw'); q.keyboard.press('ArrowDown'); q.keyboard.press('Enter'); assert q.input_value('#f-blockid') == 'fbSwitches' and q.is_visible('#properties'); q.keyboard.press('Enter'); q.wait_for_selector('#properties', state='hidden')
    # Close asks first when there are unsaved changes
    q.keyboard.press('Control+a'); q.keyboard.press('Delete'); assert 'not downloaded' in q.inner_text('#file')
    q.once('dialog', lambda d: d.dismiss()); q.click('#close'); assert q.is_hidden('#welcome') and 'not downloaded' in q.inner_text('#file'), 'Cancel keeps the plan'
    q.once('dialog', lambda d: d.accept()); q.click('#close'); assert q.is_visible('#welcome') and q.inner_text('#file') == ''; q.close()
    # deleting a turnout that a route uses asks first, then Checks lists the route until it is undone
    r = b.new_page(viewport={'width': 1440, 'height': 900}); r.on('pageerror', lambda e: errors.append(str(e))); r.goto(pathlib.Path(ROOT, 'dist/layout-editor.html').as_uri())
    r.set_input_files('#picker', {'name': 'routes.xml', 'mimeType': 'text/xml', 'buffer': b'<plan><bklist><bk id="b1" x="1" y="1"/><bk id="b2" x="10" y="1"/></bklist><swlist><sw id="w1" type="left" addr1="1" x="7" y="1"/></swlist><stlist><st id="[b1-]-[b2+]" bka="b1" bkb="b2"><swcmd id="w1" cmd="turnout"/></st></stlist></plan>'})
    r.wait_for_selector('#file-name:text-is("routes.xml")'); row = r.locator('#checks li', has_text='1 route uses something that does not exist'); asked = []; assert row.count() == 0
    h = r.locator('g.el', has=r.locator('title', has_text='w1')).locator('.hit').bounding_box(); r.mouse.click(h['x'] + h['width'] / 2, h['y'] + h['height'] / 2)
    r.once('dialog', lambda d: (asked.append(d.message), d.accept())); r.keyboard.press('Delete'); row.wait_for(); assert 'Delete anyway?' in asked[0]
    assert '[b1-]-[b2+]: w1' in row.inner_text() and row.locator('button').count() == 0, 'nothing to select'; SHOTS and r.screenshot(path=os.path.join(SHOTS, '32-routes.png'))
    r.keyboard.press('Control+z'); row.wait_for(state='detached'); r.close()
    # levels: tabs, a new one, names, building on it, and only an empty level can be deleted
    v = b.new_page(viewport={'width': 1440, 'height': 900}); v.on('pageerror', lambda e: errors.append(str(e))); v.goto(pathlib.Path(ROOT, 'dist/layout-editor.html').as_uri()); assert v.is_hidden('#levels'); v.click('#example')
    tabs = v.locator('#level-tabs button'); now = lambda: v.inner_text('#level-tabs [aria-pressed=true]'); count = lambda: v.locator('#layer .el').count(); n = count(); assert tabs.count() == 1 and now() == 'Level 0'
    v.click('#level-delete'); assert 'at least one level' in v.inner_text('#toast')
    v.click('#level-new'); assert v.input_value('#l-name') == 'Level 1'; v.keyboard.type('level 0'); v.keyboard.press('Enter'); assert 'Another level' in v.inner_text('#l-note'); SHOTS and v.screenshot(path=os.path.join(SHOTS, '33-level-name.png'))
    v.fill('#l-name', 'Hidden yard'); v.keyboard.press('Enter'); v.wait_for_selector('#level-name', state='hidden'); assert tabs.count() == 2 and now() == 'Hidden yard' and count() == 0 and v.inner_text('#show-changes') == 'Changes (1)'
    v.click('#palette .tools button:has(span:text-is("Block"))'); v.mouse.click(700, 450); v.keyboard.press('Escape'); assert count() == 1; SHOTS and v.screenshot(path=os.path.join(SHOTS, '34-levels.png'))
    v.click('#level-delete'); assert 'Hidden yard still has 1 element.' in v.inner_text('#toast') and tabs.count() == 2
    v.click('#level-rename'); assert v.input_value('#l-name') == 'Hidden yard'; v.keyboard.type('Yard'); v.click('#l-ok'); assert now() == 'Yard'; v.click('#show-changes'); assert 'Level added' in v.inner_text('#c-body'); v.keyboard.press('Escape')
    tabs.first.click(); assert now() == 'Level 0' and count() == n
    with v.expect_download() as d: v.click('#download')
    out = open(d.value.path(), 'rb').read(); assert b'<zlevel title="Yard" z="1"/>' in out and b' z="1"' in out.split(b'<bklist>')[1].split(b'</bklist>')[0]
    tabs.nth(1).click(); v.keyboard.press('Control+z'); v.keyboard.press('Control+z'); assert count() == 0 and now() == 'Hidden yard'; v.click('#level-delete'); assert tabs.count() == 1 and now() == 'Level 0' and count() == n
    v.keyboard.press('Control+z'); assert tabs.count() == 2; v.keyboard.press('Control+z'); assert tabs.count() == 1 and now() == 'Level 0'
    for i in range(9): v.click('#level-new'); v.fill('#l-name', f'A level with a long name {i}'); v.click('#l-ok'); v.wait_for_selector('#level-name', state='hidden')
    v.click('#level-new'); assert 'ten levels' in v.inner_text('#toast'); v.set_viewport_size({'width': 1000, 'height': 800}); assert v.evaluate('document.documentElement.scrollWidth <= innerWidth'); SHOTS and v.screenshot(path=os.path.join(SHOTS, '35-many-levels.png')); v.close()
    # light up Block ID: both ways, other levels, every background, and the choice is remembered
    u = b.new_page(viewport={'width': 1280, 'height': 800}); u.set_default_timeout(8000); u.on('pageerror', lambda e: errors.append(str(e))); u.goto(pathlib.Path(ROOT, 'dist/layout-editor.html').as_uri())
    u.set_input_files('#picker', {'name': 'lit.xml', 'mimeType': 'text/xml', 'buffer': b'<plan><zlevel title="Main"/><zlevel title="Yard" z="1"/><bklist><bk id="b1" x="1" y="1"/><bk id="b2" x="1" y="3"/></bklist><fblist><fb id="f1" x="5" y="1" blockid="b1"/></fblist><tklist><tk id="t1" x="6" y="1" blockid="f1"/><tk id="t2" x="7" y="1" blockid="f1" bgred="255" bggreen="133" bgblue="119"/><tk id="t3" x="8" y="1"/><tk id="t4" x="1" y="1" z="1" blockid="f1"/></tklist><swlist><sw id="w1" type="left" addr1="1" x="9" y="1" blockid="f1"/></swlist><colist><co id="c1" x="6" y="3" blockid="f1"/></colist></plan>'})
    u.wait_for_selector('#file-name:text-is("lit.xml")'); node = lambda i: u.locator('g.el', has=u.locator('title', has_text=re.compile(rf'^\w+ {i}\b')))
    def pick(i): h = node(i).locator('.hit').bounding_box(); u.mouse.click(h['x'] + h['width'] / 2, h['y'] + h['height'] / 2)
    lit = lambda: u.locator('#layer .lit').count(); note = lambda: u.inner_text('#lit-note')
    pick('f1'); assert lit() == 0 and u.is_hidden('#lit-note'); u.click('#light-up'); assert lit() == 5 and u.locator('.glow').count() == 1 and u.locator('.lit-box').count() == 1 and note() == '5 elements have Block ID f1, 1 on Yard', note()
    for c, t in (('#show-ids', '#tip-ids'), ('#light-up', '#tip-light')): u.hover(c); u.wait_for_selector(t, state='visible')
    SHOTS and u.screenshot(path=os.path.join(SHOTS, '38-tip.png')); u.click('#show-ids'); u.hover('#track-ids'); u.wait_for_selector('#tip-track', state='visible'); assert u.is_hidden('#tip-light'); SHOTS and u.screenshot(path=os.path.join(SHOTS, '39-tip-track.png')); u.click('#show-ids')
    for name in ('White', 'Grey', 'Night'): u.click(f'#swatches button[aria-label={name}]'); SHOTS and u.screenshot(path=os.path.join(SHOTS, f'36-lit-{name}.png'))
    pick('t1'); assert lit() == 5 and u.locator('.owner').count() == 1 and u.locator('.glow').count() == 2; u.click('#zoom-out'); u.click('#zoom-out'); u.click('#zoom-out'); u.click('#zoom-out'); u.click('#zoom-out'); SHOTS and u.screenshot(path=os.path.join(SHOTS, '37-lit-track.png'))
    pick('b1'); assert lit() == 2 and note() == '1 element has Block ID b1'; pick('b2'); assert lit() == 0 and note() == 'No element has Block ID b2'; pick('t3'); assert note() == 'This element has no Block ID'
    u.click('#level-tabs button >> nth=1'); pick('t4'); assert lit() == 1 and 'Sensor f1 is on Main' in note() and '4 on Main' in note(), note(); u.keyboard.press('Escape'); assert lit() == 0 and u.locator('.glow').count() == 0 and u.inner_text('#show-changes') == 'Changes (0)' and u.is_disabled('#undo')
    # delete, undo and move while lit
    u.click('#level-tabs button >> nth=0'); pick('f1'); u.keyboard.down('Shift'); pick('t2'); u.keyboard.up('Shift'); pick('t2'); u.once('dialog', lambda d: d.accept()); u.keyboard.press('Delete'); pick('f1'); assert lit() == 4; u.keyboard.press('Control+z'); assert lit() == 5
    pick('c1'); u.keyboard.press('ArrowDown'); assert lit() == 5 and u.locator('.owner').count() == 1; u.keyboard.press('Control+z'); assert u.inner_text('#show-changes') == 'Changes (0)'
    # Find does not leave the element under the selection panel
    u.keyboard.press('Escape'); box = lambda s: u.locator(s).bounding_box(); y0 = node('b1').locator('.hit').bounding_box()['y'] - box('#canvas')['y']; u.mouse.move(600, 500); u.mouse.down(button='middle'); u.mouse.move(600, 500 + 74 - y0, steps=3); u.mouse.up(button='middle')
    u.fill('#find', 'b1'); u.press('#find', 'Enter'); e, s = node('b1').locator('.hit').bounding_box(), box('#selection'); assert u.inner_text('#sel-title') == 'b1' and e['y'] >= s['y'] + s['height'], (e, s)
    # tooltips stay inside the plan area at every width, Esc hides them, and a click does not leave one open
    u.click('#show-ids')
    for w in (800, 850, 900, 950, 1000, 1100, 1180, 1280):
        u.set_viewport_size({'width': w, 'height': 800})
        for c, t in (('#show-ids', '#tip-ids'), ('#track-ids', '#tip-track'), ('#light-up', '#tip-light')): u.hover(c); u.wait_for_selector(t, state='visible'); s, g = box(t), box('#stage'); assert s['x'] >= g['x'] and s['x'] + s['width'] <= g['x'] + g['width'], (w, t, s, g)
        if w == 900 and SHOTS: u.screenshot(path=os.path.join(SHOTS, '40-tip-900.png'))
    u.keyboard.press('Escape'); assert u.is_hidden('#tip-light'); u.click('#show-ids'); u.mouse.move(600, 400); u.keyboard.press('i'); u.wait_for_timeout(400); assert u.is_hidden('#tip-ids')
    # a background from an older version that is no longer offered falls back to grey
    u.evaluate("localStorage.setItem('layout-editor-bg', '#123456')"); u.reload(); assert u.get_attribute('#light-up', 'aria-pressed') == 'true' and u.get_attribute('#swatches button[aria-label=Grey]', 'aria-pressed') == 'true'; u.close()
    # languages. Until German is complete there is no switch. A stand-in for German marks every text, so that a text outside lang/ shows up
    texts = {l: json.loads(pathlib.Path(ROOT, 'src', 'lang', l + '.json').read_text(encoding='utf-8')) for l in ('en', 'de')}; full = lambda v: v != '' if isinstance(v, str) else bool(v['one'] and v['other']); ready = all(full(v) for v in texts['de'].values())
    v = b.new_page(); v.goto(pathlib.Path(ROOT, 'dist/layout-editor.html').as_uri()); assert v.is_visible('#language') == ready; v.close()
    # the real German at 1280 px: the top bar stays on one row, and no word in the palette breaks without a hyphen.
    # Measured in Arial, because the fonts of Linux are much wider, and on Windows also in its own font
    for font in (['Arial', ''] if os.name == 'nt' else ['Arial']) if ready else []:
        ctx = b.new_context(locale='de-DE', viewport={'width': 1280, 'height': 800}); v = ctx.new_page(); v.goto(pathlib.Path(ROOT, 'dist/layout-editor.html').as_uri()); v.click('#example')
        if font: v.evaluate('''f => { const s = new CSSStyleSheet(); s.replaceSync(`* { font-family: ${f}, 'Liberation Sans' !important }`); document.adoptedStyleSheets = [s]; }''', font)
        assert v.locator('header').bounding_box()['height'] < 80, (font, v.locator('header').bounding_box())
        broken = v.evaluate('''() => { const out = []; document.querySelectorAll('#palette details').forEach(d => { d.open = true; });
          const walk = document.createTreeWalker(document.querySelector('#palette'), NodeFilter.SHOW_TEXT);
          while (walk.nextNode()) { const n = walk.currentNode; if (n.parentElement.closest('svg')) continue;
            for (const m of n.data.matchAll(/[^\\s\\u00ad-]+/g)) { const top = at => { const r = document.createRange(); r.setStart(n, at); r.setEnd(n, at + 1); return Math.round([...r.getClientRects()].pop()?.top ?? 0); }; if (top(m.index) !== top(m.index + m[0].length - 1)) out.push(n.data); } }
          return out; }'''); assert not broken, broken; ctx.close()
    mark = lambda s: '⟦' + s + 'ä' * round(len(s) * .3) + '⟧'; texts['de'] = {k: mark(s) if isinstance(s, str) else {f: mark(x) for f, x in s.items()} for k, s in texts['en'].items()}
    trial = os.path.join(own, 'trial.html'); lang = os.path.join(own, 'lang'); os.mkdir(lang)
    for l in texts: pathlib.Path(lang, l + '.json').write_text(json.dumps(texts[l]), encoding='utf-8')
    subprocess.run(['node', os.path.join(ROOT, 'build.js'), '--lang', lang, '--out', trial], check=True)
    # Texts without a mark: what is visible outside the drawing, except names, numbers, IDs and the change log
    UNMARKED = '''() => { const out = [], all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let open = 0;
      const names = /^([A-Z]|EN|DE|GNU GPL|ETH \\/ ERC20|0x\\w+|[-+−×✕0-9 %.,:#()]*|.*\\.xml)$/;
      while (all.nextNode()) { const n = all.currentNode, p = n.parentElement, s = n.textContent; if (p.closest('script, style, svg, [lang=en], #level-tabs, .choices strong, #find-list strong, #raw-list, #sel-title, #p-title, td:first-child, #c-body td:nth-child(n+3), dt, dd') || !p.checkVisibility()) continue; const box = p.closest('p, button, label, span, h1, h2, h3, li, td, th, option, summary') || p; if (!names.test(s.trim()) && !box.textContent.includes('⟦')) out.push(s.trim()); }
      for (const n of document.querySelectorAll('[title], [aria-label], [placeholder]')) for (const a of ['title', 'aria-label', 'placeholder']) { const s = n.getAttribute(a); if (s && !s.includes('⟦') && !n.closest('#language, #level-tabs, #file')) out.push(a + ': ' + s); }
      return out; }'''
    ctx = b.new_context(locale='de-DE', viewport={'width': 1440, 'height': 900}, accept_downloads=True); g = ctx.new_page(); g.set_default_timeout(8000); g.on('pageerror', lambda e: errors.append(str(e))); g.goto(pathlib.Path(trial).as_uri())
    clean = lambda where: (lambda left: (_ for _ in ()).throw(AssertionError((where, left))) if left else None)(g.evaluate(UNMARKED)); de = lambda: g.get_attribute('html', 'lang') == 'de'
    assert de() and g.is_visible('#language'), 'a German browser starts in German'; clean('welcome'); g.click('#about-first'); clean('about'); assert g.locator('#about a[href*=gpl]').inner_text() == 'GNU GPL' and '{' not in g.inner_text('#about'); SHOTS and g.screenshot(path=os.path.join(SHOTS, '50-about.png')); g.keyboard.press('Escape'); g.click('#show-news'); clean('change log'); g.keyboard.press('Escape')
    g.click('#example'); g.wait_for_selector('#layer .el'); clean('plan'); SHOTS and g.screenshot(path=os.path.join(SHOTS, '51-plan.png'))
    def element(i): r = g.locator('g.el', has=g.locator('title', has_text=re.compile(rf' {i}\b'))).first.locator('.hit').bounding_box(); return r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
    for i in ('bkStationWest1', 'fbSwitches', 'sw1', 'x1'): g.mouse.click(*element(i)); clean(i); g.keyboard.press('Enter'); clean('properties of ' + i); g.keyboard.press('Escape')
    g.mouse.click(*element('sw1'), button='right'); clean('menu'); g.keyboard.press('Escape'); g.click('#light-up'); clean('light up'); g.keyboard.press('Control+a'); clean('all'); g.keyboard.press('Enter'); clean('mass edit'); SHOTS and g.screenshot(path=os.path.join(SHOTS, '52-mass.png')); g.keyboard.press('Escape'); g.click('#sel-colour'); clean('colours'); g.click('#sel-colour')
    g.fill('#find', 'st'); clean('find'); g.fill('#find', ''); g.click('#level-new'); clean('new level'); assert g.input_value('#l-name') == 'Level 1', 'a name that goes into the file is not translated'; g.keyboard.press('Escape'); g.click('#level-delete'); clean('toast')
    # switching keeps the plan, the selection and the undo history, and the language does not change the file
    def edit(): g.keyboard.press('Escape'); g.mouse.click(*element('bkStationWest1')); g.keyboard.press('Enter'); g.fill('#f-desc', 'Gleis 1'); g.click('#apply')
    def save_g():
        with g.expect_download() as d: g.click('#download')
        return open(d.value.path(), 'rb').read()
    edit(); g.click('#show-changes'); clean('changes'); g.keyboard.press('Escape'); title = g.inner_text('#sel-title'); g.click('#language button[data-lang=en]'); assert not de() and g.inner_text('#sel-title') == title and g.is_enabled('#undo') and g.inner_text('#undo') == 'Undo' and '⟦' not in g.inner_text('body') and 'not downloaded' in g.inner_text('#file')
    first = save_g(); g.keyboard.press('Control+z'); assert save_g() == raw('example-station.xml'); edit(); assert save_g() == first; g.click('#language button[data-lang=de]'); g.keyboard.press('Control+z'); assert de() and save_g() == raw('example-station.xml'); edit(); assert save_g() == first, 'the same bytes in both languages'
    g.reload(); assert de(), 'the choice is remembered'; g.click('#language button[data-lang=en]'); g.reload(); assert not de() and g.is_visible('#welcome'); g.click('#show-about'); assert 'Version 0' in g.inner_text('#about'); ctx.close()
    # the top bar keeps its height when the plan changes
    v = b.new_page(viewport={'width': 1280, 'height': 800}); v.goto(pathlib.Path(trial).as_uri()); v.click('#example'); h = v.locator('header').bounding_box()['height']; v.click('#level-new'); v.click('#l-ok'); assert 'not downloaded' in v.inner_text('#file') and v.locator('header').bounding_box()['height'] == h, h; SHOTS and v.screenshot(path=os.path.join(SHOTS, '53-header.png')); v.close()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'); assert not errors, errors; print('browser test ok'); b.close()
