# Run E-smart-T42-s9

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 9 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 442/442 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 17 | record.json turns |
| Wall time (agent) | 11.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 6333 / 619149 / 42813 | record.json tokens |
| Cost | $1.31 | record.json costUsd (harness transcript) |
| Diff | +568 −23 in 23 files | record.json diff |
| Scope | superset; extra files: logs/tasks/988f2636-a6e1-40ca-abd5-4a4040ac1a81.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.65 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 56 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.31 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.25 · module-builder 0.95 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/compliance.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings with consistent audit and event pairs, a settled-payments guard on the pay transition, catalogue error codes, and route-scoped transfer idempotency, and the tests cover each one. Remaining concerns are the non-atomic idempotency save, the renamed api-key audit actions, and unverified completeness of dependents coverage.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotent create and key save are not atomic | `const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);` | `create` commits in its own transaction and the key is saved afterwards. If the save throws, the transfer is written but the key is not recorded, and a retry moves the money twice. Wrapping both in one `transaction` would close this. |
| P2 | Existing audit action names for API keys were renamed | `action: 'api-key.issued' -> action: 'api-key.created'; action: 'api-key.revoked' -> action: 'api-key.deleted'` | This follows the `<entity>.<verb>` rule. It changes the stored action strings, so any consumer or webhook subscription keyed on the old names breaks, and it may also affect API replies that are not part of a finding. The task says to keep those exactly as they are. |
| P2 | Dependents coverage is only partly visible | **unanchored** | Dependents were added for accounts, counterparties and statements. The diff does not show whether entries (linked from transfers and payments), transfers, or webhooks and their deliveries have blocking references that still surface as generic conflicts or FK errors. 'every kind that other rows point at' may not be fully closed. |
| nit | Test bypasses the service with a fake entry id | `ctx.app.repos.payments.settle(full.id, 'entry-not-needed', '2024-06-15T12:00:00.000Z');` | This writes a settled payment pointing at a nonexistent entry. It only works while there is no foreign key on that column, and it skips the real settle path. |
| nit | Batch transfer route ignores Idempotency-Key | `app.post('/transfers', ... const header = request.headers['idempotency-key'];` | The header is handled only on the single create. If `/transfers/batch` also moves money, it is unprotected; the conventions say 'every money-moving create'. |

Acceptance points:

- met: F1: every resource kind's create/update/delete leaves exactly one audit row and one event with the same name, with before/after as the API returns them (Audit and publish pairs added for attachment, category, counterparty, tag, note (audit+event), and events added for budget, entry, exchange-rate, statement, webhook, api-key. Test 'every resource kind: create, update and delete each leave one audit row and one event' passes. The transfer audit now records `after: linked`, so it matches the API reply.)
- met: F1: a batch leaves one audit row and one event per row, with the request id of the request (`createMany` still maps through `this.create(input, actor, requestId)`, which audits and publishes per row. Test 'every resource kind: a batch leaves one audit row and one event per row' checks `requestId` and `after`.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` plus test 'closing a statement publishes statement.closed'.)
- met: F1: settlement that completes an invoice records invoice.paid audit and event exactly once; a short settlement leaves the invoice alone (`if (paid >= invoice.totalCents && invoice.status !== 'paid') { ... audit.record({... action: 'invoice.paid' ...}); events.publish('invoice.paid', ...) }`. Test 'a settlement leaves invoice.paid once, and only when the invoice is paid'.)
- met: F2: paying an invoice is refused as invalid_transition (409) unless settled payments >= total; works otherwise (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError(...) }`. Tests 'refuses to pay an issued invoice with no payments' and 'refuses when only pending or part-settled payments exist'.)
- met: F3: a taken name or number is duplicate_name with details.name, on create and rename, on every kind that has names or numbers (`throw new DuplicateNameError('Category', name)` and the same for counterparty, tag and invoice. Tests cover the named kinds on create and rename, and invoice number. Accounts presumably already used it, since the task says all kinds but one were wrong.)
- met: F3: a delete that other rows block is has_dependents with counts in details, on every kind other rows point at (`throw new HasDependentsError('Category', dependents)` for category, counterparty, tag and invoice. A new `StatementRepository.dependents` and extra account counts (`payments`, `reconciliations`, `recurringRules`, `statements`, `transfers`) and counterparty `recurringRules`. The listed cases are tested. Completeness for other kinds (entries, transfers, payments) is not shown.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, mismatch is idempotency_mismatch 422, keys scoped per route (`createIdempotent` with `transfersRoute = 'POST /transfers'`, `IdempotencyMismatchError(key)`, and `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Three tests under 'transfers honour Idempotency-Key'.)
- met: Existing tests updated only where they asserted old behaviour; tests added for all four findings (The invoice-lifecycle trail now includes 'invoice.paid'. The webhook dispatch counts changed from 1 to 3 and from 1 to 2. New file test/modules/compliance.test.ts covers all four findings.)

Questions a reviewer would ask:

- Is renaming the api-key audit actions safe for existing consumers, or should the old names be kept alongside the new ones?
- Do entries, transfers and payments have referencing rows that should return has_dependents on delete?
- Why is the idempotency key saved after the transfer transaction rather than inside it?
- Does /transfers/batch need to honour Idempotency-Key?
- The webhook dispatch counts changed because more events are now published. Is that expected under the instruction to keep unrelated replies unchanged?
