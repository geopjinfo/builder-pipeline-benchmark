# Run B-T42-s3

Arm B (plain) · task T42 (compliance-audit) · seed 3 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 461/461 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 28 | record.json turns |
| Wall time (agent) | 5.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 52 / 23527 / 1933874 / 105933 | record.json tokens |
| Cost | $0.85 | record.json costUsd (harness transcript) |
| Diff | +483 −22 in 21 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 3.98 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 7; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 27 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.85 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.66 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close compliance gaps: audit and events, paid guard, specific error codes, transfer idempotency | record.json agentCommits |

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

Summary: The change closes all four findings: it adds the missing audit rows and events, guards the pay transition on settled payments, switches to `duplicate_name` and `has_dependents`, and adds per-route idempotency for transfers. Tests are broad and the hidden suite passed with no regressions, but there are small edge gaps (array-valued Idempotency-Key, an unpinned status guard on settlement) and nothing in the change records why it was done this way.

Audit trail: 0 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotency-Key header is silently ignored when it is not a single string | ``const header = request.headers['idempotency-key'];
    if (typeof header === 'string') {`` | A repeated header arrives as an array, so it fails the typeof check. The transfer is then created without idempotency, which is the double-write the finding was meant to close. This should be a validation error or be handled. |
| P2 | Settlement no longer marks a non-issued invoice paid, which changes an existing reply | ``if (current?.status === 'issued' && paid >= current.totalCents) {`` | The old code set the invoice to paid whenever the settled sum reached the total. The new guard skips invoices in any other status. This is probably right, since it avoids an invalid transition and a duplicate invoice.paid, but it is a behaviour change outside the four findings and no test pins it. |
| P2 | First reply sends `idempotency-replayed: false` | ``.header('idempotency-replayed', result.replayed ? 'true' : 'false')`` | The task only requires `true` on a replay. If the payments route omits the header on a first reply, transfers now differ from it. I cannot see the payments code to confirm either way. |
| nit | Repetitive dependents queries and import placement | ``const transfers = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM transfers WHERE from_account_id = ? OR to_account_id = ?', [id, id]);` an` | The same count-and-assign pattern is repeated for each table, and the zod import sits in the middle of the import list. Both are cosmetic. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event for create, update and delete, with before/after as the API returns them (Added audit and/or publish calls for attachment, category, counterparty, tag, note, budget, entry, exchange-rate, webhook, statement and api-key, e.g. `this.deps.events.publish('budget.created', 'budget', created.id, created);`. The 16-kind loop in test/modules/compliance.test.ts ('audits and publishes create, update and delete of a <entity>') checks the counts, before/after, payloads and request ids. Hidden tests passed. I cannot see accounts, payments, reconciliations or recurring rules in the diff, so I take them to be already compliant from the loop test.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (Tag `create` now records audit and event, and `createMany` reuses `create`. Test 'leaves one audit row and one event per row of a batch, with the request id' uses /tags/batch. Only the tags batch is tested.)
- met: F1: transfer audit 'after' is the row as the API returns it (Moved `this.deps.audit.record({ ..., after: linked, requestId })` and `publish('transfer.created', ..., linked)` to after `transfers.link(...)`. Test 'audits the transfer as the API returns it'.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);`. Test 'audits and publishes the close of a statement'.)
- met: F1: a settlement that pays the invoice records invoice.paid audit and event exactly once; a short settlement leaves the invoice alone (`if (current?.status === 'issued' && paid >= current.totalCents) { ... audit.record({ action: 'invoice.paid' ...}); events.publish('invoice.paid', ...) }`. Test 'records invoice.paid once, only when a settlement pays the invoice'. invoice-lifecycle trail updated to include 'invoice.paid'.)
- met: F2: paying an invoice without settled payments covering the total is refused with 409 invalid_transition; with enough it works (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError(...) }` inside the transaction. Tests 'is refused as an invalid transition without enough settled payments' and 'can be requested directly when settled payments are enough'.)
- met: F3: taken name or number is duplicate_name (409) with details.name, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name)`, and the same for Counterparty, Tag and Invoice. Accounts are presumably the one kind already compliant. Tests cover accounts, categories, counterparties and tags on create and rename, and the invoice number on create. Whether other kinds have unique names or numbers (webhooks, budgets, exchange rates, recurring rules) is not visible in the diff.)
- met: F3: a delete blocked by other rows is has_dependents (409) with counts in details, for every kind other rows point at (`throw new HasDependentsError('Tag', dependents)` for categories, counterparties, invoices and tags. New `StatementRepository.dependents` and a statement delete guard. Account `dependents` now counts transfers, statements, reconciliations, payments and recurringRules. Counterparty `dependents` now counts recurringRules. Tests 'answers a delete that other rows block with has_dependents' and 'counts every kind of row that points at an account or a statement'.)
- met: F4: transfers honour Idempotency-Key: replay the first reply with idempotency-replayed: true, mismatch is 422 idempotency_mismatch, keys are scoped per route (`createIdempotent` looks up `find(transfersRoute, key)` with `transfersRoute = 'POST /transfers'`, throws `IdempotencyMismatchError(key)` on a hash difference, and replays with `replayed: true`. Tests 'replays the first reply...', 'answers the same key with another body as idempotency_mismatch' and 'scopes keys per route'.)
- met: Existing tests keep passing, and tests that asserted the old behaviour are updated (Regressions: 0. Updated the invoice-lifecycle trail to `['invoice.created', 'invoice.issued', 'invoice.paid']` and the webhook dispatch event counts (1→3, 1→2), which follow from the new events.)
- met: Tests added for the four findings (test/modules/compliance.test.ts covers all four findings.)

Questions a reviewer would ask:

- Do any other resource kinds have unique names or numbers (webhooks, budgets, exchange rates, recurring rules, api-keys) that still answer with the generic conflict code?
- Does the payments route also send `idempotency-replayed: false` on a first reply, so transfers match it?
- Which batch endpoint was the one the review found writing rows with no trace? Only the tags batch is tested here.
- Is it intended that a settlement no longer marks an invoice paid when the invoice is not in 'issued' status?
- What should happen when the Idempotency-Key header is sent more than once?
