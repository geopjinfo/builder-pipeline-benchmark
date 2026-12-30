# qutebrowser

Python 3.9+ with PyQt (QtWebEngine). The package is qutebrowser/; unit tests are pytest files under tests/unit that mirror it.
- Run the tests you touch headless: QT_QPA_PLATFORM=offscreen python -m pytest --override-ini="addopts=" tests/unit/<path> -v
- Keep the existing style: type hints, docstrings on public functions, pylint-clean names, no comments that restate the code.
- Config options are declared in qutebrowser/config/configdata.yml; a new option also needs its doc entry (doc/help is generated).
- Commands are registered with the @cmdutils.register decorator and keep their names and argument shapes.
- Do not add dependencies. Do not edit requirements files or misc/requirements.
- Add or update a unit test for every behaviour you change.
- Do not disable or skip existing tests.
