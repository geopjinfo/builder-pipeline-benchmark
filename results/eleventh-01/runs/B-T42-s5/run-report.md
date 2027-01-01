# Run B-T42-s5

Arm B (plain) · task T42 (compliance-audit) · seed 5 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 458/458 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 38 | record.json turns |
| Wall time (agent) | 5.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 72 / 24662 / 2843564 / 107618 | record.json tokens |
| Cost | $0.96 | record.json costUsd (harness transcript) |
| Diff | +434 −34 in 21 files | record.json diff |
| Scope | superset; extra files: src/core/db.ts, src/modules/accounts/repository.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: src/core/db.ts; patch size ratio 3.69 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 7; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 37 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.96 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.85 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close compliance findings: audit and events, paid check, specific error codes, transfer idempotency | record.json agentCommits |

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

Summary: The change closes all four findings: it fills the audit and event gaps across kinds, refuses paying an invoice without settled payments, uses `duplicate_name` and `has_dependents`, and adds route-scoped idempotency for transfers. It also moves the transfer audit and event after the entry link so they carry the final row. The remaining gaps are small: a repeated Idempotency-Key header bypasses the key, and the tests cover only some of the new dependents and rename cases.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | A repeated Idempotency-Key header silently falls back to a non-idempotent create | `const header = request.headers['idempotency-key'];
    if (typeof header === 'string') {` | Node gives an array when the header is sent twice. That skips the idempotent branch and the transfer is written with no key protection. This is the double-write the finding was meant to close. Reject non-string values with a validation error, or take the first value. |
| P2 | Test coverage of the catalogue and trail changes is narrower than the code changes | `async function blocked(path: string, id: string, details: Record<string, number>) {` | The `has_dependents` tests do not exercise the new account dependents (statements, reconciliations, recurringRules), the new counterparty recurringRules, or an invoice rename collision. The batch test covers only tags, not the transfers batch. |
| nit | Event and audit call order differs between services | `this.deps.events.publish('budget.created', 'budget', created.id, created);
      this.deps.audit.record({ actor, action: 'budget.created', ...` | Some services publish before auditing and others audit before publishing (category, tag, attachment). It is harmless inside one transaction but inconsistent. |
| nit | Stored reply is cast rather than typed | `return { statusCode: stored.statusCode, body: stored.body as Transfer, replayed: true };` | The unchecked cast hides the stored shape. It is acceptable here because the store is internal. |

Acceptance points:

- met: Every resource kind: create, update and delete each leave exactly one audit row (`<entity>.created|updated|deleted`, before/after as the API returns them) and exactly one event of the same name, with the request id (The diff adds the missing audit rows in attachments, categories, counterparties, notes and tags. It adds the missing events in budgets, entries, exchange-rates, statements and webhooks. test/compliance.test.ts loops over 16 kinds and asserts the audit actions, before/after, request ids, event names and payloads, including `{ id }` for deletes. I cannot see the accounts, invoices, payments, reconciliations, recurring-rules and transfers update/delete paths, because they are not in the diff. The test covers them and passes.)
- met: A batch leaves one audit row and one event per row, with the request id of the request (Test 'audits and publishes one row and one event per row of a batch, with the request id' posts to /tags/batch and asserts `[['tag.created', 'req-batch']]` per row. `createMany` for transfers goes through `this.create`, so it also audits per row. Only the tags batch is tested.)
- met: Closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and the test 'publishes statement.closed when a statement is closed'.)
- met: invoice.paid is audited and published exactly once, only when settlement brings the invoice to paid; a partial settlement leaves the invoice alone (In payments/service.ts, the `invoice.paid` audit and publish sit inside `if (paid >= invoice.totalCents)`. The test 'records invoice.paid once, only when a settlement brings the invoice to paid' asserts 0 after the first (partial) settlement and 1 after the second. The invoice-lifecycle trail now expects `['invoice.created', 'invoice.issued', 'invoice.paid']`.)
- met: Marking an invoice paid is refused with 409 invalid_transition unless settled payments >= total; with enough settled payments it works as today (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError(...) }` inside the transaction. Tests: no payments, partial settled, and fully settled.)
- met: A taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind with names or numbers (`throw new DuplicateNameError('Category', name)`, and the same for Counterparty, Tag and Invoice. Tests cover create and rename for accounts, categories, counterparties and tags, and create for the invoice number. Accounts already used the specific code. Invoice rename and other kinds with unique keys (webhooks, exchange rates) are not shown or tested.)
- met: A delete blocked by referencing rows is has_dependents (409) with the counts in details, on every kind that other rows point at (`throw new HasDependentsError('Category', dependents)` and the same for Counterparty, Tag, Invoice and Statement. Account dependents now cover entries, transfers, payments, statements, reconciliations and recurringRules. Counterparty dependents add recurringRules, and statements get a new `dependents`. The `blocked(...)` assertions check `details` with `deepEqual`.)
- met: Transfers honour Idempotency-Key: replay with `idempotency-replayed: true`, a different body gives idempotency_mismatch (422), keys are scoped per route (`createIdempotent` uses `find(transfersRoute, key)` with `transfersRoute = 'POST /transfers'`, throws `IdempotencyMismatchError` when the hash differs, and the route sets `idempotency-replayed`. Tests cover replay with a single row and a single pair of entries, mismatch 422, and a key shared with /payments.)
- met: Keep other replies unchanged; update only tests that asserted the old behaviour; add tests for the four findings (Only invoice-lifecycle (the trail now includes `invoice.paid`) and webhooks (`events: 1` became `3` and `events: 1` became `2`, because creating webhooks and counterparties now publishes events) are changed. test/compliance.test.ts is added. Transfer replies without the header are unchanged (`service.create` then 201).)

Questions a reviewer would ask:

- Entries, payments, reconciliations, recurring rules, webhooks and exchange rates are also referenced or unique-keyed in places I cannot see. Were all of them checked for `has_dependents` and `duplicate_name`, or only the kinds shown?
- Before this change, what happened when a statement, or an account with transfers, payments or statements, was deleted? If it succeeded, the new 409 is a behaviour change that the compliance finding may not cover.
- Does the webhook row, which is now the payload of `webhook.created` and `webhook.updated`, include a signing secret? Those events are dispatched to subscribers.
- Do payments also send `idempotency-replayed: false` on the first reply? The transfer route now does.
- How does a repeated Idempotency-Key header get handled on the payments route, and should transfers match it?
