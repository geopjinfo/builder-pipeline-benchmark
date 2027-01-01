# Run E-plain-T42-s2

Arm E-plain (builder-pipeline-plain) · task T42 (compliance-audit) · seed 2 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 481/481 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 38 | record.json turns |
| Wall time (agent) | 7.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 74 / 31440 / 3542681 / 131925 | record.json tokens |
| Cost | $1.20 | record.json costUsd (harness transcript) |
| Diff | +476 −31 in 20 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 3.99 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 14; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 37 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.20 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 1.05 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: audit rows and events are added per kind, the invoice-paid guard is in place, duplicate_name and has_dependents replace the generic conflict, and transfers get idempotency scoped to 'POST /transfers'. One new test per kind and per finding backs this up, and the two existing tests that asserted the old behaviour are updated. Nothing blocks approval; the remaining points are small: raw event counts in the webhook tests, duplicated header handling in the route, and an open question on batch transfers.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Webhook tests pin a raw event count that depends on how many events the setup happens to publish | `-    assert.deepEqual(dispatch.json(), { events: 1, deliveries: 1, delivered: 1, failed: 0 });
+    assert.deepEqual(dispatch.json(), { events: 3, deliveries: 1` | The numbers changed because `webhook.created` and `counterparty.created` are now published, which is correct. But the assertion is now coupled to setup events and will break again whenever another event is added. `deliveries: 1` already shows that the filter works. |
| P2 | Idempotency header handling lives in the route, with its own copy of the header schema | `const idempotencyHeaderSchema = z.string().trim().min(1).max(200);` | The payments route has the same behaviour, so there are now two copies of the header parsing and of the replay-header logic. If the rules for the key change they can drift apart. A shared helper would keep the two routes consistent. |
| P2 | Batch transfer creation does not accept an idempotency key | `createMany(inputs: CreateTransferInput[], actor: Actor, requestId: string \| null): Transfer[] {
    return transaction(this.deps.db, () => inputs.map((input) =` | The convention says every money-moving create accepts the key. The task only names the single transfer create, so this is not a defect against the task. A retried batch still moves money twice. It needs a decision from the author or reviewer. |
| nit | Import placed after local imports | `import type { TransferFilter } from './repository.js';
import { z } from 'zod';` | The external package import should sit with the other external imports at the top. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event per create, update and delete, with before/after as the API returns them (Adds `this.deps.audit.record({ actor, action: 'attachment.created', ... })` and `this.deps.events.publish('attachment.created', 'attachment', created.id, created)`, with the same pattern for note, tag and category. Adds the missing `events.publish` for budget, entry, exchange-rate, statement and webhook, and the missing `audit.record` for counterparty. Test: `compliance.test.ts` 'create, update and delete leave one audit row and one event each', run for every kind. Accounts, payments, reconciliations and recurring-rules are not touched by the diff, so I take it they were already covered; I rely on the per-kind test for that.)
- met: F1: delete event payload is `{ id }` (`this.deps.events.publish('tag.deleted', 'tag', id, { id });` and the same line in each other service; the test asserts `[created.json(), updated.json(), { id }]`.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (Test 'a batch leaves one audit row and one event per row with the request id' for every kind. `createMany` in transfers calls `this.create`, which audits and publishes. The diff changes no batch code, so I cannot see from it which endpoint was the untraced one.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);`; test 'closing a statement publishes statement.closed'.)
- met: F1: settlement that brings an invoice to paid audits and publishes invoice.paid exactly once; a short settlement leaves the invoice alone (`this.deps.audit.record({ actor, action: 'invoice.paid', ... before: invoice, after: paidInvoice, requestId });` and `events.publish('invoice.paid', ...)` sit inside `if (paid >= invoice.totalCents)`. Test 'settling the last payment audits and publishes invoice.paid once; a short settlement does not'.)
- met: F1: transfer audit and event carry the row as the API returns it (audit and publish moved after `link` and now use `linked`: `entityId: linked.id, after: linked`. Test 'a transfer is audited and published as the API returns it'.)
- met: F2: paying an invoice is refused with 409 invalid_transition unless settled payments >= total; with enough it works (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }` inside the transaction. Tests: 'is refused as an invalid transition when nothing is settled', 'is refused when the settled payments fall short and pending payments do not count', 'works once the settled payments add up to the total'.)
- met: F3: taken name or number is duplicate_name (409) with details.name, on create and rename (`throw new DuplicateNameError('Category', name);` for category, counterparty and tag, and `new DuplicateNameError('Invoice', number)` for invoice. Test: 'a taken name is duplicate_name on create and on rename' for accounts, categories, counterparties, tags and invoices. The invoice test only covers create, because invoices have no rename path.)
- met: F3: a delete blocked by other rows is has_dependents (409) with counts in details, on every kind that other rows point at (`throw new HasDependentsError('Tag', dependents);` and the same for category, counterparty, invoice and statement. Adds `dependents()` to statements, and payments, transfers, statements, reconciliations and recurringRules counts to the account repository, plus recurringRules to the counterparty repository. Tests cover category, counterparty, tag, invoice, account and statement.)
- met: F4: transfers honour Idempotency-Key: replay with `idempotency-replayed: true`, mismatch is 422 idempotency_mismatch, keys scoped per route (`createIdempotent` does `find(transfersRoute, key)`, compares `requestHash` and throws `IdempotencyMismatchError(key)`, with `transfersRoute = 'POST /transfers'`. Tests: 'replays the first reply...', 'answers the same key with another body as idempotency_mismatch', 'scopes keys per route', 'does not store a refused transfer under its key'.)
- met: Replies that are not part of a finding stay as they are (Without the header the route calls `service.create` and returns 201 as before; test 'still creates a transfer without the header, each time'. Only the webhook dispatch counts and the invoice-lifecycle audit trail change, and both follow from the new events and the new invoice.paid row.)
- met: Existing tests that assert the old behaviour are updated; tests added for the four findings (invoice-lifecycle expects `['invoice.created', 'invoice.issued', 'invoice.paid']`; webhooks.test.ts event counts go 1→3 and 1→2; new compliance.test.ts covers all four findings.)

Questions a reviewer would ask:

- Which batch endpoint was the one that wrote rows with no trace? The diff changes no batch code, so I assume it is covered by the audit and event lines added to each `create`. Is that right?
- Where is `idempotency` wired into `TransferServiceDeps`? That change is not in the diff I was given, and the field is required.
- Do any kinds besides account, category, counterparty, tag and invoice have a unique name or number (webhook URL, exchange-rate pair and day, recurring-rule name)? If so, do they already answer with duplicate_name?
- Should `/transfers/batch` honour the Idempotency-Key header, given the convention says every money-moving create does?
- `paidCents` is used but not defined in the diff. Can you confirm it sums only settled payments? The test for pending payments suggests it does.
