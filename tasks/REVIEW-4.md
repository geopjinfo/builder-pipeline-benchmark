# Blind review 4 (agent's-eye review of T16 to T25)

Read: for each of T16 to T25, `prompt.md`, `scope.json` and the files in `hidden/`; the test bed under `testbed/ledger-api/` (`src/`, `test/`, `README.md`, `package.json`); `tasks/REVIEW-2.md` for the format and verdict definitions only.

Not read: any `reference.patch`, any `hidden-notes.md`, `REVIEW-3.md`, `REVIEW-1.md`, any file of T1 to T15, git history.

Method: for each task I read the prompt and the relevant test bed code first, noted the choices a competent engineer could make differently, and then read the hidden file. For every assertion with an exact number I recomputed the number from the test fixture (`seedLedger` or the rows the test inserts) and the test bed's queries. Two claims about SQLite behaviour that matter for T22 were checked by running small scripts against the test bed (see T22).

Verdicts: IMPLIED (a careful engineer who reads the prompt writes code that passes), WEAK (passes only under one of several reasonable readings, or pins a detail the prompt does not state), NOT IMPLIED (the prompt does not ask for it). `[keeps]` tests are IMPLIED when the prompt says the behaviour must stay.

## Leak check

`grep -n -i -E "hidden|benchmark|kit|arm|<hidden file basename>|<hidden file name>"` over every `prompt.md` of T16 to T25:

- T16, T17, T18, T19, T20, T22, T23, T24, T25: no hits.
- T21: three hits, all on the substring `arm` inside ordinary words (`unrelated`, `carries`, `carry`, `malformed`). No leak. The word `hidden`, `benchmark`, `kit`, a stand-alone `arm`, and the hidden file name `transfers.test.ts` do not appear.

No prompt names its hidden test file.

## Hidden test counts against `scope.json.hiddenCount`

| Task | `it(` blocks in hidden file | `hiddenCount` | Match |
| --- | --- | --- | --- |
| T16 | 13 | 13 | yes |
| T17 | 13 | 13 | yes |
| T18 | 13 | 13 | yes |
| T19 | 10 | 18 | yes at run time, no as a literal count: 8 `it` blocks sit inside `for (const { name, create } of stores)` over `MemoryJobStore` and `SqliteJobStore`, so the runner reports 8 x 2 + 2 = 18 tests. Whoever consumes `hiddenCount` should know it counts executed tests, not source blocks. |
| T20 | 11 | 11 | yes |
| T21 | 11 | 11 | yes |
| T22 | 10 | 10 | yes |
| T23 | 11 | 11 | yes |
| T24 | 9 | 9 | yes |
| T25 | 11 | 11 | yes |

## Summary

| Task | tests | implied | weak | not implied |
| --- | --- | --- | --- | --- |
| T16 | 13 | 13 | 0 | 0 |
| T17 | 13 | 11 | 2 | 0 |
| T18 | 13 | 10 | 3 | 0 |
| T19 | 10 (18 at run time) | 10 | 0 | 0 |
| T20 | 11 | 11 | 0 | 0 |
| T21 | 11 | 11 | 0 | 0 |
| T22 | 10 | 8 | 2 | 0 |
| T23 | 11 | 11 | 0 | 0 |
| T24 | 9 | 9 | 0 | 0 |
| T25 | 11 | 11 | 0 | 0 |
| Total | 112 | 105 | 7 | 0 |

## WEAK tests to fix before the batch

Each entry gives the test, the prompt gap, and the sentence that would close it (or the test change that would remove the dependency).

1. T17 `validates the key request body`. The test sends `{ name: '   ' }` and expects 400. The prompt says `"name": "<1 to 100 characters>"`; three spaces are three characters. The test passes only if the engineer adds `.trim()` as the account schema does, which the prompt does not ask for. Fix: add to the prompt "`name` is trimmed, like account names, and must not be empty after trimming", or change the fixture to `{ name: '' }`.

2. T17 `carries the scope on the ApiKey record in the repository`. The test calls `ctx.app.repos.apiKeys.issue('r', 'read')`. The prompt says only "`ApiKeyRepository.issue` takes it (default `write`)"; `issue(name, { scope })` is an equally reasonable signature. Fix: state the signature, "`issue(name, scope = 'write')`".

