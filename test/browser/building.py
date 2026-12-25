# Building: placing, moving, turning and deleting pieces, the edge of the plan, and a new plan.
from helper import (
    EXAMPLE, Grid, answering, canvas_top, choose_tool, count_changes, drag, mid, open_example, open_plan, save, shot,
    situation, width_to_height,
)


def count_elements(page):
    return page.locator('#layer .el').count()


@situation()
def placing(page):
    open_example(page)
    grid = Grid(page)
    before = count_elements(page)
    choose_tool(page, 'Straight')
    assert 'lay a line' in page.inner_text('#legend')
    drag(page, grid.at(3, 9), grid.at(9, 9.2))
    shot(page, '12-line')
    page.mouse.up()
    assert count_elements(page) == before + 7
    # the first turnout of the palette, on the line
    page.click('#palette .tools >> nth=1 >> button >> nth=0')
    page.mouse.move(*grid.at(5, 9))
    page.mouse.click(*grid.at(5, 9))
    assert count_elements(page) == before + 7, 'a turnout replaces plain track'
    choose_tool(page, 'Curve')
    page.keyboard.press('Shift+r')
    page.mouse.click(*grid.at(5, 10))
    # a block needs four free tiles
    choose_tool(page, 'Block')
    page.mouse.move(*grid.at(4, 3))
    assert page.locator('#ghost .bad').count() == 1
    page.mouse.click(*grid.at(4, 3))
    assert 'no room' in page.inner_text('#toast')
    page.mouse.click(*grid.at(10, 9))
    shot(page, '13-block')
    assert count_elements(page) == before + 9, count_elements(page) - before
    # the right button puts the piece away, and does not open the menu
    page.mouse.click(*grid.at(14, 7), button='right')
    assert page.locator('#palette [aria-pressed=true]').count() == 0
    assert page.is_hidden('#menu')
    # line, turnout, curve and block
    for _ in range(4):
        page.keyboard.press('Control+z')
    assert save(page) == EXAMPLE.read_bytes(), 'undo brings the file back'


@situation()
def moving_turning_and_deleting(page):
    open_example(page)
    grid = Grid(page)
    before = count_elements(page)
    # a line of seven, with a turnout in it, a curve and a block: nine pieces
    choose_tool(page, 'Straight')
    drag(page, grid.at(3, 9), grid.at(9, 9.2))
    page.mouse.up()
    page.click('#palette .tools >> nth=1 >> button >> nth=0')
    page.mouse.click(*grid.at(5, 9))
    choose_tool(page, 'Curve')
    page.keyboard.press('Shift+r')
    page.mouse.click(*grid.at(5, 10))
    choose_tool(page, 'Block')
    page.mouse.click(*grid.at(10, 9))
    page.mouse.click(*grid.at(14, 7), button='right')
    drag(page, grid.at(2.6, 8.6), grid.at(13.2, 10.3))
    page.mouse.up()
    assert page.inner_text('#sel-title') == '9 selected', page.inner_text('#sel-title')
    # onto other elements
    drag(page, grid.at(3, 9), grid.at(3, 4))
    assert 'bad' in page.get_attribute('#ghost', 'class')
    page.mouse.up()
    assert 'in the way' in page.inner_text('#toast')
    # to a free place
    drag(page, grid.at(3, 9), grid.at(6, 10))
    shot(page, '14-move')
    page.mouse.up()
    assert page.locator('g.el.on').count() == 9
    page.keyboard.press('ArrowRight')
    page.keyboard.press('r')
    page.keyboard.press('f')
    shot(page, '15-turned')
    page.keyboard.press('Shift+r')
    page.keyboard.press('Delete')
    assert count_elements(page) == before
    # four pieces placed, two moves, two turns and Delete
    for _ in range(9):
        page.keyboard.press('Control+z')
    assert save(page) == EXAMPLE.read_bytes(), 'undo brings the file back'


@situation()
def a_block_after_a_turned_piece(page):
    open_example(page)
    grid = Grid(page)
    choose_tool(page, 'Curve')
    page.keyboard.press('Shift+r')
    page.mouse.click(*grid.at(5, 10))
    choose_tool(page, 'Block')
    page.mouse.move(*grid.at(4, 8))
    ghost = page.locator('#ghost .el').bounding_box()
    assert ghost['width'] > 3 * grid.tile, 'a block does not inherit the turn of another piece'


@situation()
def a_text(page):
    open_example(page)
    choose_tool(page, 'Text')
    page.mouse.click(*Grid(page).at(12, 8))
    page.keyboard.type('Depot')
    page.keyboard.press('Enter')
    assert page.locator('#layer text:text-is("Depot")').count() == 1
    page.keyboard.press('Escape')
    assert b'text="Depot"' in save(page)
    # the message about the download goes away by itself
    page.wait_for_selector('#toast', state='visible')
    page.wait_for_selector('#toast', state='hidden')


