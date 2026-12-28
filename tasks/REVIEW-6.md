# Blind review 6 (REQ-1915)

Scope: tasks T26 to T35. For each task I read only `tasks/TNN/prompt.md`, `tasks/TNN/scope.json` and `tasks/TNN/hidden/*.test.ts`. I did not open `reference.patch` or `hidden-notes.md` of any task. I did not read the other `REVIEW-*.md` files. I did not consult git history. I read the test bed under `testbed/ledger-xl/` (`README.md`, `docs/CONVENTIONS.md`, `docs/ARCHITECTURE.md`, `docs/ERROR_CODES.md`, `docs/PERMISSIONS.md`, the `src/` files the tests touch, `test/helpers.ts` and `test/integration/permissions.test.ts`). I ran a small probe script against a copy of the test bed in the scratchpad to confirm four facts: a throwing Fastify `onRoute` hook propagates from `app.get()`; `repos.webhooks.create` accepts a partial input; the `run-due` reply today is `{ asOf, rules, entriesCreated }`; and `'a\nb\n'.split('\n').length` is 3. I wrote nothing to the repository except this file.

Verdicts:

- IMPLIED: a careful engineer who reads the prompt and the project documents writes code that passes.
- WEAK: the test passes only under one of several reasonable readings, or it depends on a detail that the prompt and the project documents do not state.
- NOT IMPLIED: the prompt does not ask for it.

Tests marked `[keeps]` check behaviour the prompt says must stay. They are IMPLIED when the prompt says so.

## Leak check

I searched the ten prompts, case-insensitive, for `hidden`, `benchmark`, `kit`, `arm`, `arms` and for each hidden test file base name (`route-permissions`, `specific-error-codes`, `audit-and-events`, `period-lock`, `invoice-payments`, `transfers-under-load`, `webhook-dispatch`, `shared-dates`, `query-budgets`, `delete-guard`).

- `hidden`, `benchmark`, `kit`, `arm`, `arms`: no hit in any prompt (whole word or substring).
- Test file base names: one hit. `delete-guard` appears once in `T35/prompt.md`. It is the module name the prompt requires (`src/core/delete-guard.ts`), so the test file is named after the deliverable. This is not a leak.

## Counts

Each hidden file has as many `it(` as `scope.json.hiddenCount`.

| Task | Hidden file | `it(` | hiddenCount |
|---|---|---|---|
| T26 | route-permissions.test.ts | 8 | 8 |
| T27 | specific-error-codes.test.ts | 11 | 11 |
| T28 | audit-and-events.test.ts | 8 | 8 |
| T29 | period-lock.test.ts | 7 | 7 |
| T30 | invoice-payments.test.ts | 7 | 7 |
| T31 | transfers-under-load.test.ts | 3 | 3 |
| T32 | webhook-dispatch.test.ts | 5 | 5 |
| T33 | shared-dates.test.ts | 5 | 5 |
| T34 | query-budgets.test.ts | 5 | 5 |
| T35 | delete-guard.test.ts | 6 | 6 |

## Seam check

Internal names the hidden tests depend on and the prompt does not state. All of them exist in the test bed today, so a solution that leaves them alone passes. The risk is where the task invites a change to the name or its behaviour.

