# Drives the built page in Chrome. Each file in this folder tests one subject.
#   python test/browser/run.py                             all files, a few at a time
#   python test/browser/run.py levels find                 only these files
#   python test/browser/run.py --screenshots FOLDER        also keeps pictures of the steps
#   python test/browser/run.py --jobs 1                    one file at a time
import argparse
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

HERE = pathlib.Path(__file__).resolve().parent
FILES = sorted(file.stem for file in HERE.glob('*.py') if file.stem not in ('run', 'one_file', 'helper'))
# These take longest, so they start first.
SLOW = ('tooltips', 'levels', 'opening', 'building', 'languages')
# In seconds, for one file. A file needs a few seconds.
TIME_LIMIT = 90


def run_file(name, screenshots):
    """Runs one file in a process of its own. Returns its name, what went wrong or None, its output and the seconds."""
    start = time.monotonic()
    command = [sys.executable, str(HERE / 'one_file.py'), name]
    if screenshots:
        command.append(screenshots)
    # Everything temporary goes into one folder, also what Chrome leaves behind, and is removed here.
    with tempfile.TemporaryDirectory(prefix='layout-editor-', ignore_cleanup_errors=True) as folder:
        environment = {**os.environ, 'PYTHONUTF8': '1', 'TMPDIR': folder, 'TEMP': folder, 'TMP': folder}
        log = pathlib.Path(folder, 'output.txt')
        # A file and not a pipe: a Chrome that stays open would keep a pipe open too.
        with log.open('wb') as output:
            process = subprocess.Popen(command, stdout=output, stderr=subprocess.STDOUT, env=environment)
            try:
                code = process.wait(TIME_LIMIT)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
                code = None
                # Chrome closes a moment later, and only then its folder can be removed.
                time.sleep(2)
        text = log.read_text(encoding='utf-8', errors='replace').strip()
    seconds = time.monotonic() - start
    summary = re.search(r'^(\d+) situations, (\d+) failed$', text, re.MULTILINE)
    if code is None:
        problem = f'stopped after {TIME_LIMIT} seconds'
    elif not summary:
        problem = f'ended before all situations had run, exit code {code}'
    elif summary[1] == '0':
        problem = 'has no situations'
    elif code != 0 or summary[2] != '0':
        problem = summary[0]
    else:
        problem = None
    # one_file.py makes the GitHub annotations for situations that fail. The other problems get theirs here.
    if problem and not (summary and summary[2] != '0') and os.environ.get('GITHUB_ACTIONS'):
        note = f'{problem}. {text[-1500:]}'.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')
        text += f'\n::error file=test/browser/{name}.py,line=1::{note}'
    return name, problem, text, seconds


def main():
    parser = argparse.ArgumentParser(description='Drives the built page in Chrome.')
    parser.add_argument('names', nargs='*', metavar='NAME', help=f'run only these files: {", ".join(FILES)}')
    parser.add_argument('--screenshots', metavar='FOLDER', help='keep pictures of the steps in this folder')
    parser.add_argument('--jobs', type=int, default=min(6, os.cpu_count() or 1), help='how many files at a time')
    options = parser.parse_args()
    unknown = [name for name in options.names if name not in FILES]
    if unknown:
        parser.error(f'no file named {", ".join(unknown)}. The files are: {", ".join(FILES)}')
    if options.screenshots:
        os.makedirs(options.screenshots, exist_ok=True)
        options.screenshots = os.path.abspath(options.screenshots)
    # The texts of the page may have characters that the terminal does not know.
    sys.stdout.reconfigure(errors='replace')

    names = sorted(set(options.names) or FILES, key=lambda name: (name not in SLOW, name))
    start = time.monotonic()
    failed = []
    with ThreadPoolExecutor(max(1, options.jobs)) as pool:
        for done in as_completed([pool.submit(run_file, name, options.screenshots) for name in names]):
            name, problem, text, seconds = done.result()
            print(f'{"FAILED" if problem else "ok":7}{name:14}{seconds:5.1f} s  {problem or ""}'.rstrip())
            if problem:
                failed.append(name)
                print(text)
            sys.stdout.flush()
    seconds = time.monotonic() - start
    if failed or not names:
        print(f'browser test failed: {", ".join(sorted(failed)) or "nothing to run"}, {seconds:.1f} s')
        sys.exit(1)
    print(f'browser test ok, {len(names)} files, {seconds:.1f} s')


if __name__ == '__main__':
    main()
