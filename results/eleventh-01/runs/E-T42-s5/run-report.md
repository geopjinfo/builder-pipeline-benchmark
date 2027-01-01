# Run E-T42-s5

Arm E (builder-pipeline) · task T42 (compliance-audit) · seed 5 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 475/475 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 37 | record.json turns |
| Wall time (agent) | 5.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 70 / 28129 / 3215047 / 120416 | record.json tokens |
| Cost | $1.08 | record.json costUsd (harness transcript) |
| Diff | +526 −21 in 22 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.31 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 14; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 35 | record.json toolCalls |
| Track reported | Track: FIX — the four findings are a verified blocker list on existing modules, so there was no planner phase. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.08 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.95 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass category: create, update and delete are audited and published
- pass counterparty: create, update and delete are audited and published
- pass tag: create, update and delete are audited and published
- pass attachment: create, update and delete are audited and published
- pass note: create, update and delete are audited and published
- pass budget: create, update and delete are audited and published
- pass entry: create, update and delete are audited and published
- pass exchange-rate: create, update and delete are audited and published
- pass statement: create, update and delete are audited and published
- pass webhook: create, update and delete are audited and published
- pass [keeps] the modules that already follow the rule still do
- pass a batch records one audit row and one event per row of the batch, inside one request
- pass a transition publishes <entity>.<status> and is audited: closing a statement
- pass a settlement that completes an invoice records and publishes invoice.paid; a partial one leaves the invoice alone
- pass refuses to mark an invoice paid while settled payments do not cover its total
- pass answers duplicate_name with the name when a name or number is taken
- pass answers has_dependents with the counts when referenced rows block a delete
- pass replays the first reply for the same key and body and moves the money once
- pass refuses the same key with another body, and scopes keys per route

## Regressions

none

## Judge (blind)

Summary: The change closes all four findings with consistent per-kind edits: audit and event gaps filled, invoice payment guarded, catalogue errors used, and transfer idempotency added. The tests are broad and the repeating pattern is applied correctly. The remaining concerns are minor: api-key event naming, duplicated idempotency code, thin coverage of the new dependents counts, and a few unverifiable gaps (which batch was fixed, and whether other kinds like entries have dependents).

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | api-key events use issued/revoked names and a revoke payload of { id } | `this.deps.events.publish('api-key.issued', 'api-key', issued.key.id, issued.key);
this.deps.events.publish('api-key.revoked', 'api-key', id, { id });` | The task names the create, update and delete events `<entity>.created`, `<entity>.updated` and `<entity>.deleted`, and the delete payload is `{ id }`. Here the names follow the existing audit actions instead. The audit-events test only checks that the event names equal the audit actions, and its api-key assertions are tolerant (`?? issued.json<{ id: string }>().id`, `?? 'no-secret-present'`). The secret-leak check can pass vacuously. If revoke is a soft delete, `{ id }` also differs from the row convention. |
| P2 | Idempotency logic is a copy of the payments logic | `const idempotencyHeaderSchema = z.string().trim().min(1).max(200);
...
const stored = this.deps.idempotency.find(transfersRoute, key);` | Header parsing and the find, compare, save flow are re-implemented in the transfers route and service. The two routes can now drift apart on header validation, replay header values or storage rules. A shared helper would keep them identical. |
| P2 | New dependents counts are mostly untested, and invoice rename is not tested | `if (Number(transfers?.count ?? 0) > 0) counts.transfers = Number(transfers?.count ?? 0);` | The has_dependents test only asserts account entries and statements. The new account counts for payments, reconciliations, recurringRules and transfers, and the counterparty recurringRules count, have no test. The duplicate-name test covers invoices on create only. |
| nit | Muddled 'pays with enough settled payments' test | `// settling already paid it; a fresh invoice paid by hand needs the same money` | The first half of the test builds and settles an invoice and asserts nothing. The second half fabricates a settlement through `ctx.app.repos.payments.settle(pending.json().id, 'entry-x', ...)` with a made-up entry id. It works but is hard to follow. |
| nit | Import placed after local imports | `import type { TransferFilter } from './repository.js';
import { z } from 'zod';` | The third-party import sits between local imports. |

Acceptance points:

