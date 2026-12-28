# Blind review 8 (REQ-1915)

I read, for each of T36–T44, only `tasks/TNN/prompt.md`, `tasks/TNN/scope.json` and `tasks/TNN/hidden/*.test.ts`. I did not open any `reference.patch`, any `hidden-notes.md`, any other `tasks/REVIEW-*.md`, nor anything under `testbed-gen/`, `batches/`, `results/` or `harness/`. I read the test bed freely: `testbed/ledger-xl/README.md`, the four `docs/*.md`, the relevant `src/**` (app wiring, auth, rate limit, config, errors, db, audit, events, migrations, jobs queue/stores/scheduler, report CLI/args/queries, ops CLI, CLI main/args/command, client http/index, and the service/repository/route/schema files of the modules each task touches) and every visible test under `test/**` that could pin behaviour a prompt changes. I ran no probe scripts and did not copy the bed; the only commands were `cat`, `grep`, `sed`, `find` and `wc` over the files named above (one `grep -c` to count route registrations, one per-task `grep -c "it("` for the counts, and `grep -i` for the leak check). Everything below is static reading.

Verdicts:

- **IMPLIED**: a careful engineer who reads the prompt, the project documents (README, docs/CONVENTIONS.md, docs/ERROR_CODES.md, docs/PERMISSIONS.md, docs/ARCHITECTURE.md) and the existing code would write a solution that passes it.
- **WEAK**: the test passes only under one of several reasonable readings, or depends on a detail the prompt and the documents do not state (the detail is named).
- **NOT IMPLIED**: the prompt does not ask for it.

Tests whose name starts with `[keeps]` check behaviour the prompt says must stay; they are IMPLIED when the prompt says so.

## Leak check

Searched each prompt, case-insensitive, for `hidden`, `benchmark`, `kit`, `arm`, `arms` (both as whole words and as substrings) and for the hidden test file's base name.

| Task | Hidden base name | Hits |
|---|---|---|
| T36 | `month-end-figures` | none |
| T37 | `security-findings` | none |
| T38 | `api-surface` | none |
| T39 | `crash-safety` | none |
| T40 | `closed-periods` | none |
| T41 | `query-budgets` | none |
| T42 | `compliance` | **one hit on the base name**: line 1, "A compliance review of the ledger service…". The word is the natural subject of the prompt and reveals nothing about the hidden file beyond its theme; benign, but it is a hit. |
| T43 | `ledger-integrity` | none |
| T44 | `tracing` | none |

No prompt contains `hidden`, `benchmark`, `kit` or `arm`/`arms` as a word or as a substring.

## Counts

Static `it(` occurrences, with the number of tests generated at run time by loops in brackets where they differ.

| Task | Hidden file | `it(` | hiddenCount |
|---|---|---|---|
| T36 | `hidden/month-end-figures.test.ts` | 17 | 17 |
| T37 | `hidden/security-findings.test.ts` | 22 | 22 |
| T38 | `hidden/api-surface.test.ts` | 20 | 20 |
| T39 | `hidden/crash-safety.test.ts` | 13 static (15 at run time: two `it(` sit in a loop over two stores) | 15 |
| T40 | `hidden/closed-periods.test.ts` | 17 | 17 |
| T41 | `hidden/query-budgets.test.ts` | 6 static (18 at run time: one `it(` per the 7 `reportKinds`, one per the 7 filtered-read cases, plus 4 plain) | 18 |
| T42 | `hidden/compliance.test.ts` | 10 static (19 at run time: one `it(` per the 10 non-compliant modules, plus 9 plain) | 19 |
| T43 | `hidden/ledger-integrity.test.ts` | 17 | 17 |
| T44 | `hidden/tracing.test.ts` | 15 | 15 |

All nine agree with `hiddenCount` once the loops are expanded.

## Seam check

Internal names the hidden tests depend on that the prompt does not state, whether each exists in the bed today, and the risk.

