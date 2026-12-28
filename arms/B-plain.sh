#!/usr/bin/env bash
# Arm B: one plain conventions file, the kind most developers keep.
set -e
REPO="$1"
cat > "$REPO/CLAUDE.md" <<'MD'
# ledger-api

Node 22, TypeScript (strict, ESM), Fastify 5, zod 4, built-in node:sqlite. Tests use node:test through tsx.

- Run `npm test` before you finish. Run `npm run typecheck` too.
- Keep the existing code style: small functions, no comments that restate the code, no TODO markers.
- Validate every request body and query with zod. Errors use the `{ error: { code, message } }` shape.
- Do not add dependencies.
- Write a test for every behaviour you add or fix.
- Commit with a short message that says what changed.
MD
