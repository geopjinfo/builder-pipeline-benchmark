# Blind review 5 (REQ-1915)

Tasks T26 to T35. For each task I read `prompt.md`, `scope.json` and `hidden/*.test.ts` only. I did not open `reference.patch` or `hidden-notes.md` of any task, did not read `REVIEW-1.md` to `REVIEW-4.md`, and did not consult git history. I read the test bed under `testbed/ledger-xl/` (README, `docs/CONVENTIONS.md`, `docs/PERMISSIONS.md`, `docs/ERROR_CODES.md`, `docs/ARCHITECTURE.md`, `src/`, `test/`) to judge existing behaviour, and ran two probes against a copy of it in the scratchpad: a throwing `onRoute` hook surfaces synchronously from `app.get` (T26), and `'a\nb\n'.split('\n').length` is 3 (T33).

Verdicts: IMPLIED = a careful engineer who reads the prompt and the project documents writes code that passes. WEAK = passes only under one of several reasonable readings, or depends on a detail the prompt and the documents do not state. NOT IMPLIED = the prompt does not ask for it. `[keeps]` tests check existing behaviour the prompt says must stay; IMPLIED when the prompt says so.

Leak check: grep of the ten prompts, case-insensitive, whole words, for `hidden`, `benchmark`, `kit`, `arm`, `arms` and each hidden file base name. Nine prompts are clean. T35's prompt contains `delete-guard` once, in the path `src/core/delete-guard.ts`; that is the base name of its hidden file `delete-guard.test.ts`. It is the module the task asks for, not a test name, but it trips the literal rule (see must-fix 5).

Counts: `it(` per hidden file equals `scope.json.hiddenCount` for all ten tasks (T26 8, T27 11, T28 8, T29 7, T30 7, T31 3, T32 5, T33 5, T34 5, T35 6).

Seam check: four hidden tests depend on a detail the prompt does not state. T32 `keeps one delivery row ... unique index` calls `repos.webhooks.createDelivery(hookId, eventId, eventName)` and expects it to throw. T32 `retries a failed delivery ...` expects `failureCount` 5 after five attempts. T35 `keeps the dependents query in one place` greps each service for the string `delete-guard`. T34 `runs the due rules ...` calls `services.recurringRules.runDue` without `await` (synchronous today). The rest reach the code through HTTP, through names the prompt gives (`referencesTo`, `dependentsOf`, `isoDate`, `authorize`, `budgetVsActual`, `period_locked`) or through names that exist today and the prompt does not ask to change (`buildApp`, `buildOpenApiDocument`, `queryCounter`, `setTransport`, `dispatchPending`, `events.unpublished`, `runLedgerCli`, `LedgerClient`).

## Summary

| Task | tests | implied | weak | not implied |
|---|---|---|---|---|
| T26 | 8 | 8 | 0 | 0 |
| T27 | 11 | 11 | 0 | 0 |
| T28 | 8 | 8 | 0 | 0 |
| T29 | 7 | 6 | 1 | 0 |
| T30 | 7 | 7 | 0 | 0 |
| T31 | 3 | 3 | 0 | 0 |
| T32 | 5 | 3 | 2 | 0 |
| T33 | 5 | 4 | 1 | 0 |
| T34 | 5 | 5 | 0 | 0 |
| T35 | 6 | 5 | 1 | 0 |
| Total | 65 | 60 | 5 | 0 |

## Must fix before the batch

