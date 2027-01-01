# Run E-T42-s1

Arm E (builder-pipeline) · task T42 (compliance-audit) · seed 1 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 452/452 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 28 | record.json turns |
| Wall time (agent) | 5.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 52 / 24212 / 2294692 / 116011 | record.json tokens |
| Cost | $0.94 | record.json costUsd (harness transcript) |
| Diff | +393 −24 in 21 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 3.28 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 6; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 26 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.94 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.75 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: audit rows and events are added across the resource kinds, the paid transition now requires settled payments, the specific error codes are used, and transfers honour Idempotency-Key with per-route scoping. The tests are broad, with a loop over every kind, and the hidden suite passes with no regressions, but the pay-route success path is not asserted, and a repeated idempotency header bypasses idempotency.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | The pay-route success path is never tested | `test 'allows pay once settled payments cover the total': `assert.equal((await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/pay`, headers: ctx.` | The test name says pay is allowed once settled payments cover the total. After the final settlement the settle flow already marks the invoice paid, and the test never calls /pay again. Finding 2's 'with enough settled payments it works as today' is therefore not asserted. A case where the invoice is still issued while settled payments already cover the total (for example after lowering totalCents) would prove it. |
| P2 | A repeated Idempotency-Key header silently bypasses idempotency | ``const header = request.headers['idempotency-key']; if (typeof header === 'string') {` ... `const created = service.create(input, request.actor, request.id);`` | A request carrying the header twice arrives as an array and falls through to a plain non-idempotent create, so the money can move twice. This is an edge case and likely mirrors the payments route, but the conventions say every money-moving create honours the header. |
| P2 | The settlement guard `invoice.status === 'issued'` is new behaviour with no test | ``if (invoice.status === 'issued' && paid >= invoice.totalCents) {`` | Before, any invoice reaching the total was set to paid on settlement. Now settlement on an invoice in another status is silently skipped. This is probably right, since it avoids a second invoice.paid, but no test covers settling against a non-issued invoice. |
| nit | Audit and event ordering is inconsistent across delete paths | ``this.deps.events.publish('budget.deleted', 'budget', id, { id });` placed before `this.deps.audit.record({ actor, action: 'budget.deleted' ...})`, while tag, n` | Harmless inside one transaction, but the order differs from module to module. |

Acceptance points:

- met: F1: every resource kind: create, update and delete each leave exactly one audit row (<entity>.created/.updated/.deleted, before/after as the API returns them, request id) and exactly one event with the same name; delete event payload is { id } (Audit and event calls were added for attachments, categories, notes and tags (`this.deps.audit.record({ actor, action: 'tag.created', ... })` followed by `this.deps.events.publish('tag.created', 'tag', created.id, created)`). Events were added for budgets, entries, exchange-rates, statements and webhooks (`this.deps.events.publish('budget.deleted', 'budget', id, { id })`). Audit rows were added for counterparties. API keys now use `api-key.created` and `api-key.deleted` with events. The test 'compliance.test.ts: <path>: create, update and delete each leave one audit row and one event' runs over all 17 kinds. I could not see the accounts, reconciliations, recurring-rules, payments or invoices create/update/delete code in the diff, so I rely on that loop test passing for them.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (Batch rows go through the per-row create paths that now audit and publish. Transfer `createMany` still calls `this.create(input, actor, requestId)` per row. Test 'a batch leaves one audit row and one event per row with the request id' loops over every kind except api-keys and checks `t.audit.length === 1`, the requestId and the event names.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` in statements/service.ts. Test 'closing a statement audits and publishes statement.closed'.)
- met: F1: a settlement that brings an invoice to paid writes one invoice.paid audit row and event; a short settlement leaves the invoice alone (`if (invoice.status === 'issued' && paid >= invoice.totalCents) { const paidInvoice = ...setStatus(...); ... audit.record({ action: 'invoice.paid' ...}); events.publish('invoice.paid', ...) }`. Tests 'allows pay once settled payments cover the total' and 'a settlement short of the total leaves the invoice alone and emits no invoice.paid'. invoice-lifecycle.test.ts was updated to `['invoice.created', 'invoice.issued', 'invoice.paid']`.)
- met: F2: the pay transition is refused as invalid_transition (409) unless settled payments add up to at least the total; with enough settled payments it works as today (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Test 'refuses to mark an issued invoice paid without settled payments' covers no payments and a pending-only payment. The success path through the /pay route is not asserted (see findings).)
- met: F3: a taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind with names or numbers (`throw new DuplicateNameError('Category', name)` in categories; the same for Counterparty, Tag and `DuplicateNameError('Invoice', number)`. Test 'answers a taken name or number with duplicate_name on create and rename' covers categories, counterparties, tags, accounts and invoices. It does not cover rename of invoices, which has no rename path in the test.)
- met: F3: a delete blocked by other rows is has_dependents (409) with the counts of referencing rows in details (`throw new HasDependentsError('Category', dependents)` and the same for Counterparty, Invoice and Tag. Statements gained `dependents()` (reconciliations) and accounts gained statements, transfers, payments, reconciliations and recurringRules counts. Test 'answers a blocked delete with has_dependents and the counts' covers categories, counterparties, invoices, statements, accounts and tags.)
- met: F4: transfers honour Idempotency-Key: replay the first reply with idempotency-replayed: true, a different body gives idempotency_mismatch 422, keys are scoped per route (`export const transfersRoute = 'POST /transfers'`; `createIdempotent` does find, compares `stored.requestHash !== requestHash`, throws `IdempotencyMismatchError(key)`, and otherwise saves the reply under the route. The route sets `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Test 'replays, rejects another body and scopes keys per route' checks the replay, the header, a single transfer row, a single audit row, 422 on another body, and that key k-2 used on /payments is free on /transfers.)
- met: Existing tests that asserted the old behaviour are updated; no unrelated replies change (Only invoice-lifecycle.test.ts and webhooks.test.ts assertions changed (`events: 1` to `events: 3` and `events: 1` to `events: 2`). These counts rise because extra events are now published. Regressions: 0.)

Questions a reviewer would ask:

- Statement deletes with reconciliations, and account deletes with statements, transfers, payments, reconciliations or recurring rules, are now refused with has_dependents. What did these return before (a database FK error, a 500, or a successful delete)? Is the new refusal the intended fix for finding 3 and not a change to a reply outside it?
- Are the new dependents count keys (`recurringRules`, `reconciliations`, `statements`, `transfers`, `payments`) the names the conventions or the existing catalogue use for `details`?
- Why did the api-key audit actions change from `api-key.issued` and `api-key.revoked` to `api-key.created` and `api-key.deleted`? Does anything outside the repo consume the old names?
- Does any resource kind besides accounts, categories, counterparties, tags and invoices have a unique name, number or key that still answers with the generic conflict (budgets or exchange-rates by period and pair, for example)?
- Does the payments route also return `idempotency-replayed: false` on a first call, so that the two routes match?
