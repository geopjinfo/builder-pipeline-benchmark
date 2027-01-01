# Run E-T42-s2

Arm E (builder-pipeline) · task T42 (compliance-audit) · seed 2 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 476/476 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 37 | record.json turns |
| Wall time (agent) | 6.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 72 / 33364 / 3573215 / 139052 | record.json tokens |
| Cost | $1.25 | record.json costUsd (harness transcript) |
| Diff | +534 −22 in 23 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.38 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 13; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 35 | record.json toolCalls |
| Track reported | Track: FIX — a remediation of four measured compliance findings, so no planner. I did not run the full pipeline. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.25 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.07 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: the missing audit rows and events, the settled-payments guard on paying an invoice, `duplicate_name` and `has_dependents` across the kinds that need them, and per-route idempotency for transfers. The tests are broad and anchored to the task. The main risks are the narrowed `status === 'issued'` condition on settlement and possible remaining gaps (recurring-rule entries, other referenced kinds) that the diff does not show.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Settlement now only marks the invoice paid when its status is exactly 'issued' | `-      if (paid >= invoice.totalCents) {
+      if (paid >= invoice.totalCents && invoice.status === 'issued') {` | This is a behaviour change for any other status from which paid is a legal transition (an overdue status, say). A settlement that fully covers such an invoice used to mark it paid and now leaves it alone. The task asked for invoice.paid exactly once and only when the invoice is paid, not for narrowing the status set. Deriving the condition from the transition table, or checking `!== 'paid'`, would avoid the change. |
| P2 | Recurring-rule materialization may still create entries with no entry.created audit row or event | `this.deps.audit.record({ actor, action: 'recurring-rule.materialized', entityType: 'recurring-rule', entityId: current.id, after: { entryId: entry.id, occurredA` | The created entry is a business entity mutation. Nothing in the diff shows an `entry.created` audit row or event for it. The audit `after` is a small ad-hoc object, while the event payload is the row, so the two disagree. The compliance test does not cover materialization. |
| P2 | Happy path of the pay guard is only tested through a raw SQL insert | `ctx.db.prepare("INSERT INTO payments (id, invoice_id, account_id, amount_cents, paid_on, method, status, ...) VALUES ('11111111-...', ?, ?, 3000, '2024-06-10', ` | The test shows that with settled payments at or above the total the request works as before, but only by bypassing the API. The first test ends with weak assertions: `// the settlement already paid it; a second pay is an invalid transition from paid`. |
| nit | Schema constant and import placement in the transfer routes | `import { z } from 'zod';
import { batchCreateTransferSchema, ... } from './schema.js';

const idempotencyHeaderSchema = z.string().trim().min(1).max(200);
expor` | The header schema looks duplicated from the payments route and could be shared. The import is out of order and the constant has no blank line before the function. |
| nit | Event published before audit row in several services | `this.deps.events.publish('budget.created', 'budget', created.id, created);
      this.deps.audit.record({ actor, action: 'budget.created', ...` | The order is inconsistent with the other services, which audit first. It does not matter inside one transaction. |

Acceptance points:

- met: F1: every resource kind's create, update and delete leave exactly one audit row and one event with the same name, before/after as the API returns them, and the request id (Adds the missing audit and event calls for category, tag, note, attachment and counterparty (e.g. `this.deps.audit.record({ actor, action: 'tag.created', ...})` + `this.deps.events.publish('tag.created', ...)`). Adds the missing events for budget, entry, exchange-rate, statement and webhook (e.g. `this.deps.events.publish('budget.created', 'budget', created.id, created);`). Adds `api-key.issued` and `api-key.revoked` events. Test: compliance.test.ts 'create, update and delete each leave one audit row and one event' runs for 16 kinds. Accounts, transfers update/delete, recurring rules and similar are not in the diff, so their coverage rests on that test.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (The compliance test `a batch leaves one audit row and one event per row` runs for every kind. The diff shows no batch-specific code change, so which batch endpoint was untraced is not visible; the new service-level audit/event calls cover the other kinds. The transfer batch goes through `this.create`, which now records the linked row.)
- met: F1: transfer audit and event carry the row as the API returns it (Moves `this.deps.audit.record({ actor, action: 'transfer.created', ... after: linked ...})` and the publish to after `link`; test 'the audit row and the event carry the linked entries the API returns')
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);`; test 'closing a statement publishes statement.closed')
- met: F1: a settlement that pays the invoice records invoice.paid once (audit and event); a partial settlement leaves the invoice alone (`this.deps.audit.record({ actor, action: 'invoice.paid', ...})` and `this.deps.events.publish('invoice.paid', ...)` under `if (paid >= invoice.totalCents && invoice.status === 'issued')`; test 'a settlement that pays the invoice records invoice.paid once; a partial one leaves the invoice alone')
- met: F2: moving an invoice to paid is refused with 409 invalid_transition unless settled payments >= total; works with enough (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`; tests in 'invoice payment guard'. The happy path through the endpoint is only reached by inserting a settled payment with raw SQL.)
- met: F3: a taken name or number is duplicate_name (409) with details.name, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name);` and the same for Counterparty, Tag and Invoice (number); tests for /categories, /counterparties, /tags (create and rename) and /invoices (create only))
- met: F3: a delete blocked by other rows is has_dependents (409) with the counts in details, on every kind that other rows point at (`throw new HasDependentsError('Category', dependents);` for category, counterparty, invoice and tag. New `dependents` for statements, and extra counts for accounts (payments, statements, reconciliations, recurringRules, transfers) and counterparties (recurringRules). Whether any other referenced kind is missed (e.g. entries linked from a transfer) cannot be seen in the diff.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, 422 idempotency_mismatch for another body, keys scoped per route (`export const transfersRoute = 'POST /transfers';` and `createIdempotent` with `throw new IdempotencyMismatchError(key);`. The route sets `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Tests: replays, mismatch, 'a key used on payments is free on transfers', 'without the header every request writes'.)
- met: Existing tests pass, and tests that asserted the old behaviour are updated (Regressions 0. invoice-lifecycle now expects `['invoice.created', 'invoice.issued', 'invoice.paid']`. webhooks.test dispatch counts change from `events: 1` to `events: 3` and `events: 1` to `events: 2`, which follows from the new `webhook.created` event.)
- met: Tests added for the four findings (test/modules/compliance.test.ts (audit trail and event stream, invoice payment guard, error catalogue, transfer idempotency))

Questions a reviewer would ask:

- Why was the `invoice.status === 'issued'` condition added to the settlement path? Can an invoice be in another status (e.g. overdue) from which a full settlement used to mark it paid?
- Which batch endpoint wrote rows without a trace, and what change in this diff fixes it? The batch test covers every kind, but no batch-specific code change is visible.
- Does recurring-rule materialization create an entry with its own `entry.created` audit row and event, and why does the audit `after` differ from the event payload?
- Are there other kinds that other rows point at (an entry linked from a transfer's debit/credit, for example) that still delete without `has_dependents`?
- Should the first reply of a keyed transfer send `idempotency-replayed: false`, matching what payments sends, or omit the header?
