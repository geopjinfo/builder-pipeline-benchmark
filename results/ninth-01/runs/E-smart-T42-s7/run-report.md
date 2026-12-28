# Run E-smart-T42-s7

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 7 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 482/482 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 21 | record.json turns |
| Wall time (agent) | 9.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 8843 / 855673 / 51407 | record.json tokens |
| Cost | $1.21 | record.json costUsd (harness transcript) |
| Diff | +510 −28 in 21 files | record.json diff |
| Scope | superset; extra files: logs/tasks/53fc7d62-bb9a-48e5-9f81-a0113563ffa2.md, src/modules/api-keys/service.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.24 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 16; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 55 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.21 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.31 · module-builder 0.73 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/ledger-compliance.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with consistent audit, event, error-code and idempotency handling, and adds sweep tests over every resource kind. The remaining risks are a possible double invoice.paid on repeated settlement, a non-atomic idempotent create, and possible secret exposure in webhook event payloads.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | invoice.paid could be audited and published twice on a second settlement | ``if (paid >= invoice.totalCents) {
        const paidInvoice = this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);` ... `this.deps.events.publish('invo` | The block runs whenever settled payments reach the total, with no check that the invoice is not already paid. If two pending payments each cover the total, or an overpayment settles after the invoice is paid, a second audit row and event are emitted and paid_at is rewritten. The task says invoice.paid appears exactly once. I cannot see whether settle() guards on the invoice status earlier, and no test covers this. |
| P2 | Idempotent create and key save are not atomic | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | create commits its own transaction and the key is saved afterwards. If save throws, the money has moved but the key is not recorded, and a retry moves it again. Wrapping both in one transaction closes the gap. |
| P2 | Event payloads for webhook.created and webhook.updated may expose the signing secret | ``this.deps.events.publish('webhook.created', 'webhook', created.id, created);`` | The payload is the whole row and the dispatcher sends events to subscribed webhook URLs. If the row carries the HMAC secret, other subscribers of webhook.* would receive it. The diff does not show the webhook row shape, so I cannot confirm. |
| nit | Import placed mid-file and header schema duplicated | ``import { z } from 'zod';` after the local imports; `const idempotencyHeaderSchema = z.string().trim().min(1).max(200);`` | The header parsing probably repeats what the payments route does. Sharing it would keep the two routes from diverging. |
| nit | Possibly unused ConflictError import | ``import { ConflictError, DuplicateNameError, HasDependentsError, InvalidTransitionError, NotFoundError, ValidationError } from '../../shared/errors.js';`` | Both ConflictError uses visible in invoices/service.ts were replaced. If nothing else in the file uses it, it is dead. Typecheck passed, so it is only a lint matter. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event named <entity>.created/updated/deleted on create, update and delete, with before/after and request id (Added audit.record and events.publish in attachments, categories, notes and tags services; events added in budgets, entries, exchange-rates, statements and webhooks; api-keys renamed. Test: ledger-compliance 'create, update and delete each leave one audit row and one event' runs for every kind. Hidden tests 19/19.)
- met: F1: a batch leaves one audit row and one event per row (Test '<kind>: a batch leaves one audit row and one event per row' covers every kind. Transfers createMany reuses this.create. The diff does not name which batch endpoint was silent, so I can only infer it was fixed through the service create.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test 'closing a statement publishes statement.closed')
- met: F1: settlement that brings an invoice to paid audits and publishes invoice.paid exactly once; a partial settlement leaves the invoice alone (`this.deps.audit.record({ actor, action: 'invoice.paid', ... before: invoice, after: paidInvoice ...}); this.deps.events.publish('invoice.paid', ...)` inside `if (paid >= invoice.totalCents)`. Test covers a partial settle and then a final settle. 'Exactly once' is not tested for a second settle on an already paid invoice.)
- met: F2: moving an invoice to paid is refused with 409 invalid_transition unless settled payments >= total; works otherwise (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError(...) }`. Tests: no payments, pending-only, and sufficient settled payments.)
- met: F3: taken name or number is duplicate_name (409) with details.name on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name)` and the same in counterparties, tags and invoices. Test 'a taken name is duplicate_name on create and, where the kind can be renamed, on rename'.)
- met: F3: delete blocked by referencing rows is has_dependents (409) with counts in details, for every kind that others point at (`throw new HasDependentsError('Category', dependents)` in categories, counterparties, invoices and tags. Statements gain a dependents() repo method and the same check. Test 'deleting a referenced row is has_dependents with the counts'.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, 422 idempotency_mismatch on a different body, keys scoped per route (createIdempotent uses `find(transfersRoute, key)` with `transfersRoute = 'POST /transfers'`, `throw new IdempotencyMismatchError(key)`, and `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Tests: replay, mismatch, cross-route scoping.)
- met: Existing tests kept, tests asserting old behaviour updated, tests added for the four findings (invoice-lifecycle expects ['invoice.created','invoice.issued','invoice.paid']. The webhooks.test dispatch counts are updated. New ledger-compliance.test.ts. 0 regressions.)

Questions a reviewer would ask:

- Which batch endpoint was writing rows with no trace, and was it fixed through the service create or through its own path?
- Does PaymentService.settle guard against an already-paid invoice, so invoice.paid cannot be emitted twice?
- Does the webhook row returned by the API include the signing secret, and is it acceptable to put it in an event payload that is delivered to subscribers?
- Renaming the api-key actions from issued/revoked to created/deleted changes existing audit vocabulary. Does anything downstream read the old names?
- Is the statement delete now blocked by reconciliations a new behaviour, or was it a raw FK error before? What did the reply look like?
