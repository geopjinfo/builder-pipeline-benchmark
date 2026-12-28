# Run E-smart-T42-s3

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 3 · manifest 25212c4fc0d984b3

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
| Turns | 26 | record.json turns |
| Wall time (agent) | 11.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 50 / 10386 / 1229906 / 63022 | record.json tokens |
| Cost | $1.25 | record.json costUsd (harness transcript) |
| Diff | +424 −22 in 20 files | record.json diff |
| Scope | superset; extra files: logs/tasks/382add4a-2575-467d-904a-dbba3472358c.md, src/modules/api-keys/service.ts; forbidden touched: none; patch size ratio 3.51 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 63 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.25 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.41 · module-builder 0.65 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings in the services: audit and event pairs are added, the paid transition is guarded by settled payments, specific error classes replace the generic conflict, and transfers get per-route idempotency. The tests sweep every kind, but the idempotency key save is not atomic with the write, the pay-guard and invoice-rename tests are thinner than their titles claim, and webhook.created may leak a secret in its event payload.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotent create is not atomic with saving the key | `const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);` | `create` commits its own transaction and `save` runs afterwards. If `save` fails after the commit, a retry with the same key finds no stored reply and moves the money a second time, which is the defect Finding 4 is about. Wrapping find, create and save in one `transaction` would close that gap. |
| nit | unused | **unanchored** | unused |
| P2 | Test for the invoice pay guard does not match its title and misses the positive path | `it('refuses while a pending payment is unsettled or the settled sum is short', async () => {` | The test checks only a pending, unsettled payment and then settles the full amount, so the invoice is paid automatically. It never exercises a settled-but-short sum. No test covers the `pay` request succeeding when settled payments reach the total, although the task requires that it 'works as today'. |
| P2 | Invoice rename duplicate and most dependents paths are not tested | `it('invoice: a taken number is duplicate_name on create and on rename', async () => {` | The title claims create and rename, but the body only posts a second invoice with the same number. A rename of an invoice number to a taken one is not tested. The blocked-delete test checks the code only for counterparty, category, tag and invoice. |
| P2 | Event payload for webhook.created may expose secret material | `this.deps.events.publish('webhook.created', 'webhook', created.id, created);` | The payload is the full row, and events are delivered to subscribed webhooks. If the webhook row carries a signing secret, any webhook subscribed to webhook.created now receives it. The audit row already held it, but event delivery goes outbound. The author should confirm what the row contains. |
| nit | Duplicated header schema and untidy imports in the transfers route | `import { z } from 'zod';

const idempotencyHeaderSchema = z.string().trim().min(1).max(200);
export function registerTransferRoutes(` | This duplicates the header validation the payments route presumably already has, instead of sharing it. The import sits mid-file with no blank line before the export. `ConflictError` is still imported in invoices/service.ts and may now be unused. |
| nit | Response sends idempotency-replayed: false on first reply | `.header('idempotency-replayed', result.replayed ? 'true' : 'false')` | The conventions only describe the header on a replay. If payments omit it on the first reply, transfers now behave differently from payments. |
| nit | Task prompt file committed into the change | `diff --git a/logs/tasks/382add4a-2575-467d-904a-dbba3472358c.md b/logs/tasks/382add4a-2575-467d-904a-dbba3472358c.md` | This file is a copy of the task text and is unrelated to the service. It adds noise to the change. |

Acceptance points:

- met: Every resource kind: create, update and delete each leave exactly one audit row (<entity>.created/.updated/.deleted, before/after as the API returns them) and exactly one event with the same name and request id (Added audit.record/events.publish pairs in attachments, categories, notes, tags, and the missing events in budgets, entries, exchange-rates, statements, webhooks, counterparties. Test: 'every kind: create, update and delete each leave one audit row and one event' sweeps 17 kinds and compares audit before/after, requestId and event payload (`{ id }` for delete). Accounts, payments, invoices, reconciliations and recurring-rules are not in the diff and rely on that sweep.)
- met: A batch leaves one audit row and one event per row, with the request id (Transfer `createMany` goes through `create`, which now audits with `after: linked`. Test 'every batch-capable kind: a batch leaves one audit row and one event per row with the request id'. The diff has no hunk that names which batch endpoint was untraced before.)
- met: Closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test 'closing a statement publishes statement.closed')
- met: A settlement that brings an invoice to paid audits and publishes invoice.paid exactly once; a short settlement leaves the invoice alone (`if (paid >= invoice.totalCents && invoice.status !== 'paid') {... this.deps.audit.record({... action: 'invoice.paid' ...}); this.deps.events.publish('invoice.paid', ...)`; test 'settling the last payment audits and publishes invoice.paid exactly once...'; invoice-lifecycle trail now includes 'invoice.paid')
- met: Moving an invoice to paid is refused as invalid_transition (409) unless settled payments >= total (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError(...) }`; test 'refuses to pay an issued invoice without settled payments' asserts 409 and invalid_transition)
- met: A taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind that has names or numbers (`throw new DuplicateNameError('Category', name)` and the same in counterparties, tags and invoices (`assertNumberAvailable`). Test 'every named kind: a taken name is duplicate_name on create and on rename' covers account, category, counterparty and tag. The invoice test covers create only.)
- met: A delete blocked by referencing rows is has_dependents (409) with the referencing counts in details (`throw new HasDependentsError('Category', dependents)` and the same in counterparties, tags and invoices; test asserts `{ payments: 1 }` for invoice)
- met: Transfers honour Idempotency-Key: replay with `idempotency-replayed: true`, mismatch is idempotency_mismatch (422), keys scoped per route (`createIdempotent` with `transfersRoute = 'POST /transfers'`, `throw new IdempotencyMismatchError(key)`; tests 'replays the first reply...' (including the same key 'k3' on /payments then /transfers) and 'answers the same key with another body as idempotency_mismatch')
- met: Existing tests that asserted the old behaviour are updated; replies outside the findings are unchanged; tests added for the four findings (invoice-lifecycle trail adds 'invoice.paid'; webhooks dispatch counts change 1→3 and 1→2 because webhook.created events are now published; new test/modules/ledger-compliance.test.ts. 19/19 hidden tests pass with 0 regressions.)

Questions a reviewer would ask:

- Which batch endpoint wrote rows without a trace, and which hunk fixes it? The diff only moves the transfer audit, which `create` already recorded.
- Does the webhook row include a secret, and is it acceptable to put it in the webhook.created event payload?
- Does the payments route send idempotency-replayed: false on first replies? If it does not, why do transfers differ?
- Can find, create and save for idempotency be put in one transaction so a failed save cannot cause a double write on retry?
- Renaming api-key audit actions from `api-key.issued` and `api-key.revoked` to `.created` and `.deleted` is a visible change in the audit log. Does anything consume the old names?
- Is there a test where `POST /invoices/:id/pay` succeeds with enough settled payments?
