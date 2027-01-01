# Run E-plain-T42-s5

Arm E-plain (builder-pipeline-plain) · task T42 (compliance-audit) · seed 5 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 474/474 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 31 | record.json turns |
| Wall time (agent) | 5.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 62 / 27612 / 2718867 / 121051 | record.json tokens |
| Cost | $1.03 | record.json costUsd (harness transcript) |
| Diff | +546 −60 in 25 files | record.json diff |
| Scope | superset; extra files: src/core/db.ts, src/core/idempotency.ts, src/modules/accounts/repository.ts, src/modules/categories/repository.ts, src/modules/counterparties/repository.ts, src/modules/invoices/repository.ts, src/modules/statements/repository.ts, src/modules/tags/repository.ts; forbidden touched: src/core/db.ts, src/core/idempotency.ts; patch size ratio 4.77 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 12; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 30 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.03 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.86 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: audit rows and events are added across the missing kinds, the paid guard and has_dependents/duplicate_name codes are in, and transfers get per-route idempotency, with broad tests per kind. The remaining gaps are a possible repeated invoice.paid on an already-paid invoice, a non-atomic create-then-save in the idempotency store, and an unasserted invoice rename.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | invoice.paid can be audited and published again for an invoice that is already paid | ``if (paid >= invoice.totalCents) {
        const paidInvoice = this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);
        if (paidInvoice) {
         ` | The condition only compares sums and never checks that the invoice is not already paid. Two pending payments that each cover the total, settled one after the other, would write a second invoice.paid row and event. The task says invoice.paid appears exactly once. Whether the settle path rejects settlement on a paid invoice is not visible here, and no test covers it. |
| P2 | Idempotent create and key save are not one atomic step | ``const body = create();
    this.save(route, key, requestHash, 201, body);`` | `create()` commits its own transaction and `save` runs afterwards. A failure between them leaves a transfer written with no key stored, so a retry moves the money twice, which is the defect being fixed. Wrapping find, create and save in one `transaction` closes the gap. |
| P2 | Invoice rename path is not asserted in the duplicate_name test | ``if (kind.path === '/invoices') {
        return;
      }`` | The test name says it covers create and rename, but for invoices the rename response is never checked, so a regression in the invoice number rename check would pass. |
| P2 | First, non-replayed response now carries idempotency-replayed: false | ``.header('idempotency-replayed', result.replayed ? 'true' : 'false')`` | The conventions only describe the header with value true on replay. If payments does not send 'false' on the first reply, transfers behave differently from them. The test pins the 'false' value. |
| nit | Possibly unused ConflictError import and duplicated header schema | ``import { ConflictError, DuplicateNameError, HasDependentsError, InvalidTransitionError, NotFoundError, ValidationError } from '../../shared/errors.js';` and `c` | Both former ConflictError uses in the invoice service were replaced. Remove the import if nothing else uses it. The header schema is likely the same one payments uses and could be shared. |

Acceptance points:

- met: Every resource kind: create, update and delete each leave exactly one audit row (<entity>.created/updated/deleted, with before and after) and one same-named event; delete payload is { id } (Services for attachment, budget, category, counterparty, entry, exchange-rate, note, statement, tag and webhook gain the missing calls, e.g. `this.deps.events.publish('tag.deleted', 'tag', id, { id });`. The test loop `leaves one audit row and one event per create, update and delete of a ${kind.entity}` covers all 16 kinds and checks request ids, before/after and payloads.)
- met: A batch leaves one audit row and one event per row, all with the request id of the request (Test `leaves one audit row and one event per row of a ${kind.entity} batch` runs for every kind. The diff shows no batch-specific change, so the fix for the batch endpoint that wrote rows with no trace is not visible and I can't confirm it from the diff.)
- met: Closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test `publishes statement.closed when a statement closes`.)
- met: A settlement that completes an invoice writes an invoice.paid audit row and event exactly once; a short settlement leaves the invoice alone (`this.deps.audit.record({ actor, action: 'invoice.paid', ... before: invoice, after: paidInvoice, requestId });` and test `audits and publishes invoice.paid once, only when a settlement completes the invoice`.)
- met: Moving an invoice to paid is refused as invalid_transition (409) unless settled payments >= total; works otherwise (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError(...) }`; tests `refuses pay on an issued invoice with no payments...` and `pays an invoice whose settled payments reach the total`.)
- met: A taken name or number is duplicate_name (409) with details.name, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name);` and the same for Counterparty, Tag and Invoice. The rename leg is asserted for categories, counterparties and tags only; the invoice rename assertion is skipped (see findings).)
- met: A delete that other rows block is has_dependents (409) with counts in details, for every kind other rows point at (`throw new HasDependentsError('Tag', dependents);` and equivalents. Account and statement dependents are extended, e.g. `{ label: 'transfers', table: 'transfers', where: 'from_account_id = ? OR to_account_id = ?' }`. Tests `answers a delete that other rows block with has_dependents and the counts` and `blocks deleting an account that statements, reconciliations or recurring rules point at`.)
- met: Transfers honour Idempotency-Key: replay with idempotency-replayed: true, same key with another body gives idempotency_mismatch (422), keys scoped per route (`createIdempotent` -> `this.deps.idempotency.once(transfersRoute, key, input, ...)`; `throw new IdempotencyMismatchError(key)`. Tests: `replays the first reply...`, `answers the same key with another body as idempotency_mismatch`, `scopes keys per route`.)
- met: Replies that are not part of a finding stay as they are; tests that asserted the old behaviour are updated (`assert.deepEqual(trail, ['invoice.created', 'invoice.issued', 'invoice.paid']);` and the webhook dispatch counts `events: 3` and `events: 2` change only because of the new events. A transfer sent without the header still gets a plain 201.)
- met: Add tests for the four findings (New test/integration/compliance.test.ts with four describe blocks.)

Questions a reviewer would ask:

- Which batch endpoint wrote rows with no trace, and which line of this change fixes it? The diff shows no batch-specific change.
- Can a second payment be settled against an invoice that is already paid, and does that now publish a second invoice.paid?
- Do kinds the change did not touch also need dependents checks: entries (linked by transfers, payments and reconciliations), webhooks (deliveries) and reconciliations? The tests only cover the kinds that were edited.
- Does the payments route send idempotency-replayed: false on a first reply, and does it hash the raw body or the parsed input like `once` does?
- Should POST /transfers/batch accept Idempotency-Key, since it also moves money?
- Why is `once` not run inside a single transaction?