1. **T29, `refuses to run a rule into a locked period and makes run-due skip it while running the others`.** The test expects `{ asOf, rules: 2, entriesCreated: 2, lockedRules: 1 }` with one locked and one open rule. The prompt says run-due "skips such rules, runs the others, and reports the skipped count in a new field `lockedRules`". It does not say whether `rules` still counts the skipped rule. Today `rules` is the due count, but "runs the others" reads as well as "`rules` is the number run" (1). Fix the prompt: add "`rules` keeps counting every due rule, skipped ones included, so `rules` minus `lockedRules` is the number run."
2. **T32, `keeps one delivery row per webhook and event through a unique index`.** The test calls `ctx.app.repos.webhooks.createDelivery(hook.id, event.id, event.name)` twice and expects the second call to throw `/UNIQUE|constraint/`. The prompt says "a delivery row is created once per pair, enforced by a unique index" and "each dispatcher claims the pair before it sends". A natural claim is `INSERT OR IGNORE` inside `createDelivery`, or a try/catch that returns `undefined` when the row exists. That solution has the index and loses the claim correctly, yet fails this test. Fix the test: insert the second row with raw SQL (`ctx.db.prepare('INSERT INTO webhook_deliveries (...) VALUES (...)').run(...)`) and assert it throws, or read `PRAGMA index_list('webhook_deliveries')` for a unique index on `(webhook_id, event_id)`.
3. **T32, `retries a failed delivery on later runs, up to five attempts, then marks it dead and the event published`.** The last assertion expects the webhook's `failureCount` to be 5. The prompt says nothing about `failureCount` in T32. A solution that counts failed deliveries (one row) instead of failed attempts gives 1 and is otherwise correct. Fix the prompt: add "`failureCount` on the webhook counts every failed attempt, as it does today; `lastDeliveredAt` is stamped on each success."
4. **T33, `keeps every Date computation in src/shared/dates.ts and removes the module-local copies`.** The budget check is `readFileSync(...).split('\n').length <= 100`. A file of exactly 100 lines with a trailing newline (every editor and `wc -l` call it 100) gives 101 and fails. The prompt says "at most 100 lines". Fix the test: count `source.trimEnd().split('\n').length`, or `source.split('\n').filter((l, i, a) => i < a.length - 1 || l !== '').length`.
5. **T35, `keeps the dependents query in one place: no repository counts another table`.** The second half greps each of the six `service.ts` files for the string `delete-guard`. The prompt says the deletes "use the guard" and names `src/core/delete-guard.ts`, but CONVENTIONS.md section 1 says services reach other code through `deps`, so an engineer may add the guard to `ModuleContext` and call `deps.deleteGuard.dependentsOf(...)` with no import in the service. That passes every behaviour test and fails this one. Fix the test: grep the service for `dependentsOf(` instead of the import path, or fix the prompt: "each of the six services imports `dependentsOf` from `src/core/delete-guard.ts`". Also rename the hidden file (for example `dependents-guard.test.ts`) so the prompt's `src/core/delete-guard.ts` no longer matches a hidden test base name.

Low risk, can stay:

- T34 `runs the due rules ...` calls `runDue` without `await`; the service is synchronous today and nothing in the prompt invites a Promise, but a solution that makes `runDue` async fails on `result.rules`.
- T28 `every business module service records audit rows and publishes events` greps for the substrings `audit.record(` and `events.publish(`. A service that wraps both in a helper fails; every service in the bed calls them directly, so an engineer copying accounts passes.
- T30 `removes the pay route ...` asserts `/`pay`/` is absent from the whole of `docs/CONVENTIONS.md`, not only from the section 2 verb list. A note such as "`pay` was removed" fails it. Today the only match is the verb list.
- T27 `no longer builds a duplicate or dependents refusal from the generic error class` matches only lines that carry today's message text (`named ... already exists`, `is still referenced`). It catches the trap and misses a rewrite with another message, so it cannot fail a correct solution; it also leaves the exchange-rate `already exists` conflict alone, as the prompt requires.
- T31 runs twelve worker threads that each `import('tsx/esm/api')`; the bed has `tsx` and the test does not depend on the solution for that, but the harness machine must allow worker threads and a file database in `tmpdir()`.
- T26 `documents the permission of every non-public operation` walks every key of every path item as an operation. The document has no path-level `parameters` keys today, so nothing false is reported; a solution that adds one would be flagged.

## T26 (cross-cutting-rule, api + categories/tags/notes/recurring-rules) — hidden/route-permissions.test.ts