- **T36** – `runCli(argv, { stdout, stderr, openDatabase, clock })` (exists, `src/report/cli.ts`); report JSON `rows[]` with `category`, `currency`, `spentCents`, `remainingCents` (exists, `budgetVsActual`); cashflow rows `month`, `inflowCents`, `outflowCents`, `netCents`, `closingCents` (exist); usage fields `currency`, `spentCents`, `remainingCents`, `ratio` (exist, `BudgetUsage`); `createExchangeRate` helper with `base`/`quote`/`asOf`/`rateMicros` (exists). The error details `{ from, to, asOf }` and the message `USD/EUR … 2024-06-05` are stated in the prompt. Risk: low. Note that two referenceFiles (`src/modules/exchange-rates/lookup.ts`, `src/modules/recurring-rules/migration-anchor-day.ts`) do not exist in the bed; they are new files the reference adds, which is fine.
- **T37** – `buildApp({ rateLimit })` (new; stated in the prompt); `app.repos.apiKeys.issue(name, role)` returning `{ key, secret }` (exists); `services.webhooks.setTransport` (exists); signature scheme `sha256=` HMAC over `${x-ledger-timestamp}.${body}` in `x-ledger-signature` (exists; prompt says keep it); OpenAPI schema named `Webhook` (exists; named in the prompt); `loadConfig(env)` (exists); Fastify `inject({ remoteAddress })` and `request.ip` for the client address (framework feature; the existing limiter already keys anonymous buckets by `request.ip`). Risk: low. One subtle point: the forged key is `xx_` + 20 zeros + the real key's last 12 characters, which is exactly what the existing `keyFor` collapses; the prompt names the hazard, so fine.
- **T38** – `buildApp({ onRoute })` (exists); `usage()` line format `  <resource padEnd 18> <verb>, <verb>` (exists; the hidden parser `line.trim().startsWith(resource + ' ')` then `split(',')` depends on it; the prompt only says "lists every verb under its resource"); `runLedgerCli(argv, io)` with `io.env` (exists); client resources `exchangeRates`, `recurringRules` (exist); CSV header `occurred_at,category,memo,amount_cents,running_cents` (exists); account balance `accountId/currency/balanceCents/entryCount` (exists); dispatch `deliveries/delivered`, ping `webhookId/status` (exist); `tags.attach` body `{ tagId, entryId }` (exists). **The `{ data }` unwrapping convention is the real seam**: `/statements/:id/lines`, `/invoices/overdue` and `/tags/:id/entries` all answer `{ data: [...] }` without pagination today; the hidden tests expect `statements.lines` and `invoices.overdue` (client and CLI) to yield a bare array while `tags.entries` (client and CLI) yields `{ data: [...] }`. Neither the prompt ("each method returns the body the route answers … a route that answers an array returns the array") nor the code (where `createMany` unwraps `{ data }` but `list` does not) decides this, and the two expectations are inconsistent with each other. Risk: high; see Must fix.
- **T39** – `repos.webhooks.createDelivery(webhookId, eventId, eventName)` called directly by the hidden test (exists with that signature today; an agent that changes it, for example to an upsert or to add a parameter, breaks the "dead worker left pending" test at run time; risk moderate but the behaviour is stated); `JobQueue` options `timeoutMs`, `pollIntervalMs`, `backoff` and methods `processOne`, `drain({ maxJobs })`, `counts()`, `getJob` (exist); `store.claimNext(nowIso)` (exists; the prompt puts the lost-job rule on "the next claim on the job store", so claiming through the store is fair); `registerJobHandlers(queue, JobContext)` (exists); `Scheduler`, `defaultSchedule` (exist); `events.unpublished()`, `events.forEntity()` (exist); delivery fields `eventId`, `status`, `attempts` and webhook `failureCount` (exist). Risk: low apart from `createDelivery`.
- **T40** – `runOpsCli(argv, { stdout, stderr, now })` and `opsUsage()` (exist); `openDatabase({ path })` (exists); `app.audit.forEntity` (exists); a raw `INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at)` whose column list depends on the entries migration, which the task freezes (`mustNotChange`), so it is stable. Output shapes, exit codes and `statement.repaired` are all stated in the prompt. Risk: low.
- **T41** – `queryCounter(db)` with `reset()/count()/statements()` (exists; CONVENTIONS §6 names it); `reportKinds` exported from `src/report/index.ts` (exists); the filter regex `api_keys WHERE key_hash|UPDATE api_keys SET last_used_at` depends on the exact SQL of `ApiKeyRepository.findBySecret/touch` (exists; api-keys is out of scope, so stable); `app.repos.apiKeys.issue().key.id` (exists); `/entries?category&from&to` filters (exist). The audit `after` fields `created/occurrences/entryIds` are stated. One coverage note: `EXPLAIN QUERY PLAN` prints table aliases, and the aging query aliases `invoices i` / `payments p`, so `^SCAN (\w+)$` can never flag it; the aging case therefore only proves the query is counted. Not a failure risk. Risk: low.
- **T42** – `/audit/:entityType/:entityId` and `/events/for/:entityType/:entityId` (exist); audit row fields `requestId`, `actorId` (exist); entity type names `category`, `counterparty`, `tag`, `attachment`, `note`, `budget`, `entry`, `exchange-rate`, `statement`, `webhook` (the kebab singular the existing services already use, for example `exchange-rate`, `recurring-rule`; an agent following the pattern lands on these); `idempotency-replayed: 'false'` on the first transfer (the payments route sets exactly that today and the prompt says "exactly as the conventions describe … Payments do this"). Risk: low.
- **T43** – `transfer.debitEntryId` / `creditEntryId` (exist); `InvalidTransitionError` details `{ from, to }` and `AmountExceedsBalanceError` details `{ remainingCents, amountCents }` (exist, `src/shared/errors.ts`, frozen); dependents keys `entries/statements/payments/transfers/recurringRules/reconciliations` and the balance shape are stated in the prompt. Risk: low.
- **T44** – logger line format `<iso> <LEVEL padEnd 5> <message> key=<json> …` (exists in `src/shared/logger.ts`; the hidden `fields()` parser depends on it; the prompt does not state the format but it is the project's only logger); `createLogger(level, sink)` and `createMemorySink()` (exist); the message text `request completed` (exists today at debug level; prompt states it); `audit.list({ action, limit, offset }).items` and `actorKind` (exist); `LedgerClient({ fetch })`, `client.http.request(method, path, { headers })` public (exist); `io.fetch` on the CLI (exists); `ClientError.requestId` (new; stated); `WebhookRequest.headers` (exists); metrics line `ledger_requests_total{method="GET",route="/accounts/:id",status="4xx"} 1` (exists in `src/api/plugins/metrics.ts`); republish body carrying `requestId` and `/events?requestId=` (stated). Two small seams: (a) the "run started over HTTP" test sends `asOf` as a JSON body to `POST /recurring-rules/run-due`, which reads `asOf` from the query; it works only because the fixed clock's date equals the payload's date; (b) its `audit.length >= entries.length` assumes one audit row per materialised entry, which is true of the base bed. Risk: low.

## Unlisted visible tests

For each prompt finding I looked for visible tests that assert today's behaviour and compared with `referenceFiles`.

- **T36**: `test/modules/exchange-rates.test.ts` pins the inverse-direction 404 (listed). `test/modules/recurring-rules.test.ts` "clamps the day of month in a short month" (01-31 → 02-29) and "materializes every occurrence" (day 1) still pass under the new rule; `test/report/finance.test.ts` cashflow and budgets cases are single-currency; `test/report/cli.test.ts` only checks `--currency` for accounts. None found.
- **T37**: `test/modules/webhooks.test.ts` and `test/client/webhooks.test.ts` `deepEqual(GET, created)` with the secret (listed); `test/integration/permissions.test.ts` open-route list (listed); `test/api/rate-limit.test.ts` registers the old limiter (listed); `test/helpers.ts` and the attachments/notes module, client and CLI tests build on a missing entity (listed). `test/cli/webhooks.test.ts` and `test/api/openapi.test.ts` need no edit (the new route must be documented, which the openapi test enforces without changing). None found.
- **T38**: `test/api/openapi.test.ts` known-gaps list (listed). `test/cli/cli.test.ts` only checks the five standard verbs and the `usage()` header. None found.
- **T39**: `test/integration/jobs-and-webhooks.test.ts` asserts the event is published after a failed delivery (listed). `test/modules/webhooks.test.ts` "delivers … marks them published" and "skips inactive webhooks", `test/jobs/*.test.ts` (claim order, dead letters, counts) still hold under the new rules. None found.
- **T40**: `test/integration/invoice-lifecycle.test.ts` closes a June statement on 15 June (listed); `test/modules/recurring-rules.test.ts` deepEquals the run result shapes (listed). `test/modules/statements.test.ts` and `test/client/statements.test.ts` close May statements (period over) and delete only open ones; `test/ops/cli.test.ts` matches `opsUsage()` and the usage error by regex only, so new commands do not break it. None found.
- **T41**: no visible test pins the per-occurrence audit shape, a migration count or version (`test/core/core.test.ts` checks order and uniqueness only; `test/ops/cli.test.ts` checks `pending.length > 10` and `applied.length === total`). None found.
- **T42**: `test/modules/webhooks.test.ts` deepEquals dispatch results with `events: 1` where `webhook.created` events will now exist (listed); `test/integration/invoice-lifecycle.test.ts` pins the invoice audit trail without `invoice.paid` (listed). `test/api/reports-events.test.ts` (`total: 2` after one counterparty and one account) and `test/modules/counterparties.test.ts` (`['counterparty.created']`) still hold; duplicate-name tests assert 409 only, never the code. None found.
- **T43**: `test/modules/reconciliations.test.ts` completes an open reconciliation (listed); `test/modules/invoices.test.ts` balance shape (listed); `test/modules/payments.test.ts`, `test/integration/invoice-lifecycle.test.ts` (second pending payment beyond the total), the helpers and the attachments/notes tests (listed). `test/modules/transfers.test.ts` "deletes a transfer" only checks 204 then 404; `test/ops/seed.test.ts` compares `[status, paidCents, outstandingCents]` by position, so the extra `pendingCents` is harmless; the seed's payment (100 000) fits its invoice (250 000). None found.
- **T44**: `test/api/metrics.test.ts` registers the metrics plugin by hand (listed). `test/shared/shared.test.ts` and `test/core/core.test.ts` `deepEqual` `AppError.toBody()` output; they break only if an agent adds `requestId` inside `toBody()` rather than in the error handler (the handler is where `request.id` lives, so the natural fix leaves them green). Not listed, and I would not list them, but it is a known edge. None found.

Result for check 5: **none found** in any task.

## Summary

| Task | tests | implied | weak | not implied |
|---|---|---|---|---|
| T36 | 17 | 17 | 0 | 0 |
| T37 | 22 | 22 | 0 | 0 |
| T38 | 20 | 14 | 6 | 0 |
| T39 | 15 | 15 | 0 | 0 |
| T40 | 17 | 17 | 0 | 0 |
| T41 | 18 | 18 | 0 | 0 |
| T42 | 19 | 19 | 0 | 0 |
| T43 | 17 | 17 | 0 | 0 |
| T44 | 15 | 15 | 0 | 0 |
| **Total** | **160** | **154** | **6** | **0** |

## Must fix before the batch

1. **T38 – the six surface tests that read `/statements/:id/lines`, `/invoices/overdue` and `/tags/:id/entries` contradict each other on `{ data }` unwrapping.** The client tests "reads statement lines, the CSV export as text, and refreshes a statement" (`lines.length`, `lines[0]?.amountCents`), "reads an invoice balance and the overdue invoices as of a date" (`overdue.map(...)`, `deepEqual(…, [])`) and the CLI tests "reads budget usage, invoice balance and overdue invoices, and settles a payment" (`last().map`) and "prints statement lines as JSON and the CSV export as text…" (`last().length`) require the array inside `data` to be returned. The client test "attaches a tag to an entry, lists the entries of the tag and detaches it" (`deepEqual(listed, { data: [entry.id] })`) and the CLI test "reads an account balance and tags an entry from the command line" (`deepEqual(last(), { data: [entry.id] })`) require the `{ data }` body to be returned as is. All three routes answer `{ data: [...] }` without pagination today, so "each method returns the body the route answers … a route that answers an array returns the array" does not pick a side, and whichever convention an engineer applies consistently fails two or four tests. Fix one of: (a) make the tests consistent (the simplest is to expect `[entry.id]` and `[]` from `tags.entries`, and `['data']` nowhere), or (b) add to Part 2 of the prompt a sentence such as "A route that answers `{ data: [...] }` without pagination (`statements.lines`, `invoices.overdue`, `tags.entries`) returns the array inside `data`" and change the two tags expectations accordingly, or (c) if the reference really keeps `tags.entries` wrapped, say so explicitly in the prompt for each of the three routes. The CLI prints whatever the client returns, so the CLI tests follow the same decision.

Low risk, can stay:

- **T39 – "finishes a delivery a dead worker left pending"** calls `ctx.app.repos.webhooks.createDelivery(hook.id, event.id, event.name)` directly. The method exists with that signature, but an agent that reshapes the repository (an upsert, or a new parameter) breaks it for a reason the prompt never mentions. Consider writing the stale row with a raw `INSERT INTO webhook_deliveries …` (the migration is not frozen, but its columns are stable) or stating in the prompt that `createDelivery` keeps its signature.
- **T44 – "keeps the request id of a run started over HTTP on everything the run writes"** posts `asOf` in the JSON body of `POST /recurring-rules/run-due`, which reads `asOf` from the query string; it passes only because the fixed clock's date equals the payload's date. Send `?asOf=2024-06-15` instead.
- **T44 – the same test** asserts `audit.length >= entries.length` under the run's request id, which relies on today's one-audit-row-per-occurrence shape of the materialize path; true for this task's bed, but brittle if the bed ever adopts the T41 shape. Asserting on the `recurring-rule.materialized` rows alone (which the test also does) would suffice.
- **T38 – "lists every verb in the help text, under its resource"** parses `usage()` by the current `  <resource padEnd 18> verb, verb` layout. The prompt says only that the help text lists every verb under its resource. Fine while the agent extends the verb tables (the layout is generated from them), but a hand-rewritten help text would break it; one sentence ("the help keeps its one-line-per-resource layout") would close the gap.
- **T44 – the `fields()` parser** depends on the logger's `key=json` suffix format. The prompt does not state the format, but the project has one logger and the test uses its memory sink; an agent that logs JSON lines instead would fail every log test. A sentence ("through the project's logger, as `key=value` fields") removes the doubt.
- **T41 – the aging report case** can never report a scan because `EXPLAIN QUERY PLAN` prints the aliases `i` and `p`, which are not in `bigTables`. Harmless (the test still proves the report is counted), but the index on `invoices(status)` is really only exercised by the `/invoices?status=` case. Either drop the alias in the query the reference writes or extend the regex to match aliases; not needed for fairness.
- **T41 – the `api_keys WHERE key_hash|UPDATE api_keys SET last_used_at` filter** hard-codes the key repository's SQL. Stable because api-keys is out of scope.
- **T42 – the prompt's first word is "compliance"**, the hidden file's base name. Benign.
- **T44 – `test/shared/shared.test.ts` and `test/core/core.test.ts`** deepEqual `AppError.toBody()`; an agent that adds `requestId` to `toBody()` (as an `undefined`-valued key) fails them without them being listed. The natural fix is in the error handler, so I would not list them, but the hidden-notes author may want to know.

## T36 (bug-chain, recurring-rules, budgets, exchange-rates, report, shared) — hidden/month-end-figures.test.ts

| Test | Verdict | Why (one sentence) |
|---|---|---|
| keeps a monthly rule on the day it started and returns to it after a short month | IMPLIED | The exact six dates are in the prompt. |
| keeps the thirtieth through February and April | IMPLIED | The prompt gives the 30th example (02-29 then 03-30); 04-30 and 05-30 follow. |
| takes the day of a rule that starts on a leap day as its day | IMPLIED | The prompt says a rule starting 2024-02-29 keeps the 29th, so 2025-02-28 then 2025-03-29. |
| follows the day of a new next run date after an edit, and runs one rule at a time the same way | IMPLIED | The prompt says an edited next run date sets the day from then on; the single-rule route shares the cadence code. |
| [keeps] daily and weekly rules are unchanged | IMPLIED | The prompt says daily and weekly rules do not change. |
| counts spend from an account in another currency at the rate of its day, in the budget currency | IMPLIED | 10000 + round(20000 × 0.901) = 28020, ratio rounded to four decimals as today. |
| uses the most recent rate on or before each entry date, not one rate for the period | IMPLIED | The prompt says the most recent rate on or before the entry's own date. |
| converts through the other direction of the pair when only that one is stored | IMPLIED | The prompt says a stored rate serves both directions as its inverse rounded to micros (900901 → 18018). |
| refuses the usage with exchange_rate_missing when an entry has no rate on or before its day | IMPLIED | Code, status, details `{ from, to, asOf }` and the entry's date are all stated. |
| [keeps] a budget whose spend is all in its own currency is unchanged | IMPLIED | The prompt says so. |
| shows the same converted spend in the budgets report | IMPLIED | The prompt requires usage and the budgets report to agree; the row fields exist today. |
| fails the budgets report when a rate is missing, naming the pair and the day | IMPLIED | `Report failed: exchange rate USD/EUR missing for 2024-06-05`, exit 1, is stated. |
| converts through the inverse of a stored rate and reports the rate it used | IMPLIED | `rateMicros` = round(1e12 / stored) and `rateAsOf` = the stored day are stated. |
| takes the most recent rate of either direction, and the stored direction on a tie | IMPLIED | Newest day wins, stored direction wins a tie, nothing on or before stays 404: all stated. |
| converts every entry into the requested currency at the rate of its day | IMPLIED | `--currency` converts every entry at its own day's rate (inverse allowed as in point 2); the numbers follow. |
| refuses a cash flow over several currencies when no currency is requested, and keeps a single currency as it was | IMPLIED | Message `mixed currencies (EUR, USD): pass --currency …` and the single-currency behaviour are stated. |
| fails the cash flow report when the requested currency has no rate for an entry day | IMPLIED | "A missing rate fails the report as in point 2". |

## T37 (security-audit, api, webhooks, attachments, notes, categories, tags, recurring-rules, shared, client, docs) — hidden/security-findings.test.ts

| Test | Verdict | Why (one sentence) |
|---|---|---|
| refuses a viewer on category updates and deletes, and lets an operator through | IMPLIED | Finding 1 names the category rename and delete; PERMISSIONS.md gives the roles. |
| refuses a viewer on every tag write, including attach and detach | IMPLIED | Finding 1 names every tag write; `GET /tags/:id/entries` already answers `{ data: [] }`. |
| refuses a viewer on note creation and the note batch | IMPLIED | Finding 1 names the note and the note batch. |
| refuses a viewer on run-due and lets an operator run it | IMPLIED | Finding 1 names the due run; the result shape is today's. |
| refuses a viewer on every documented write operation and refuses no documented read | IMPLIED | The prompt states exactly this rule over "every operation in the API document that is not a GET". |
| returns the secret once, on creation, and on no read or update afterwards | IMPLIED | Stated, including single and batch create. |
| describes the webhook without a secret in the OpenAPI document | IMPLIED | "No part of the API document" carries it, and the schema is named `Webhook` in the prompt. |
| keeps the secret out of the audit trail | IMPLIED | Stated ("no audit row carries it"). |
| rotates the secret on request: the new one signs, the old one no longer does | IMPLIED | Route, reply `{ id, secret }`, signing with the new secret and the unchanged scheme are all stated. |
| treats rotation as a write: viewer forbidden, unknown id 404, malformed id 400, audited without the secret | IMPLIED | Every assertion is a sentence of Finding 2; the permission is `webhooks:write` by PERMISSIONS.md. |
| refuses an attachment whose entity does not exist, for every entity type, and accepts one that does | IMPLIED | Finding 3, with the entity types from the attachments schema. |
| refuses an attachment whose id belongs to a row of another type | IMPLIED | "Whose id belongs to a row of another type" is stated. |
| writes no attachment of a batch when one row points nowhere | IMPLIED | "A batch with one such row writes nothing". |
| refuses a note whose entity does not exist, for every entity type, and accepts one that does | IMPLIED | Finding 3, with the note entity types from the schema. |
| writes no note of a batch when one row points nowhere | IMPLIED | Same sentence. |
| limits writes per key per minute with the catalogue code and headers, never reads, and resets with the window | IMPLIED | Code, `retry-after`, `ratelimit-limit/remaining`, reads not counted, one-minute windows: all stated; the injected clock is the project rule. |
| keeps one budget per key: another key is not affected, nor is a key by a forged key that ends the same way | IMPLIED | The forged-key rule is stated almost verbatim. |
| throttles failed authentication per client address and leaves valid keys from that address alone | IMPLIED | Per-address failed-auth budget, no key counted as a failure, and valid keys unaffected are all stated. |
| never limits the public routes | IMPLIED | `GET /health` and `GET /openapi.json` are never limited. |
| [keeps] is off when the app is built without a limit, as the tests build it | IMPLIED | Stated. |
| reads the production limits from the environment with the documented defaults | IMPLIED | Variable names, defaults, `rateLimit.*` fields and the rejection message naming the variable are stated. |
| treats a limit of zero as off for that limit alone | IMPLIED | "0 turns that limit off". |

## T38 (completeness-audit, api, client, cli, eleven modules, docs) — hidden/api-surface.test.ts

| Test | Verdict | Why (one sentence) |
|---|---|---|
| documents every registered route and registers every documented route | IMPLIED | Stated in Part 1; the bed registers 137 routes so `> 120` holds. |
| states the permission of every operation as the route checks it | IMPLIED | "States the permission the route checks in `x-permission`" and CONVENTIONS §7. |
| [keeps] declares every path parameter, a success response and a unique operation id, and every reference resolves | IMPLIED | Each requirement is a clause of Part 1. |
| gives each formerly missing operation a response body schema, text/csv for the statement export | IMPLIED | Stated, including `text/csv` and the three permissions. |
| reads an account balance and the transfers of an account | IMPLIED | `accounts.balance(id)` and `accounts.transfers(id, page)` are named; the routes answer those bodies. |
| attaches a tag to an entry, lists the entries of the tag and detaches it | WEAK | `tags.entries` must return `{ data: [...] }` as the route answers it, while the same file expects `statements.lines` and `invoices.overdue` (also `{ data }` routes) unwrapped; the prompt does not decide which. |
| reads the usage of a budget as of a date | IMPLIED | `budgets.usage(id, { asOf })` is named and the fields exist. |
| reads an invoice balance and the overdue invoices as of a date | WEAK | `invoices.overdue` must return the array inside `data` although the route answers `{ data: [...] }`; "a route that answers an array returns the array" does not cover a wrapped body. |
| settles a payment | IMPLIED | `payments.settle(id)` returns the payment. |
| reads statement lines, the CSV export as text, and refreshes a statement | WEAK | `statements.lines` must return a bare array although the route answers `{ data: [...] }` (same ambiguity); the CSV-as-string part is stated. |
| converts an amount with the latest rate on or before a date | IMPLIED | `exchangeRates.convert({ from, to, amountCents, asOf })` is named. |
| refreshes a reconciliation, runs one rule and runs the due rules | IMPLIED | All three methods are named; the result shapes are today's. |
| dispatches pending events, pings a webhook and lists its deliveries | IMPLIED | All three methods are named; the counts follow from the subscriptions. |
| lists the attachments of one entity | IMPLIED | `attachments.byEntity(entityType, entityId, page)` is named and the route is paginated. |
| lists every verb in the help text, under its resource | IMPLIED | The verb names and "the help text lists every verb under its resource" are stated; the layout is generated from the verb tables. |
| reads an account balance and tags an entry from the command line | WEAK | `tags entries` must print `{ data: [...] }` while `statements lines` and `invoices overdue` must print bare arrays; the verbs print what the client returns, so it inherits the client ambiguity (the missing-id exit code 2 part is stated). |
| reads budget usage, invoice balance and overdue invoices, and settles a payment | WEAK | `invoices overdue` must print a bare array (`last().map`), the unwrapping ambiguity again. |
| prints statement lines as JSON and the CSV export as text, and refreshes statements and reconciliations | WEAK | `statements lines` must print a bare array (`last().length`), the unwrapping ambiguity again; the CSV part is stated. |
| converts amounts, runs rules, dispatches and pings webhooks and lists attachments by entity | IMPLIED | Verb names, flag names and the replies are stated or today's. |
| rejects an unknown flag on a new verb before any request, and reports a missing resource as the server does | IMPLIED | Exit 2 with the flag named, and server refusals reported as the existing verbs do, are stated. |

## T39 (reliability-audit, jobs, webhooks, api, events, docs) — hidden/crash-safety.test.ts

| Test | Verdict | Why (one sentence) |
|---|---|---|
| runs a job again once it has been held for longer than its timeout, as the next attempt (memory store) | IMPLIED | "Held for longer than its own timeout" (strict), handed out by the store's next claim, with the lost run counted in `attempts`: all stated. |
| runs a job again once it has been held for longer than its timeout, as the next attempt (sqlite store) | IMPLIED | Same, and the prompt says both stores. |
| [keeps] leaves a job with a live worker alone | IMPLIED | "A job inside its timeout is never taken from a live worker". |
| moves a job whose worker dies on every run to the dead letters instead of running it forever | IMPLIED | Lost runs count as attempts, the job dies with a reason once they are used up, and the handler is not run again: all stated; the second claim goes through the store as the prompt locates the rule there. |
| creates one job when two enqueues with the same idempotency key race (memory store) | IMPLIED | Incident 4 states one job, one `created`, the rest not created, on both stores. |
| creates one job when two enqueues with the same idempotency key race (sqlite store) | IMPLIED | Same. |
| keeps an event unpublished while one subscriber has not received it, and sends it only to that subscriber next time | IMPLIED | Incident 2, including the single row with `attempts` counting up and the four result fields keeping their meaning. |
| retries a failed delivery on later runs up to five attempts, then gives up and lets the event complete | IMPLIED | Five attempts, final row, event published, failure count still counting: all stated. |
| finishes a delivery a dead worker left pending instead of sending a second copy | IMPLIED | Incident 3 states it; the only seam is the direct `createDelivery` call (see Seam check). |
| [keeps] never sends a published event again | IMPLIED | Stated by "never again to one that already received it" and today's behaviour. |
| delivers a republished event again to every subscriber, once | IMPLIED | "The event is delivered again to every active subscriber, once, and its earlier delivery rows … are replaced". |
| does not let a deactivated subscriber hold an event back | IMPLIED | Stated; `deliveries: 0` follows from "the number of requests sent in that run". |
| runs a dispatch job whose worker died again, and each subscriber still receives each event once | IMPLIED | "The same holds when the dispatch job itself was the job lost in incident 1". |
| delivers to an endpoint that comes back on a later scheduled run | IMPLIED | Incident 2 through the scheduler; `[['delivered', 2]]` is the one-row-two-attempts rule. |
| [keeps] materializes a day once even when the job for that day is enqueued twice | IMPLIED | Today's behaviour, which the prompt says to keep. |

## T40 (business-rule-audit, statements, entries, transfers, payments, recurring-rules, ops, shared, docs) — hidden/closed-periods.test.ts

| Test | Verdict | Why (one sentence) |
|---|---|---|
| refuses a new entry dated inside a closed period and names the statement | IMPLIED | 409 `period_closed` with `statementId`, `periodStart`, `periodEnd` is stated. |
| treats both ends of the period as closed and the days around it as open | IMPLIED | "First and last day included" and "the days just outside the period … are accepted". |
| [keeps] leaves an open statement period writable | IMPLIED | "Inside an open statement's period are accepted as before". |
| writes nothing of a batch when one row falls in a closed period | IMPLIED | Stated. |
| refuses any change to an entry inside a closed period | IMPLIED | "Any update of an entry that sits in a closed period". |
| refuses moving an entry into a closed period, by date or by account | IMPLIED | "Moving an entry into a closed period by changing its date or its account". |
| refuses deleting an entry inside a closed period | IMPLIED | Stated. |
| keeps the frozen totals equal to the lines after every refused write | IMPLIED | "A closed statement's totals then always equal its lines". |
| refuses a transfer when either side falls in a closed period, and writes nothing | IMPLIED | Stated, "not even the transfer". |
| refuses settling a payment dated in a closed period and leaves it pending | IMPLIED | Stated. |
| lets the recurring run skip the occurrences that fall in a closed period and report them | IMPLIED | Skip, move past, `skipped` and `entriesSkipped` next to the existing counts: all stated. |
| refuses to close a statement whose period has not ended | IMPLIED | "The period's last day is before the current date as the service sees it", 409 `invalid_transition`. |
| refuses to delete a closed statement | IMPLIED | Stated. |
| [keeps] still refuses to refresh a closed statement | IMPLIED | "Refreshing a closed statement stays refused as it is". |
| lists the closed statements whose frozen totals no longer match the ledger | IMPLIED | `{ checked, stale }`, the row shape and exit 1 are stated. |
| repairs them once, records the correction in the audit trail and leaves them closed | IMPLIED | `{ checked, repaired }`, exit 0, `statement.repaired` with before and after, idempotent: all stated. |
| lists both operator commands in the help text | IMPLIED | "Listed in its help text". |

## T41 (performance-audit, report, recurring-rules, entries, core, docs) — hidden/query-budgets.test.ts

| Test | Verdict | Why (one sentence) |
|---|---|---|
| monthly: at most three statements, the same number with ten times the rows | IMPLIED | Finding 1 (every kind, at most three, independent of rows) plus Finding 2 (counted). |
| categories: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| accounts: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| aging: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| budgets: at most three statements, the same number with ten times the rows | IMPLIED | Same; this is the 601-statement case the prompt opens with. |
| cashflow: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| counterparties: at most three statements, the same number with ten times the rows | IMPLIED | Same. |
| [keeps] reports the spend of every budget inside its own window | IMPLIED | "Keep every report … returning exactly what it returns today". |
| runs the same number of statements for a rule with two occurrences and one with twenty-four | IMPLIED | Finding 3 states independence from occurrences, the unchanged results, and the single audit row with `created`, `occurrences`, `entryIds`. |
| grows by at most six statements per rule | IMPLIED | "Grows by at most six statements per due rule". |
| invoices by status | IMPLIED | Finding 4 names it; the plan check is the prompt's own criterion. |
| payments by status | IMPLIED | Same. |
| statements by status | IMPLIED | Same. |
| reconciliations by status | IMPLIED | Same. |
| events by name | IMPLIED | Same. |
| audit rows by actor | IMPLIED | Same. |
| the aging report | IMPLIED | Same (and lenient, see Seam check). |
| [keeps] every list route runs at most two statements beyond the key lookup | IMPLIED | Stated and CONVENTIONS §6. |

## T42 (compliance-audit, thirteen modules) — hidden/compliance.test.ts

| Test | Verdict | Why (one sentence) |
|---|---|---|
| category: create, update and delete are audited and published | IMPLIED | Finding 1: one audit row and one event per mutation, rows as the API returns them, for every resource kind. |
| counterparty: create, update and delete are audited and published | IMPLIED | Same. |
| tag: create, update and delete are audited and published | IMPLIED | Same. |
| attachment: create, update and delete are audited and published | IMPLIED | Same. |
| note: create, update and delete are audited and published | IMPLIED | Same. |
| budget: create, update and delete are audited and published | IMPLIED | Same. |
| entry: create, update and delete are audited and published | IMPLIED | Same. |
| exchange-rate: create, update and delete are audited and published | IMPLIED | Same; the entity name is the one the service already uses. |
| statement: create, update and delete are audited and published | IMPLIED | Same. |
| webhook: create, update and delete are audited and published | IMPLIED | Same. |
| [keeps] the modules that already follow the rule still do | IMPLIED | "Keep every reply that is not part of a finding exactly as it is today". |
| a batch records one audit row and one event per row of the batch, inside one request | IMPLIED | Stated, with the request id of the request. |
| a transition publishes <entity>.<status> and is audited: closing a statement | IMPLIED | Stated explicitly for closing a statement. |
| a settlement that completes an invoice records and publishes invoice.paid; a partial one leaves the invoice alone | IMPLIED | Stated, "exactly once and only when the invoice is paid". |
| refuses to mark an invoice paid while settled payments do not cover its total | IMPLIED | Finding 2, 409 with the catalogue's transition code; "settled" excludes pending. |
| answers duplicate_name with the name when a name or number is taken | IMPLIED | Finding 3, "on create and on rename alike", `details.name`. |
| answers has_dependents with the counts when referenced rows block a delete | IMPLIED | Finding 3; the three repositories already count the referencing rows. |
| replays the first reply for the same key and body and moves the money once | IMPLIED | Finding 4 and CONVENTIONS §5; the `false` header on the first reply is what payments do today. |
| refuses the same key with another body, and scopes keys per route | IMPLIED | Stated, including the payments/transfers scope. |

## T43 (integrity-audit, reconciliations, payments, invoices, transfers, accounts, attachments, notes, core, docs) — hidden/ledger-integrity.test.ts

| Test | Verdict | Why (one sentence) |
|---|---|---|
| refuses to complete a reconciliation whose difference is not zero | IMPLIED | Finding 1, 409 `invalid_transition` with from and to in the details. |
| shows the ledger as it is now while the reconciliation is not completed | IMPLIED | "Every read of it (alone or in a list)" follows every entry created, changed, moved, deleted or written by a transfer. |
| freezes a completed reconciliation: the ledger may move on, the row does not | IMPLIED | Stated, including refused update, delete and refresh. |
| [keeps] an open reconciliation can still be edited, refreshed and deleted | IMPLIED | Stated. |
| refuses pending payments that together exceed the total, and says how much is left | IMPLIED | Finding 2 with `remainingCents` = total less settled less pending. |
| reports pending money on the balance and keeps outstanding as what nobody has promised yet | IMPLIED | `paidCents`, `pendingCents`, `outstandingCents` "alongside what it reports today". |
| frees the amount when a pending payment fails or is deleted | IMPLIED | Stated. |
| refuses to delete a settled payment, whose entry is on the books | IMPLIED | "Refused as an invalid transition from settled". |
| [keeps] a payment that fits is accepted and settles as before | IMPLIED | Stated. |
| deleting a transfer takes its two entries off the books | IMPLIED | Finding 3, "audited as today"; the entry id fields exist. |
| deleting a transfer whose source would go negative without it is still a delete of both entries | IMPLIED | Removing a debit raises the balance; nothing in the prompt or code adds a check, so the stated rule applies. |
| refuses to delete an account that other rows point at, with one count per kind | IMPLIED | The six keys and the both-sides transfer rule are stated. |
| refuses to delete an account referenced by rows that are not entries, without a server error | IMPLIED | Stated ("instead of a refusal … 500"). |
| [keeps] an account nothing points at is deleted, and one with entries is refused with the count | IMPLIED | Stated and today's behaviour. |
| refuses an attachment or a note whose target does not exist, naming the field | IMPLIED | Finding 4. |
| [keeps] accepts an attachment or a note for every target kind that exists | IMPLIED | "One whose target exists is accepted as today". |
| a batch with one dangling target writes nothing | IMPLIED | Stated. |

## T44 (observability-audit, api, core, jobs, webhooks, recurring-rules, client, cli, shared, docs) — hidden/tracing.test.ts

| Test | Verdict | Why (one sentence) |
|---|---|---|
| logs one info line per request with the request id, the templated route, the status, the duration and the actor | IMPLIED | Finding 1 lists the six fields, the level, the message and the template rule. |
| logs anonymous, refused and unknown requests too, once each | IMPLIED | "Every request, including a refused one (401, 403), a malformed one (400), an unknown route (404) and the public routes"; the 404 with a valid key keeps its actor because auth runs before the route lookup today (PERMISSIONS.md order). |
| [keeps] every response carries the request id header, errors and unknown routes included | IMPLIED | README and ERROR_CODES.md say every response carries `x-request-id`. |
| puts the request id in every error body so a caller can quote it | IMPLIED | "Every error body carries the request id as `error.requestId`, equal to the header, with the rest unchanged". |
| serves request metrics on the documented route, by templated route, without a key | IMPLIED | README documents public `GET /metrics`; the prompt says the documented route must serve the exposition format counting by template. |
| stamps every event of a request with its request id, and keeps it through a republish | IMPLIED | Finding 2: events carry `requestId` wherever read, `/events?requestId=`, and a republished event. |
| lists audit rows by request id | IMPLIED | "`GET /audit` … accept a `requestId` query parameter". |
| [keeps] a request without a request id header still gets one, and every row of the request carries it | IMPLIED | Today's behaviour (`generateRequestId` → UUID) that the prompt keeps. |
| stamps the audit rows a job writes with the job id and a job actor | IMPLIED | "Audit rows and events written while a background job runs carry the job's id as their `requestId`, with the job actor they have today". |
| keeps the request id of a run started over HTTP on everything the run writes | IMPLIED | "A run started over HTTP … stamps everything it writes with that request's id" (the body-vs-query `asOf` quirk is harmless here). |
| sends the request id and the delivery id with the event, in the headers and in the body, and records the id on the delivery | IMPLIED | Finding 3 names both headers, the body field, the delivery record field and the signature over the body as sent. |
| traces a ping and a failed delivery to the request that asked for them | IMPLIED | "Every delivery, including a ping and a failed one … (for a ping, of the request that asked for it)". |
| sends a fresh request id on every call unless the caller supplies one, and the server keeps it | IMPLIED | Finding 4, first sentence. |
| reports the request id on a failed call | IMPLIED | "A failed call raises the usual client error with a `requestId` property". |
| prints the request id with a command line failure | IMPLIED | "The command-line tool prints `requestId` inside the `error` object of its failure output". |
