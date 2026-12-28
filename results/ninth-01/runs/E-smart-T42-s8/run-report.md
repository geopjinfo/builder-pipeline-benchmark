# Run E-smart-T42-s8

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 8 · manifest 25212c4fc0d984b3

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 444/444 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 16 | record.json turns |
| Wall time (agent) | 11.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 28 / 6066 / 522069 / 38478 | record.json tokens |
| Cost | $1.46 | record.json costUsd (harness transcript) |
| Diff | +536 −24 in 23 files | record.json diff |
| Scope | superset; extra files: logs/tasks/d3617127-5204-4a97-b277-50c4d7a69306.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.41 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 101 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.46 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.22 · module-builder 1.04 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: it adds the missing audit rows and events, requires settled payments before pay, switches to duplicate_name and has_dependents, and adds per-route idempotency to transfers. The tests are broad and the hidden tests pass. The main weakness is that the idempotency key is saved outside the transfer's transaction, and the diff does not show whether every inbound reference is checked for has_dependents.

Audit trail: 0 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotency record is saved outside the transaction that writes the transfer | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | The transfer, its entries, audit row and event commit in create's transaction, and the key is stored afterwards. If `save` throws, the money has moved but the key is unrecorded, so a retry moves it again. This is the failure the finding is meant to prevent. Wrapping both in one `transaction` would close the gap. |
| P2 | Exchange-rate duplicate puts a composite string in details.name | ``throw new DuplicateNameError('ExchangeRate', `${input.base}/${input.quote} ${input.asOf}`);`` | Exchange rates have no name or number, so the 'name' is an invented key such as 'EUR/USD 2020-01-02'. It satisfies the letter of the finding but is an interpretation. The test only checks `typeof name === 'string'` for this kind, so the format is unpinned. |
| nit | Test helper builds an app it never closes | ``const app = buildApp({ db, logger: silentLogger, onRoute(route) {...} });
  void app;
  db.close();`` | The route-table discovery depends on onRoute firing synchronously during buildApp and discards the app unclosed. It works but is fragile and obscure. |
| nit | Import and constant placed mid-file without spacing | ``import { z } from 'zod';

const idempotencyHeaderSchema = z.string().trim().min(1).max(200);
export function registerTransferRoutes(`` | The zod import sits after the local imports, and the schema constant is jammed against the function declaration. Style only. |
| nit | First reply carries idempotency-replayed: false | ``.header('idempotency-replayed', result.replayed ? 'true' : 'false')`` | The conventions only describe the header as 'true' on replay. This is fine if payments also emit 'false', but I cannot confirm from the diff that the two routes match. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event per create, update and delete, with request id, before and after (Missing audit/event calls were added in attachments, categories, notes, tags, api-keys, budgets, entries, exchange-rates, statements, webhooks and counterparties, e.g. `this.deps.audit.record({ actor, action: 'tag.created', ...}); this.deps.events.publish('tag.created', 'tag', created.id, created);`. The test 'every resource kind of the route table leaves one audit row and one event per create, update and delete' iterates all kinds and passes. Modules the diff does not touch (accounts, payments, recurring-rules, reconciliations, transfers update/delete) are assumed to be covered already, which that test would confirm.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (No batch route is edited. Batches rely on the per-row service create calls now gaining audit and events. Test 'every batch endpoint leaves one audit row and one event per row of the batch' asserts count, request id, `after` and payload for every kind.)
- met: F1: transfer audit and event carry the row as the API returns it (`this.deps.audit.record({ ..., after: linked, requestId }); this.deps.events.publish('transfer.created', 'transfer', created.id, linked);` now runs after `link`. Before, it recorded the unlinked row.)
- met: F1: closing a statement publishes statement.<status> (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` Test 'closing a statement publishes statement.closed with the row'.)
- met: F1: a settlement that pays the invoice records invoice.paid audit and event exactly once; a short settlement leaves the invoice alone (`if (paid >= invoice.totalCents && invoice.status !== 'paid') { ... audit.record({ action: 'invoice.paid' ...}); events.publish('invoice.paid', ...)`. Test 'a settlement that pays the invoice records invoice.paid once; a short one leaves the invoice alone'. invoice-lifecycle trail updated to include 'invoice.paid'.)
- met: F2: pay is refused with 409 invalid_transition unless settled payments >= total; works otherwise (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Tests 'refuses to pay an invoice without payments' and 'refuses when the payments are pending or settled short of the total'.)
- met: F3: taken name or number gives duplicate_name (409) with details.name, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name)` and the same in counterparties, tags and invoices (`DuplicateNameError('Invoice', number)`). Exchange rates use `DuplicateNameError('ExchangeRate', `${input.base}/${input.quote} ${input.asOf}`)`. Test 'a taken name or number is duplicate_name with details.name on every kind that has one'.)
- met: F3: a delete blocked by other rows gives has_dependents (409) with the counts in details, on every kind that other rows point at (`throw new HasDependentsError('Category', dependents)` in categories, counterparties, tags and invoices. Statements gain `dependents()` (reconciliations) and a guard. Accounts gain payments, statements, reconciliations, recurringRules and transfersFrom/transfersTo counts. Counterparties gain recurringRules. The tests per kind pass. Whether every FK target is covered (e.g. entries referenced by transfers) is not visible in the diff.)
- met: F4: transfers honour Idempotency-Key: replay with idempotency-replayed: true, 422 idempotency_mismatch on a different body, keys scoped per route (`const stored = this.deps.idempotency.find(transfersRoute, key); if (stored.requestHash !== requestHash) throw new IdempotencyMismatchError(key);` with `transfersRoute = 'POST /transfers'`. Tests 'replays the first reply for the same key and body', 'answers the same key with another body as idempotency_mismatch' and 'scopes keys per route'.)
- met: Existing tests updated only where they asserted the old behaviour; tests added for all four findings (Changes to invoice-lifecycle (adds 'invoice.paid') and webhooks (event counts 1→3 and 1→2) follow directly from the new events. New file test/modules/ledger-compliance.test.ts has a describe block per finding.)

Questions a reviewer would ask:

- Which batch endpoint was writing rows without a trace? No batch route is edited, so confirm it now goes through service create.
- Do payments emit idempotency-replayed: false on the first reply, as transfers now do?
- Entries are referenced by transfers via debit and credit entry ids. Does deleting such an entry now return has_dependents, or is it left unhandled?
- Other FK targets are not visible in the diff (recurring rules, budgets, webhooks, exchange rates). Was every inbound reference checked for has_dependents?
- Why is the idempotency save not in the same transaction as the transfer write?
- Are invoice.paid audit and event emitted on the explicit /pay transition? That code is not in the diff, so it presumably already was.
