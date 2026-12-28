# Run E-smart-T42-s10

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 10 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 449/449 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 18 | record.json turns |
| Wall time (agent) | 11.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 7102 / 635656 / 42941 | record.json tokens |
| Cost | $1.56 | record.json costUsd (harness transcript) |
| Diff | +611 −25 in 26 files | record.json diff |
| Scope | superset; extra files: logs/tasks/1720bf7a-b32f-4bf8-857e-533c848def50.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 5.01 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 4; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 65 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.56 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.24 · module-builder 1.18 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: audit rows and events for the missing kinds, a settled-payments guard on the pay transition, duplicate_name and has_dependents across kinds, and idempotent single transfers. It comes with sweep-style tests. Gaps remain around batch transfer idempotency, the unaudited entries a transfer creates, and a leaky route-enumeration test, and little in the change explains the choices.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Batch transfer create ignores Idempotency-Key | `app.post('/transfers', ... const header = request.headers['idempotency-key']; if (typeof header === 'string') { ... service.createIdempotent(key, input, request` | The header is handled only on POST /transfers. The conventions say every money-moving create accepts it. A retried POST /transfers/batch still writes every transfer twice, which is the same defect the finding describes. Either handle the header there or state why batch is exempt. |
| P2 | Test enumerates routes with a leaked app and a side effect at describe time | `const app = buildApp({ db: openMemoryDatabase(), logger: silentLogger, onRoute(route) {...} }); void app;` | The app is built at describe time, never awaited and never closed, and routes are collected through a hook. If route registration became asynchronous, `offered` would be empty or short. The assertion `offered.length >= 17` would catch that, but the leak stays and the failure would be confusing. |
| P2 | Entries created by a transfer carry no audit row or event | `const debit = this.deps.repos.entries.create({ accountId: created.fromAccountId, amountCents: -created.amountCents, category: 'transfer', ... });` | The transfer writes two entry rows directly through the repository. The conventions say every mutation of a business entity is audited. This may be intended, since the entries are a side effect of the transfer, but nothing in the change says so and no test covers it. |
| P2 | Audit action names changed for api-keys | `action: 'api-key.issued' -> 'api-key.created'; action: 'api-key.revoked' -> 'api-key.deleted'` | This matches the <entity>.<verb> rule in the task. It changes persisted audit action strings, and any existing consumer filtering on 'api-key.issued' or 'api-key.revoked' would break. The change should confirm that nothing reads the old names. The new event payload `issued.key` also goes to webhook subscribers, so the row must not contain secret material. |
| nit | Two statements on one line | `export const transfersRoute = 'POST /transfers';export interface TransferServiceDeps {` | The export const and the interface declaration are joined on one line, which looks like a bad edit and will fail formatting or lint. |
| nit | Test hacks state through the repository and bundles many cases in one test | `ctx.app.repos.invoices.setStatus(paidInvoice.id, 'issued', null);` | The test resets an invoice behind the API to reach the success path of the pay request. The 'refuses when the payments are pending...' case also mixes five scenarios, so a failure is hard to localise. |
| nit | Task prompt copied into the repo | `logs/tasks/1720bf7a-b32f-4bf8-857e-533c848def50.md` | A copy of the task prompt is added as a source file. It is not part of the service. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event named <entity>.<verb> on create, update and delete (Audit and publish pairs added for attachment, category, tag, note, budget, entry, exchange-rate, statement, webhook, api-key and counterparty, e.g. `this.deps.audit.record({ actor, action: 'tag.created', ... }); this.deps.events.publish('tag.created', 'tag', created.id, created);`. The test test/compliance/audit-events.test.ts sweeps every POST collection route and checks one audit row and one event per create, update and delete. I could not see the unchanged services (accounts, invoices, payments, reconciliations, recurring-rules), so their coverage rests on that sweep.)
- met: F1: audit before/after are the rows as the API returns them; delete event payload is { id } (Transfer audit and event now use the linked row: `after: linked` and `publish('transfer.created', 'transfer', created.id, linked)`. The events pass `{ id }` on delete. Sweep tests compare audit.after and event payload to the API reply.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (createMany maps over this.create, which now records the audit row and event for each row. The batch sweep test asserts requestId `req-batch-${kind}`. The diff does not show which batch endpoint was the one without a trace.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and the test 'closing a statement audits and publishes statement.closed'.)
- met: F1: settlement that completes an invoice writes invoice.paid audit and event exactly once; a short settlement leaves the invoice alone (`if (paid >= invoice.totalCents && current && current.status !== 'paid') { ... audit.record({ action: 'invoice.paid' ...}); events.publish('invoice.paid', ...)`. Tests: 'settling the last payment audits and publishes invoice.paid exactly once' and 'does not pay it again'.)
- met: F2: paying an invoice is refused with 409 invalid_transition unless settled payments cover the total; otherwise works as before (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Test invoice-pay.test.ts covers no payments, pending payments, a partial settlement, and the success case.)
- met: F3: a taken name or number is duplicate_name with details.name, on create and rename, on every kind with names or numbers (`throw new DuplicateNameError('Category', name)` and the same in tags, counterparties and invoices (`DuplicateNameError('Invoice', number)`). error-codes.test.ts checks create, batch and rename.)
- met: F3: a blocked delete is has_dependents with counts in details, on every kind other rows point at (`throw new HasDependentsError('Category', dependents)` in categories, counterparties, invoices and tags. Accounts, counterparties and statements gained dependents queries (statements, transfers, payments, recurringRules, reconciliations). Tests assert exact details for each kind.)
- met: F4: transfers honour Idempotency-Key: replay with header true, mismatch 422 idempotency_mismatch, keys scoped per route (createIdempotent uses `this.deps.idempotency.find(transfersRoute, key)`, throws `IdempotencyMismatchError(key)` on a hash mismatch, and replies `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Tests: replay, mismatch and 'a key used on payments is free on transfers'.)
- met: Existing tests stay green; tests asserting the old behaviour are updated; tests added for all four findings (Updated invoice-lifecycle (adds 'invoice.paid') and webhooks (event counts 1 to 3 and 1 to 2). Four new files under test/compliance/. The hidden suite reports 19/19 passed, 0 regressions and typecheck true.)

Questions a reviewer would ask:

- Which batch endpoint wrote rows without a trace, and which test fails without your change to it? The diff shows no batch-specific code.
- Should POST /transfers/batch accept Idempotency-Key, given that it is a money-moving create?
- Does the payments route also send `idempotency-replayed: false` on a first reply with a key, or does it send no header? The transfer route should behave the same way.
- Is it intended that the debit and credit entries created by a transfer are not audited or published?
- Does the api-key row in the audit `after` and in the event payload exclude every secret field, now that it is delivered to webhook subscribers? Does anything read the old 'api-key.issued' or 'api-key.revoked' names?
- Does the nested transaction in createIdempotent (which calls create, which opens its own transaction) restore state correctly when the inner write throws?
