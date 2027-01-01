# Run E-plain-T42-s1

Arm E-plain (builder-pipeline-plain) · task T42 (compliance-audit) · seed 1 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 478/478 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 41 | record.json turns |
| Wall time (agent) | 6.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 80 / 27547 / 3166256 / 115121 | record.json tokens |
| Cost | $1.05 | record.json costUsd (harness transcript) |
| Diff | +514 −23 in 21 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.23 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 11; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 40 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.05 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.93 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings in the services, and the broad parametrised tests cover audit rows, events, batches, payment guard, error codes and transfer idempotency. Remaining concerns are that the idempotent create is not atomic with saving the key, the api-key action rename is unexplained, and the has_dependents and duplicate_name coverage is shown for only some kinds.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotent create is not atomic with saving the key | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | `create` commits its own transaction, and the key is saved afterwards, outside it. If `save` throws, or the process dies between the two, the money has moved but no key is stored, so a retry moves it again. That is the exact failure Finding 4 is about. `find`, `create` and `save` should share one transaction. `createMany` already nests `transaction`, so it should be possible. |
| P2 | Audit action and event names for api-keys renamed with no stated decision | ``action: 'api-key.issued'` -> `action: 'api-key.created'`; `action: 'api-key.revoked'` -> `action: 'api-key.deleted'`` | This follows the `<entity>.<verb>` convention literally. But it changes the audit action values that anything reading the trail for api-keys may filter on, and revoke now publishes a `deleted` event. Nothing in the change records that this was a deliberate reading of the spec. |
| P2 | invoice.paid on settlement has no guard against an invoice that is already paid | ``if (paid >= invoice.totalCents) {
        const paidInvoice = this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);`` | The condition looks only at the sum, not at `invoice.status`. If the invoice is already paid and another payment settles, a second `invoice.paid` row and event would be written, which breaks the 'exactly once' rule. The existing overpay protection probably prevents this, but no test pins it. |
| P2 | has_dependents coverage is only shown for some kinds | ``dependents(id: string): Record<string, number>` is added only for statements; the diff changes no dependents for entries, transfers, recurring rules, webhooks,` | Transfers hold debit and credit entry ids, and tag links and attachments can point at entries. If these deletes still hit a foreign key or succeed silently, Finding 3 is only partly closed. The new tests assert six kinds only. |
| nit | Refusal gives no reason | ``throw new InvalidTransitionError('Invoice', existing.status, to);` (second use, for insufficient payments)` | The message is the same as for a genuinely disallowed transition, so a client cannot tell that the cause is missing settled payments. Putting the paid and total amounts in `details` would help. |
| nit | Import placed out of order and header schema defined locally | ``import { z } from 'zod';` after the local imports; `const idempotencyHeaderSchema = z.string().trim().min(1).max(200);`` | If the payments route already validates this header, the schema should be shared rather than copied. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event named <entity>.created/.updated/.deleted on create, update and delete, with before/after as the API returns them and the request id (Services for api-key, attachment, category, note and tag gain `this.deps.audit.record({ ... action: 'tag.created' ...})`; budget, entry, exchange-rate, statement and webhook gain the missing `this.deps.events.publish('budget.created', ...)`; counterparty gains the missing audit calls. Delete events use `{ id }`. Test 'records one audit row and one event for each mutation of ${kind.entity}' loops over 16 kinds and checks before, after, requestId and payload.)
- met: F1: a batch leaves one audit row and one event per row, with the request id of the batch request (Test 'leaves one audit row and one event per row of a ${kind.entity} batch' covers every kind except api-keys, which has no batch route in the test. TransferService.createMany still calls `this.create` per row. The diff does not touch batch routes, so correctness rests on the batch path going through the per-row service create.)
- met: F1: transfer audit and event carry the row as the API returns it (Audit and publish moved after `link`: `this.deps.audit.record({ ... entityId: linked.id, after: linked, requestId })`. Before, they carried the unlinked row.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` Test 'publishes statement.closed when a statement is closed'.)
- met: F1: settlement that pays the invoice writes one invoice.paid audit row and event; a short settlement leaves the invoice alone (In payments/service.ts: `this.deps.audit.record({ ... action: 'invoice.paid' ... before: invoice, after: paidInvoice ...}); this.deps.events.publish('invoice.paid', ...)`, inside `if (paid >= invoice.totalCents)`. Test 'audits and publishes invoice.paid once, when the settlement pays the invoice' checks that the first, short settlement leaves status 'issued' with no event.)
- met: F2: moving an invoice to paid is refused with 409 invalid_transition unless settled payments >= total; works with enough (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Tests: 'refuses an issued invoice with no payments', 'refuses when the settled payments fall short, pending ones do not count', 'works when the settled payments cover the total'.)
- met: F3: a taken name or number is duplicate_name (409) with details.name on create and rename, on every kind with names or numbers (`throw new DuplicateNameError('Category', name)` in category, counterparty, tag and invoice services. Accounts already used it, so the diff does not touch them. Tests cover accounts, categories, counterparties and tags on create and rename, and invoices on create only. Other kinds that might have unique names (webhooks, exchange rates, api-keys) are neither changed nor tested, so completeness is not demonstrated.)
- met: F3: a delete that other rows block is has_dependents (409) with counts in details, on every kind other rows point at (`throw new HasDependentsError('Tag', dependents)` in category, counterparty, invoice and tag services. Statements gain `dependents()` for reconciliations. Accounts gain payments, reconciliations, recurringRules, statements and transfers counts. Counterparties gain recurringRules. Tests assert the exact details objects for six kinds. Kinds not examined: entry, transfer, recurring-rule, webhook, budget, exchange-rate, reconciliation.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, 422 idempotency_mismatch on a different body, keys scoped per route (`const stored = this.deps.idempotency.find(transfersRoute, key); if (stored.requestHash !== requestHash) throw new IdempotencyMismatchError(key);` with `transfersRoute = 'POST /transfers'`. Tests: 'replays the first reply for the same key and body and writes once', 'refuses the same key with another body as idempotency_mismatch', 'scopes keys per route'.)
- met: Existing replies not part of a finding stay as they were; tests asserting old behaviour are updated (Invoice lifecycle test now expects `['invoice.created', 'invoice.issued', 'invoice.paid']`. Webhook dispatch counts change from `events: 1` to `events: 3` and `events: 2`, which follows from the new events. Regressions: 0.)

Questions a reviewer would ask:

- Which batch endpoint was writing rows with no trace? The diff changes no batch route. Is the per-row service create the only path, and is api-keys really without a batch route?
- Does the transfers batch route accept Idempotency-Key? The convention says every money-moving create, and a batch of transfers moves money.
- Why are the api-key actions renamed from issued/revoked instead of added alongside? Does anything read the old action names?
- Can find, create and save be put in one transaction so a failure after the transfer is written cannot cause a second transfer on retry?
- Were the other kinds with unique names (webhooks, exchange rates, api-keys) and the other referenced kinds (entries, transfers, recurring rules) checked for generic conflict or FK errors?
- Does the payments route send `idempotency-replayed: false` on a first reply, as transfers now do?
