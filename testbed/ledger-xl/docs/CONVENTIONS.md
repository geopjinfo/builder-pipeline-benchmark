# Conventions

This document is the contract between the modules of ledger-xl. A change that follows it needs no discussion. A
change that breaks it must say so in the pull request and update this file.

## 1. The module registry

A module is one folder under `src/modules/<key>/` with these files:

| File | Holds |
|---|---|
| `schema.ts` | zod schemas for the create body, the update body and the list query, and the types derived from them |
| `migration.ts` | one migration that creates the module's tables and indexes |
| `repository.ts` | the entity type, the row type, the SQL, and the `*Repository` class |
| `service.ts` | the rules: relation checks, uniqueness, state machines, audit, events, transactions |
| `routes.ts` | the Fastify routes; parsing and the HTTP status codes live here and nowhere else |
| `openapi.ts` | the module's fragment of the OpenAPI document |
| `index.ts` | re-exports |

A module is registered in `src/modules/index.ts` in the migration list, the `Repositories` interface, the `Services`
interface, `createRepositories`, `createServices` and `registerModuleRoutes`. The client (`src/client/<key>.ts`) and
the CLI (`src/cli/commands/<key>.ts`) have one file per module too. A module with jobs adds `jobs.ts` and registers
its handlers in `registerJobHandlers`.

Services talk to other modules through `deps.repos.<module>` only. A service never imports another service.

## 2. Routes

- Resource paths are plural and kebab-case: `/recurring-rules`, `/exchange-rates`.
- Every module has `POST /<key>`, `POST /<key>/batch`, `GET /<key>`, `GET /<key>/:id`, `PATCH /<key>/:id` and
  `DELETE /<key>/:id`. Extra routes are nested under the resource: `GET /invoices/:id/balance`.
- A state change is `POST /<key>/:id/<verb>`: `issue`, `pay`, `void`, `close`, `complete`, `settle`, `fail`.
- Every route declares `config.permission` (section 4) or `config.public`. A route without either is a defect.
- Bodies are parsed with `parseWith(schema, body, subject)`; schemas are `.strict()`, so an unknown field is a
  `validation_error` with path `(root)`.
- Lists answer `{ data, pagination: { limit, offset, total, hasMore } }`. `limit` defaults to 20 and is at most 100.
- Create answers 201 with the entity. Delete answers 204 with no body. A transition answers 200 with the entity.
- An id in the path is a UUID; a malformed one is 400, an unknown one is 404.

## 3. Errors

Services throw `AppError` subclasses from `src/shared/errors.ts`. The code is a key of `errorCatalogue`
(ERROR_CODES.md). The error handler turns it into `{ error: { code, message, details } }` with the catalogue status.

- Use the most specific code the catalogue has: `duplicate_name` before `conflict`, `has_dependents` before
  `conflict`, `invalid_transition` before `conflict`.
- `validation_error.details` is an array of `{ path, message }`.
- Never let a raw SQLite error reach a client. The handler maps anything unknown to `internal_error` (500).

## 4. Authentication and permissions

Every request except `/health`, `/openapi.json` and `/metrics` carries `x-api-key`. The key's role (admin, operator,
viewer) is checked against the route's `config.permission`, a key of `permissionKeys` in `src/core/permissions.ts`
(PERMISSIONS.md). Read routes declare `<module>:read`; writes and transitions declare `<module>:write`.

A missing or unknown key is 401 before any permission check. The 401 body never says whether the route exists.

## 5. Writes

- Every write runs inside `transaction(db, fn)`. A write that touches two tables is one transaction.
- Every mutation of a business entity records an audit row (`deps.audit.record`) with `before` and `after`, and
  publishes a domain event (`deps.events.publish`) named `<entity>.<verb>`. Transitions publish `<entity>.<status>`.
- A money-moving create (payments, transfers) accepts the `Idempotency-Key` header. The same key with the same body
  replays the first reply with `idempotency-replayed: true`; the same key with another body is
  `idempotency_mismatch` (422). Keys are scoped per route.
- A check that decides whether a write may happen (a balance, an outstanding amount, a count) runs inside the same
  transaction as the write, with `BEGIN IMMEDIATE`, so two parallel requests cannot both pass it.
- Deleting a row other rows point at is `has_dependents` (409) with the counts in `details`.

## 6. Reads and query budgets

- A list route runs at most two SQL statements per request: one count and one page. Relations are not expanded.
- A detail route runs one statement for the entity and at most one per declared relation.
- `queryCounter(db)` counts statements per connection; tests of the budget reset it before the request.
- The rate limiter (`src/api/plugins/rate-limit.ts`) is optional and counts writes per key in aligned windows. When it
  refuses, the answer is `rate_limited` (429) with `retry-after` and the `ratelimit-*` headers.

## 7. Documentation

- `GET /openapi.json` is built from the modules' `openapi.ts` fragments. Every route in the route table must appear
  in the document with the same method, path and `x-permission`; `test/api/openapi.test.ts` compares the two.
- Each `README.md` route table, this document and the two catalogues are the public contract. Code wins when they
  disagree, and the document is then fixed in the same change.

## 8. Code style

- TypeScript strict, `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess` on. No `any`.
- Amounts are integers in minor units (`amountCents`, `totalCents`). Never a float.
- Dates are ISO `YYYY-MM-DD` strings; timestamps are ISO with milliseconds and `Z`. The clock is injected
  (`deps.clock`), never `new Date()` in a service.
- SQL is written out in the repository with `?` parameters. No string interpolation of values.
- Tests use `node:test` through `tsx`, one file per module under `test/modules/`, with `createTestApp()` from
  `test/helpers.ts`. A test never reaches into another module's table directly.