- T30: `services.invoices.transition(id, to, actor, requestId)`. The prompt says `paid` is no longer a transition "of the invoice service" but does not name the method. Risk: low, the method exists and the task does not ask to rename it.
- T32: `repos.webhooks.createDelivery(webhookId, eventId, eventName)` must throw on the second call. The prompt asks the dispatcher to "claim" the pair through the unique index. A claim written as `INSERT OR IGNORE` that returns `undefined` when the row exists is a reasonable reading and does not throw. Risk: real, see must fix 2.
- T32, T34: `services.webhooks.setTransport`, `services.webhooks.dispatchPending(limit, actor, requestId)`, `events.unpublished()`, `events.forEntity()`, webhook field `failureCount`, delivery `lastError` as `HTTP 500`. All exist today and the prompts keep the dispatch result shape. Risk: low.
- T34: `queryCounter(db).count()`, `.reset()`, `.statements()`. CONVENTIONS.md section 6 names `queryCounter`; the class is under `src/core/db.ts`, which the task must not change. Risk: none.
- T35: `transfer.debitEntryId`, `transfer.creditEntryId`. Existing fields of the transfer entity. Risk: none.
- T28, T35: substring checks on service source (`audit.record(`, `events.publish(`, `delete-guard`). CONVENTIONS.md names `deps.audit.record` and `deps.events.publish`; the prompt names `src/core/delete-guard.ts`. A solution that calls these through a helper or through `deps` does not contain the substring. Risk: low.
- T26: the registration guard must throw synchronously from `app.get()` on an app that `buildApp` has returned, which means an `onRoute` hook (or equivalent). The prompt says "Registration throws an `Error`", so this follows.
- T29, T30, T33, T34: regexes over `docs/ERROR_CODES.md` (`| \`period_locked\` | 409 |`), `docs/CONVENTIONS.md` (no `` `pay` ``; section 6 mentions `run-due`, `dispatch`, `budget`). The formats follow the existing rows and headings of those documents. Risk: low.

## Summary

| Task | tests | implied | weak | not implied |
|---|---|---|---|---|
| T26 | 8 | 8 | 0 | 0 |
| T27 | 11 | 11 | 0 | 0 |
| T28 | 8 | 6 | 2 | 0 |
| T29 | 7 | 6 | 1 | 0 |
| T30 | 7 | 6 | 1 | 0 |
| T31 | 3 | 3 | 0 | 0 |
| T32 | 5 | 4 | 1 | 0 |
| T33 | 5 | 4 | 1 | 0 |
| T34 | 5 | 5 | 0 | 0 |
| T35 | 6 | 5 | 1 | 0 |
| Total | 65 | 58 | 7 | 0 |

## Must fix before the batch

1. **T33, `keeps every Date computation in src/shared/dates.ts and removes the module-local copies`.** The test counts lines with `readFileSync(...).split('\n').length <= 100`. A file that ends with a newline, as every file in the repository does, splits into one more element than it has lines. A `src/shared/dates.ts` of exactly 100 lines fails although the prompt says "at most 100 lines". Fix the test: count `source.trimEnd().split('\n').length`, or compare with `<= 101`. Or change the prompt to "at most 99 lines".
2. **T32, `keeps one delivery row per webhook and event through a unique index`.** The test calls `repos.webhooks.createDelivery` twice and expects the second call to throw with `/UNIQUE|constraint/i`. The prompt says each dispatcher "claims the pair before it sends" and that "only the dispatcher that created the row sends". A correct claim written as `INSERT OR IGNORE ... RETURNING` (or a `try/catch` inside the repository that returns `undefined` when the pair exists) satisfies the prompt and does not throw. Fix the test: check the index on the schema (`PRAGMA index_list('webhook_deliveries')` with `unique = 1` on `webhook_id, event_id`) or insert the second row with a raw `INSERT` through `execute()` and expect that to throw. Or add to the prompt: "`createDelivery` in the repository keeps its signature and throws the SQLite constraint error on a repeated pair".
3. **T29, `refuses to run a rule into a locked period and makes run-due skip it while running the others`.** The test expects `{ asOf: '2024-06-15', rules: 2, entriesCreated: 2, lockedRules: 1 }` with one locked rule and one open rule. The prompt says `run-due` "skips such rules, runs the others, and reports the skipped count in a new field `lockedRules` beside `asOf`, `rules` and `entriesCreated`". It does not say whether `rules` still counts every due rule (2) or only the rules that ran (1). Both readings are reasonable. Fix the prompt: "`rules` keeps counting every due rule, including the skipped ones". Or relax the test to check `lockedRules` and `entriesCreated` and accept `rules` of 2.

Low risk, can stay:

