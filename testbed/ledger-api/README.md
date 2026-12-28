# ledger-api

A small personal ledger service: an HTTP API for accounts and entries, an in-process job queue, and a command-line reporting tool. Storage is SQLite through the built-in `node:sqlite` module, so there is nothing to install besides Node.

## Requirements

- Node 22.5 or newer
- npm

## Setup

```sh
npm install
```

## Running the API

```sh
npm start
```

The server listens on `http://0.0.0.0:3000` and stores data in `data/ledger.db`. On first start, when the keys table is empty, a bootstrap API key is issued and printed to the log. Every request except `GET /health` must carry it in the `x-api-key` header.

Environment variables:

| Variable               | Default          | Purpose                                 |
| ---------------------- | ---------------- | --------------------------------------- |
| `PORT`                 | `3000`           | Listen port                             |
| `HOST`                 | `0.0.0.0`        | Listen address                          |
| `DATABASE_PATH`        | `data/ledger.db` | SQLite file                             |
| `LOG_LEVEL`            | `info`           | `debug`, `info`, `warn`, `error`, `silent` |
| `JOB_POLL_INTERVAL_MS` | `500`            | Queue poll interval                     |
| `JOB_CONCURRENCY`      | `2`              | Jobs processed at once                  |

### Routes

| Method   | Path                     | Description                                   |
| -------- | ------------------------ | --------------------------------------------- |
| `GET`    | `/health`                | Liveness check, no authentication             |
| `POST`   | `/accounts`              | Create an account                             |
| `GET`    | `/accounts`              | List accounts, optional `?type=`              |
| `GET`    | `/accounts/:id`          | Fetch one account                             |
| `PATCH`  | `/accounts/:id`          | Update name, type or currency                 |
| `DELETE` | `/accounts/:id`          | Delete an account that has no entries         |
| `GET`    | `/accounts/:id/balance`  | Sum of the account's entries                  |
| `POST`   | `/entries`               | Create an entry                               |
| `GET`    | `/entries`               | List entries, `?limit&offset&accountId&category&from&to` |
| `GET`    | `/entries/:id`           | Fetch one entry                               |
| `PATCH`  | `/entries/:id`           | Update an entry                               |
| `DELETE` | `/entries/:id`           | Delete an entry                               |

Amounts are integers in cents; positive values are inflows and negative values are outflows. Entry lists default to 20 items per page and allow at most 100.

Errors always have the shape:

```json
{ "error": { "code": "validation_error", "message": "Invalid entry", "details": [] } }
```

Every response carries an `x-request-id` header. A well-formed incoming `x-request-id` is echoed back.

Example:

```sh
curl -s -X POST localhost:3000/accounts \
  -H 'x-api-key: <key>' -H 'content-type: application/json' \
  -d '{"name":"Checking","type":"asset"}'
```

## Reports

```sh
npm run report -- monthly --db data/ledger.db
npm run report -- categories --from 2024-01 --to 2024-06 --format json
npm run report -- accounts --limit 5 --format csv
```

Run `npm run report -- --help` for all options.

## Development

```sh
npm test            # run the test suite
npm run typecheck   # type-check without emitting
npm run build       # compile to dist/
```

Tests use an in-memory database and Fastify's `inject()`, so no server or files are needed.

## Docker

```sh
docker build -t ledger-api .
docker run --rm ledger-api            # runs the test suite
docker run --rm -p 3000:3000 ledger-api npm start
```

## Layout

```
src/api       HTTP app, routes, schemas, repositories, migrations
src/jobs      job queue, stores, backoff, metrics
src/report    reporting CLI and renderers
src/shared    config, logger, errors, clock
test          tests, one folder per module
```
