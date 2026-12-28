# ledger-xl

A small-business ledger service: an HTTP API with seventeen resource modules (accounts, entries, invoices,
payments, statements, reconciliations, transfers, budgets, recurring rules, webhooks and more), an in-process job
queue with a scheduler, a reporting CLI, an operations CLI and a typed client. Storage is SQLite through the
built-in `node:sqlite` module, so there is nothing to install besides Node.

Read `docs/CONVENTIONS.md` before changing a module. `docs/ARCHITECTURE.md` shows how the parts fit,
`docs/ERROR_CODES.md` and `docs/PERMISSIONS.md` are the two catalogues.

## Requirements

- Node 22.5 or newer
- npm

## Setup

```sh
npm install
npm test
```

## Running the API

```sh
npm start
```

The server listens on `http://0.0.0.0:3000` and stores data in `data/ledger.db`. On first start, when the keys table
is empty, a bootstrap admin key is issued and printed. Every request except `GET /health`, `GET /openapi.json` and
`GET /metrics` must carry a key in the `x-api-key` header.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Listen port |
| `HOST` | `0.0.0.0` | Listen address |
| `DATABASE_PATH` | `data/ledger.db` | SQLite file |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`, `silent` |
| `JOB_POLL_INTERVAL_MS` | `500` | Queue poll interval |
| `JOB_CONCURRENCY` | `2` | Jobs processed at once |

## Routes

Every module has the same shape; `GET /openapi.json` lists all of them with their schemas.

| Method | Path | Description |
|---|---|---|
| `POST` | `/<resource>` | Create one |
| `POST` | `/<resource>/batch` | Create up to 100 in one transaction |
| `GET` | `/<resource>` | List, with `?limit&offset` and the resource filters |
| `GET` | `/<resource>/:id` | Fetch one |
| `PATCH` | `/<resource>/:id` | Change the updatable fields |
| `DELETE` | `/<resource>/:id` | Delete (409 `has_dependents` when referenced) |
| `POST` | `/<resource>/:id/<verb>` | A state change, for example `/invoices/:id/issue` |

Resources: `accounts`, `entries`, `api-keys`, `categories`, `counterparties`, `tags`, `budgets`,
`recurring-rules`, `invoices`, `payments`, `attachments`, `notes`, `webhooks`, `statements`, `exchange-rates`,
`reconciliations`, `transfers`.

Extra routes worth knowing:

| Method | Path | Description |
|---|---|---|
| `GET` | `/accounts/:id/balance` | Sum of the account's entries |
| `GET` | `/accounts/:id/transfers` | Transfers in or out of the account |
| `GET` | `/budgets/:id/usage?asOf=` | Spend against the budget in the period that contains the date |
| `GET` | `/invoices/:id/balance` | Total, paid and outstanding |
| `GET` | `/invoices/overdue?asOf=` | Issued invoices past due |
| `POST` | `/payments/:id/settle` | Write the entry, settle the payment, mark the invoice paid when complete |
| `GET` | `/statements/:id/lines`, `/statements/:id/csv` | The entries of the period with a running balance |
| `POST` | `/statements/:id/refresh`, `/reconciliations/:id/refresh` | Recompute from the entries |
| `GET` | `/exchange-rates/convert?from&to&amountCents&asOf` | Convert with the latest rate on or before the date |
| `POST` | `/recurring-rules/:id/run`, `/recurring-rules/run-due` | Materialize entries now |
| `POST` | `/webhooks/dispatch`, `/webhooks/:id/ping` | Deliver pending events; send a test event |
| `GET` | `/webhooks/:id/deliveries` | Delivery log of one webhook |
| `GET` | `/tags/:id/entries`, `POST`/`DELETE /tags/:id/entries/:entryId` | Tag an entry |
| `GET` | `/attachments/by-entity/:entityType/:entityId` | Attachments of one entity |
| `GET` | `/audit`, `/audit/:entityType/:entityId` | Who changed what |
| `GET` | `/events`, `/events/stats`, `/events/for/:entityType/:entityId`; `POST /events/:id/republish` | The outbox |
| `GET` | `/reports`, `/reports/:kind?format=json|csv|text` | The reports over HTTP |

Amounts are integers in cents; positive values are inflows and negative values are outflows. `POST /payments` and
`POST /transfers` accept an `Idempotency-Key` header (see CONVENTIONS.md section 5).

Errors always have the shape:

```json
{ "error": { "code": "validation_error", "message": "Invalid entry", "details": [] } }
```

Every response carries an `x-request-id` header.

## Command-line tools

```sh
# the API over the command line (LEDGER_URL, LEDGER_API_KEY or --base-url, --api-key)
npm run ledger -- accounts create --name Checking --type asset
npm run ledger -- invoices issue <id>
npm run ledger -- payments list --status pending --limit 5

# reports straight from the database file
npm run report -- monthly --db data/ledger.db
npm run report -- aging --as-of 2024-06-30 --format csv
npm run report -- budgets --format text

# operations
npm run ops -- migrate --db data/ledger.db
npm run ops -- export --db data/ledger.db --out backup.jsonl
npm run ops -- seed --db data/demo.db
```

## Development

```sh
npm run typecheck
npm test
```

Tests run against in-memory databases with a fixed clock; see `test/helpers.ts`.
