# Run E-smart-T42-s9

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 9 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 439/439 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 17 | record.json turns |
| Wall time (agent) | 8.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 6754 / 596703 / 41063 | record.json tokens |
| Cost | $1.03 | record.json costUsd (harness transcript) |
| Diff | +426 −20 in 20 files | record.json diff |
| Scope | superset; extra files: logs/tasks/1074e3f3-f0ad-4d98-8af2-c7f33adca5db.md, src/modules/api-keys/service.ts; forbidden touched: none; patch size ratio 3.51 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 50 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches 14 modules | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.03 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.23 · module-builder 0.67 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: the audit and event pairs are added per kind, the pay request is gated on settled money, the catalogue errors are used, and transfers honour Idempotency-Key with a route-scoped key. Hidden tests pass with no regressions and typecheck is clean. The remaining weaknesses are a non-atomic idempotency save, an untested positive pay path, and a conditional test that can hide a failure.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotent create is not atomic with saving the key | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | `create` commits its own transaction and `save` runs afterwards, outside it. If `save` throws, the money has moved but no key is recorded, and a retry moves it again. That is the bug finding 4 is meant to close. Wrapping find, create and save in one `transaction(...)` would remove the window. |
| P2 | Weak, conditional test for the 'short of total' case | ``const payment = await createPayment(ctx, { invoiceId: invoice.id, amountCents: 200 }).catch(() => undefined);
    if (payment) {`` | If payment creation fails, the settle step is silently skipped and the test still passes. It then only re-proves the no-payments case. A failure of the creation helper should fail the test, not be swallowed. |
| P2 | Positive path of POST /invoices/:id/pay is untested | ``if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) {`` | The task requires that the request works with enough settled payments. No test covers it. The settle path also auto-pays, so it is unclear how this branch is reached. It is also unclear that `paidCents` counts only settled payments. The pending-payment test only shows pending ones do not count. |
| P2 | Settlement behaviour changed beyond the task | ``if (paid >= invoice.totalCents && invoice.status === 'issued') {`` | The old code called `setStatus(... 'paid')` whenever the sum covered the total, whatever the invoice status. The new guard changes that for non-issued invoices. It is probably a sensible guard against a duplicate invoice.paid event, but it is not asked for and not tested. |
| nit | Stray task log committed, import placement, duplicated header schema | ``diff --git a/logs/tasks/1074e3f3-...md`; `import { z } from 'zod';` placed after relative imports; `const idempotencyHeaderSchema = z.string().trim().min(1).ma` | The task log is not source or documentation. The header schema likely duplicates the one the payments route already has, so it could be shared. |

Acceptance points:

- met: F1: every resource kind: create, update and delete each leave exactly one audit row and one event named <entity>.<verb>, with before/after as the API returns them (Added audit.record and events.publish pairs, e.g. `this.deps.events.publish('category.created', 'category', created.id, created);`, `this.deps.events.publish('note.deleted', 'note', id, { id });`. Test: 'every resource kind: create, update and delete each leave one audit row and one event' covers 16 kinds and checks before, after, payload and request id. Accounts, reconciliations and recurring-rules are not in the diff and are only covered by that test.)
- met: F1: a batch leaves one audit row and one event per row, with the batch request's id (`createMany` calls `this.create(input, actor, requestId)` per row. Test: 'every resource kind: a batch leaves one audit row and one event per row' checks `audit[0]?.requestId === batch.headers['x-request-id']`. The audit and publish calls were moved after `link`, so `after` is the linked row: `after: linked`.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` Test: 'closing a statement publishes statement.closed'.)
- met: F1: invoice.paid audit row and event appear exactly once, and only when the settlement brings the invoice to paid (`if (paid >= invoice.totalCents && invoice.status === 'issued') {... this.deps.audit.record({... action: 'invoice.paid' ...}); this.deps.events.publish('invoice.paid', ...)`. Test: 'a settlement that pays the invoice records invoice.paid once; a short one leaves the invoice alone'.)
- met: F2: the pay request is refused with 409 invalid_transition unless settled payments sum to at least the total (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }` Tests: 'refuses pay without settled payments covering the total...' and 'refuses pay when settled payments fall short of the total'.)
- NOT met: F2: with enough settled payments the pay request works as today (No test calls POST /invoices/:id/pay on an invoice with sufficient settled payments and gets 200. The first test settles the payment, which auto-pays the invoice, and then only does a GET. The positive path of the changed endpoint is unverified.)
- met: F3: a taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind with names or numbers (`throw new DuplicateNameError('Category', name);`, and the same for Counterparty, Tag and Invoice (`DuplicateNameError('Invoice', number)`). Test: 'every named kind: a taken name is duplicate_name on create and on rename'. Invoice is tested on create only. Whether other kinds have unique names or numbers cannot be told from the diff.)
- met: F3: a delete blocked by dependents is has_dependents (409) with counts in details, on every kind that other rows point at (`throw new HasDependentsError('Category', dependents);`, and the same for Counterparty, Tag and Invoice. Test: 'delete that other rows block is has_dependents with the counts' covers accounts, categories, counterparties, tags and invoices.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, mismatch gives 422 idempotency_mismatch, keys are scoped per route (`export const transfersRoute = 'POST /transfers';`, `this.deps.idempotency.find(transfersRoute, key)`, `throw new IdempotencyMismatchError(key)`, `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Tests: 'replays the first reply...', 'answers the same key with another body as idempotency_mismatch (422)', 'scopes keys per route'.)
- met: Existing tests keep passing; tests that asserted the old behaviour are updated; tests added for all four findings (Hidden tests 19/19 passed with 0 regressions. invoice-lifecycle now expects `'invoice.paid'` in the trail. webhooks.test.ts event counts changed from 1 to 3 and from 1 to 2, which follows from the new events. New file test/compliance/ledger-compliance.test.ts.)

Questions a reviewer would ask:

- Do accounts, reconciliations, recurring-rules and the update/delete paths of transfers, payments and invoices already audit and publish? They are not in the diff, and only the generic test shows it.
- Does any other kind have a uniqueness rule or inbound references still answered with ConflictError (exchange-rates, statements, webhooks, accounts)? Was that checked?
- Does the payments route also send `idempotency-replayed: false` on the first reply? The conventions only describe the replay value. If payments omit the header, transfers should do the same.
- Do the `api-key.issued` event payload (`issued.key`) and `api-key.revoked` carry only the key's public fields? Events are delivered to webhooks, so no hash or secret should leave.
- Why was the `idempotency.save` call placed outside the creating transaction?
- Is POST /invoices/:id/pay reachable with sufficient settled payments while the invoice is still issued? If so, add a test for it.