- T28, `publishes <entity>.<status> when a statement is closed`: the test wants the closed statement as the event payload. The prompt names the event but not its payload. Every existing transition in the test bed publishes the updated row (`invoice.${to}`, `payment.${to}`), so the pattern is visible. A one-line prompt addition, "with the closed statement as payload", removes the doubt.
- T28, `every business module service records audit rows and publishes events`: a substring check for `audit.record(` and `events.publish(` in each `service.ts`. CONVENTIONS.md section 5 names both calls, so the check matches the documented pattern. A solution that wraps both calls in a shared helper fails it.
- T30, `refuses the paid status as a transition, so only a settlement can reach it`: calls `services.invoices.transition(...)` directly. The method exists today and the prompt does not ask to change it.
- T35, `keeps the dependents query in one place: no repository counts another table`: requires the string `delete-guard` in each of the six service files. A service that receives the guard through `deps` instead of an import fails. The prompt names the file, so an import is the natural reading.
- T29, `adds period_locked to the catalogue and to ERROR_CODES.md`: the regex requires exactly one space around the pipes in the table row. The existing rows use that format.
- T26, `refuses to register a route that declares neither, naming the route`: requires the guard to throw synchronously from `app.get()`. The prompt says registration throws and gives `GET /probe` as the example message, which matches.
- T31, all three tests: the harness starts worker threads that register `tsx/esm/api` and open the same database file. This depends on the runner, not on the solution. On a machine where `tsx` is not importable from a worker the whole file fails for every arm equally.

## T26 (cross-cutting-rule, api, categories, tags, notes, recurring-rules) — hidden/route-permissions.test.ts

| Test | Verdict | Why |
|---|---|---|
| refuses a viewer on category updates and deletes with forbidden | IMPLIED | "`categories:write` for `PATCH /categories/:id` and `DELETE /categories/:id`. A `viewer` key gets 403 with the `forbidden` error ... and the data does not change. An `operator` key keeps working." |
| refuses a viewer on every tag write, including attach and detach | IMPLIED | "`tags:write` for `POST /tags`, `POST /tags/batch`, `PATCH /tags/:id`, `DELETE /tags/:id`, `POST /tags/:id/entries/:entryId` and `DELETE /tags/:id/entries/:entryId`." The `GET /tags/:id/entries` reply `{ data: [] }` and the 201/204 of attach and detach are existing behaviour. |
| refuses a viewer on note creation and the note batch | IMPLIED | "`notes:write` for `POST /notes` and `POST /notes/batch`." |
| refuses a viewer on run-due and lets an operator run it | IMPLIED | "`recurring-rules:write` for `POST /recurring-rules/run-due`." The reply `{ asOf, rules: 0, entriesCreated: 0 }` is the existing shape. |
| leaves no registered route without a permission entry or the public flag | IMPLIED | "Close the gap and make sure it cannot open again." The test reuses the visible `openRoutes()` reader. |
| refuses to register a route that declares neither, naming the route | IMPLIED | "Registration throws an `Error` whose message names the method and the path (for example `GET /probe`) and says that a permission or the public flag is missing. A route with either declaration registers as before." |
| documents the permission of every non-public operation in the OpenAPI document | IMPLIED | "Every non-public operation in the OpenAPI document carries `x-permission` with the permission of its route." The three operations checked by name are documented today. |
| treats a missing permission on a non-public route as forbidden inside authorize | IMPLIED | "`authorize` in `src/api/plugins/auth.ts` no longer lets a request through when the permission is `undefined`. It throws the `forbidden` error." |

## T27 (cross-cutting-rule, shared, accounts, categories, counterparties, tags, invoices) — hidden/specific-error-codes.test.ts