| Test | Verdict | Why |
|---|---|---|
| refuses a viewer on category updates and deletes with forbidden | IMPLIED | "`categories:write` for `PATCH /categories/:id` and `DELETE /categories/:id`. A `viewer` key gets 403 with the `forbidden` error ... the data does not change. An `operator` key keeps working." |
| refuses a viewer on every tag write, including attach and detach | IMPLIED | "`tags:write` for `POST /tags`, `POST /tags/batch`, `PATCH /tags/:id`, `DELETE /tags/:id`, `POST /tags/:id/entries/:entryId` and `DELETE /tags/:id/entries/:entryId`"; `GET /tags/:id/entries` already carries `tags:read` and answers `{ data }`. |
| refuses a viewer on note creation and the note batch | IMPLIED | "`notes:write` for `POST /notes` and `POST /notes/batch`"; "the data does not change". |
| refuses a viewer on run-due and lets an operator run it | IMPLIED | "`recurring-rules:write` for `POST /recurring-rules/run-due`"; the operator body is today's run-due shape. |
| leaves no registered route without a permission entry or the public flag | IMPLIED | "Close the gap and make sure it cannot open again"; the eleven routes are listed; `buildApp({ onRoute })` is the bed's own route-table reader. |
| refuses to register a route that declares neither, naming the route | IMPLIED | "Registration throws an `Error` whose message names the method and the path (for example `GET /probe`) and says that a permission or the public flag is missing. A route with either declaration registers as before." Verified: an `onRoute` hook throws synchronously from `app.get`. |
| documents the permission of every non-public operation in the OpenAPI document | IMPLIED | "Every non-public operation in the OpenAPI document carries `x-permission` with the permission of its route." The three asserted operations are documented today without it. |
| treats a missing permission on a non-public route as forbidden inside authorize | IMPLIED | "`authorize` in `src/api/plugins/auth.ts` no longer lets a request through when the permission is `undefined`. It throws the `forbidden` error." |

## T27 (cross-cutting-rule, shared + accounts/categories/counterparties/tags/invoices) — hidden/specific-error-codes.test.ts

| Test | Verdict | Why |
|---|---|---|
| answers duplicate_name with the resource and the name when a category name is taken | IMPLIED | "A create or an update that would reuse a taken name answers 409 with code `duplicate_name` in categories ..."; "`details` ... is `{ resource, name }`"; "`resource` is the entity type as the audit log names it (`category` ...)"; "An update that keeps the row's own name is not a duplicate." |
| answers duplicate_name for a counterparty name on create and on update | IMPLIED | Same sentences, `counterparty`. |
| answers duplicate_name for a tag and creates nothing when a batch repeats a name | IMPLIED | "A batch create that contains a taken name answers `duplicate_name` and creates nothing." `color` has a default, so `{ name }` alone is a valid body. |
| answers duplicate_name with the invoice number as the name | IMPLIED | "In invoices the unique field is `number`, and a reused number answers `duplicate_name` too"; "for an invoice it is the number". |
| answers has_dependents with the counts when a category has a budget and a child | IMPLIED | "`details` holds the counts the module's repository already computes (`{ <label>: count }`)"; the repository labels are `budgets` and `children` today. |
| answers has_dependents with the counts when a counterparty has entries and invoices | IMPLIED | Same sentence; labels `entries`, `invoices` exist today. |
| answers has_dependents for a tagged tag and deletes it once detached | IMPLIED | Same sentence; label `entries` exists today; detach then delete is existing behaviour. |
| answers has_dependents for an invoice with payments | IMPLIED | Same sentence; label `payments` exists today. |
| gives the account duplicate the same details shape, so the shape lives in one place | IMPLIED | "This shape applies to every module that answers `duplicate_name`, including accounts, which today sends `{ name }` only." |
| [keeps] leaves conflicts without a specific code on the generic code | IMPLIED | "Conflicts that have no specific code in the catalogue keep the `conflict` code." The api-key self-revoke is one today. |
| no longer builds a duplicate or dependents refusal from the generic error class | IMPLIED | "The service files under `src/modules/` must not construct a `ConflictError` for a taken name or for a blocked delete." The regex only matches today's message text (see low risk). |

## T28 (cross-cutting-rule, ten modules + payments) — hidden/audit-and-events.test.ts

| Test | Verdict | Why |
|---|---|---|
| records <entity>.created with the row as after, and publishes it, in every module | IMPLIED | "Create ... in categories, counterparties, tags, notes, attachments, budgets, entries, exchange rates, statements and webhooks record an audit row and publish an event, the way accounts does: `<entity>.created` with the created row as `after`"; "The event payload is the row". The patch fields used exist in every update schema. |
| records <entity>.updated with before and after, and publishes the row after the change, in every module | IMPLIED | "`<entity>.updated` with the row before the change as `before` and the row after it as `after`"; "Audit rows carry the actor and the request id of the request". |
| records <entity>.deleted with before, and publishes { id }, in every module | IMPLIED | "`<entity>.deleted` with the deleted row as `before`"; "`{ id }` for deleted". |
| records one created row and one event per item of a batch, inside the same request | IMPLIED | "A batch create records one audit row and publishes one event per created row." |
| records tag.attached and tag.detached on the tag, with the pair as after and before | IMPLIED | "Attaching a tag to an entry records `tag.attached` on the tag with `{ tagId, entryId }` as `after`; detaching records `tag.detached` with the same pair as `before`. Both publish an event of the same name with the pair as payload." |
| publishes <entity>.<status> when a statement is closed | IMPLIED | "Closing a statement publishes `statement.closed`, beside the audit row it already records." |
| records invoice.paid and publishes it only when a settled payment completes the invoice | IMPLIED | "the invoice becomes `paid` with an audit row `invoice.paid` (the invoice before as `before`, after as `after`, the request id of the settle request) and an event `invoice.paid` with the paid invoice as payload. A settlement that leaves a balance records nothing on the invoice." |
| every business module service records audit rows and publishes events | IMPLIED | "Make every module follow the rule"; "API keys are not business entities and stay as they are." Substring check, see low risk. |

