# Light up Block ID: both ways, other levels, every background, and the choice is remembered.
import re

from helper import mid, open_plan, shot, situation, tile_box

PLAN = (
    b'<plan><zlevel title="Main"/><zlevel title="Yard" z="1"/>'
    b'<bklist><bk id="b1" x="1" y="1"/><bk id="b2" x="1" y="3"/></bklist>'
    b'<fblist><fb id="f1" x="5" y="1" blockid="b1"/></fblist>'
    b'<tklist><tk id="t1" x="6" y="1" blockid="f1"/>'
    b'<tk id="t2" x="7" y="1" blockid="f1" bgred="255" bggreen="133" bgblue="119"/>'
    b'<tk id="t3" x="8" y="1"/><tk id="t4" x="1" y="1" z="1" blockid="f1"/></tklist>'
    b'<swlist><sw id="w1" type="left" addr1="1" x="9" y="1" blockid="f1"/></swlist>'
    b'<colist><co id="c1" x="6" y="3" blockid="f1"/></colist></plan>'
)


def title(name):
    return re.compile(rf'^\w+ {name}\b')


def pick(page, name):
    page.mouse.click(*mid(page, title(name)))


def open_and_light_up(page):
    open_plan(page, 'lit.xml', PLAN)
    page.click('#light-up')


def count_lit(page):
    return page.locator('#layer .lit').count()


def note(page):
    return page.inner_text('#lit-note')


@situation(width=1280, height=800)
def from_the_sensor_and_from_the_track(page):
    open_plan(page, 'lit.xml', PLAN)
    pick(page, 'f1')
    assert count_lit(page) == 0
    assert page.is_hidden('#lit-note')
    page.click('#light-up')
    assert count_lit(page) == 5
    assert page.locator('.glow').count() == 1
    assert page.locator('.lit-box').count() == 1
    assert note(page) == '5 elements have Block ID f1, 1 on Yard', note(page)
    for name in ('White', 'Grey', 'Night'):
        page.click(f'#swatches button[aria-label={name}]')
        shot(page, f'36-lit-{name}')
    # the sensor that names the section lights up too
    pick(page, 't1')
    assert count_lit(page) == 5
    assert page.locator('.owner').count() == 1
    assert page.locator('.glow').count() == 2
    for _ in range(5):
        page.click('#zoom-out')
    shot(page, '37-lit-track')
    pick(page, 'b1')
    assert count_lit(page) == 2
    assert note(page) == '1 element has Block ID b1'
    pick(page, 'b2')
    assert count_lit(page) == 0
    assert note(page) == 'No element has Block ID b2'
    pick(page, 't3')
    assert note(page) == 'This element has no Block ID'
    # the backgrounds, the zoom and Light up do not change the plan, also with an element selected
    assert page.inner_text('#show-changes') == 'Changes (0)'
    assert page.is_disabled('#undo')


@situation(width=1280, height=800)
def on_another_level(page):
    open_and_light_up(page)
    page.click('#level-tabs button >> nth=1')
    pick(page, 't4')
    assert count_lit(page) == 1
    assert 'Sensor f1 is on Main' in note(page), note(page)
    assert '4 on Main' in note(page), note(page)
    page.keyboard.press('Escape')
    assert count_lit(page) == 0
    assert page.locator('.glow').count() == 0
    # only on the screen: the plan did not change
    assert page.inner_text('#show-changes') == 'Changes (0)'
    assert page.is_disabled('#undo')


@situation(width=1280, height=800)
def delete_undo_and_move_while_lit(page):
    open_and_light_up(page)
    pick(page, 'f1')
    page.keyboard.down('Shift')
    pick(page, 't2')
    page.keyboard.up('Shift')
    pick(page, 't2')
    page.keyboard.press('Delete')
    pick(page, 'f1')
    assert count_lit(page) == 4
    page.keyboard.press('Control+z')
    assert count_lit(page) == 5
    pick(page, 'c1')
    page.keyboard.press('ArrowDown')
    assert count_lit(page) == 5
    assert page.locator('.owner').count() == 1
    page.keyboard.press('Control+z')
    assert page.inner_text('#show-changes') == 'Changes (0)'


@situation(width=1280, height=800)
def find_does_not_leave_the_element_under_the_panel(page):
    # The panel of the selection is taller while a note about Block IDs is in it.
    open_and_light_up(page)

    def box(selector):
        return page.locator(selector).bounding_box()

    # move the plan up, until the block is where the panel opens
    from_top = tile_box(page, title('b1'))['y'] - box('#canvas')['y']
    page.mouse.move(600, 500)
    page.mouse.down(button='middle')
    page.mouse.move(600, 500 + 74 - from_top, steps=3)
    page.mouse.up(button='middle')
    page.fill('#find', 'b1')
    page.press('#find', 'Enter')
    block, panel = tile_box(page, title('b1')), box('#selection')
    assert page.inner_text('#sel-title') == 'b1'
    assert block['y'] >= panel['y'] + panel['height'], (block, panel)


@situation(width=1280, height=800)
def the_choice_is_remembered(page):
    open_and_light_up(page)
    page.reload()
    assert page.get_attribute('#light-up', 'aria-pressed') == 'true'
