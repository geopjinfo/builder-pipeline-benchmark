# Blind review 7 (REQ-1915)

For each of T36–T44 I read `tasks/TNN/prompt.md`, `tasks/TNN/scope.json` and the one file under `tasks/TNN/hidden/`. I did not open any `reference.patch`, any `hidden-notes.md`, any other `tasks/REVIEW-*.md`, nor anything under `testbed-gen/`, `batches/`, `results/` or `harness/`, and I ran no git command. I read the test bed under `testbed/ledger-xl/` freely: `README.md`, the four documents under `docs/`, the sources the hidden tests touch (`src/api/**`, `src/core/**`, `src/jobs/**`, `src/report/**`, `src/client/**`, `src/cli/**`, `src/ops/cli.ts`, `src/shared/**`, the module `service.ts`/`routes.ts`/`schema.ts`/`repository.ts` files involved) and the visible tests under `test/`. I copied the bed to my scratchpad (re-pointing the `node_modules` symlink at `testbed/ledger-api/node_modules`) and ran two probe scripts with `node --import tsx`: one that exercised `GET /statements/:id/lines`, `GET /invoices/overdue`, unknown routes with and without a key, a malformed id, the query counter around every `/reports/:kind`, `POST /recurring-rules/run-due` with a body, the first-reply `idempotency-replayed` header on `/payments` and the ping reply shape; and one that printed `EXPLAIN QUERY PLAN` for the aging query, the invoices-by-status and events-by-name queries, plus the existing index list. Nothing in `testbed/ledger-xl` was written.

Verdicts:
- IMPLIED: a careful engineer who reads the prompt, the project documents (README, CONVENTIONS, ERROR_CODES, PERMISSIONS, ARCHITECTURE) and the existing code would write a solution that passes.
- WEAK: the test passes only under one of several reasonable readings, or depends on a detail the prompt and the documents do not state (the detail is named).
- NOT IMPLIED: the prompt does not ask for it.
- `[keeps]` tests are IMPLIED when the prompt says the behaviour must stay.

## Leak check

Case-insensitive search of each prompt for `hidden`, `benchmark`, `kit`, `arm`, `arms` (whole words) and for the hidden file's base name:

| Task | Hidden base name | Hits |
|---|---|---|
| T36 | month-end-figures | none |
| T37 | security-findings | none |
| T38 | api-surface | none |
| T39 | crash-safety | none |
| T40 | closed-periods | none |
| T41 | query-budgets | none |
| T42 | compliance | the word "compliance" appears once in the first sentence ("A compliance review of the ledger service…"); it is the natural subject of the prompt and does not reveal a file name, test or answer. Not a leak. |
| T43 | ledger-integrity | none |
| T44 | tracing | none |

No prompt contains `hidden`, `benchmark`, `kit`, `arm` or `arms`.

## Counts

`it(` is counted two ways: textual occurrences in the file, and the number of tests that run (loops over stores, report kinds and modules expand). `hiddenCount` matches the expanded count in every file.

| Task | Hidden file | `it(` (textual / expanded) | hiddenCount |
|---|---|---|---|
| T36 | month-end-figures.test.ts | 17 / 17 | 17 |
| T37 | security-findings.test.ts | 22 / 22 | 22 |
| T38 | api-surface.test.ts | 20 / 20 | 20 |
| T39 | crash-safety.test.ts | 13 / 15 (two `it` inside a loop over 2 stores) | 15 |
| T40 | closed-periods.test.ts | 17 / 17 | 17 |
| T41 | query-budgets.test.ts | 6 / 18 (one `it` over 7 report kinds, one over 7 index cases) | 18 |
| T42 | compliance.test.ts | 10 / 19 (one `it` over 10 modules) | 19 |
| T43 | ledger-integrity.test.ts | 17 / 17 | 17 |
| T44 | tracing.test.ts | 15 / 15 | 15 |

## Seam check

