# ansible-core

Python 3.9+. The core package is lib/ansible; unit tests are pytest files under test/units that mirror it.
- Run the tests of the area you change: PYTHONPATH=/app python -m pytest test/units/<path> -v
- Every user-visible change needs a fragment in changelogs/fragments/ (a short YAML file with a bugfixes or minor_changes key).
- Keep Python 3.9 compatible syntax. Follow the existing style: explicit imports, docstrings on public functions, no type-hint-only refactors.
- Modules and plugins keep their documented option names and return keys; other code and users depend on them.
- Do not add dependencies. Do not edit setup.cfg, pyproject.toml or requirements files.
- Add or update a unit test for every behaviour you change.
- Do not edit test/sanity ignore files to make a check pass.
