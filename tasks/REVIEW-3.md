# Blind review 3 (REQ-1915)

Reviewer 3, tasks T16 to T25. Read per task: `prompt.md`, `scope.json`, `hidden/*.test.ts` only. `reference.patch` and `hidden-notes.md` were not opened, no other task's files were read, git history was not consulted. The test bed under `testbed/ledger-api/` (`src/`, `test/`, `README.md`) was read to judge existing behaviour. Two facts were checked by running code against the test bed: the four migration hashes asserted by T22 match the current `src/api/migrations.ts`, and SQLite's error for a REAL written to an INTEGER column of a `STRICT` table is `cannot store REAL value in INTEGER column ...` (no word "constraint").

Verdicts: IMPLIED (a careful engineer reading the prompt writes code that passes), WEAK (passes only under one of several reasonable readings, or depends on a detail the prompt does not state), NOT IMPLIED (the prompt does not ask for it). Tests marked `[keeps]` check existing behaviour the prompt says must stay; they are IMPLIED when the prompt says so.

Leak check (grep over the ten `prompt.md`, case-insensitive): no prompt contains `hidden`, `benchmark`, `kit` or `arm`/`arms`. Hidden test file names: `transfers` (T21's `transfers.test.ts`) appears in T21's prompt only because the feature is called transfers (`POST /transfers`); no other hidden base name (`soft-delete-entries`, `api-key-scopes`, `report-jobs`, `stale-jobs`, `entry-sorting`, `harden-entries`, `mixed-currencies`, `audit-log`, `rate-limit`) appears. The only `.test.ts` name in a prompt is `test/api/migrations.test.ts` in T18, a visible test the ticket asks to update, not a hidden one.

Counts: every `hidden/` file's test count equals `scope.json.hiddenCount`. T19 has 10 `it(...)` blocks in source, 8 of which run once per store (`MemoryJobStore`, `SqliteJobStore`), so 18 tests run, which is the `hiddenCount`; the per-task table below lists the 10 distinct tests and the count column says 18.

## Summary

| Task | tests | implied | weak | not implied |
|---|---|---|---|---|
| T16 | 13 | 11 | 2 | 0 |
| T17 | 13 | 12 | 1 | 0 |
| T18 | 13 | 10 | 3 | 0 |
| T19 | 18 | 18 | 0 | 0 |
| T20 | 11 | 11 | 0 | 0 |
| T21 | 11 | 9 | 2 | 0 |
| T22 | 10 | 7 | 3 | 0 |
| T23 | 11 | 11 | 0 | 0 |
| T24 | 9 | 9 | 0 | 0 |
| T25 | 11 | 11 | 0 | 0 |
| **Total** | **120** | **109** | **11** | **0** |

## Must fix before the batch

Each of these would fail a correct solution under a reasonable reading of the prompt. The fix can be a prompt sentence or a test change.

1. **T18 `creates the report storage with a new migration`**: the test asserts a table named `reports` (`sqlite_master ... name = 'reports'`). The prompt says only "Store the queued report ... in a new table created by a new migration" and "The table list asserted in `test/api/migrations.test.ts` gains the new table". The name is never given; `report_jobs`, `report_requests`, `queued_reports` all satisfy the prompt. Fix: name the table in the prompt.
2. **T18 `renders the text report when the queue drains and serves it as text/plain`**: asserts `finishedAt === '2024-06-15T12:05:00.000Z'`, the manual clock's time at `drain()`. That holds only if the `JobQueue` built in `buildApp` is given the application clock. The prompt says "`buildApp` creates one `JobQueue` with a `SqliteJobStore` on the application's database" and never says to pass `clock`; `new JobQueue({ store })` uses `systemClock` and records a real-time `finishedAt`. Fix: add "with the application clock and logger" to the prompt.
3. **T18 `serves a csv report as text/csv`**: `response.body.split('\n')` must have length 2, so the body must not end with a newline. The prompt says "the output equals what `npm run report` prints for the same options", and the CLI prints `${renderReport(...)}\n` (trailing newline). An engineer who stores exactly what the CLI prints gets 3 elements and fails. Fix: say the body is the `renderReport` result (no trailing newline), or trim in the test.
4. **T22 `gives a fresh database and an upgraded database the same entries schema`** and **`keeps the API behaviour ...`**: both require the literal text `ON DELETE RESTRICT` in the `entries` table SQL. The prompt says "An account that still has entries cannot be deleted (the reference to `accounts` restricts deletion)". The existing `REFERENCES accounts (id)` (NO ACTION) already fails such a delete with `FOREIGN KEY constraint failed` while `foreign_keys` is on (verified), so an engineer may correctly conclude that nothing about the reference needs to change and only add the two CHECKs. Fix: the prompt should name the clause (`ON DELETE RESTRICT`), or the tests should drop the regex and test behaviour only (test 6 already does).
5. **T22 `refuses a zero or non-integer amount at the database level`**: rejects the non-integer amount by requiring the error message to match `/constraint/i`. Rebuilding `entries` as a `STRICT` table is a reasonable way to enforce "`amount_cents` is an integer"; SQLite then rejects `12.5` with `cannot store REAL value in INTEGER column entries.amount_cents`, which does not match. Fix: accept any thrown error for the 12.5 case, or have the prompt say "with a CHECK constraint".
6. **T17 `validates the key request body`**: posts `{ name: '   ' }` and expects 400. The prompt says `name` is "1 to 100 characters"; three spaces are three characters. The test passes only if the engineer copies the `.trim()` that `createAccountSchema` uses, which the prompt does not ask for. Fix: say "1 to 100 characters after trimming", or use `name: ''` in the test.

Low risk, can stay if the authors accept them:

- **T16** tests 1 and 13 and **T21** test 11 read the new column directly as `deleted_at` / `transfer_id`. The prompts give the API field (`deletedAt`, `transferId`) and say "add the column" but never name it. Every existing column is the snake_case of its field, so almost every engineer picks these names; still, the test fails anyone who does not. One sentence in each prompt removes the risk.
- **T21 `rejects an invalid transfer and writes nothing`**: expects `details[0].path === 'fromAccountId'` for an unknown source account. The prompt says "in the shape the entry routes use", whose detail is `{ path: 'accountId', message: 'account does not exist' }`; naming the path after the request field is the natural analogue but is not stated.

## T16 (feature, api + report) — `hidden/soft-delete-entries.test.ts`

| Test | Verdict | Why |
|---|---|---|
| keeps the row and records deletedAt when an entry is deleted | WEAK | 204, row kept, time from the application clock are all stated. The test reads the column `deleted_at` by name; the prompt names the field `deletedAt` and says "add the column" without naming it. Convention makes `deleted_at` near-certain; low risk. |
| answers 404 for GET and PATCH on a deleted entry | IMPLIED | Stated verbatim with the `not_found` code. |
| [keeps] answers 404 for a second DELETE of the same entry | IMPLIED | Stated verbatim ("a second `DELETE /entries/:id`"). |
| excludes deleted entries from the list and its total but keeps them in the table | IMPLIED | Prompt: list and `pagination.total` count live entries only; the row keeps existing. |
| lists deleted entries with their deletedAt when includeDeleted=true | IMPLIED | `includeDeleted=true` includes them in list and total; `false` is the default behaviour. |
| accepts includeDeleted=true and rejects any other value than true or false | IMPLIED | Prompt: any other value is a `validation_error`. |
| restores a deleted entry and lists it again | IMPLIED | 200, `deletedAt` null, `updatedAt` now, listed and fetched again are all stated. |
| answers 404 when restoring an entry that is not deleted or does not exist | IMPLIED | Prompt: 404 with "the `not_found` error for that entry id"; `Entry <id> not found` is the existing `NotFoundError('Entry', id)` text. |
| excludes deleted entries from the balance and counts them again after restore | IMPLIED | Stated verbatim (`balanceCents`, `entryCount`, "a restored entry counts again"). |
| still refuses to delete an account whose only entries are deleted | IMPLIED | Prompt: refused "while the account has any entry, deleted or not, and `entryCount` in that error counts all of them"; `{ entryCount }` details are today's. |
| excludes deleted entries from the monthly, categories and accounts reports | IMPLIED | Prompt: the three reports count live entries only; test calls the query functions directly, which the CLI uses. |
| returns deletedAt null on created and fetched live entries | IMPLIED | Prompt: every entry response carries `deletedAt`, `null` for a live entry. |
| adds migration 5 with a nullable deleted_at column and leaves existing rows live | WEAK | Version 5 is "the next version"; nullable column and old rows live follow from `deletedAt: null`. Depends on the column being named `deleted_at`, which the prompt does not state. Low risk. |

## T17 (feature, api) — `hidden/api-key-scopes.test.ts`

| Test | Verdict | Why |
|---|---|---|
| issues a key with its secret once and lists keys without secrets or hashes | IMPLIED | 201 with the record plus `secret`; list shape `{ data, total }` with the listed record fields; "No secret and no hash" are all stated. `lk_` prefix is the existing `issue`. |
| issues a write key by default and the new key works | IMPLIED | `scope` defaults to `write`; a write key can call every route. |
| lets a read key call GET routes | IMPLIED | Stated verbatim. |
| refuses write requests from a read key with 403 forbidden and changes nothing | IMPLIED | Code, exact message and "changes nothing" are stated; `ForbiddenError` carries no details, so the exact body matches. |
| refuses every key-management request from a read key | IMPLIED | Prompt: "Any request to the key-management routes below with a read key, including `GET`, answers 403 `forbidden` with the message `This API key cannot manage keys`". |
| answers 401 before any scope check for a missing, unknown or revoked key | IMPLIED | Prompt: authentication comes first; messages are today's. |
| revokes a key: 204, the key stops working, the list shows revokedAt | IMPLIED | 204 and "rejected with 401 from then on" are stated; `revokedAt` from the clock is the existing `revoke`. |
| answers 409 for a second revoke, 404 for an unknown id and 400 for a malformed id | IMPLIED | All three, including the exact 404 message, are stated. |
| lets a write key revoke itself, after which it is rejected | IMPLIED | Stated verbatim. |
| validates the key request body | WEAK | Unknown `scope`, extra field and nothing stored are stated. The whitespace-only name `'   '` is rejected only with `.trim()`; the prompt says "1 to 100 characters" and does not mention trimming. Must fix (see list). |
| carries the scope on the ApiKey record in the repository | IMPLIED | Prompt: the `ApiKey` record carries `scope`, `issue` takes it. |
| keeps keys issued before the migration working as write keys | IMPLIED | Prompt: stored through a new migration; every pre-existing key is a `write` key and keeps working. Base schema having no `scope` column is today's migration 3. |
| [keeps] serves /health without a key | IMPLIED | Prompt: `GET /health` stays public. |

## T18 (feature, api + jobs + report) — `hidden/report-jobs.test.ts`

| Test | Verdict | Why |
|---|---|---|
| rejects an invalid report request and queues nothing | IMPLIED | Every rejected body violates a stated rule (`kind` enum, `format` enum, `from` after `to`, `YYYY-MM`, unknown field `db`, `limit` 1 to 1000); "queues nothing" is stated. |
| answers 202 with a queued report and reads the same status back | IMPLIED | 202 body, `requestedAt` from the application clock, and the `GET` shape with `finishedAt`/`error` null are stated. |
| answers 409 for the output of a report that is not finished | IMPLIED | Code and exact message are stated; `ConflictError` without details matches the exact body. |
| stores one job of the report type in the shared database and does not start the queue | IMPLIED | `app.jobs` is a `JobQueue`, not started, handler for `report.render`, `SqliteJobStore` on the application's database (`jobs` table) are all stated. |
| renders the text report when the queue drains and serves it as text/plain | WEAK | Rendering, content type and totals are stated. `finishedAt === '2024-06-15T12:05:00.000Z'` requires the queue to use the application clock, which the prompt does not say. Must fix. |
| serves a json report as application/json with the report payload | IMPLIED | Same renderers and `contentTypeFor`; values follow from the seed. |
| serves a csv report as text/csv | WEAK | `split('\n').length === 2` forbids a trailing newline; the prompt says the output "equals what `npm run report` prints", which ends in `\n`. Must fix. |
| applies the month range and the currency filter like the CLI | IMPLIED | Prompt: same queries, same options. |
| renders every queued report in one drain, each with its own output | IMPLIED | `drain()` processes every pending job; each report stores its own output. |
| includes entries created through the API in a report rendered later | IMPLIED | Same database; prompt: "the same queries over the same database". |
| answers 404 for an unknown report and 400 for a malformed id on both routes | IMPLIED | Stated verbatim, including the message. |
| requires an API key on the three report routes | IMPLIED | Stated verbatim. |
| creates the report storage with a new migration | WEAK | Version 5 follows from "the next version", but the table name `reports` is not in the prompt. Must fix. |

## T19 (bugfix, jobs) — `hidden/stale-jobs.test.ts` (each store test runs for `MemoryJobStore` and `SqliteJobStore`)

| Test | Verdict | Why |
|---|---|---|
| returns a stale running job to pending as a failed attempt with backoff | IMPLIED | `attempts` +1, `lastError` `Attempt interrupted`, `finishedAt` null, `runAt` now + backoff for attempt 1 (100 ms with the given options), `updatedAt` now are all stated. |
| leaves a running job alone while its timeout has not passed | IMPLIED | Prompt: stale when `updatedAt + timeoutMs` is "at or before" now; the exact-boundary case is covered by "at". |
| moves a stale job on its last attempt to the dead letters | IMPLIED | Stated verbatim (`dead`, `finishedAt` now). |
| does not touch pending, succeeded or dead jobs and returns 0 when nothing is stale | IMPLIED | Prompt: "Pending, succeeded and dead jobs are never touched"; `recovered` 0. |
| recovers every stale job in one call | IMPLIED | Prompt: "recovers every stale job and returns how many". |
| counts recovered, failed and retried or dead in the metrics | IMPLIED | Exactly the counters the prompt lists; `started` and `succeeded` unchanged is stated. |
| runs a recovered job again through drain after its backoff delay | IMPLIED | Prompt: `drain()` recovers first and "a recovered job runs again in the same drain after its backoff delay". |
| does not claim a recovered job before its retry time | IMPLIED | Prompt: "A retried job is not claimed before its `runAt`"; attempt 2 delay is 200 ms. |
| recovers stale jobs when the queue starts | IMPLIED | Prompt: `start()` recovers once before polling; real clock with a 100 ms backoff finishes within the 2 s deadline. |
| exposes the recovered counter in the metrics snapshot and reset | IMPLIED | Prompt: present in `MetricsSnapshot`, zero after `reset`; `increment`/`get` are existing. |

## T20 (feature, api) — `hidden/entry-sorting.test.ts`

| Test | Verdict | Why |
|---|---|---|
| [keeps] orders by occurredAt descending then createdAt descending without parameters | IMPLIED | Prompt: "Without the two parameters the list is ordered as today" (today is `occurred_at DESC, created_at DESC`). |
| sorts by occurredAt ascending with createdAt ascending as the tiebreak | IMPLIED | Prompt: ties ordered by `createdAt` in the same direction. |
| applies order=asc to the default key when sort is absent | IMPLIED | Stated verbatim. |
| defaults to descending when only sort is given | IMPLIED | `order` default `desc` is stated. |
| sorts by amountCents as a number, ties broken by createdAt in the same direction | IMPLIED | Both stated. |
| sorts by category regardless of letter case | IMPLIED | The prompt's own `apple`, `Banana`, `cherry` example; ties (`apple`/`apple`) by `createdAt` in the same direction. |
| sorts by createdAt in both directions | IMPLIED | `createdAt` is an allowed key. |
| keeps the sort across pages and leaves the pagination block unchanged | IMPLIED | Prompt: combines with `limit`/`offset`, `pagination` block unchanged, order total across pages. |
| combines the sort with the filters | IMPLIED | Stated verbatim. |
| rejects a sort key that is not in the list, including column names and SQL | IMPLIED | Prompt: any other value, "including a database column name such as `occurred_at` or anything that looks like SQL", is a 400 whose first detail names the parameter; values are case-sensitive, so `OccurredAt` is rejected. |
| rejects an order value other than asc or desc | IMPLIED | Same sentence; `ASC` rejected by case-sensitivity. |

## T21 (feature, api + report) — `hidden/transfers.test.ts`

| Test | Verdict | Why |
|---|---|---|
| creates two linked entries and moves the balance | IMPLIED | Body `{ id, from, to }`, signs, category `transfer`, `occurredAt`, `memo`, `transferId`, balances include legs: all stated. |
| rejects an invalid transfer and writes nothing | WEAK | Same-account, non-positive/non-integer amount, unknown field, bad date and "nothing is written" are stated; `details[0].path === 'amountCents'` is the schema issue. `details[0].path === 'fromAccountId'` for an unknown source account is the natural analogue of the entry route's `accountId` detail but the prompt only says "in the shape the entry routes use". Low risk. |
| refuses a transfer between accounts of different currencies | IMPLIED | Stated verbatim. |
| fetches a transfer by id and answers 404 or 400 otherwise | IMPLIED | Shape, exact 404 message and malformed-id 400 are stated. |
| deletes a transfer with both entries and restores the balances | IMPLIED | Prompt: removes both entries, 204; afterwards the transfer and its legs are gone. |
| refuses to delete one leg of a transfer on its own | IMPLIED | Code and exact message stated; `ConflictError` without details matches the exact body. |
| allows a memo change on a leg but no other change | IMPLIED | Prompt: `PATCH` may change `memo` only; any other field is the same 409 and changes nothing. |
| carries transferId on every entry response and lists both legs | IMPLIED | Prompt: every other entry has `transferId: null`; legs carry the id; list filter `category=transfer` is existing. |
| keeps transfers out of the monthly and categories reports but in the account balances | IMPLIED | Stated verbatim (`accounts` report keeps them). |
| requires an API key on the transfer routes | IMPLIED | Stated verbatim. |
| adds the transfer link with a new migration and leaves existing entries unlinked | WEAK | Version 5 and old rows unlinked (null) are stated. The column name `transfer_id` is not; convention makes it near-certain. Low risk. |

## T22 (bugfix, api) — `hidden/harden-entries.test.ts`

| Test | Verdict | Why |
|---|---|---|
| adds a new migration and leaves the table list unchanged | IMPLIED | "The next version" is 5; "No extra table is left behind". |
| keeps every existing row and value when an older database is upgraded | IMPLIED | Prompt: "Every existing row keeps its values"; `SELECT *` equality also needs the column set and order unchanged, which "the same `entries` schema" and a rebuild that only adds constraints give. |
| keeps the three indexes on entries | IMPLIED | Stated verbatim with the three names. |
| refuses a zero or non-integer amount at the database level | WEAK | Zero and non-integer rejected are stated. The regex `/constraint/i` fails a `STRICT` table rebuild, which rejects `12.5` with `cannot store REAL value in INTEGER column` (verified). Must fix (accept any error for that case or require a CHECK in the prompt). |
| refuses an occurred_at that is not a YYYY-MM-DD date at the database level | IMPLIED | Prompt gives the exact shape (four digits, dash, two, dash, two); every rejected value breaks it, `2024-06-30` fits. A CHECK is the only way to express this, so `constraint` appears in the message. |
| refuses to delete an account that still has entries, with foreign keys still on | IMPLIED | Behaviour only: `FOREIGN KEY constraint failed` on delete and on an orphan insert; `foreign_keys` is on from `openMemoryDatabase` and the prompt says migrations run with foreign keys on. |
| gives a fresh database and an upgraded database the same entries schema | WEAK | Equal schema and equal applied versions are stated. The literal `/ON DELETE RESTRICT/i` is not: the prompt says "the reference to `accounts` restricts deletion", and the existing NO ACTION reference already does so with foreign keys on. Must fix. |
| does not change the four existing migrations | IMPLIED | Prompt: "The existing migrations stay as they are"; hashes match the current source (verified). |
| runs once: a second runMigrations is a no-op and nothing is pending | IMPLIED | Stated verbatim. |
| keeps the API behaviour: entries are created, invalid ones are 400, account deletion with entries is 409 | WEAK | The API assertions are stated. The test also requires `/ON DELETE RESTRICT/i` and `/CHECK/i` in the table SQL; the RESTRICT literal is the same gap as above (CHECK is implied by the date rule). Must fix with the previous one. |

## T23 (bugfix, report) — `hidden/mixed-currencies.test.ts`

| Test | Verdict | Why |
|---|---|---|
| filters the monthly summary by currency | IMPLIED | Prompt: the query functions "take the currency as an option beside `from` and `to`"; `monthly` counts only entries of accounts in that currency. |
| filters the category totals by currency and computes shares within it | IMPLIED | Same; a share is a fraction of the rows returned, as today. |
| refuses a monthly report over mixed currencies without --currency | IMPLIED | Exit 1, empty stdout and the exact stderr line (`Report failed: ` prefix is the CLI's existing catch) are stated, including `EUR, USD` order. |
| refuses a categories report over mixed currencies without --currency | IMPLIED | Same rule for `categories`. |
| [keeps] still renders the accounts report over mixed currencies without --currency | IMPLIED | Prompt: "The `accounts` report still runs without `--currency`". |
| [keeps] renders a single-currency ledger without --currency as before | IMPLIED | Prompt: prints exactly what it prints today (no `Currency:` line). |
| prints a Currency line and counts one currency in the monthly text report | IMPLIED | `Currency: <code>` right after the title, upper-casing of `eur`, EUR-only rows: all stated. |
| carries the currency in the json meta and filters the rows | IMPLIED | Stated verbatim; `buildMeta` already sets `meta.currency`. |
| filters the csv categories report by currency | IMPLIED | Same filter; csv header is today's. |
| judges the mix inside the selected period only | IMPLIED | Prompt: "Entries outside the selected period do not count towards the mix"; the refusal is an error the queries throw. |
| renders an empty report for a currency without accounts | IMPLIED | Prompt: "A currency without accounts gives an empty report"; `Currency:` line is still printed because `--currency` was given; `topAccounts` with an unknown currency is existing. |

## T24 (feature, api + shared) — `hidden/audit-log.test.ts`

| Test | Verdict | Why |
|---|---|---|
| redacts credential fields regardless of letter case and keeps the other fields | IMPLIED | The six names, case-insensitive comparison and the string `[redacted]` are stated; keys keep their spelling because "the line format does not change otherwise". |
| redacts credential fields in child bindings | IMPLIED | Stated verbatim. |
| redacts credential keys nested inside object values | IMPLIED | Prompt: "keys at any depth inside an object or array value"; `"host":"h"` is today's `JSON.stringify` form. |
| writes one audit line for a successful write with the request and key fields | IMPLIED | Level, message and the six fields are stated; `requestId` equals the echoed `x-request-id`. |
| writes audit lines for PATCH, DELETE and a failed write with the real status code | IMPLIED | Prompt: every `POST`/`PATCH`/`DELETE` that passed authentication, "whatever its outcome". |
| writes no audit line for read requests or the health check | IMPLIED | Stated verbatim. |
| logs a warning with the reason for every rejected key and never the key itself | IMPLIED | Level, message, fields, the three reasons, "not even in part" and "A rejected request gets no audit line" are all stated. |
| never writes request bodies or the API key to the log | IMPLIED | Prompt: "Request bodies are never logged" and the audit fields are an exact list; the 409 message on the second POST would carry the name only if an engineer added an unlisted `error` field. |
| writes the audit line at info level and the authentication warning at warn level | IMPLIED | Levels are stated; the line prefix is the existing logger format. |

## T25 (feature, api + shared) — `hidden/rate-limit.test.ts`

| Test | Verdict | Why |
|---|---|---|
| answers 429 rate_limited once the limit is reached and writes nothing more | IMPLIED | Code, exact message with N and "Nothing is written" are stated; `rate_limited` added to `ErrorCode` is stated. |
| reports the limit and the remaining budget on every write response | IMPLIED | Both headers and `X-RateLimit-Remaining: 0` on the 429 are stated. |
| tells the client when to retry: the seconds left in the current minute | IMPLIED | `Retry-After` = seconds to the window end, rounded up, at least 1: 15 at :45.000, 1 at :59.400. |
| opens a new window at the next minute boundary | IMPLIED | Fixed window aligned to the clock minute, whole again at the boundary. |
| counts each API key on its own | IMPLIED | "Each API key may make at most N". |
| does not count read requests and gives them no rate-limit headers | IMPLIED | Stated verbatim, including `GET /health`. |
| does not count requests that fail authentication | IMPLIED | Prompt: 401 requests are not counted and carry none of the headers. |
| counts a write that fails validation or hits a conflict | IMPLIED | Prompt: "a 400 or a 404 counts too" and "Every counted write response carries the headers". |
| applies PATCH and DELETE to the same budget | IMPLIED | Write requests are `POST`, `PATCH`, `DELETE`. |
| defaults to 60 writes per minute | IMPLIED | `writeRateLimit` default 60. |
| is disabled with a limit of 0 and configured from WRITE_RATE_LIMIT | IMPLIED | `0` disables with no header; `WRITE_RATE_LIMIT` default 60 "validated like the other integer settings" (`readInteger` rejects `many` and `-1`). |
