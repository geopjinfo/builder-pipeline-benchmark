# Run E-T42-s3

Arm E (builder-pipeline) · task T42 (compliance-audit) · seed 3 · manifest 0b36449c0faae4f5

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
| Turns | 34 | record.json turns |
| Wall time (agent) | 5.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 66 / 31433 / 2930288 / 127721 | record.json tokens |
| Cost | $1.12 | record.json costUsd (harness transcript) |
| Diff | +489 −23 in 22 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/recurring-rules/service.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.03 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 8; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 32 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.12 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.91 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with consistent per-kind audit and event emission, a correct paid-transition guard, specific error codes and route-scoped transfer idempotency. It also fixes the transfer.created audit row to carry the linked row, and the 19 hidden tests pass with no regressions. Remaining gaps are small: an untested positive pay path, a possible duplicate invoice.paid on repeat settlement, a 'false' replay header on first replies, and partial rename coverage.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | invoice.paid may be recorded more than once when a settlement arrives after the invoice is already paid | `+        const paidInvoice = this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);
+        ...
+        this.deps.audit.record({ actor, action: 'invoice` | The branch is guarded only by `if (paid >= invoice.totalCents)`, with no check that the invoice is not already paid. Two pending payments that each cover the total, settled one after the other, would emit invoice.paid twice and overwrite paidAt. The task says invoice.paid must appear exactly once. The surrounding code is not in the diff, so I cannot confirm whether a status guard exists, and no test covers it. |
| P2 | Positive path of the explicit pay route is untested | `+    // settle already marked it paid; a fresh invoice proves the explicit route as well` | The test named 'works once the settled payments cover the total' only exercises settle, not POST /invoices/:id/pay. Finding 2's 'with enough settled payments it works as today' therefore has no direct test. The comment claims it proves the explicit route, but the code never calls it. |
| P2 | First (non-replayed) transfer reply now carries idempotency-replayed: false | `.header('idempotency-replayed', result.replayed ? 'true' : 'false')` | The conventions describe the header only for replays. If payments omit it on first replies, transfers now answer differently from payments. The task asks for 'exactly as the conventions describe'. The test only asserts the value is not 'true', so it does not pin this either way. |
| P2 | Invoice number rename and other named kinds not tested for duplicate_name | `+  it('a taken invoice number is duplicate_name on create', async () => {` | Finding 3 says 'on create and on rename alike'. Rename is tested for four kinds but not for invoice numbers. Whether other kinds with unique names or numbers (exchange-rates, webhooks, statements) exist and were checked cannot be seen from the diff. |
| nit | Fragile parameter building in account dependents | `const params = where.includes('OR') ? [id, id] : [id];` | Deriving the bind-parameter count from a substring of the SQL fragment is brittle. Carrying the parameter count in the tuple would be clearer. |
| nit | Refusal gives no hint that the cause is insufficient settled payments | `throw new InvalidTransitionError('Invoice', existing.status, to);` | The client sees 'issued -> paid is invalid' with no detail about the settled-payment shortfall. The code and status are as specified, so this is only a usability point. |

Acceptance points:

- met: F1: every resource kind leaves exactly one <entity>.created/.updated/.deleted audit row and one same-named event, with before/after as the API returns them and the request id (Audit rows and events added for category, tag, attachment and note; events added for budget, entry, exchange-rate, statement, webhook and api-key. test/modules/compliance.test.ts loops over 16 kinds ('create, update and delete each leave one audit row and one event') and asserts before/after/payload/requestId. A separate api-key test covers api-key.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (Test 'a batch leaves one audit row and one event per row, with the request id' (POST /tags/batch). Only the tags batch is exercised; transfer createMany reuses create(), so it is covered indirectly.)
- met: F1: closing a statement publishes statement.closed (+ this.deps.events.publish(`statement.${to}`, 'statement', id, updated); test 'closing a statement publishes statement.closed')
- met: F1: a settlement that pays the invoice records invoice.paid (audit and event) exactly once; a partial settlement leaves the invoice alone (+ this.deps.audit.record({ actor, action: 'invoice.paid', ... }); + this.deps.events.publish('invoice.paid', ...); test 'a settlement that pays the invoice records invoice.paid once; a partial one leaves the invoice alone'. Exactly-once is not covered for a second settlement after the invoice is already paid (see findings).)
- met: F2: moving an invoice to paid is refused with 409 invalid_transition unless settled payments >= total (+ if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }; tests 'refuses with invalid_transition when nothing is settled' and 'refuses while the settled payments fall short, and a pending payment does not count')
- NOT met: F2: with enough settled payments the request works as today (Test 'works once the settled payments cover the total' never calls POST /invoices/:id/pay. Its own comment says 'settle already marked it paid', and it only checks the status that settle produced. The positive path of the explicit route is untested.)
- met: F3: taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind with names or numbers (- throw new ConflictError(`A category named "${name}" already exists`); + throw new DuplicateNameError('Category', name); same change for counterparty, tag and invoice. Tests cover create and rename for accounts, categories, counterparties and tags, and create only for invoice.)
- met: F3: a delete that other rows block is has_dependents (409) with counts in details, on every kind other rows point at (+ throw new HasDependentsError('Category', dependents); same for counterparty, tag and invoice. New statements.dependents(), and account dependents extended with payments, reconciliations, recurringRules, statements and transfers. Tests 'a delete that other rows block is has_dependents with the counts' and 'accounts and statements that other rows point at are has_dependents'.)
- met: F4: transfers honour Idempotency-Key: replay of the first reply with idempotency-replayed: true, 422 idempotency_mismatch on a different body, keys scoped per route (+ export const transfersRoute = 'POST /transfers'; + this.deps.idempotency.find(transfersRoute, key); + throw new IdempotencyMismatchError(key); tests 'replays the first reply for the same key and body and writes once', 'answers the same key with another body as idempotency_mismatch', 'scopes keys per route: a payments key is free on transfers')
- met: Existing tests keep passing; tests asserting old behaviour are updated; tests added for the four findings (Hidden tests 19/19, 0 regressions, typecheck true. The invoice-lifecycle trail now expects 'invoice.paid'; webhook dispatch counts changed from 1 to 3 and from 1 to 2, which follows from the new webhook.created events.)

Questions a reviewer would ask:

- Does the settle path guard against an invoice that is already paid? If not, what stops a second settlement from emitting a second invoice.paid?
- Do payments send idempotency-replayed: false on first replies, or omit the header? Should transfers match that?
- Which batch endpoint wrote rows without a trace, and is it covered by the tags-only batch test?
- Are there other kinds with unique names or numbers (exchange-rates, webhooks, api-keys, statements per account and period) or other referenced kinds (entries, budgets, reconciliations, attachments) that still return the generic conflict or a raw error?
- Does deleting or updating a transfer touch its linked debit and credit entries, and are those changes audited with entry.* rows now that creation audits them?
- Where is IdempotencyStore wired into TransferService deps? It is not in this diff, though typecheck passes.
