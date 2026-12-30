# openlibrary

Python 3 web.py application with Infogami. The package is openlibrary/; tests are pytest files in openlibrary/**/tests/ beside the code.
- Run the tests you touch: cd /app && PYTHONPATH=/app pytest <path> -v
- Keep the existing style: small functions, type hints where the surrounding code has them, no comments that restate the code.
- Use the requests library for HTTP, as the rest of the catalogue code does.
- Templates (openlibrary/templates, Templetor) keep their names; routes are registered in the plugins' code.py files.
- Do not add dependencies. Do not edit requirements*.txt or pyproject.toml.
- Add or update a test for every behaviour you change.
- Keep functions that other modules import under their current names and signatures.