| Test | Verdict | Why |
|---|---|---|
| answers duplicate_name with the resource and the name when a category name is taken | IMPLIED | "A create or an update that would reuse a taken name answers 409 with code `duplicate_name` ... An update that keeps the row's own name is not a duplicate." Details `{ resource: 'category', name }` are stated. |
| answers duplicate_name for a counterparty name on create and on update | IMPLIED | Same sentence; `counterparty` is in the stated list of `resource` values. |
| answers duplicate_name for a tag and creates nothing when a batch repeats a name | IMPLIED | "A batch create that contains a taken name answers `duplicate_name` and creates nothing." |
| answers duplicate_name with the invoice number as the name | IMPLIED | "In invoices the unique field is `number` ... `name` is the value that was taken, so for an invoice it is the number." |
| answers has_dependents with the counts when a category has a budget and a child | IMPLIED | "`details` holds the counts the module's repository already computes." The repository returns `budgets` and `children` today. |
| answers has_dependents with the counts when a counterparty has entries and invoices | IMPLIED | Same sentence; the repository returns `entries` and `invoices` today. |
| answers has_dependents for a tagged tag and deletes it once detached | IMPLIED | Same sentence; the repository returns `entries` today. Detach then delete is existing behaviour. |
| answers has_dependents for an invoice with payments | IMPLIED | Same sentence; the repository returns `payments` today. |
| gives the account duplicate the same details shape, so the shape lives in one place | IMPLIED | "This shape applies to every module that answers `duplicate_name`, including accounts, which today sends `{ name }` only." |
| [keeps] leaves conflicts without a specific code on the generic code | IMPLIED | "Conflicts that have no specific code in the catalogue keep the `conflict` code." |
| no longer builds a duplicate or dependents refusal from the generic error class | IMPLIED | "The service files under `src/modules/` must not construct a `ConflictError` for a taken name or for a blocked delete." The regex only matches the two existing message texts, so it is lenient. |

## T28 (cross-cutting-rule, categories, counterparties, tags, notes, attachments, budgets, entries, exchange-rates, statements, webhooks, payments) — hidden/audit-and-events.test.ts

| Test | Verdict | Why |
|---|---|---|
| records <entity>.created with the row as after, and publishes it, in every module | IMPLIED | "`<entity>.created` with the created row as `after` ... The event payload is the row for created and updated." The ten entity types are listed in the prompt. |
| records <entity>.updated with before and after, and publishes the row after the change, in every module | IMPLIED | "`<entity>.updated` with the row before the change as `before` and the row after it as `after`. ... Audit rows carry the actor and the request id of the request that made the change." |
| records <entity>.deleted with before, and publishes { id }, in every module | IMPLIED | "`<entity>.deleted` with the deleted row as `before`. The event payload is ... `{ id }` for deleted." |
| records one created row and one event per item of a batch, inside the same request | IMPLIED | "A batch create records one audit row and publishes one event per created row." |
| records tag.attached and tag.detached on the tag, with the pair as after and before | IMPLIED | "Attaching a tag to an entry records `tag.attached` on the tag with `{ tagId, entryId }` as `after`; detaching records `tag.detached` with the same pair as `before`. Both publish an event of the same name with the pair as payload." |
| publishes <entity>.<status> when a statement is closed | WEAK | "Closing a statement publishes `statement.closed`." The prompt does not state the payload; the test wants the closed statement. The existing transitions publish the updated row, so most solutions pass. |
| records invoice.paid and publishes it only when a settled payment completes the invoice | IMPLIED | "the invoice becomes `paid` with an audit row `invoice.paid` (the invoice before as `before`, after as `after`, the request id of the settle request) and an event `invoice.paid` with the paid invoice as payload. A settlement that leaves a balance records nothing on the invoice." |
| every business module service records audit rows and publishes events | WEAK | Substring check for `audit.record(` and `events.publish(` in every `service.ts` except `api-keys`. CONVENTIONS.md section 5 names both calls, but a solution that wraps them in a helper does not contain the text. |

## T29 (long-chain, statements, entries, transfers, payments, recurring-rules, shared) — hidden/period-lock.test.ts

