# Proton web clients

Yarn workspaces monorepo. TypeScript (strict), React. Applications live in applications/<app>/src, shared code in packages/<name>.
- Find the workspace that owns the file (its package.json name), then run its tests: yarn workspace <name> test -- <path>
- Typecheck the workspace you changed: yarn workspace <name> check-types
- Keep the existing patterns: hooks and small components, shared logic in packages/, no cross-application imports.
- User-facing strings use the c('Context').t template tag from ttag.
- Do not add dependencies. Do not edit any package.json or yarn.lock.
- Add or update a test beside the code for every behaviour you change.
- Keep exported names and props stable; other workspaces import them.
