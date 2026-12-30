# element-web

Matrix web client. TypeScript (strict), React 18, matrix-js-sdk. Tests are Jest with React Testing Library under test/, mirroring src/.
- Run the tests you touch: npx jest --silent --maxWorkers=1 --forceExit test/<path>
- Typecheck with yarn lint:types before you finish.
- New user-facing strings go through _t() and are added to src/i18n/strings/en_EN.json.
- Keep the existing patterns: function components with hooks, stores for shared state, no new global singletons.
- Do not add dependencies. Do not edit package.json or yarn.lock.
- Add or update a test for every behaviour you change; update snapshots only when the change is intended.
- Keep public component props and exported names stable; other modules import them.
