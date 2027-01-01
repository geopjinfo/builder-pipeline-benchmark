# {{repo_name}}

Python package `{{repo}}`. The package is installed in the image; tests run with the runner pyproject.toml, setup.cfg or tox.ini declares (pytest unless stated).
- Read the test configuration first. Run the tests of the area you change, then the suite before you finish.
- Run the type checker or linter the project configures when one is present.
- Keep the existing code style: type hints where the module uses them, docstrings on public functions, no comments that restate the code.
- Public names the task text gives are used verbatim; internal helper names are yours.
- Do not add dependencies. Do not edit requirements or lock files.
- Add or update a test beside the code you change, in the project's own test style.
- Do not disable, skip or delete existing tests.
- Work on a new branch and commit everything when you are done.