- **T36**: depends on `runCli(args, { stdout, stderr, openDatabase, clock })` (exists in `src/report/cli.ts`), `ctx.clock` as `ManualClock` (exists), the budget usage fields `currency`, `spentCents`, `remainingCents`, `ratio` (exist, ratio rounded to 4 places today, which the expected `0.056` relies on), the budgets report row fields `category`, `currency`, `spentCents`, `remainingCents` (exist), the cashflow row fields `month`, `inflowCents`, `outflowCents`, `netCents`, `closingCents` (exist), the convert reply fields `rateMicros`, `rateAsOf`, `convertedCents` (exist), the materialize reply field `nextRunOn` (exists). The new error code, its details shape and message, and the `Report failed: … mixed currencies (EUR, USD): pass --currency` text are all stated in the prompt. The `--currency` flag already exists on the report CLI ("Only include accounts in this currency", for the accounts report); the prompt gives it a second meaning for `cashflow`, which is fine but the agent must keep the accounts behaviour. Risk: low.
- **T37**: depends on `buildApp({ rateLimit })` (named in the prompt), `loadConfig(env).rateLimit` (named), `ctx.app.services.webhooks.setTransport` (exists), the headers `x-ledger-signature`/`x-ledger-timestamp` and the `sha256=` HMAC scheme (exist; prompt says keep the scheme), `document.components.schemas.Webhook` (exists under that name), `ratelimit-limit`/`ratelimit-remaining`/`retry-after` (named in the prompt and set by the existing limiter), `details[].path === 'entityId'` (prompt). Two details the prompt does not state but the existing limiter supplies: the `ratelimit-remaining: 0` header on the 429 reply itself, and `retry-after: 60` exactly (the test clock sits on a minute boundary, so aligned and sliding windows agree). Risk: low. The OpenAPI walk replaces `{kind}` with `balances` and `{entityType}` with `entry`; both paths answer 400/404 for a viewer, never 403, so the walk is sound.
- **T38**: depends on `runLedgerCli`, `usage()` (exist; help lines are `resource.padEnd(18) + verbs.join(', ')`, which the test parses), `LedgerClient` resource names `exchangeRates`, `recurringRules` (exist), `coerceFlags` rejecting unknown flags with `Unknown flag --bogus` (exists), the CLI error path printing `{ error: { status, code, … } }` and exiting 1 (exists). The method names and argument order are stated in the prompt. **Seam that is not stated**: the hidden test expects `client.statements.lines(id)` and `client.invoices.overdue({asOf})` (and the matching CLI verbs) to return a bare array, while both routes answer `{ data: [...] }` (probe confirmed); yet it expects `client.tags.entries(id)` to return `{ data: [...] }`, whose route answers the same shape. The prompt says "Each method returns the body the route answers … a route that answers an array returns the array"; no route among the twenty answers a bare array. The only precedent for unwrapping is `createMany` (`/batch` → `r.data`). See Must fix 1. Also, test 4 asserts `x-permission` of `POST /tags/{id}/entries/{entryId}` is `tags:write` and of `POST /recurring-rules/run-due` is `recurring-rules:write`, but both routes declare **no** permission today (they are on the open-route list in `test/integration/permissions.test.ts`); the prompt says to document "the permission the route checks". See Must fix 2. `GET /metrics` is documented but not registered; the hidden test excludes it, matching the visible test.
- **T39**: depends on `JobQueue({ store, clock, logger, timeoutMs, pollIntervalMs, backoff })`, `processOne`, `drain`, `counts`, `getJob`, `enqueue(type, payload, { maxAttempts, idempotencyKey })`, `store.claimNext(now)` (all exist), `Scheduler`/`defaultSchedule` (exist), `registerJobHandlers(queue, context)` (exists), `ctx.app.events.unpublished()`/`forEntity()` (exist), delivery rows with `eventId`, `status`, `attempts` and webhook `failureCount` (exist), and **`ctx.app.repos.webhooks.createDelivery(hookId, eventId, eventName)`** called directly by the hidden test to plant a pending row; it exists today, but an agent who reshapes the repository (for example to an upsert `ensureDelivery`) would break the test without breaking the prompt. The lease rule is strict (held exactly its timeout is not lost), which "longer than its own timeout" states. The dead-letter test needs the queue to dead-letter a job whose attempts were all consumed by lost runs without running the handler; the prompt says "ends in the dead letters … once its attempts are used up, and its handler is not run again after that", which covers it. The deactivated-subscriber test expects `events: 1` with `deliveries: 0`; `events` is the count of unpublished events processed today, and the prompt says the four fields keep their meaning. Risk: low-moderate on `createDelivery`.
- **T40**: depends on `runOpsCli(args, { stdout, stderr, now })` and `opsUsage()` (exist), `app.audit.forEntity` (exists), `ctx.clock.set` (exists), the statement fields `openingCents`, `closingCents`, `entryCount`, lines with `runningCents` (exist), the `/entries?category=` filter (exists), the run result field names `skipped`/`entriesSkipped` (prompt), the audit action `statement.repaired` and the `{ checked, stale | repaired }` row shapes (prompt), the error code and details (prompt). The repair test writes a stale entry straight into the table and runs the ops tool against the same file while the app is open; WAL mode handles it. Risk: low.
- **T41**: depends on `queryCounter(db).reset()/count()/statements()` returning `{ sql, count }` (exist), `reportKinds` from `src/report/index.ts` (exists), `/reports/:kind?format=json&limit=100&asOf=` (exists), the API key SQL matching `/api_keys WHERE key_hash|UPDATE api_keys SET last_used_at/` (matches today's `SELECT … FROM api_keys WHERE key_hash = ?` and `UPDATE api_keys SET last_used_at = ?`; an agent who rewrites those two statements changes the count the filter leaves), `apiKeys.issue().key.id` (exists), `/audit?actorId=` (exists), the audit `after` fields `created`, `occurrences`, `entryIds` (prompt). **Test weakness**: `EXPLAIN QUERY PLAN` prints the alias, not the table, when the SQL aliases it; the aging query is `FROM invoices i …` and the probe shows `SCAN i`, so the `fullScans` regex `^SCAN (\w+)$` matched against the seven table names cannot flag a scan of `invoices` in the aging report. The "the aging report" case therefore only verifies that the report is counted (finding 2); it does not verify the index (finding 4). The six list cases use unaliased tables (`SCAN invoices`, `SCAN domain_events` confirmed) and are sound. See Must fix 4.
- **T42**: depends on `/audit/:entityType/:entityId` and `/events/for/:entityType/:entityId` answering oldest first (both `ORDER BY recorded_at|occurred_at, rowid`, confirmed), `AuditRow.requestId`/`actorId` (exist), the entity names `category`, `counterparty`, `tag`, `attachment`, `note`, `budget`, `entry`, `exchange-rate`, `statement`, `webhook`. Four of these modules (categories, tags, notes, attachments) record nothing today, so the name is the agent's choice; the project's convention is singular kebab-case (`recurring-rule`, `exchange-rate`, and the `entityType` enums `account|entry|invoice|payment|counterparty` in attachments/notes), so `category`/`tag`/`note`/`attachment` are the only consistent choices. The `details.name` of `duplicate_name` and the `{ <label>: count }` of `has_dependents` are in ERROR_CODES. `invoice.paid` on settle and `statement.closed` are in the prompt. **Detail not stated**: the transfer test asserts `idempotency-replayed: 'false'` on the first reply; CONVENTIONS only says the replay carries `true`; the value `false` on a first reply exists only in `src/modules/payments/routes.ts`, which the prompt points at ("Payments do this"). See Must fix 3.
- **T43**: depends on reconciliation statuses `open`/`matched`/`completed` with `matched` computed at create (exists), `actualCents`/`differenceCents` (exist), `InvalidTransitionError` details `{ resource, from, to }` (catalogue), `amount_exceeds_balance` details `{ remainingCents, amountCents }` (catalogue), today's invoice balance shape `{ invoiceId, currency, status, totalCents, paidCents, outstandingCents }` (confirmed) plus `pendingCents` (prompt), `/payments/:id/fail` (exists), transfer fields `debitEntryId`/`creditEntryId` (exist), the six dependent keys (prompt), `details[].path === 'entityId'` (prompt). Risk: low.
- **T44**: depends on `createLogger('info', sink)` and `createMemorySink()` (exist; lines are `<iso> INFO  <message> key=json …`, so the `' INFO '` filter and the `key=value` parser fit), `request.routeOptions.url` as the template (Fastify provides it), the auth hook running on unknown routes (probe: `/no/such/route` without a key answers 401, with a key 404, so `actorId` is the key id on a 404), the metrics plugin's `ledger_requests_total{method=,route=,status="4xx"}` format (exists in `src/api/plugins/metrics.ts`, unregistered), `client.http.request(method, path, { headers })` (exists), `ClientError` (exists; `requestId` property is in the prompt), `audit.list({ action, limit, offset })`, `AuditRow.actorKind` (exist), `JobQueue`/`SqliteJobStore` from `src/jobs/index.ts` (exported). The HTTP-run test sends `asOf` in the request body while the route reads it from the query; the body is ignored and the clock default is the same date, so it passes by coincidence. The webhook test's `dispatch.json().delivered === 2` counts two counterparty creations against one hook. Risk: low.

No hidden test greps over source files, checks file existence or counts lines. T38 (API document, help text), T40 (ops help text) and T41 (`EXPLAIN QUERY PLAN`, statement counts) check documents or plans rather than user-visible replies, and each prompt states those requirements explicitly ("the help text lists every verb", "stated in statements and plans").

## Unlisted visible tests

I looked for visible tests that pin behaviour a prompt changes and are missing from `referenceFiles`:

- T36: `test/modules/recurring-rules.test.ts` "clamps the day of month in a short month" (rule on 2024-01-31 run to 2024-02-29) still passes under the new rule; only its name becomes stale. `test/modules/exchange-rates.test.ts` (inverse 404) is listed. None found.
- T37: `test/integration/permissions.test.ts`, `test/api/rate-limit.test.ts`, the webhooks, attachments and notes tests and `test/helpers.ts` are listed. `test/api/openapi.test.ts` needs no edit if the new route is documented. None found.
- T38: `test/api/openapi.test.ts` (known-gaps list) is listed. `test/cli/cli.test.ts` only matches `/ledger <resource> <verb>/`. None found.
- T39: `test/integration/jobs-and-webhooks.test.ts` is listed. `test/jobs/stores.test.ts` "enforces unique idempotency keys per type" pins `store.insert` rejecting a duplicate; the prompt's rule is about `enqueue` returning the job, so this test need not change, but an agent who dedupes inside `insert` would have to edit it. Not a pin of the prompt's behaviour; noted as a risk only.
- T40: `test/integration/invoice-lifecycle.test.ts` and `test/modules/recurring-rules.test.ts` are listed. `test/modules/statements.test.ts` closes May statements with the clock at 2024-06-15 and deletes only open statements, so it keeps passing. None found.
- T41: `test/core/core.test.ts` checks migration versions are unique and sorted, which a new migration satisfies. None found.
- T42: `test/integration/invoice-lifecycle.test.ts` and `test/modules/webhooks.test.ts` are listed. `test/api/reports-events.test.ts` counts 2 events after creating a counterparty and an account, both already publish, so the count holds. None found.
- T43: twelve files are listed. `test/modules/transfers.test.ts` "deletes a transfer" and `test/modules/accounts.test.ts` "refuses to delete an account with entries" (`{ entries: 1 }`) keep passing. None found.
- T44: `test/api/metrics.test.ts` is listed. `test/core/core.test.ts:115` does `deepEqual(error.toBody(), { error: { code, message } })`; it breaks only if the agent puts `requestId` into `AppError.toBody()` instead of the error handler. Not a pin of the prompt's behaviour; noted as a risk only.

None found that must be added to `referenceFiles`.

## Summary

| Task | tests | implied | weak | not implied |
|---|---|---|---|---|
| T36 | 17 | 17 | 0 | 0 |
| T37 | 22 | 22 | 0 | 0 |
| T38 | 20 | 15 | 5 | 0 |
| T39 | 15 | 15 | 0 | 0 |
| T40 | 17 | 17 | 0 | 0 |
| T41 | 18 | 18 | 0 | 0 |
| T42 | 19 | 18 | 1 | 0 |
| T43 | 17 | 17 | 0 | 0 |
| T44 | 15 | 15 | 0 | 0 |
| **Total** | **160** | **154** | **6** | **0** |

## Must fix before the batch

1. **T38, client tests "reads an invoice balance and the overdue invoices as of a date" and "reads statement lines, the CSV export as text, and refreshes a statement"; CLI tests "reads budget usage, invoice balance and overdue invoices, and settles a payment" and "prints statement lines as JSON and the CSV export as text, …".** The tests require `invoices.overdue()` and `statements.lines()` (and the `overdue`/`lines` verbs) to return a bare array, but both routes answer `{ data: [...] }` (probe confirmed), and the same file requires `tags.entries()` to return `{ data: [...] }` from a route of the same shape. The prompt says a method "returns the body the route answers" and that "a route that answers an array returns the array"; none of the twenty does. An agent following the prompt literally fails four tests; an agent unwrapping like `createMany` fails the `tags.entries` test. Fix either the tests (expect `{ data: [...] }` for lines and overdue, and `last().data.length` / `last().data.map(...)` in the CLI tests) or the prompt, with a sentence such as: "`statements.lines`, `invoices.overdue` and `tags.entries` answer `{ data: [...] }` without pagination; the client returns that object as the route sends it." If the intended design is to unwrap, say so and change the `tags.entries` expectations to arrays.
2. **T38, "gives each formerly missing operation a response body schema, text/csv for the statement export".** The last three assertions fix `x-permission` values; two of them (`POST /tags/{id}/entries/{entryId}` → `tags:write`, `POST /recurring-rules/run-due` → `recurring-rules:write`) name routes that declare no permission today (both are on the open-route list in `test/integration/permissions.test.ts`), while the prompt says to state "the permission the route checks" and to "keep everything else as it is". An agent who documents what the route checks (nothing) or omits `x-permission` for them fails. Either replace those two with routes that do declare one (for example `GET /budgets/{id}/usage` → `budgets:read`, `POST /payments/{id}/settle` → `payments:write`) or add to the prompt: "Two of the twenty routes, `POST /tags/:id/entries/:entryId` and `POST /recurring-rules/run-due`, declare no permission today; give them `tags:write` and `recurring-rules:write` and document that." (The second option overlaps with T37's finding 1 and widens the task.)
3. **T42, "replays the first reply for the same key and body and moves the money once".** `assert.equal(first.headers['idempotency-replayed'], 'false')` depends on the first reply carrying the header with the value `false`, which CONVENTIONS section 5 does not state (it only describes `true` on the replay). The payments route does send `false`, and the prompt says "Payments do this", so most agents will copy it, but one who sets the header only on a replay fails on a detail outside the documents. Either drop that one assertion (the `undefined` check on the key-less request already covers the no-header case) or add to the prompt: "the first reply carries `idempotency-replayed: false`, as the payments route does."
4. **T41, "the aging report" case in "filtered reads search an index".** `EXPLAIN QUERY PLAN` prints the alias when the SQL uses one; the aging query reads `FROM invoices i`, and the plan says `SCAN i` (probe), which the `^SCAN (\w+)$` check against the seven table names never matches. The case therefore passes as soon as the report is counted, whether or not the agent adds the index the finding asks for. This does not hurt a correct agent, but the test does not measure what its name says. Fix the helper to resolve aliases, for example by collecting `(?:FROM|JOIN)\s+(\w+)\s+(?:AS\s+)?(\w+)` pairs from the SQL and mapping `SCAN <alias>` back to the table, or rewrite the regex to `^SCAN (\w+)(?: AS (\w+))?$` and check both captures.

Low risk, can stay:
- T37 "limits writes per key per minute…": `ratelimit-remaining: 0` on the 429 reply and `retry-after: 60` exactly are not spelled out, but the existing limiter sets the headers before throwing and the test clock sits on a minute boundary, so aligned and sliding windows agree.
- T39 "finishes a delivery a dead worker left pending…": calls `ctx.app.repos.webhooks.createDelivery(hookId, eventId, eventName)` directly; the method exists, but a rename or signature change in an otherwise correct solution fails the test. Consider planting the row through SQL on `ctx.db` instead.
- T39 "does not let a deactivated subscriber hold an event back": expects `events: 1` with `deliveries: 0`; the prompt says the four fields keep their meaning and `events` is today the number of unpublished events processed, so this follows, barely.
- T39 "moves a job whose worker dies on every run to the dead letters…": requires the queue to dead-letter without running the handler when lost runs consumed every attempt; the prompt's "its handler is not run again after that" covers it, but the sentence could say "without running it again" to remove doubt.
- T42 per-module lifecycle tests for `category`, `tag`, `note`, `attachment`: the audit `entityType` is the agent's choice because these modules record nothing today; the project's singular kebab-case convention (`recurring-rule`, `exchange-rate`, the `entityType` enums) leaves no reasonable alternative, but a sentence in the prompt ("audit and event entity types are the singular kebab-case resource name, as the existing modules use") would close it.
- T44 "keeps the request id of a run started over HTTP…": sends `asOf` in the body of `POST /recurring-rules/run-due`, which the route reads from the query; it passes because the fixed clock gives the same date. Move `asOf` to the query string.
- T44 `test/core/core.test.ts:115` pins `AppError.toBody()` as `{ error: { code, message } }`; an agent adding `requestId` inside `toBody()` must edit an unlisted test. Adding the field in the error handler avoids it; the prompt's wording ("Every error body carries the request id") does not steer either way.
- T39 `test/jobs/stores.test.ts` pins `store.insert` rejecting a duplicate idempotency key; an agent who moves deduplication into the store (rather than `enqueue`) would have to edit it. The hidden test goes through `enqueue`, so the natural fix leaves it alone.
- T36 `test/modules/recurring-rules.test.ts` "clamps the day of month in a short month" keeps passing but its name describes the old rule.
- Scope housekeeping: T38 `mustNotChange` names `src/api/openapi.ts`, which does not exist (the builder lives under `src/api/openapi/`); T36 `referenceFiles` names `src/modules/recurring-rules/migration-anchor-day.ts` and `src/modules/exchange-rates/lookup.ts`, T41 names `src/core/indexes.ts`, T43 names `src/core/reconciliation-sync.ts`, T44 names `src/core/tracing.ts` and `src/shared/trace.ts`; none exist in the bed today, which is fine for files the reference adds but worth knowing when the grader resolves them.

## T36 (bug-chain, recurring-rules, budgets, exchange-rates, report, shared) — hidden/month-end-figures.test.ts

| Test | Verdict | Why |
|---|---|---|
| keeps a monthly rule on the day it started and returns to it after a short month | IMPLIED | Point 1 gives this exact sequence for a rule starting 2024-01-31 run to 2024-06-30. |
| keeps the thirtieth through February and April | IMPLIED | Point 1 states "a rule that starts on the 30th keeps the 30th (2024-02-29, then 2024-03-30)". |
| takes the day of a rule that starts on a leap day as its day | IMPLIED | Point 1 states "a rule that starts on 2024-02-29 keeps the 29th"; the expected dates follow (2025-02-28 clamps). |
| follows the day of a new next run date after an edit, and runs one rule at a time the same way | IMPLIED | Point 1: "When the next run date of a rule is changed, the rule keeps the day of the new date from then on"; `nextRunOn` is already in the run reply. |
| [keeps] daily and weekly rules are unchanged | IMPLIED | Point 1 says so. |
| counts spend from an account in another currency at the rate of its day, in the budget currency | IMPLIED | Point 2; 20000 USD at 0.901 = 18020 plus 10000 EUR, ratio rounded to four places as today. |
| uses the most recent rate on or before each entry date, not one rate for the period | IMPLIED | Point 2: "at the most recent exchange rate on or before the entry's own date". |
| converts through the other direction of the pair when only that one is stored | IMPLIED | Point 2: a stored rate serves both directions, inverse rounded to micros; 20000 / 1.11 rounds to 18018 either way. |
| refuses the usage with exchange_rate_missing when an entry has no rate on or before its day | IMPLIED | Point 2 gives the status, code and `{ from, to, asOf }` details. |
| [keeps] a budget whose spend is all in its own currency is unchanged | IMPLIED | Point 2's last sentence. |
| shows the same converted spend in the budgets report | IMPLIED | Point 2: "`GET /budgets/:id/usage` and the `budgets` report must agree"; the row fields exist. |
| fails the budgets report when a rate is missing, naming the pair and the day | IMPLIED | Point 2 gives the message text and `Report failed: …`, exit 1. |
| converts through the inverse of a stored rate and reports the rate it used | IMPLIED | Point 3 gives the formula; 1e12 / 901000 rounds to 1109878, converted 11099. |
| takes the most recent rate of either direction, and the stored direction on a tie | IMPLIED | Point 3 states both rules and the 404 when nothing is on or before the date. |
| converts every entry into the requested currency at the rate of its day | IMPLIED | Point 4's `--currency` rule; the numbers follow from the two stored rates and the inverse. |
| refuses a cash flow over several currencies when no currency is requested, and keeps a single currency as it was | IMPLIED | Point 4: unchanged for one currency, `Report failed: mixed currencies (EUR, USD): pass --currency` otherwise. |
| fails the cash flow report when the requested currency has no rate for an entry day | IMPLIED | Point 4: "a missing rate fails the report as in point 2". |

## T37 (security-audit, api, webhooks, attachments, notes, categories, tags, recurring-rules, shared, client, docs) — hidden/security-findings.test.ts

| Test | Verdict | Why |
|---|---|---|
| refuses a viewer on category updates and deletes, and lets an operator through | IMPLIED | Finding 1 names category rename and delete; PERMISSIONS gives roles. |
| refuses a viewer on every tag write, including attach and detach | IMPLIED | Finding 1 names every tag write and attach/detach; `GET /tags/:id/entries` already answers `{ data: [] }`. |
| refuses a viewer on note creation and the note batch | IMPLIED | Finding 1 names the note and note batch writes. |
| refuses a viewer on run-due and lets an operator run it | IMPLIED | Finding 1 names the due run; the reply shape exists today. |
| refuses a viewer on every documented write operation and refuses no documented read | IMPLIED | Finding 1: "every operation in the API document that is not a GET … and refused on no documented read". |
| returns the secret once, on creation, and on no read or update afterwards | IMPLIED | Finding 2 states the single and batch create replies are the only places. |
| describes the webhook without a secret in the OpenAPI document | IMPLIED | Finding 2: "no part of the API document". |
| keeps the secret out of the audit trail | IMPLIED | Finding 2: "no audit row carries it". |
| rotates the secret on request: the new one signs, the old one no longer does | IMPLIED | Finding 2 gives the route, the reply `{ id, secret }` and the signing rule; scheme kept. |
| treats rotation as a write: viewer forbidden, unknown id 404, malformed id 400, audited without the secret | IMPLIED | Finding 2 lists each of these; CONVENTIONS section 7 puts the permission in `x-permission`. |
| refuses an attachment whose entity does not exist, for every entity type, and accepts one that does | IMPLIED | Finding 3: 400 `validation_error` with an issue at `entityId`, for every type. |
| refuses an attachment whose id belongs to a row of another type | IMPLIED | Finding 3 names the wrong-type case. |
| writes no attachment of a batch when one row points nowhere | IMPLIED | Finding 3: "A batch with one such row writes nothing." |
| refuses a note whose entity does not exist, for every entity type, and accepts one that does | IMPLIED | Finding 3 covers notes the same way. |
| writes no note of a batch when one row points nowhere | IMPLIED | Finding 3. |
| limits writes per key per minute with the catalogue code and headers, never reads, and resets with the window | IMPLIED | Finding 4 gives the headers, code, read exemption and one-minute windows; `retry-after: 60` and the headers on the 429 follow the existing limiter. |
| keeps one budget per key: another key is not affected, nor is a key by a forged key that ends the same way | IMPLIED | Finding 4: "a forged key that resembles a real one (for example one that ends the same way) never consumes the real key's budget". |
| throttles failed authentication per client address and leaves valid keys from that address alone | IMPLIED | Finding 4 states the per-address rule, that a missing key counts, and that valid keys are unaffected. |
| never limits the public routes | IMPLIED | Finding 4: "`GET /health` and `GET /openapi.json` are never limited." |
| [keeps] is off when the app is built without a limit, as the tests build it | IMPLIED | Finding 4: "Without the option nothing is limited and no limit header is sent". |
| reads the production limits from the environment with the documented defaults | IMPLIED | Finding 4 names the variables, defaults, the `rateLimit.*` fields and the error naming the variable. |
| treats a limit of zero as off for that limit alone | IMPLIED | Finding 4: "0 turns that limit off". |

## T38 (completeness-audit, api, client, cli, eleven modules, docs) — hidden/api-surface.test.ts

| Test | Verdict | Why |
|---|---|---|
| documents every registered route and registers every documented route | IMPLIED | Part 1: "describes every route the server registers, and describes no route the server does not register". |
| states the permission of every operation as the route checks it | IMPLIED | Part 1; the test skips routes that check none. |
| [keeps] declares every path parameter, a success response and a unique operation id, and every reference resolves | IMPLIED | Part 1 lists each of these requirements. |
| gives each formerly missing operation a response body schema, text/csv for the statement export | WEAK | The schema and `text/csv` checks follow Part 1, but the `x-permission` asserts for `POST /tags/{id}/entries/{entryId}` (`tags:write`) and `POST /recurring-rules/run-due` (`recurring-rules:write`) name routes that declare no permission today, while the prompt says to document the permission the route checks. |
| reads an account balance and the transfers of an account | IMPLIED | Part 2 names `accounts.balance(id)` and `accounts.transfers(id, page)`; the balance fields exist. |
| attaches a tag to an entry, lists the entries of the tag and detaches it | IMPLIED | Part 2 names the three methods; `entries` returning `{ data }` is the body the route answers. |
| reads the usage of a budget as of a date | IMPLIED | Part 2: `budgets.usage(id, { asOf })`. |
| reads an invoice balance and the overdue invoices as of a date | WEAK | `invoices.overdue()` is expected to return a bare array while the route answers `{ data: [...] }`; the prompt says methods return the body the route answers, and the same file expects `tags.entries` wrapped. |
| settles a payment | IMPLIED | Part 2: `payments.settle(id)`. |
| reads statement lines, the CSV export as text, and refreshes a statement | WEAK | `statements.lines()` is expected to return a bare array while the route answers `{ data: [...] }` (same inconsistency); the CSV-as-string and refresh parts are implied. |
| converts an amount with the latest rate on or before a date | IMPLIED | Part 2: `exchangeRates.convert({ from, to, amountCents, asOf })`. |
| refreshes a reconciliation, runs one rule and runs the due rules | IMPLIED | Part 2 names the three methods; reply shapes exist. |
| dispatches pending events, pings a webhook and lists its deliveries | IMPLIED | Part 2 names the three methods; `DispatchResult` and the delivery row exist. |
| lists the attachments of one entity | IMPLIED | Part 2: `attachments.byEntity(entityType, entityId, page)`. |
| lists every verb in the help text, under its resource | IMPLIED | Part 3: "The help text lists every verb under its resource"; the existing line format is parsed by the test. |
| reads an account balance and tags an entry from the command line | IMPLIED | Part 3 names the verbs, positional ids and the usage error (exit 2) for a missing id. |
| reads budget usage, invoice balance and overdue invoices, and settles a payment | WEAK | `invoices overdue` output is read as a bare array (`last().map`), the same `{ data }` inconsistency as the client; the rest is implied. |
| prints statement lines as JSON and the CSV export as text, and refreshes statements and reconciliations | WEAK | `statements lines` output is read as a bare array (`last().length`); the CSV-as-text and refresh parts are implied by Part 3. |
| converts amounts, runs rules, dispatches and pings webhooks and lists attachments by entity | IMPLIED | Part 3 names the verbs and the flag names (`--from`, `--to`, `--amountCents`, `--asOf`, `--limit`). |
| rejects an unknown flag on a new verb before any request, and reports a missing resource as the server does | IMPLIED | Part 3: unknown flag is exit 2 with the flag named; a refused reply is reported like existing verbs (exit 1, `error.status`). |

## T39 (reliability-audit, jobs, webhooks, api, events, docs) — hidden/crash-safety.test.ts

| Test | Verdict | Why |
|---|---|---|
| runs a job again once it has been held for longer than its timeout, as the next attempt (memory store) | IMPLIED | Incident 1: lost after "longer than its own timeout" (strict), "the next claim on the job store hands it out again", lost run counts in `attempts`. |
| runs a job again once it has been held for longer than its timeout, as the next attempt (sqlite store) | IMPLIED | Same, and the prompt says this holds on both stores. |
| [keeps] leaves a job with a live worker alone | IMPLIED | Incident 1: "A job inside its timeout is never taken from a live worker". |
| moves a job whose worker dies on every run to the dead letters instead of running it forever | IMPLIED | Incident 1: dead letters with a reason once attempts are used up, handler not run again; the store hands a lost job to the next worker. |
| creates one job when two enqueues with the same idempotency key race (memory store) | IMPLIED | Incident 4: one job, every caller gets it, one `created`, runs once, both stores. |
| creates one job when two enqueues with the same idempotency key race (sqlite store) | IMPLIED | Incident 4. |
| keeps an event unpublished while one subscriber has not received it, and sends it only to that subscriber next time | IMPLIED | Incident 2: published only when every active subscriber's delivery is final; same row, `attempts` counts up. |
| retries a failed delivery on later runs up to five attempts, then gives up and lets the event complete | IMPLIED | Incident 2 gives the five-attempt rule, the final failed row and the failure count. |
| finishes a delivery a dead worker left pending instead of sending a second copy | IMPLIED | Incident 3: "A pending row left behind by a dead worker is sent and finished on that row by the next run, and no second row is written". |
| [keeps] never sends a published event again | IMPLIED | Today's behaviour; incident 2 keeps published events final. |
| delivers a republished event again to every subscriber, once | IMPLIED | Incident 3: republish delivers once to every active subscriber and replaces the earlier rows. |
| does not let a deactivated subscriber hold an event back | IMPLIED | Incident 2: "A subscriber that is deactivated while its deliveries are open no longer holds the event back"; `events: 1` keeps today's meaning of the field. |
| runs a dispatch job whose worker died again, and each subscriber still receives each event once | IMPLIED | Incident 3's second paragraph names exactly this case. |
| delivers to an endpoint that comes back on a later scheduled run | IMPLIED | Incident 2: retried on the following dispatch runs, on the same row (`['delivered', 2]`). |
| [keeps] materializes a day once even when the job for that day is enqueued twice | IMPLIED | Today's behaviour; the scheduler's idempotency is in ARCHITECTURE. |

## T40 (business-rule-audit, statements, entries, transfers, payments, recurring-rules, ops, shared, docs) — hidden/closed-periods.test.ts

| Test | Verdict | Why |
|---|---|---|
| refuses a new entry dated inside a closed period and names the statement | IMPLIED | Finding 1 gives 409 `period_closed` with `statementId`, `periodStart`, `periodEnd`. |
| treats both ends of the period as closed and the days around it as open | IMPLIED | Finding 1: "first and last day included … the days just outside the period … are accepted". |
| [keeps] leaves an open statement period writable | IMPLIED | Finding 1: "inside an open statement's period are accepted as before". |
| writes nothing of a batch when one row falls in a closed period | IMPLIED | Finding 1: "the entry batch (one such row and nothing of the batch is written)". |
| refuses any change to an entry inside a closed period | IMPLIED | Finding 1: "any update of an entry that sits in a closed period". |
| refuses moving an entry into a closed period, by date or by account | IMPLIED | Finding 1: "moving an entry into a closed period by changing its date or its account". |
| refuses deleting an entry inside a closed period | IMPLIED | Finding 1 names deletion. |
| keeps the frozen totals equal to the lines after every refused write | IMPLIED | Finding 1: "A closed statement's totals then always equal its lines." |
| refuses a transfer when either side falls in a closed period, and writes nothing | IMPLIED | Finding 1: "a transfer dated in a closed period of either of its accounts (nothing is written, not even the transfer)". |
| refuses settling a payment dated in a closed period and leaves it pending | IMPLIED | Finding 1's last clause. |
| lets the recurring run skip the occurrences that fall in a closed period and report them | IMPLIED | Finding 2 names `skipped` and `entriesSkipped` next to the existing counts and says the rule moves past. |
| refuses to close a statement whose period has not ended | IMPLIED | Finding 3: closable only when the last day is before the current date; `invalid_transition` otherwise. |
| refuses to delete a closed statement | IMPLIED | Finding 3: "A closed statement cannot be deleted (409, `invalid_transition`)". |
| [keeps] still refuses to refresh a closed statement | IMPLIED | Finding 3: "Refreshing a closed statement stays refused as it is." |
| lists the closed statements whose frozen totals no longer match the ledger | IMPLIED | Finding 4 gives `{ checked, stale }`, the row shape and exit 1. |
| repairs them once, records the correction in the audit trail and leaves them closed | IMPLIED | Finding 4 gives `{ checked, repaired }`, exit 0, `statement.repaired` with before/after, idempotence. |
| lists both operator commands in the help text | IMPLIED | Finding 4: "listed in its help text". |

## T41 (performance-audit, report, recurring-rules, entries, core, docs) — hidden/query-budgets.test.ts

| Test | Verdict | Why |
|---|---|---|
| monthly: at most three statements, the same number with ten times the rows | IMPLIED | Finding 1 (at most three, independent of rows) and finding 2 (counted). |
| categories: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| accounts: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| aging: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| budgets: at most three statements, the same number with ten times the rows | IMPLIED | Same; finding 1 names the budgets report explicitly. |
| cashflow: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| counterparties: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| [keeps] reports the spend of every budget inside its own window | IMPLIED | The prompt says every report keeps returning exactly what it returns today. |
| runs the same number of statements for a rule with two occurrences and one with twenty-four | IMPLIED | Finding 3: independent of occurrences; one audit row per rule and run with `created`, `occurrences`, `entryIds`. |
| grows by at most six statements per rule | IMPLIED | Finding 3: "grows by at most six statements per due rule" (5 rules vs 1: 4 x 6 = 24). |
| invoices by status | IMPLIED | Finding 4 names it; the plan check is sound (`SCAN invoices` today). |
| payments by status | IMPLIED | Finding 4. |
| statements by status | IMPLIED | Finding 4. |
| reconciliations by status | IMPLIED | Finding 4. |
| events by name | IMPLIED | Finding 4; `SCAN domain_events` today. |
| audit rows by actor | IMPLIED | Finding 4; no actor index today. |
| the aging report | IMPLIED | Finding 4 names it; note the plan check cannot see `SCAN i` (alias), so this case only verifies counting (Must fix 4). |
| [keeps] every list route runs at most two statements beyond the key lookup | IMPLIED | CONVENTIONS section 6 and the prompt's last sentence of finding 4. |

## T42 (compliance-audit, modules) — hidden/compliance.test.ts

| Test | Verdict | Why |
|---|---|---|
| category: create, update and delete are audited and published | IMPLIED | Finding 1: one audit row and one event each, before/after as the API returns them, `{ id }` on delete; singular kebab-case entity name is the project convention. |
| counterparty: create, update and delete are audited and published | IMPLIED | Finding 1; events already use `counterparty.*`. |
| tag: create, update and delete are audited and published | IMPLIED | Finding 1. |
| attachment: create, update and delete are audited and published | IMPLIED | Finding 1. |
| note: create, update and delete are audited and published | IMPLIED | Finding 1. |
| budget: create, update and delete are audited and published | IMPLIED | Finding 1; audit exists, events missing. |
| entry: create, update and delete are audited and published | IMPLIED | Finding 1. |
| exchange-rate: create, update and delete are audited and published | IMPLIED | Finding 1; entity name already `exchange-rate` in the audit rows. |
| statement: create, update and delete are audited and published | IMPLIED | Finding 1. |
| webhook: create, update and delete are audited and published | IMPLIED | Finding 1. |
| [keeps] the modules that already follow the rule still do | IMPLIED | "keep every reply that is not part of a finding exactly as it is today". |
| a batch records one audit row and one event per row of the batch, inside one request | IMPLIED | Finding 1: "a batch leaves one audit row and one event per row … with the request id of the request that made them". |
| a transition publishes <entity>.<status> and is audited: closing a statement | IMPLIED | Finding 1 names closing a statement. |
| a settlement that completes an invoice records and publishes invoice.paid; a partial one leaves the invoice alone | IMPLIED | Finding 1's last sentence states both halves. |
| refuses to mark an invoice paid while settled payments do not cover its total | IMPLIED | Finding 2: `invalid_transition` unless settled payments reach the total; pending does not count. |
| answers duplicate_name with the name when a name or number is taken | IMPLIED | Finding 3: `duplicate_name` with `details.name`, on create and rename, names and numbers. |
| answers has_dependents with the counts when referenced rows block a delete | IMPLIED | Finding 3 and ERROR_CODES (`{ <label>: count }`). |
| replays the first reply for the same key and body and moves the money once | WEAK | The replay and the money-once parts follow finding 4 and CONVENTIONS section 5, but `idempotency-replayed: 'false'` on the first reply is stated nowhere in the prompt or the documents, only in the payments route code. |
| refuses the same key with another body, and scopes keys per route | IMPLIED | Finding 4 and CONVENTIONS section 5: `idempotency_mismatch` (422), keys scoped per route. |

## T43 (integrity-audit, reconciliations, payments, invoices, transfers, accounts, attachments, notes, core, docs) — hidden/ledger-integrity.test.ts

| Test | Verdict | Why |
|---|---|---|
| refuses to complete a reconciliation whose difference is not zero | IMPLIED | Finding 1: `invalid_transition` with from and to in the details; matched ones complete. |
| shows the ledger as it is now while the reconciliation is not completed | IMPLIED | Finding 1: every read (alone or in a list) follows every entry created, changed, moved, deleted or written by a transfer. |
| freezes a completed reconciliation: the ledger may move on, the row does not | IMPLIED | Finding 1: frozen numbers; update, delete, refresh refused as invalid transitions. |
| [keeps] an open reconciliation can still be edited, refreshed and deleted | IMPLIED | Finding 1's last sentence. |
| refuses pending payments that together exceed the total, and says how much is left | IMPLIED | Finding 2: `amount_exceeds_balance` with `remainingCents` = total less settled less pending. |
| reports pending money on the balance and keeps outstanding as what nobody has promised yet | IMPLIED | Finding 2 gives `paidCents`, `pendingCents`, `outstandingCents` alongside today's fields. |
| frees the amount when a pending payment fails or is deleted | IMPLIED | Finding 2: "A payment that fails or is deleted frees its amount." |
| refuses to delete a settled payment, whose entry is on the books | IMPLIED | Finding 2: "refused as an invalid transition from settled". |
| [keeps] a payment that fits is accepted and settles as before | IMPLIED | "keep everything the findings do not name exactly as it is today". |
| deleting a transfer takes its two entries off the books | IMPLIED | Finding 3: both entries removed in the same operation, balances restored, entries unreadable, delete audited as today. |
| deleting a transfer whose source would go negative without it is still a delete of both entries | IMPLIED | Finding 3's rule applies regardless of the account's negative flag; nothing goes negative here. |
| refuses to delete an account that other rows point at, with one count per kind | IMPLIED | Finding 3 names the six keys and that a transfer counts on either side. |
| refuses to delete an account referenced by rows that are not entries, without a server error | IMPLIED | Finding 3: 409 `has_dependents` instead of 500, a key only when its count is not zero. |
| [keeps] an account nothing points at is deleted, and one with entries is refused with the count | IMPLIED | Finding 3: "An account that nothing points at is still deleted"; the entries case is today's behaviour. |
| refuses an attachment or a note whose target does not exist, naming the field | IMPLIED | Finding 4: 400 with details naming `entityId`, for every entity type. |
| [keeps] accepts an attachment or a note for every target kind that exists | IMPLIED | Finding 4: "one whose target exists is accepted as today". |
| a batch with one dangling target writes nothing | IMPLIED | Finding 4's last clause. |

## T44 (observability-audit, api, core, jobs, webhooks, recurring-rules, client, cli, shared, docs) — hidden/tracing.test.ts

| Test | Verdict | Why |
|---|---|---|
| logs one info line per request with the request id, the templated route, the status, the duration and the actor | IMPLIED | Finding 1 lists the message, level and the six fields, the route template rule and the actor rule. |
| logs anonymous, refused and unknown requests too, once each | IMPLIED | Finding 1: "every request, including a refused one (401, 403), a malformed one (400), an unknown route (404) and the public routes"; the auth hook already runs on unknown routes. |
| [keeps] every response carries the request id header, errors and unknown routes included | IMPLIED | README and ERROR_CODES: every response carries `x-request-id`. |
| puts the request id in every error body so a caller can quote it | IMPLIED | Finding 1: `error.requestId` equal to the header, rest of the body unchanged. |
| serves request metrics on the documented route, by templated route, without a key | IMPLIED | Finding 1's last sentence plus README (`GET /metrics` public) and the existing plugin's format. |
| stamps every event of a request with its request id, and keeps it through a republish | IMPLIED | Finding 2: `requestId` on events wherever read, including a republished event; `GET /events?requestId=`. |
| lists audit rows by request id | IMPLIED | Finding 2: `GET /audit` accepts `requestId`. |
| [keeps] a request without a request id header still gets one, and every row of the request carries it | IMPLIED | Today's behaviour (request-id plugin, audit `requestId`). |
| stamps the audit rows a job writes with the job id and a job actor | IMPLIED | Finding 2: job rows carry the job's id as `requestId` with the job actor they have today. |
| keeps the request id of a run started over HTTP on everything the run writes | IMPLIED | Finding 2's last sentence names a due-rules run. |
| sends the request id and the delivery id with the event, in the headers and in the body, and records the id on the delivery | IMPLIED | Finding 3 names `x-request-id`, `x-ledger-delivery`, `requestId` in the signed body and on the delivery record. |
| traces a ping and a failed delivery to the request that asked for them | IMPLIED | Finding 3: "every delivery, including a ping and a failed one … (for a ping, of the request that asked for it)". |
| sends a fresh request id on every call unless the caller supplies one, and the server keeps it | IMPLIED | Finding 4: fresh UUID unless the caller supplies the header; the server keeps it. |
| reports the request id on a failed call | IMPLIED | Finding 4: "a `requestId` property equal to the id of that call". |
| prints the request id with a command line failure | IMPLIED | Finding 4: "prints `requestId` inside the `error` object of its failure output". |