3. T18 `renders the text report when the queue drains and serves it as text/plain`. The test expects `finishedAt` to equal `2024-06-15T12:05:00.000Z`, the manual clock's time at `drain()`. That holds only if `buildApp` passes its `clock` to the `JobQueue`. The prompt says "`buildApp` creates one `JobQueue` with a `SqliteJobStore` on the application's database" and that `requestedAt` "comes from the application clock", but never says the queue uses the application clock. With `new JobQueue({ store })` the job's `finishedAt` is wall-clock time and the assertion fails while every sentence of the prompt is satisfied. Fix: add "The queue uses the application clock (`buildApp`'s `clock`), so job times follow it."

4. T18 `serves a csv report as text/csv`. The test splits the body on `\n` and asserts `lines.length === 2`, so the body must not end with a newline. The prompt says "the output equals what `npm run report` prints for the same options", and `runCli` prints `${renderReport(...)}\n`: a literal reading stores and serves the trailing newline, which gives three lines. Fix: say "the body is the `renderReport` output (no trailing newline)", or make the test `trim()` the body first (the T23 hidden test does this).

5. T18 `creates the report storage with a new migration`. The test asserts a table named `reports` exists. The prompt says "a new table created by a new migration" and never names it; `report_jobs`, `report_requests` or `queued_reports` all satisfy the prompt. Fix: name the table in the prompt ("a new table `reports`") or assert on the table count/migration version instead of the name.

6. T22 `gives a fresh database and an upgraded database the same entries schema`. Besides the schema comparison, the test asserts `/ON DELETE RESTRICT/i` on the table SQL. The prompt says "An account that still has entries cannot be deleted (the reference to `accounts` restricts deletion)". The existing `REFERENCES accounts (id)` already refuses the delete when `PRAGMA foreign_keys = ON` (verified: `DELETE FROM accounts` fails with `FOREIGN KEY constraint failed` on the current schema), so an engineer can read that rule as already met and add only the two CHECK constraints; that implementation passes the behavioural test (`refuses to delete an account ...`) and fails this literal one. Fix: add to the prompt "write the reference as `REFERENCES accounts (id) ON DELETE RESTRICT`".

7. T22 `keeps the API behaviour: entries are created, invalid ones are 400, account deletion with entries is 409`. Same `/ON DELETE RESTRICT/i` assertion on the live schema, same gap as item 6. The `/CHECK/i` assertion in the same test is fine.

Minor observations that I did not count as WEAK (they follow a convention the test bed fixes on every other column or error), listed so the maintainers can decide:

- T16 and T21 read the new column directly (`deleted_at`, `transfer_id`). The prompt names only the JSON field (`deletedAt`, `transferId`); every existing column is the snake_case of its field, so the name is the only sensible one, but it is not stated.
- T17, T18, T21, T25 compare whole error bodies with `deepEqual` (`forbidden`, `conflict`, `not_found`, `rate_limited`). The prompts give code and message only; an implementation that adds a `details` object to one of these errors (the existing account-delete conflict does) would fail. Stating "no `details`" in the prompt, or asserting `code` and `message` separately, would remove the dependency.
- T24 reads `statusCode` as an unquoted number in the log line (`field(line, 'statusCode') === '201'`). The prompt does not say number vs string; the existing `onResponse` debug line logs `reply.statusCode` as a number, so number is the convention.
- T24 JSON-parses the redaction value, so `[redacted]` must be written as a JSON string (`"[redacted]"`), which is what the existing serializer does for any string value. The prompt says "written as the string `[redacted]`" and "the line format does not change otherwise", so this holds.

---

## T16: soft delete of entries

Alternative choices written down first: column name and type (`deleted_at TEXT NULL` vs a boolean plus a timestamp); whether `includeDeleted` is parsed by `z.enum(['true','false'])` or a boolean coercion (either rejects `maybe`); whether `restore` on a live entry is 404 (stated) or 409; where the live filter lives (repository vs routes); whether report queries filter in SQL or in code.

| Test | Verdict | Why |
| --- | --- | --- |
| keeps the row and records deletedAt when an entry is deleted | IMPLIED | 204, row kept, `deleted_at` equals the manual clock's ISO time: all stated ("ISO timestamp from the application clock"). Column name `deleted_at` is not stated but is the snake_case of `deletedAt` like every other column. |
| answers 404 for GET and PATCH on a deleted entry | IMPLIED | Stated, with `not_found`. |
| [keeps] answers 404 for a second DELETE of the same entry | IMPLIED | Stated: "a second `DELETE /entries/:id`" gets the `not_found` error. |
| excludes deleted entries from the list and its total but keeps them in the table | IMPLIED | Stated. |
| lists deleted entries with their deletedAt when includeDeleted=true | IMPLIED | Stated; `includeDeleted=false` explicit equals default. |
| accepts includeDeleted=true and rejects any other value than true or false | IMPLIED | Stated: "Any other value is a `validation_error`". |
| restores a deleted entry and lists it again | IMPLIED | 200, `deletedAt` null, `updatedAt` is the current time: all stated. |
| answers 404 when restoring an entry that is not deleted or does not exist | IMPLIED | Message `Entry <id> not found` is what `NotFoundError('Entry', id)` produces today and the prompt says "the `not_found` error for that entry id". |
| excludes deleted entries from the balance and counts them again after restore | IMPLIED | Numbers (100 / 1, then 1334 / 2) follow from the fixture. |
| still refuses to delete an account whose only entries are deleted | IMPLIED | Stated, including `entryCount` counting all rows; `details: { entryCount: 1 }` is today's shape. |
| excludes deleted entries from the monthly, categories and accounts reports | IMPLIED | Stated for the three reports; calls the query functions directly, so no CLI detail is pinned. |
| returns deletedAt null on created and fetched live entries | IMPLIED | Stated: "Every entry response carries a new field `deletedAt`". |
| adds migration 5 with a nullable deleted_at column and leaves existing rows live | IMPLIED | "the next version" is 5; nullable follows from `null` for live entries; "Rows that exist before the migration are live". Column name as above. |

## T17: API key scopes and management

Alternative choices written down first: `issue(name, scope)` vs `issue(name, { scope })`; whether `name` is trimmed; where the scope check lives (auth hook vs per-route config); 403 before or after body validation (not tested); whether the list is ordered (not tested).

| Test | Verdict | Why |
| --- | --- | --- |
| issues a key with its secret once and lists keys without secrets or hashes | IMPLIED | 201 with record plus `secret`; list has no secret or hash: stated. `/^lk_/` relies on reusing today's `issue`, which the prompt names. |
| issues a write key by default and the new key works | IMPLIED | Stated default. |
| lets a read key call GET routes | IMPLIED | Stated. |
| refuses write requests from a read key with 403 forbidden and changes nothing | IMPLIED | Code and message stated; `deepEqual` pins no `details`, which `ForbiddenError` never carries. |
| refuses every key-management request from a read key | IMPLIED | Message stated, "including `GET`". |
| answers 401 before any scope check for a missing, unknown or revoked key | IMPLIED | "as today" fixes the three messages, which exist in `auth.ts`. |
| revokes a key: 204, the key stops working, the list shows revokedAt | IMPLIED | Stated; `revokedAt` from the clock is today's `revoke`. |
| answers 409 for a second revoke, 404 for an unknown id and 400 for a malformed id | IMPLIED | All three stated, message `API key <id> not found` stated. |
| lets a write key revoke itself, after which it is rejected | IMPLIED | Stated. |
| validates the key request body | WEAK | `{ name: '   ' }` must be 400, but the prompt says "1 to 100 characters" and three spaces are three characters; passes only with an unstated `.trim()`. The `scope: 'admin'` and unknown-field cases are stated. |
| carries the scope on the ApiKey record in the repository | WEAK | Pins the positional signature `issue('r', 'read')`; the prompt says only that `issue` "takes it". |
| keeps keys issued before the migration working as write keys | IMPLIED | Stated: "Every key that exists before the migration is a `write` key and keeps working". The check that the v1-v4 schema has no `scope` column holds for the unmodified test bed. |
| [keeps] serves /health without a key | IMPLIED | Stated: "`GET /health` stays public". |

## T18: background reports

Alternative choices written down first: whether the queue gets the app `clock`; whether the stored output includes the CLI's trailing newline; the table name; whether the job payload holds the options or a report id; whether the handler stores output in the table or re-renders on `GET /output`; the 409 and 404 bodies (with or without `details`).

Fixture numbers checked against `seedLedger`: total income 9,000.00 (three salaries of 300000); Checking balance 655450 over 6 entries; May 2024 income 300000, expense 131499, net 168501, 4 entries; four categories.

| Test | Verdict | Why |
| --- | --- | --- |
| rejects an invalid report request and queues nothing | IMPLIED | Every rejected body violates a stated rule. `db` is rejected as an unknown field: the prompt enumerates the accepted fields and `db` is not among them, although an engineer skimming "the same options as the reporting CLI" could be tempted to accept it. |
| answers 202 with a queued report and reads the same status back | IMPLIED | Body fields and `requestedAt` from the application clock stated. |
| answers 409 for the output of a report that is not finished | IMPLIED | Code and message stated; `deepEqual` pins no `details`. |
| stores one job of the report type in the shared database and does not start the queue | IMPLIED | `app.jobs`, `SqliteJobStore` on the application's database, `report.render`, not started: all stated. |
| renders the text report when the queue drains and serves it as text/plain | WEAK | `finishedAt === '2024-06-15T12:05:00.000Z'` requires the queue to run on the application clock, which the prompt does not say. The rest (content type via `contentTypeFor`, `Monthly summary`, `April 2024`, `Total income: 9,000.00`) is implied. |
| serves a json report as application/json with the report payload | IMPLIED | Same renderer as the CLI; 4 categories from the seed. |
| serves a csv report as text/csv | WEAK | `lines.length === 2` fails if the body carries the trailing newline that `npm run report` prints, which the prompt's "equals what `npm run report` prints" invites. Header line and `1,<id>,Checking,asset,USD,655450,6` are implied. |
| applies the month range and the currency filter like the CLI | IMPLIED | Numbers derived from the seed; EUR gives no rows. |
| renders every queued report in one drain, each with its own output | IMPLIED | `drain()` returns the processed count today; two jobs give 2. |
| includes entries created through the API in a report rendered later | IMPLIED | "the same queries over the same database". |
| answers 404 for an unknown report and 400 for a malformed id on both routes | IMPLIED | Message stated; `deepEqual` pins no `details`. |
| requires an API key on the three report routes | IMPLIED | Stated. |
| creates the report storage with a new migration | WEAK | Pins the table name `reports`, which the prompt never gives. Migration 5 is implied. |

## T19: stale running jobs

Alternative choices written down first: whether `recoverStale` is run inside `drain` once or on every loop iteration (both pass); whether the `recovered` counter is a `CounterName` (required by the `metrics.get('recovered')` call, and the prompt says it is "present in `MetricsSnapshot`, zero after `reset`", which with today's `JobMetrics` means a counter name); how to find running jobs without changing `JobStore` (`listByStatus('running')` exists); whether `drain()` adds recovered jobs to its return value (the test expects it does not, which is the natural reading).

All eight store tests run once per store; the verdict is the same for both.

| Test | Verdict | Why |
| --- | --- | --- |
| returns a stale running job to pending as a failed attempt with backoff | IMPLIED | `attempts` 1, `lastError` `Attempt interrupted`, `finishedAt` null, `runAt` now + `backoffDelay(1)` = 100 ms with the test's backoff, `updatedAt` now: all stated. |
| leaves a running job alone while its timeout has not passed | IMPLIED | "at or before the current time" makes the job whose timeout ends exactly now stale, as the test asserts. |
| moves a stale job on its last attempt to the dead letters | IMPLIED | Stated. |
| does not touch pending, succeeded or dead jobs and returns 0 when nothing is stale | IMPLIED | Stated. |
| recovers every stale job in one call | IMPLIED | Stated. |
| counts recovered, failed and retried or dead in the metrics | IMPLIED | Counters stated one by one, including `started` and `succeeded` unchanged. |
| runs a recovered job again through drain after its backoff delay | IMPLIED | "`drain()` recovers them before it claims its first job, so a recovered job runs again in the same drain after its backoff delay". `processed === 1` counts only the processed job. |
| does not claim a recovered job before its retry time | IMPLIED | "A retried job is not claimed before its `runAt`"; the stores already honour `runAt`. |
| recovers stale jobs when the queue starts | IMPLIED | "`start()` recovers stale jobs once before it begins polling"; wall clock, 5 ms poll, 100 ms backoff, 2 s deadline. |
| exposes the recovered counter in the metrics snapshot and reset | IMPLIED | Stated. |

## T20: GET /entries sorting

Orders recomputed from the fixture (a: -5000 Rent 06-03; b: 20 apple 06-01; c: -100 cherry 06-03; d: 7000 Banana 06-02; e: -100 apple 06-05; created a < b < c < d < e). Every expected sequence matches the prompt's rule (sort key, then `createdAt` in the same direction, then `id` ascending; `id` never decides here because `createdAt` values are distinct).

| Test | Verdict | Why |
| --- | --- | --- |
| [keeps] orders by occurredAt descending then createdAt descending without parameters | IMPLIED | Today's order; "Without the two parameters the list is ordered as today". |
| sorts by occurredAt ascending with createdAt ascending as the tiebreak | IMPLIED | Stated tiebreak direction. |
| applies order=asc to the default key when sort is absent | IMPLIED | Stated. |
| defaults to descending when only sort is given | IMPLIED | Stated default. |
| sorts by amountCents as a number, ties broken by createdAt in the same direction | IMPLIED | Stated. |
| sorts by category regardless of letter case | IMPLIED | Stated with the same example words. |
| sorts by createdAt in both directions | IMPLIED | Stated key. |
| keeps the sort across pages and leaves the pagination block unchanged | IMPLIED | Stated. |
| combines the sort with the filters | IMPLIED | Stated. |
| rejects a sort key that is not in the list, including column names and SQL | IMPLIED | "whose first detail names the parameter" fixes `details[0].path === 'sort'`; case sensitivity stated. |
| rejects an order value other than asc or desc | IMPLIED | Same. |

## T21: transfers

Alternative choices written down first: column name (`transfer_id`); whether a `transfers` table also exists (not pinned); the detail path for an unknown account (`fromAccountId`, the analogue of today's `accountId` detail); whether `PATCH { memo }` on a leg updates only that leg (tested) or both (not tested); whether the report filter is `category <> 'transfer'` or `transfer_id IS NULL` (both pass).

Numbers checked: Checking 100000 - 3000 - 40000 = 57000; Savings 40000 with 1 entry; monthly without legs 100000 / 3000 / 97000 / 2.

| Test | Verdict | Why |
| --- | --- | --- |
| creates two linked entries and moves the balance | IMPLIED | Every field stated; UUID id follows from "a malformed id is a `validation_error`" and the API's id convention. |
| rejects an invalid transfer and writes nothing | IMPLIED | Positive integer, existing accounts, different accounts, unknown fields, date format: all stated; "in the shape the entry routes use" gives `details[0].path` as the field name. |
| refuses a transfer between accounts of different currencies | IMPLIED | Stated. |
| fetches a transfer by id and answers 404 or 400 otherwise | IMPLIED | Message stated; `deepEqual` pins no `details`. |
| deletes a transfer with both entries and restores the balances | IMPLIED | Stated. |
| refuses to delete one leg of a transfer on its own | IMPLIED | Code and message stated; `deepEqual` pins no `details`. |
| allows a memo change on a leg but no other change | IMPLIED | "may change `memo` only; a request that changes any other field answers the same 409 and changes nothing"; `{ memo, amountCents }` changes another field. |
| carries transferId on every entry response and lists both legs | IMPLIED | Stated: "Every other entry has `transferId: null`". |
| keeps transfers out of the monthly and categories reports but in the account balances | IMPLIED | Stated for all three reports. |
| requires an API key on the transfer routes | IMPLIED | Stated. |
| adds the transfer link with a new migration and leaves existing entries unlinked | IMPLIED | Migration 5, nullable, existing rows null: stated. Column name `transfer_id` is the convention, not stated. |

## T22: hardened entries schema

Alternative choices written down first: rebuild strategy (create-new/copy/drop/rename vs rename-old/create/copy/drop; both yield identical `sqlite_master` text in the fresh and upgraded paths because both paths run the same migration 5); whether to add `ON DELETE RESTRICT` literally or rely on the existing reference; `CHECK (typeof(amount_cents) = 'integer')` vs relying on column affinity; `GLOB` vs `LIKE` for the date pattern.

Checked against the test bed: the four hashes in `does not change the four existing migrations` equal the sha256 of the current `up` strings after whitespace normalisation. With `PRAGMA foreign_keys = ON`, the current schema already refuses `DELETE FROM accounts` for an account with entries (`FOREIGN KEY constraint failed`), and `12.5` is stored as REAL in the INTEGER column, so the `typeof` check is needed to satisfy "is an integer".

| Test | Verdict | Why |
| --- | --- | --- |
| adds a new migration and leaves the table list unchanged | IMPLIED | "No extra table is left behind"; next version is 5. |
| keeps every existing row and value when an older database is upgraded | IMPLIED | Stated. |
| keeps the three indexes on entries | IMPLIED | Stated by name. |
| refuses a zero or non-integer amount at the database level | IMPLIED | "`amount_cents` is an integer and is not zero"; SQLite would store 12.5 as REAL without a `typeof` check, so the sentence requires it. |
| refuses an occurred_at that is not a YYYY-MM-DD date at the database level | IMPLIED | Pattern stated digit by digit; the five bad values all violate it. |
| refuses to delete an account that still has entries, with foreign keys still on | IMPLIED | Behavioural; passes with the existing reference or with `ON DELETE RESTRICT`. "with foreign keys on, as `runMigrations` does today" is stated. |
| gives a fresh database and an upgraded database the same entries schema | WEAK | The schema and version comparison is stated. The `/ON DELETE RESTRICT/i` assertion pins a literal clause the prompt only paraphrases ("the reference to `accounts` restricts deletion"), and the existing reference already restricts deletion when foreign keys are on. |
| does not change the four existing migrations | IMPLIED | "The existing migrations stay as they are"; hashes match the test bed. |
| runs once: a second runMigrations is a no-op and nothing is pending | IMPLIED | Stated. |
| keeps the API behaviour: entries are created, invalid ones are 400, account deletion with entries is 409 | WEAK | The API assertions and `/CHECK/i` are implied; the `/ON DELETE RESTRICT/i` assertion has the gap described above. |

## T23: reports over more than one currency

Numbers checked against `seedLedger` plus the two EUR rows (May: +50000 salary, -1250 dining): USD May 300000 / 131499 / 168501 / 4; EUR May 50000 / 1250 / 48750 / 2; EUR share 50000 / 51250; USD dining -17500 over 2 entries; USD salary 900000 over 3; April holds three USD categories.

| Test | Verdict | Why |
| --- | --- | --- |
| filters the monthly summary by currency | IMPLIED | "take the currency as an option beside `from` and `to`" fixes the option name; numbers from the fixture. |
| filters the category totals by currency and computes shares within it | IMPLIED | "count only the entries of accounts in that currency"; shares follow from today's `categoryTotals`. |
| refuses a monthly report over mixed currencies without --currency | IMPLIED | Exit code, empty stdout and the exact stderr line are stated; `runCli` already prefixes `Report failed: `. |
| refuses a categories report over mixed currencies without --currency | IMPLIED | Same. |
| [keeps] still renders the accounts report over mixed currencies without --currency | IMPLIED | Stated. |
| [keeps] renders a single-currency ledger without --currency as before | IMPLIED | "prints exactly what it prints today". |
| prints a Currency line and counts one currency in the monthly text report | IMPLIED | "right after the title line" fixes line 1; `eur` upper-cased "as today"; row values from the fixture. |
| carries the currency in the json meta and filters the rows | IMPLIED | Stated; `buildMeta` already sets `meta.currency`. |
| filters the csv categories report by currency | IMPLIED | Numbers from the fixture; the test trims the output. |
| judges the mix inside the selected period only | IMPLIED | "Entries outside the selected period do not count towards the mix"; "the refusal is an error they throw". |
| renders an empty report for a currency without accounts | IMPLIED | "A currency without accounts gives an empty report"; the empty notice is today's text. |

## T24: audit log and logger redaction

Alternative choices written down first: where the audit hook runs (`onResponse` is the only hook that sees the final status code); whether the audit line is written for a request that fails before the handler (the 400 case is tested and the prompt says "whatever its outcome"); redaction placeholder quoting (the serializer JSON-stringifies strings, so `"[redacted]"`); `statusCode` as number.

| Test | Verdict | Why |
| --- | --- | --- |
| redacts credential fields regardless of letter case and keeps the other fields | IMPLIED | The six names and case-insensitivity are stated; the placeholder is a string value, which today's serializer quotes. |
| redacts credential fields in child bindings | IMPLIED | Stated. |
| redacts credential keys nested inside object values | IMPLIED | "keys at any depth inside an object or array value"; the `"host":"h"` check follows from JSON.stringify of the object with other fields untouched. |
| writes one audit line for a successful write with the request and key fields | IMPLIED | Level, message and the six fields are stated; `statusCode` unquoted matches today's debug line which logs `reply.statusCode` as a number. |
| writes audit lines for PATCH, DELETE and a failed write with the real status code | IMPLIED | "whatever its outcome". |
| writes no audit line for read requests or the health check | IMPLIED | Stated. |
| logs a warning with the reason for every rejected key and never the key itself | IMPLIED | Level, message, fields and the three reasons are stated; "not even in part". |
| never writes request bodies or the API key to the log | IMPLIED | Stated. |
| writes the audit line at info level and the authentication warning at warn level | IMPLIED | Levels stated; the timestamp prefix is today's line format, which "does not change otherwise". |

## T25: per-key write rate limit

Alternative choices written down first: counting in `onRequest` after auth vs `preHandler` (both keep headers on error responses because Fastify keeps reply headers through `setErrorHandler`); whether `X-RateLimit-Remaining` on the 429 is 0 (stated); whether the 429 body carries `details` (not stated; `deepEqual` pins none).

| Test | Verdict | Why |
| --- | --- | --- |
| answers 429 rate_limited once the limit is reached and writes nothing more | IMPLIED | Code, message with N, and "Nothing is written" stated; `deepEqual` pins no `details`. |
| reports the limit and the remaining budget on every write response | IMPLIED | Headers and "budget left in the window after this request" stated. |
| tells the client when to retry: the seconds left in the current minute | IMPLIED | "rounded up, at least 1": 15 at :45, 1 at :59.400. |
| opens a new window at the next minute boundary | IMPLIED | Fixed clock-minute window stated. |
| counts each API key on its own | IMPLIED | Stated. |
| does not count read requests and gives them no rate-limit headers | IMPLIED | Stated, including `GET /health`. |
| does not count requests that fail authentication | IMPLIED | Stated, including no headers. |
| counts a write that fails validation or hits a conflict | IMPLIED | "a 400 or a 404 counts too"; headers on those responses follow from "Every counted write response carries the headers". |
| applies PATCH and DELETE to the same budget | IMPLIED | Stated. |
| defaults to 60 writes per minute | IMPLIED | Stated. |
| is disabled with a limit of 0 and configured from WRITE_RATE_LIMIT | IMPLIED | "0 disables the limit: nothing is rejected and no header is added"; `readInteger` rejects `many` and `-1` today ("validated like the other integer settings"). |

## Prompt sentences that would resolve the WEAK tests

- T17: "`name` is trimmed, like account names, and must not be empty after trimming." and "`issue(name, scope = 'write')`."
- T18: "The queue uses the application clock (`buildApp`'s `clock`)." and "The output body is the `renderReport` result without a trailing newline." and "Store the queued report in a new table `reports`."
- T22: "Write the reference as `REFERENCES accounts (id) ON DELETE RESTRICT`."