@situation()
def edge_of_the_plan(page):
    open_example(page)
    tile = Grid(page).tile
    page.keyboard.press('Control+a')
    start = mid(page, 'Sensor fbEast1')
    start_top = canvas_top(page)
    drag(page, start, (start[0] - 160, start[1] - 160))
    shot(page, '18-edge')
    page.mouse.up()
    end = mid(page, 'Sensor fbEast1')
    end_top = canvas_top(page)
    where = f'from {start} to {end}, tile {tile}, canvas top {start_top} then {end_top}'
    assert abs(start[0] - end[0] - tile) < 1, f'the move stops at the edge: {where}'
    assert abs((start[1] - start_top) - (end[1] - end_top) - tile) < 1, f'the move stops at the edge: {where}'
    page.keyboard.press('ArrowLeft')
    assert 'column 0' in page.inner_text('#toast')
    page.keyboard.press('Escape')
    # the menu makes room on the left, and then the sensor can move there
    page.mouse.click(end[0] + 8 * tile, end[1] + 4 * tile, button='right')
    page.click('#menu button:has-text("columns on the left")')
    with_space = mid(page, 'Sensor fbEast1')
    assert abs(with_space[0] - end[0] - 5 * tile) < 1
    page.mouse.click(*with_space)
    page.keyboard.press('ArrowLeft')
    shot(page, '19-space')
    assert abs(mid(page, 'Sensor fbEast1')[0] - with_space[0] + tile) < 1
    # the drag, the space and the arrow
    for _ in range(3):
        page.keyboard.press('Control+z')
    assert save(page) == EXAMPLE.read_bytes()


@situation()
def a_new_plan(page):
    page.click('#new-plan')
    choose_tool(page, 'Straight')
    drag(page, (600, 300), (600, 560))
    page.mouse.up()
    saved = save(page)
    assert saved.count(b'<tk ') > 3, saved
    assert saved.count(b'ori="north"') == saved.count(b'<tk '), saved
    shot(page, '17-new')


@situation()
def accessories_road_and_decoders(page):
    # turning, facing and road
    plan = (
        b'<plan><swlist><sw id="sw35" type="accessory" accnr="54" x="2" y="2"/>'
        b'<sw id="sw39" type="left" road="true" x="8" y="2"/></swlist>'
        b'<declist><dec id="dec1" x="12" y="6"/></declist></plan>'
    )
    open_plan(page, 'mix.xml', plan)
    assert save(page) == plan
    assert width_to_height(page, 'Accessory sw35') == 1.5
    page.mouse.click(*mid(page, 'Accessory sw35'))
    page.click('#sel-rotate')
    assert width_to_height(page, 'Accessory sw35') == 0.7, width_to_height(page, 'Accessory sw35')
    page.keyboard.press('Shift+R')
    assert width_to_height(page, 'Accessory sw35') == 1.5
    shot(page, '23-all')
    page.mouse.click(*mid(page, 'Road turnout sw39'))
    page.keyboard.press('Enter')
    page.select_option('#f-ori', 'south')
    page.click('#apply')
    assert b'id="sw39"' in save(page)
    page.keyboard.press('Control+z')
    page.mouse.click(*mid(page, 'Decoder dec1'))
    page.keyboard.press('r')
    assert count_changes(page) == 1
    page.keyboard.press('Control+z')
    page.click('#palette summary:has-text("Road")')
    page.click('#palette details:has(summary:text-is("Road")) button >> nth=0')
    shot(page, '25-road')


@situation()
def deleting_a_turnout_that_a_route_uses(page):
    # asks first, then Checks lists the route until it is undone
    plan = (
        b'<plan><bklist><bk id="b1" x="1" y="1"/><bk id="b2" x="10" y="1"/></bklist>'
        b'<swlist><sw id="w1" type="left" addr1="1" x="7" y="1"/></swlist>'
        b'<stlist><st id="[b1-]-[b2+]" bka="b1" bkb="b2"><swcmd id="w1" cmd="turnout"/></st></stlist></plan>'
    )
    open_plan(page, 'routes.xml', plan)
    warning = page.locator('#checks li', has_text='1 route uses something that does not exist')
    assert warning.count() == 0
    page.mouse.click(*mid(page, 'w1'))
    with answering(page, accept=True) as asked:
        page.keyboard.press('Delete')
        warning.wait_for()
    assert 'Delete anyway?' in asked[0]
    assert '[b1-]-[b2+]: w1' in warning.inner_text()
    assert warning.locator('button').count() == 0, 'nothing to select'
    shot(page, '32-routes')
    page.keyboard.press('Control+z')
    warning.wait_for(state='detached')