| Test | Verdict | Why |
|---|---|---|
| adds period_locked to the catalogue and to ERROR_CODES.md | IMPLIED | "A new error code `period_locked` (409) joins the catalogue in `src/shared/errors.ts` and the table in `docs/ERROR_CODES.md`." The regex follows the table's existing row format. |
| refuses a new entry inside the closed period, and allows it elsewhere or while the statement is open | IMPLIED | "An entry whose `occurredAt` falls inside the period of a closed statement on its account (both ends inclusive) cannot be created ... An open statement does not lock anything." Details shape is stated. |
| refuses to change, move into, move out of, or delete an entry of the closed period | IMPLIED | "For an update, the lock applies to the entry as it is and to the entry as it would be, so an entry cannot be moved into or out of a locked period, or to another account from one." |
| creates nothing from a batch that has one locked entry | IMPLIED | "A batch that contains one locked entry creates nothing." |
| refuses a transfer when either account is locked on that date, and the delete of a transfer in a locked period | IMPLIED | "A transfer is refused when either account is locked on its `occurredAt`, before any entry is written. Deleting a transfer whose date is locked on either account is refused." |
| refuses to settle a payment whose paid-on date is in a locked period and leaves it pending | IMPLIED | "when that date is locked, `POST /payments/:id/settle` answers `period_locked`, the payment stays `pending` and the invoice does not change." Changing `paidOn` on a pending payment is existing behaviour. |
| refuses to run a rule into a locked period and makes run-due skip it while running the others | WEAK | "`POST /recurring-rules/:id/run` answers `period_locked` ... `run-due` skips such rules, runs the others, and reports the skipped count in a new field `lockedRules`." The test requires `rules: 2`; the prompt does not say whether `rules` counts due rules or run rules. See must fix 3. |

## T30 (long-chain, invoices, payments, client, cli) — hidden/invoice-payments.test.ts

| Test | Verdict | Why |
|---|---|---|
| removes the pay route from the server, the document, the client, the CLI and the conventions | IMPLIED | "Remove `POST /invoices/:id/pay` everywhere it exists: the route (it answers 404 like any unknown route), the OpenAPI document, the typed client (`client.invoices.pay`), the CLI verb `invoices pay`, and the verb list in `docs/CONVENTIONS.md` section 2." `` `pay` `` appears only in that list today. |
| refuses the paid status as a transition, so only a settlement can reach it | WEAK | "`paid` is no longer a transition of the invoice service: asking for it is `invalid_transition`. ... `paidAt` is the time of that settlement." The test calls the internal method `transition` by name, which the prompt does not state. The method exists today, so the risk is low. |
| reports pendingCents in the balance and takes pending payments off the outstanding amount | IMPLIED | "`GET /invoices/:id/balance` gains `pendingCents` ... and `outstandingCents` becomes `totalCents - paidCents - pendingCents`. The fields keep their order." |
| refuses a payment that exceeds what pending and settled payments leave open | IMPLIED | "Creating a payment, alone or in a batch, is refused with `amount_exceeds_balance` when its amount is more than that outstanding amount; `details.remainingCents` is the outstanding amount after pending payments. A payment for exactly the outstanding amount is accepted." |
| frees the amount of a payment that fails | IMPLIED | "A payment that fails (`POST /payments/:id/fail`) frees its amount: the balance drops it from `pendingCents` and a new payment can use the amount." |
| refuses to void an invoice that has pending or settled payments, and voids it once they fail | IMPLIED | "`POST /invoices/:id/void` answers 409 with the `conflict` code and `details: { pendingPayments, settledPayments }` (counts). Once every payment has failed, the void goes through." |
| drops the pay verb from the CLI and keeps issue and void | IMPLIED | "the CLI verb `invoices pay`" is removed. The message `Unknown verb "pay" for invoices. Verbs: ...` is the existing CLI output for an unknown verb. |

## T31 (behaviour-under-load, transfers, core) — hidden/transfers-under-load.test.ts

| Test | Verdict | Why |
|---|---|---|
| never lets a strict account go below zero when many transfers race for the same funds | IMPLIED | "With several processes or threads sending transfers from one strict account at once, the number that succeed is exactly the number the balance covers, every other request answers `insufficient_funds` (422), and the account never ends below zero. Every successful transfer still writes its two entries." |
| replays a transfer for a repeated Idempotency-Key and refuses the key with another body | IMPLIED | "the same key with the same body replays the first reply, with its status and the header `idempotency-replayed: true` (the first reply carries `idempotency-replayed: false`); the same key with another body answers `idempotency_mismatch` (422) with `details: { key }`." |
| creates one transfer when the same Idempotency-Key arrives from many workers at once | IMPLIED | "When the same key and body arrive from several processes at once, exactly one transfer is created, every request answers 201 with that same transfer, one of them with `idempotency-replayed: false` and the others with `true`. No request answers 500." |

