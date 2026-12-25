# Levels: tabs, a new one, names, building on it, and only an empty level can be deleted.
from helper import choose_tool, open_example, save, shot, situation


def tabs(page):
    return page.locator('#level-tabs button')


def current_level(page):
    return page.inner_text('#level-tabs [aria-pressed=true]')


def count_elements(page):
    return page.locator('#layer .el').count()


def add_level_with_block(page):
    page.click('#level-new')
    page.fill('#l-name', 'Hidden yard')
    page.keyboard.press('Enter')
    page.wait_for_selector('#level-name', state='hidden')
    choose_tool(page, 'Block')
    page.mouse.click(700, 450)
    page.keyboard.press('Escape')
    assert count_elements(page) == 1


@situation()
def the_only_level(page):
    assert page.is_hidden('#levels')
    open_example(page)
    assert tabs(page).count() == 1
    assert current_level(page) == 'Level 0'
    page.click('#level-delete')
    assert 'at least one level' in page.inner_text('#toast')
    # the message goes away by itself
    page.wait_for_selector('#toast', state='hidden')


@situation()
def a_name_for_a_new_level(page):
    open_example(page)
    page.click('#level-new')
    assert page.input_value('#l-name') == 'Level 1'
    page.keyboard.type('level 0')
    page.keyboard.press('Enter')
    assert 'Another level' in page.inner_text('#l-note')
    shot(page, '33-level-name')
    page.fill('#l-name', 'Hidden yard')
    page.keyboard.press('Enter')
    page.wait_for_selector('#level-name', state='hidden')
    assert tabs(page).count() == 2
    assert current_level(page) == 'Hidden yard'
    assert count_elements(page) == 0
    assert page.inner_text('#show-changes') == 'Changes (1)'


@situation()
def building_on_a_new_level(page):
    open_example(page)
    on_first_level = count_elements(page)
    add_level_with_block(page)
    shot(page, '34-levels')
    page.click('#level-delete')
    assert 'Hidden yard still has 1 element.' in page.inner_text('#toast')
    assert tabs(page).count() == 2
    page.click('#level-rename')
    assert page.input_value('#l-name') == 'Hidden yard'
    page.keyboard.type('Yard')
    page.click('#l-ok')
    assert current_level(page) == 'Yard'
    page.click('#show-changes')
    assert 'Level added' in page.inner_text('#c-body')
    page.keyboard.press('Escape')
    tabs(page).first.click()
    assert current_level(page) == 'Level 0'
    assert count_elements(page) == on_first_level
    saved = save(page)
    assert b'<zlevel title="Yard" z="1"/>' in saved
    blocks = saved.split(b'<bklist>')[1].split(b'</bklist>')[0]
    assert b' z="1"' in blocks
    # undo the name and the block, then the empty level can go
    tabs(page).nth(1).click()
    page.keyboard.press('Control+z')
    page.keyboard.press('Control+z')
    assert count_elements(page) == 0
    assert current_level(page) == 'Hidden yard'
    page.click('#level-delete')
    assert tabs(page).count() == 1
    assert current_level(page) == 'Level 0'
    assert count_elements(page) == on_first_level
    # undo the deletion, and then the new level itself
    page.keyboard.press('Control+z')
    assert tabs(page).count() == 2
    page.keyboard.press('Control+z')
    assert tabs(page).count() == 1
    assert current_level(page) == 'Level 0'


@situation()
def at_most_ten(page):
    open_example(page)
    for number in range(9):
        page.click('#level-new')
        page.fill('#l-name', f'A level with a long name {number}')
        page.click('#l-ok')
        page.wait_for_selector('#level-name', state='hidden')
    page.click('#level-new')
    assert 'ten levels' in page.inner_text('#toast')
    page.set_viewport_size({'width': 1000, 'height': 800})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    shot(page, '35-many-levels')
