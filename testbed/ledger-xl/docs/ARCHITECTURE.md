# Architecture

ledger-xl is one Node process: a Fastify HTTP API, an in-process job queue with a scheduler, a reporting CLI and an
operations CLI, all over one SQLite file through `node:sqlite`.

```
src/
  api/        app.ts (wiring), server.ts (process), plugins/ (auth, errors, request id, rate limit, metrics),
              routes/ (health, openapi, audit, events, reports), openapi/ (document builder)
  core/       db (connection, query counter, transactions), migrations, schemas, permissions,
              audit log, event outbox, idempotency store
  modules/    one folder per resource (section "Modules"), plus the registry index.ts and openapi.ts
  jobs/       queue, stores (memory, sqlite), backoff, timeout, metrics, scheduler
  report/     the reporting queries, renderers and CLI (ledger-report)
  client/     typed HTTP client, one file per module, retry helper
  cli/        the ledger CLI over the client, one command file per module
  ops/        export/import, demo seed, the ledger-ops CLI
  shared/     clock, config, errors, logger, money
```

## Request path

`server.ts` builds the app (`buildApp`) and starts the queue and the scheduler. A request passes the request-id
plugin, the optional rate limiter, then `registerAuth` (401 then 403), then the route. The route parses with zod,
calls one service method, and maps the result to a status. The error handler turns `AppError` into the catalogue
body and anything else into `internal_error`.

## Modules

| Module | Tables | Depends on | Jobs |
|---|---|---|---|
| accounts | accounts | | |
| entries | entries | accounts, counterparties | |
| api-keys | api_keys | | |
| categories | categories | categories (parent) | |
| counterparties | counterparties | | |
| tags | tags, entry_tags | entries | |
| budgets | budgets | categories, entries (usage) | |
| recurring-rules | recurring_rules | accounts, counterparties, entries | `recurring.materialize` (daily) |
| invoices | invoices | counterparties, payments (balance) | |
| payments | payments | invoices, accounts, entries | |
| attachments | attachments | | |
| notes | notes | | |
| webhooks | webhooks, webhook_deliveries | domain_events | `webhooks.dispatch` (every minute) |
| statements | statements | accounts, entries | |
| exchange-rates | exchange_rates | | |
| reconciliations | reconciliations | accounts, statements, entries | |
| transfers | transfers | accounts, entries | |

Core tables: `schema_migrations`, `jobs`, `audit_log`, `domain_events`, `idempotency_keys`.

## Data flow of a payment

1. `POST /payments` with `Idempotency-Key` → `PaymentService.createIdempotent` → the store replays or `create` runs.
2. `create` checks the invoice is issued, currencies match and the amount fits what is owed, then inserts the
   payment as `pending` with an audit row and a `payment.created` event.
3. `POST /payments/:id/settle` → in one transaction: an entry on the account, the payment marked `settled`, an audit
   row, a `payment.settled` event, and the invoice marked `paid` when the settled sum reaches the total.
4. The scheduler enqueues `webhooks.dispatch` once per minute; the handler reads unpublished events, posts each to
   the subscribed webhooks with an HMAC signature, records a delivery row, and marks the event published.

## Jobs

`JobQueue` claims jobs from a store (`SqliteJobStore` in production, `MemoryJobStore` in tests), runs the handler
with a timeout, retries with exponential backoff up to `maxAttempts`, then moves the job to `dead`. `Scheduler`
enqueues the entries of `defaultSchedule` with the period key as idempotency key, so a restart never duplicates a
run. Handlers call services with the actor `{ kind: 'job', id: '<type>' }`.

## Concurrency

SQLite serialises writers. `transaction()` opens `BEGIN IMMEDIATE` so the write lock is taken at the start and a
check-then-write inside it is atomic. Several processes may open the same file (WAL mode, `busy_timeout` 5 s); the
load tests in `test/load/` start workers against one file.

## Testing

`npm test` runs every `test/**/*.test.ts` with `node:test` through `tsx`. `createTestApp()` gives an in-memory
database, a manual clock fixed at 2024-06-15T12:00:00Z and an admin key; `ctx.as(role)` gives a key with another
role. Module tests use HTTP (`app.inject`) only. The OpenAPI test compares the route table with the document; the
permissions test lists routes without a permission entry.