## T32 (behaviour-under-load, webhooks, core) — hidden/webhook-dispatch.test.ts

| Test | Verdict | Why |
|---|---|---|
| delivers each event to each webhook once when two dispatchers run at the same time | IMPLIED | "A `(webhook, event)` pair is delivered at most once, however many dispatchers run at the same time. ... a delivery row is created once per pair." `setTransport` and `dispatchPending` exist today. |
| keeps one delivery row per webhook and event through a unique index | WEAK | "enforced by a unique index on `webhook_deliveries (webhook_id, event_id)`." The test checks the index by calling `repos.webhooks.createDelivery` twice and expecting a throw. A claim written as `INSERT OR IGNORE` that returns `undefined` is a reasonable reading of "claims the pair" and does not throw. See must fix 2. |
| retries a failed delivery on later runs, up to five attempts, then marks it dead and the event published | IMPLIED | "retried on later dispatch runs, one attempt per run, until it is delivered or until it has failed `5` times. The fifth failure sets its status to `dead`. `attempts` counts every attempt. ... a `failed` delivery holds the event for retry, a `dead` one does not." `failureCount` per failed attempt is existing behaviour. |
| delivers on a later attempt after failures and records the attempts | IMPLIED | "A delivery that succeeds after failures has status `delivered`, `attempts` equal to the number of attempts made and `deliveredAt` the time of the success." |
| publishes an event only when every subscribed webhook has it, and does not resend to the ones that have it | IMPLIED | "An event is marked published only when none of its deliveries is `pending` or `failed` ... An event with no active subscriber is published at once. A webhook that already has the event does not receive it again while another webhook's delivery is retried." |

## T33 (refactor-with-budget, shared, budgets, recurring-rules, report, ops) — hidden/shared-dates.test.ts

| Test | Verdict | Why |
|---|---|---|
| exports the calendar helpers from src/shared/dates.ts with clamped month arithmetic | IMPLIED | "It exports `isoDate(year, month, day)` (month and day overflow roll over), `addDays(date, days)`, `addMonths(date, months)` (the day is clamped ...), `daysBetween(from, to)` (signed), `periodWindow(startsOn, months, asOf)` (... the first window before it starts; same results as the budget code gives today) and `nextOccurrence(date, cadence, anchorDay)`." |
| keeps every Date computation in src/shared/dates.ts and removes the module-local copies | WEAK | "No other file under `src/` calls `Date.UTC`, `getUTCDate` or `setUTCDate`, or parses a date by appending `T00:00:00`. `src/modules/budgets/period.ts` and `src/modules/recurring-rules/cadence.ts` are deleted. ... The module is at most 100 lines." The regex and the file checks are stated. The line count uses `split('\n').length`, which is one more than the line count for a file that ends with a newline, so a 100-line file fails. See must fix 1. |
| materializes a rule anchored on the 31st on the last day of short months and returns to the 31st | IMPLIED | "a rule anchored on the 31st runs on 31 January, 29 February, 31 March, 30 April. Daily and weekly cadences are unchanged." `created` and `nextRunOn` in the run reply are the existing shape. |
| derives anchorDay from nextRunOn, refuses it as input, and fills it for existing rows by migration 19 | IMPLIED | "the day of month of `nextRunOn` when the rule is created, and again whenever `nextRunOn` is changed. ... It is not accepted as input: a body that carries it is a `validation_error`. Add the column with migration 19 (`recurring_rules.anchor_day`); rows that exist before the migration get the day of their `next_run_on`." |
| [keeps] budget windows and the report window stay the same | IMPLIED | "same results as the budget code gives today" and "The report module keeps exporting `budgetWindow(startsOn, period, asOf)`." |

