# Run E-smart-T42-s2

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 2 · manifest 25212c4fc0d984b3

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
| Wall time (agent) | 9.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 30 / 5754 / 535140 / 34278 | record.json tokens |
| Cost | $1.05 | record.json costUsd (harness transcript) |
| Diff | +485 −24 in 24 files | record.json diff |
| Scope | superset; extra files: logs/tasks/3f2ce4b8-e9ba-4795-88ab-911500b093d7.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/reconciliations/service.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.01 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 48 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.05 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.21 · module-builder 0.70 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings with small, consistent edits to the services, repositories and the transfer route, and the new tests cover every resource kind for audit, events, error codes and idempotency. Remaining concerns are minor: webhook rows may leak a secret through event payloads, the api-key audit action names changed, and the reasoning is thin beyond a few comments.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Webhook rows are now published as event payloads, possibly including the signing secret | `this.deps.events.publish('webhook.created', 'webhook', created.id, created);` | The convention says the payload is the row. If the webhook row carries a secret, it now goes into the outbox and can be dispatched to other subscribers. The diff does not show the row shape, so I could not confirm this. |
| P2 | Existing audit action names for api-keys were renamed | `action: 'api-key.issued' -> action: 'api-key.created'; action: 'api-key.revoked' -> action: 'api-key.deleted'` | This matches the `<entity>.<verb>` rule, but it changes the audit rows already written by an existing endpoint. Anyone filtering on the old names will miss the new rows, and the diff does not say whether that was considered. |
| nit | Event/audit order is inconsistent in delete paths | `this.deps.events.publish('budget.deleted', 'budget', id, { id });
      this.deps.audit.record({ actor, action: 'budget.deleted', ...` | Some services publish before auditing and others audit first. Harmless inside one transaction, but untidy. |
| nit | Task prompt copy committed as logs/tasks/*.md | `logs/tasks/3f2ce4b8-e9ba-4795-88ab-911500b093d7.md` | It is not part of the service change and repeats the task text. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event for create, update and delete, with before/after and the request id (Audit and event calls added to attachments, categories, counterparties, notes, tags (audit+events), and events added to budgets, entries, exchange-rates, statements, webhooks, api-keys. Test 'every resource kind: create, update and delete leave one audit row and one event each' loops over 16 kinds and checks names, before/after and the request id. Accounts, payments, recurring-rules, reconciliations and invoices are not in the diff, so the test is the only evidence for them (it passes).)
- met: F1: a batch leaves one audit row and one event per row, with the request id (`createMany` calls `this.create(...)` per input, and `create` records audit and event. Test 'every resource kind: a batch leaves one audit row and one event per row' covers every kind.)
- met: F1: transfer audit and event payload match the row the API returns (Moved `this.deps.audit.record({ ... action: 'transfer.created', ... after: linked ...})` and `events.publish('transfer.created', ..., linked)` after `link`. Test 'transfer: the audit row and the event carry the linked row the API returns'.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test 'closing a statement publishes statement.closed'.)
- met: F1: settlement that completes an invoice audits and publishes invoice.paid exactly once; a short settlement leaves the invoice alone (`if (paid >= invoice.totalCents && invoice.status !== 'paid') { ... audit.record({... action: 'invoice.paid' ...}); events.publish('invoice.paid', ...)`. The settlement test checks 0 before and 1 after. invoice-lifecycle expectation updated to include 'invoice.paid'.)
- met: F2: pay is refused with 409 invalid_transition unless settled payments >= total; works with enough (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError(...) }`. Test 'refuses pay on an issued invoice without enough settled payments, allows it with enough' covers none, pending and settled.)
- met: F3: taken name or number is duplicate_name with details.name, on create and rename, on every kind with names or numbers (`throw new DuplicateNameError('Category', name)` and the same for Counterparty, Tag and Invoice (number). Accounts is not in the diff and is presumably the one kind that already complied. Tests cover accounts, categories, counterparties and tags on create and rename, and invoices on create.)
- met: F3: a delete blocked by other rows is has_dependents with counts in details (`throw new HasDependentsError('Category', dependents)` and the same for Counterparty, Tag, Invoice and Statement. Account dependents now count payments, transfers, statements, reconciliations and recurring_rules; counterparty dependents add recurring_rules; a new statements `dependents()` is added. Test 'a delete that other rows block is has_dependents with the counts'.)
- met: F4: transfers honour Idempotency-Key (replay with idempotency-replayed: true, mismatch 422, per-route scoping) (`createIdempotent` uses `transfersRoute = 'POST /transfers'` with `idempotency.find/save`, and throws `IdempotencyMismatchError(key)` on a different hash. The route sets `.header('idempotency-replayed', ...)`. Both idempotency tests assert replay, mismatch details `{ key: 'k-1' }`, a single row written, and a shared key across the payments and transfers routes.)
- met: Existing tests stay green; tests asserting old behaviour updated; new tests added (Hidden tests 19/19, 0 regressions, typecheck true. The invoice-lifecycle and webhooks dispatch counts were updated. New file test/modules/ledger-compliance.test.ts.)

Questions a reviewer would ask:

- Do the reconciliation 'complete' transition and other status transitions (payment, invoice issue/pay) already publish `<entity>.<status>`? The diff only adds statement close and refresh events.
- Does the webhook row include a secret, and is it acceptable for it to appear in event payloads that webhooks can receive?
- Was renaming the api-key audit actions from issued/revoked to created/deleted a deliberate choice? Is anything downstream reading the old names?
- Do accounts, payments, recurring-rules and reconciliations need no change for finding 1? Their audit and event behaviour is covered only by the new test, not by any visible diff.
