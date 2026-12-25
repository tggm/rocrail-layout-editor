# Runs the situations of one test file in one Chrome. run.py starts this once per file: python one_file.py levels
import importlib
import os
import sys
import traceback

from playwright.sync_api import sync_playwright

import helper

HERE = os.path.dirname(os.path.abspath(__file__))


def launch(playwright):
    chrome = next((path for path in ('/usr/bin/google-chrome', '/usr/bin/chromium') if os.path.exists(path)), None)
    if chrome:
        return playwright.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
    return playwright.chromium.launch(channel='chrome')


def run(browser, function, window, address):
    """Runs one situation. Errors of the page and of its console count on every page that it opens."""
    errors = []
    context = browser.new_context(**window, accept_downloads=True)
    context.set_default_timeout(10_000)
    context.on('weberror', lambda e: errors.append(str(e.error)))
    context.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
    try:
        page = context.new_page()
        page.goto(address())
        function(page)
        # A last question to each page, so that errors on their way arrive before the check.
        for each in context.pages:
            each.evaluate('1')
        assert not errors, errors
    except Exception as problem:
        if errors and str(errors) != str(problem):
            print('errors on the page:', errors)
        raise
    finally:
        context.close()


def report(name, function, problem):
    """Prints where a situation failed: first the line in the situation, then the lines in the helpers it called."""
    frames = [f for f in traceback.extract_tb(problem.__traceback__) if os.path.dirname(f.filename) == HERE]
    in_test = [f for f in frames if os.path.basename(f.filename) == f'{name}.py']
    if in_test:
        for frame in frames[frames.index(in_test[0]) :]:
            print(f'{os.path.basename(frame.filename)}:{frame.lineno}, {frame.name}: {frame.line}')
        lines = [f.lineno for f in in_test]
        source = in_test[0].line
    else:
        # No line of the test failed, for example with an error in the console: name the situation.
        lines = [function.__code__.co_firstlineno]
        source = function.__name__
        print(f'{name}.py:{lines[0]}, {source}')
    print(f'{type(problem).__name__}: {problem}')
    if os.environ.get('GITHUB_ACTIONS'):
        # On GitHub the log needs a login, but an annotation does not: show the line and the message there.
        note = f'{type(problem).__name__} on line {" > ".join(map(str, lines))}: {source}: {problem}'[:2000]
        note = note.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')
        print(f'::error file=test/browser/{name}.py,line={lines[0]}::{note}')
    sys.stdout.flush()


def main(name, screenshots=None):
    helper.screenshots = screenshots
    importlib.import_module(name)
    failed = 0
    with sync_playwright() as playwright:
        browser = launch(playwright)
        for function, window, address in helper.situations:
            # Printed before it runs: when it hangs, this is the last line.
            print(function.__name__, end=': ', flush=True)
            try:
                run(browser, function, window, address)
                print('ok')
            except Exception as problem:
                failed += 1
                print('failed')
                report(name, function, problem)
        browser.close()
    # run.py wants to see this line: without it the file ended too early.
    print(f'{len(helper.situations)} situations, {failed} failed')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main(*sys.argv[1:])