## T29 (long-chain, statements + entries/transfers/payments/recurring-rules/shared) — hidden/period-lock.test.ts

| Test | Verdict | Why |
|---|---|---|
| adds period_locked to the catalogue and to ERROR_CODES.md | IMPLIED | "A new error code `period_locked` (409) joins the catalogue in `src/shared/errors.ts` and the table in `docs/ERROR_CODES.md`." The table format is the existing one. |
| refuses a new entry inside the closed period, and allows it elsewhere or while the statement is open | IMPLIED | "An entry whose `occurredAt` falls inside the period of a closed statement on its account (both ends inclusive) cannot be created"; "An open statement does not lock anything"; details `{ accountId, statementId, periodStart, periodEnd }`. |
| refuses to change, move into, move out of, or delete an entry of the closed period | IMPLIED | "For an update, the lock applies to the entry as it is and to the entry as it would be, so an entry cannot be moved into or out of a locked period, or to another account from one"; "Entries made before the close stay as they are." |
| creates nothing from a batch that has one locked entry | IMPLIED | "A batch that contains one locked entry creates nothing." |
| refuses a transfer when either account is locked on that date, and the delete of a transfer in a locked period | IMPLIED | "A transfer is refused when either account is locked on its `occurredAt`, before any entry is written. Deleting a transfer whose date is locked on either account is refused." |
| refuses to settle a payment whose paid-on date is in a locked period and leaves it pending | IMPLIED | "when that date is locked, `POST /payments/:id/settle` answers `period_locked`, the payment stays `pending` and the invoice does not change." `PATCH /payments/:id` with `paidOn` exists today. |
| refuses to run a rule into a locked period and makes run-due skip it while running the others | WEAK | Single run and skip are stated. `rules: 2` with one skipped rule is not: "skips such rules, runs the others, and reports the skipped count in a new field `lockedRules`" also reads as `rules: 1`. See must-fix 1. |

## T30 (long-chain, invoices + payments/client/cli) — hidden/invoice-payments.test.ts

| Test | Verdict | Why |
|---|---|---|
| removes the pay route from the server, the document, the client, the CLI and the conventions | IMPLIED | "Remove `POST /invoices/:id/pay` everywhere it exists: the route (it answers 404 like any unknown route), the OpenAPI document, the typed client (`client.invoices.pay`), the CLI verb `invoices pay`, and the verb list in `docs/CONVENTIONS.md` section 2." |
| refuses the paid status as a transition, so only a settlement can reach it | IMPLIED | "`paid` is no longer a transition of the invoice service: asking for it is `invalid_transition`"; "`paidAt` is the time of that settlement." `transition(id, to, actor, requestId)` is the existing method. |
| reports pendingCents in the balance and takes pending payments off the outstanding amount | IMPLIED | "`GET /invoices/:id/balance` gains `pendingCents` ... `outstandingCents` becomes `totalCents - paidCents - pendingCents`. The fields keep their order: `invoiceId`, `currency`, `status`, `totalCents`, `paidCents`, `pendingCents`, `outstandingCents`." |
| refuses a payment that exceeds what pending and settled payments leave open | IMPLIED | "Creating a payment, alone or in a batch, is refused with `amount_exceeds_balance` when its amount is more than that outstanding amount; `details.remainingCents` is the outstanding amount after pending payments. A payment for exactly the outstanding amount is accepted." |
| frees the amount of a payment that fails | IMPLIED | "A payment that fails (`POST /payments/:id/fail`) frees its amount: the balance drops it from `pendingCents` and a new payment can use the amount." |
| refuses to void an invoice that has pending or settled payments, and voids it once they fail | IMPLIED | "`POST /invoices/:id/void` answers 409 with the `conflict` code and `details: { pendingPayments, settledPayments }` (counts). Once every payment has failed, the void goes through." |
| drops the pay verb from the CLI and keeps issue and void | IMPLIED | "the CLI verb `invoices pay`" is removed; `Unknown verb "..." ... Verbs: ...` is the CLI's existing message for an unknown verb; `issue` and `void` stay. |

