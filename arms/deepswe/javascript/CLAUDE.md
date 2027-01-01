# {{repo_name}}

JavaScript library `{{repo}}`. The package manager and the test runner are the ones package.json declares; use the lockfile that is present (npm, pnpm or yarn).
- Read package.json scripts first. Run the test script of the area you change, then the whole test script before you finish.
- Run the lint script when package.json has one.
- Keep the existing code style (module system, quoting, small functions), no comments that restate the code.
- Public names the task text gives are used verbatim; internal helper names are yours.
- Do not add dependencies. Do not edit the lockfile.
- Add or update a test beside the code you change, in the project's own test style.
- Do not disable, skip or delete existing tests.
- Work on a new branch and commit everything when you are done.
