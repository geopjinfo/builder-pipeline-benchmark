# Run E-smart-T42-s2

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 2 · manifest 9d732c413b059799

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
| Turns | 16 | record.json turns |
| Wall time (agent) | 8.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 28 / 6640 / 496995 / 36710 | record.json tokens |
| Cost | $1.01 | record.json costUsd (harness transcript) |
| Diff | +460 −26 in 21 files | record.json diff |
| Scope | superset; extra files: logs/tasks/31815541-464b-44e9-a86b-f8b72ed3ecd2.md, src/modules/api-keys/service.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 3.83 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 8; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 49 | record.json toolCalls |
| Track reported | FIX | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.01 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.20 · module-builder 0.66 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/compliance-gaps.md | grader.json scope.artefactFiles |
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

Summary: The change closes all four findings: audit rows and events are added across the resource kinds, pay is guarded by settled payments, specific error codes are used, and transfers get per-route idempotency. Tests are broad and parametrised, but they omit the invoice rename path and the positive pay case. There is also a possible secret exposure in webhook event payloads.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Invoice rename to a taken number is not tested | ``if (kind.type !== 'invoice') {` (test) and `throw new DuplicateNameError('Invoice', number);`` | The task says create and rename alike. The invoice rename path is changed through `assertNumberAvailable` but never exercised, so a regression there would go unseen. |
| P2 | No positive test for pay with sufficient settled payments | ``it('refuses to pay an issued invoice with no payments, and leaves it issued'`` | The finding 2 tests cover only refusals. The requirement 'with enough settled payments it works as today' has no direct test of POST /invoices/:id/pay, so the boundary (sum equal to total) is untested. |
| P2 | Webhook events carry the whole row, which may include a signing secret | ``this.deps.events.publish('webhook.created', 'webhook', created.id, created);`` | The payload is the row as the API returns it, and webhooks can subscribe to events. If that row carries a secret or URL credentials, it would be delivered to other subscribers. The api-key test checks for secret leakage but there is no equivalent check for webhooks. |
| nit | Task log file committed with the change | `logs/tasks/31815541-464b-44e9-a86b-f8b72ed3ecd2.md` | It is a copy of the task prompt and adds nothing to the code under review. |
| nit | Idempotency header schema and flow duplicated for transfers | ``const idempotencyHeaderSchema = z.string().trim().min(1).max(200);`` | This likely mirrors the payments route. A shared helper would keep the two routes from drifting apart. |

Acceptance points:

- met: F1: for every resource kind, create, update and delete each leave exactly one audit row named <entity>.created/updated/deleted, with before/after as the API returns them (Audit rows added in attachments, categories, counterparties, notes and tags. Counterparties already published events. api-key actions renamed: `action: 'api-key.created'`, `action: 'api-key.deleted'`. Test loop `${kind.type}: create, update and delete leave one audit row and one event each` covers 16 kinds and compares `createdAudit[0]?.after` to the GET body.)
- met: F1: each of those mutations also publishes exactly one event with the same name; the payload is the row, or { id } for a delete (Events added for budgets, entries, exchange-rates, statements, webhooks, categories, tags, notes, attachments and api-keys, e.g. `this.deps.events.publish('budget.deleted', 'budget', id, { id });`. The test asserts `deletedEvents[0]?.payload, { id: created.id }`.)
- met: F1: a batch leaves one audit row and one event per row, with the request id of the request (Test `${batch.type}: a batch leaves one audit row and one event per row, with the request id` covers 12 batch endpoints. For transfers, `createMany` calls `this.create(...)` per row, and the transfer audit and event now use `linked`.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test 'closing a statement publishes statement.closed'.)
- met: F1: a settlement that completes an invoice audits and publishes invoice.paid exactly once; a partial settlement leaves the invoice alone (`if (paid >= invoice.totalCents && invoice.status !== 'paid') {` followed by audit.record and events.publish for 'invoice.paid'. Test 'settling the payment that completes an invoice audits and publishes invoice.paid once; a partial settlement does not'. The lifecycle test now expects ['invoice.created','invoice.issued','invoice.paid'].)
- met: F2: moving an invoice to paid is refused with 409 invalid_transition unless settled payments sum to at least the total (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError(...) }`. Tests: 'refuses to pay an issued invoice with no payments, and leaves it issued' and 'refuses to pay while only a pending payment exists'.)
- met: F2: with enough settled payments the request works as today (The check is a strict `<` comparison, so equal or greater sums pass. No test exercises POST /invoices/:id/pay with sufficient settled payments.)
- met: F3: a taken name or number is duplicate_name (409) with details.name, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name);` in categories, counterparties, tags and invoices. Exchange-rate create uses `new DuplicateNameError('Exchange rate', `${input.base}/${input.quote} ${input.asOf}`)`. The test asserts `details.name` equals the taken value on rename and on create.)
- met: F3: a delete that other rows block is has_dependents (409) with counts in details (`throw new HasDependentsError('Category', dependents);` in categories, counterparties, invoices and tags. Statements gain a `dependents()` repository method and a check. Tests assert `deepEqual(details, { budgets: 1 })`, `{ invoices: 1 }`, `{ payments: 1 }`, `{ entries: 1 }` and `{ reconciliations: 1 }`.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, 422 idempotency_mismatch for another body, keys scoped per route (`export const transfersRoute = 'POST /transfers';` and `createIdempotent` using `find(transfersRoute, key)`, with `throw new IdempotencyMismatchError(key)` on a hash mismatch. The route sets `.header('idempotency-replayed', ...)`. Tests: replay writes once, mismatch gives 422, and 'a key used on payments is free on transfers'.)
- met: Existing tests keep passing; tests asserting the old behaviour are updated; tests added for the four findings (19/19 hidden tests passed with 0 regressions. webhooks.test.ts event counts changed from 1 to 3 and from 1 to 2, which follows from the new webhook.created and counterparty events. Added test/modules/compliance-gaps.test.ts.)

Questions a reviewer would ask:

- Do the exchange-rate update, budget, webhook, recurring-rule and reconciliation paths have any remaining ConflictError uses for a taken name or number or for blocked deletes? The diff touches only the listed kinds, so were all other kinds checked?
- Does exchange-rate update check the (base, quote, asOf) uniqueness, or can a PATCH produce a collision that is not duplicate_name?
- Does the webhook row contain a secret, and can it reach other webhooks via the new webhook.* events?
- Is renaming the audit actions api-key.issued and api-key.revoked to created and deleted safe for existing consumers of the audit log?
- Statement delete with reconciliations previously failed some other way. What was the old reply, and was it confirmed to be part of finding 3 rather than a reply to keep as is?
- Does the payments route also set `idempotency-replayed: false` on the first reply, so the transfers route matches it exactly?