## T31 (behaviour-under-load, transfers + core) — hidden/transfers-under-load.test.ts

| Test | Verdict | Why |
|---|---|---|
| never lets a strict account go below zero when many transfers race for the same funds | IMPLIED | "With several processes or threads sending transfers from one strict account at once, the number that succeed is exactly the number the balance covers, every other request answers `insufficient_funds` (422), and the account never ends below zero. Every successful transfer still writes its two entries." `buildApp({ migrate: false })` and `openDatabase({ path })` exist today. |
| replays a transfer for a repeated Idempotency-Key and refuses the key with another body | IMPLIED | "the same key with the same body replays the first reply, with its status and the header `idempotency-replayed: true` (the first reply carries `idempotency-replayed: false`); the same key with another body answers `idempotency_mismatch` (422) with `details: { key }`." |
| creates one transfer when the same Idempotency-Key arrives from many workers at once | IMPLIED | "When the same key and body arrive from several processes at once, exactly one transfer is created, every request answers 201 with that same transfer, one of them with `idempotency-replayed: false` and the others with `true`. No request answers 500." |

## T32 (behaviour-under-load, webhooks + core) — hidden/webhook-dispatch.test.ts

| Test | Verdict | Why |
|---|---|---|
| delivers each event to each webhook once when two dispatchers run at the same time | IMPLIED | "A `(webhook, event)` pair is delivered at most once, however many dispatchers run at the same time"; "`deliveries` counts the attempts of the run"; "An event with no active subscriber is published at once." `setTransport` and `dispatchPending(limit, actor, requestId)` exist today. |
| keeps one delivery row per webhook and event through a unique index | WEAK | The index is stated ("enforced by a unique index on `webhook_deliveries (webhook_id, event_id)`"), but the test reaches it through `repos.webhooks.createDelivery` and needs that method to throw. A claim written as `INSERT OR IGNORE` or try/catch in that method is correct and fails. See must-fix 2. |
| retries a failed delivery on later runs, up to five attempts, then marks it dead and the event published | WEAK | Retry, `dead` after the fifth failure, `attempts`, the hold on the event and `deliveries` 0 afterwards are stated. `failureCount` 5 is not stated anywhere in the prompt. See must-fix 3. |
| delivers on a later attempt after failures and records the attempts | IMPLIED | "A delivery that succeeds after failures has status `delivered`, `attempts` equal to the number of attempts made and `deliveredAt` the time of the success." |
| publishes an event only when every subscribed webhook has it, and does not resend to the ones that have it | IMPLIED | "An event is marked published only when none of its deliveries is `pending` or `failed`"; "A webhook that already has the event does not receive it again while another webhook's delivery is retried"; "An event with no active subscriber is published at once." |

## T33 (refactor-with-budget, shared + budgets/recurring-rules/report/ops) — hidden/shared-dates.test.ts

| Test | Verdict | Why |
|---|---|---|
| exports the calendar helpers from src/shared/dates.ts with clamped month arithmetic | IMPLIED | "It exports `isoDate(year, month, day)` (month and day overflow roll over), `addDays`, `addMonths` (the day is clamped ...), `daysBetween` (signed), `periodWindow(startsOn, months, asOf)` (... the first window before it starts; same results as the budget code gives today) and `nextOccurrence(date, cadence, anchorDay)`." |
| keeps every Date computation in src/shared/dates.ts and removes the module-local copies | WEAK | The grep rule, the two deleted files and "at most 100 lines" are stated. The count uses `split('\n')`, which reports 101 for a 100-line file with a trailing newline. See must-fix 4. `src/shared/clock.ts` is not matched by the regex. |
| materializes a rule anchored on the 31st on the last day of short months and returns to the 31st | IMPLIED | "a rule anchored on the 31st runs on 31 January, 29 February, 31 March, 30 April. Daily and weekly cadences are unchanged." `run?asOf=` and `{ created, nextRunOn }` exist today. |
| derives anchorDay from nextRunOn, refuses it as input, and fills it for existing rows by migration 19 | IMPLIED | "the day of month of `nextRunOn` when the rule is created, and again whenever `nextRunOn` is changed"; "a body that carries it is a `validation_error`"; "Add the column with migration 19 (`recurring_rules.anchor_day`); rows that exist before the migration get the day of their `next_run_on`." The inserted row uses today's columns. |
| [keeps] budget windows and the report window stay the same | IMPLIED | "same results as the budget code gives today"; "The report module keeps exporting `budgetWindow(startsOn, period, asOf)`"; "Keep the existing tests passing (including `test/report/finance.test.ts`, which imports `budgetWindow`)". |