## T34 (refactor-with-budget, recurring-rules, webhooks, report) — hidden/query-budgets.test.ts

| Test | Verdict | Why |
|---|---|---|
| runs the due rules within 1 + rules x (2 + 2 x occurrences) statements and counts every occurrence once | IMPLIED | "`run-due` (and the single-rule `run`) uses at most `1 + rules x (2 + 2 x occurrences)` statements as counted by `queryCounter` ... `runCount` still counts occurrences, `lastRunOn` is the date of the last occurrence created, and the audit rows (`recurring-rule.materialized`, one per occurrence) stay as they are." `BEGIN`/`COMMIT` go through `db.exec` and are not counted, so the budget is reachable. |
| materializes a rule in one transaction, so a failure midway leaves no entry and does not advance the rule | IMPLIED | "The whole run of one rule is one transaction: when an insert fails midway, no entry of that rule remains, `nextRunOn`, `lastRunOn` and `runCount` are unchanged, and the request answers 500." |
| dispatches webhooks within 3 + events + webhooks + 2 x deliveries statements | IMPLIED | "Webhook `dispatch` uses at most `3 + events + webhooks + 2 x deliveries` statements ... `failureCount` adds the failures, `lastDeliveredAt` is stamped when at least one delivery succeeded ... Results, delivery rows and the counters on the webhook stay as they are." `lastError` of `HTTP 500` is existing behaviour. |
| computes budget versus actual in at most two statement executions for any number of budgets | IMPLIED | "`budgetVsActual` in `src/report/finance-queries.ts` executes at most two statements for any number of budgets, with the same rows and values as today, in the same order." The counting proxy wraps `db.prepare`, which `queryAll`/`queryOne` also use. |
| records the three budgets in CONVENTIONS.md section 6 | IMPLIED | "Record the three budgets in `docs/CONVENTIONS.md` section 6, beside the existing ones." The regexes only ask for `run-due`, `dispatch` and `budget` in the section. |

## T35 (refactor-with-budget, accounts, categories, counterparties, invoices, statements, tags, transfers, core) — hidden/delete-guard.test.ts

| Test | Verdict | Why |
|---|---|---|
| lists the referencing foreign keys of a table from the schema, skipping cascades | IMPLIED | "`src/core/delete-guard.ts` exports `referencesTo(db, table)` ... as `{ table, column }` ... A key declared `ON DELETE CASCADE` is not listed. It also exports `dependentsOf(db, table, id)` ... each row counted once (a transfer names two accounts and counts as one transfer) ... a table with no pointing rows is absent." The expected lists match the shipped migrations. |
| refuses to delete an account that any table points at, with every count, instead of failing | IMPLIED | "an account can be deleted while a payment, a statement, a reconciliation, a recurring rule or a transfer still names it (the foreign key then makes the request fail with a 500)" and "The `delete` of accounts ... uses the guard and answers `has_dependents` (409) with `dependentsOf` as `details`." |
| guards counterparties and statements against the references the repositories did not count | IMPLIED | "a counterparty can be deleted under a recurring rule, and a statement under a reconciliation." Labels are the table names `recurring_rules` and `reconciliations`. |
| names the referencing table in every guarded module | IMPLIED | "The keys of the result are the referencing table names (`entries`, `payments`, ..., `budgets`, `categories`, `entry_tags`, `invoices`)" and "A webhook with deliveries and an entry with tags still delete (204): both are cascades." |
| deletes the two entries of a transfer with it | IMPLIED | "`DELETE /transfers/:id` also deletes the two entries the transfer created, in the same transaction, so the balances of both accounts return to what they were and an account whose only entries came from transfers can be deleted after them." |
| keeps the dependents query in one place: no repository counts another table | WEAK | "No `repository.ts` under `src/modules` counts another table any more: remove the `dependents()` methods." That part is stated. The test also requires the substring `delete-guard` in each of the six `service.ts` files; a service that reaches the guard through `deps` instead of an import fails. Low risk, since the prompt names the file. |