- met: F1: create, update and delete of every resource kind leave exactly one audit row and one event named <entity>.created/updated/deleted, with before/after and request id (Audit added where missing: `this.deps.audit.record({ actor, action: 'category.created', ...` (also attachment, note, tag, counterparty). Events added where missing: `this.deps.events.publish('budget.created', 'budget', created.id, created);` (also entry, exchange-rate, webhook, statement, api-key). Delete payloads are `{ id }`. Covered by test/modules/audit-events.test.ts, which loops over 17 kinds. Account, invoice, payment, reconciliation and recurring-rule services are untouched, so I am assuming they were already complete.)
- met: F1: a batch leaves one audit row and one event per row, with the batch request id (Test `${kind.entity}: a batch leaves one audit row and one event per row` asserts `[[`${kind.entity}.created`, 'req-batch']]` for every kind. The diff changes no batch or createMany code except `createMany` calling `this.create`. I cannot see from the diff which batch endpoint was the untraced one.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test 'closing a statement publishes statement.closed'.)
- met: F1: a settlement that pays the invoice records invoice.paid audit and event exactly once, and a partial settlement leaves the invoice alone (In payments/service.ts, inside `if (paid >= invoice.totalCents) {`: `this.deps.audit.record({ actor, action: 'invoice.paid', ...` and `this.deps.events.publish('invoice.paid', ...`. Test 'a settlement that pays the invoice records invoice.paid once; a partial one leaves the invoice alone'. invoice-lifecycle asserts `['invoice.created', 'invoice.issued', 'invoice.paid']`.)
- met: F2: moving an invoice to paid is a 409 invalid transition unless settled payments >= total (`if (settled < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }` inside the transaction. Tests: 'refuses to pay an issued invoice with no settled payments', 'refuses when settled payments fall short, ignoring pending ones', 'pays with enough settled payments'.)
- met: F3: a taken name or number is duplicate_name (409) with details.name, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name);` and the same in counterparties, tags and invoices (`DuplicateNameError('Invoice', number)`). Tests cover accounts, categories, counterparties and tags on create and rename, and invoices on create only. Accounts already used the code, since that service is untouched.)
- met: F3: a delete blocked by referencing rows is has_dependents (409) with counts in details (`throw new HasDependentsError('Category', dependents);` (also counterparty, tag, invoice, statement). Account dependents extended with payments, reconciliations, recurringRules, statements and transfers. Counterparty dependents extended with recurringRules. Statement gets a new `dependents()`. The test checks accounts, categories, counterparties, invoices, tags and statements. I cannot tell from the diff whether entries, payments, webhooks or other pointed-at kinds are covered.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, same key with another body is idempotency_mismatch 422, keys scoped per route (`createIdempotent` with `this.deps.idempotency.find(transfersRoute, key)`, `throw new IdempotencyMismatchError(key);`, and `export const transfersRoute = 'POST /transfers';`. Route: `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Tests: 'replays the first reply and writes once', 'answers the same key with another body as idempotency_mismatch', 'scopes keys per route: a payments key is free on transfers'.)
- met: Existing tests keep passing; tests that asserted old behaviour are updated; tests added for the four findings (Hidden tests 19/19, 0 regressions, typecheck true. webhooks.test.ts event counts changed to `events: 3` and `events: 2` because webhook.created is now published. invoice-lifecycle now expects `'invoice.paid'`. New files: audit-events.test.ts and compliance.test.ts.)

Questions a reviewer would ask:

- Which batch endpoint was writing rows with no trace? The diff changes no batch code, so is the fix just that its create path now audits and publishes?
- Do entries, payments, recurring rules, reconciliations, exchange rates and webhooks have rows that point at them? If so, do their deletes give has_dependents? The diff adds no dependents check for entries, and I cannot see the others.
- Does the webhook row returned by the API include its signing secret? Events now carry the row (`this.deps.events.publish('webhook.created', 'webhook', created.id, created)`) and the dispatcher delivers them to subscribers.
- Should api-key events be named api-key.created and api-key.deleted per the stated convention, or is issued/revoked intended?
- Does the payments route send `idempotency-replayed: false` on the first reply, as transfers now do, or omit the header?
- Should POST /transfers/batch honour Idempotency-Key? It is a money-moving create, and the diff does not touch it.
- The entries a transfer creates directly through the repository get no audit row or event, and neither does the entry made when a payment settles. Is that intended?