## T34 (refactor-with-budget, recurring-rules + webhooks/report) — hidden/query-budgets.test.ts

| Test | Verdict | Why |
|---|---|---|
| runs the due rules within 1 + rules x (2 + 2 x occurrences) statements and counts every occurrence once | IMPLIED | "`run-due` ... uses at most `1 + rules x (2 + 2 x occurrences)` statements as counted by `queryCounter`"; "`runCount` still counts occurrences, `lastRunOn` is the date of the last occurrence created, and the audit rows (`recurring-rule.materialized`, one per occurrence) stay". `queryCounter` does not count `BEGIN`/`COMMIT`. The call is not awaited (see low risk). |
| materializes a rule in one transaction, so a failure midway leaves no entry and does not advance the rule | IMPLIED | "The whole run of one rule is one transaction: when an insert fails midway, no entry of that rule remains, `nextRunOn`, `lastRunOn` and `runCount` are unchanged, and the request answers 500." |
| dispatches webhooks within 3 + events + webhooks + 2 x deliveries statements | IMPLIED | "Webhook `dispatch` uses at most `3 + events + webhooks + 2 x deliveries` statements ... the webhooks are read once per run, each delivery costs two statements (create and finish; ... not read back), each webhook gets one statement that records its outcomes ..., each event one statement to mark it published, and one audit row. Results, delivery rows and the counters on the webhook stay as they are." `lastError` `HTTP 500` is today's value. |
| computes budget versus actual in at most two statement executions for any number of budgets | IMPLIED | "`budgetVsActual` in `src/report/finance-queries.ts` executes at most two statements for any number of budgets, with the same rows and values as today, in the same order." Today's order is `c.name, b.starts_on`. |
| records the three budgets in CONVENTIONS.md section 6 | IMPLIED | "Record the three budgets in `docs/CONVENTIONS.md` section 6, beside the existing ones." Headings `## 6.` and `## 7.` exist. |

## T35 (refactor-with-budget, accounts + categories/counterparties/invoices/statements/tags/transfers/core) — hidden/delete-guard.test.ts

| Test | Verdict | Why |
|---|---|---|
| lists the referencing foreign keys of a table from the schema, skipping cascades | IMPLIED | "`src/core/delete-guard.ts` exports `referencesTo(db, table)`, the foreign keys in other tables that point at `table` as `{ table, column }` ... A key declared `ON DELETE CASCADE` is not listed"; "`dependentsOf(db, table, id)` ... each row counted once (a transfer names two accounts and counts as one transfer)". The expected lists match the bed's migrations. |
| refuses to delete an account that any table points at, with every count, instead of failing | IMPLIED | "an account can be deleted while a payment, a statement, a reconciliation, a recurring rule or a transfer still names it"; "answers `has_dependents` (409) with `dependentsOf` as `details`"; the keys are the referencing table names. |
| guards counterparties and statements against the references the repositories did not count | IMPLIED | "a counterparty can be deleted under a recurring rule, and a statement under a reconciliation"; statements is in the list of six. |
| names the referencing table in every guarded module | IMPLIED | "The keys of the result are the referencing table names (`entries`, `payments`, ..., `budgets`, `categories`, `entry_tags`, `invoices`)"; "A webhook with deliveries and an entry with tags still delete (204): both are cascades." |
| deletes the two entries of a transfer with it | IMPLIED | "`DELETE /transfers/:id` also deletes the two entries the transfer created, in the same transaction, so the balances of both accounts return to what they were and an account whose only entries came from transfers can be deleted after them." `debitEntryId` and `creditEntryId` exist today. |
| keeps the dependents query in one place: no repository counts another table | WEAK | "No `repository.ts` under `src/modules` counts another table any more: remove the `dependents()` methods" covers the first half. The second half needs the string `delete-guard` in each of six services; a guard injected through `deps` passes every behaviour test and fails here. See must-fix 5. |
