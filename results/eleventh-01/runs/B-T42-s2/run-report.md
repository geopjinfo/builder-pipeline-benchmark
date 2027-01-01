# Run B-T42-s2

Arm B (plain) · task T42 (compliance-audit) · seed 2 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 464/464 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 35 | record.json turns |
| Wall time (agent) | 5.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 70 / 26127 / 2509700 / 103061 | record.json tokens |
| Cost | $0.92 | record.json costUsd (harness transcript) |
| Diff | +489 −31 in 20 files | record.json diff |
| Scope | superset; extra files: src/modules/accounts/repository.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 4.09 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 9; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 34 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.92 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.77 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close audit, event, error-code and idempotency gaps in the ledger | record.json agentCommits |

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

Summary: The change closes all four findings: it adds the missing audit rows and events for every resource kind, makes the pay request require settled payments, moves name and dependent conflicts onto the catalogue codes, and makes transfers idempotent per route, backed by thorough new tests. Remaining gaps are minor: dependents for entries and other referenced kinds are not examined, batch tests cover only five kinds, and webhook secrets may now flow into events and audit rows.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Deleting an entry that a transfer points at is not covered by has_dependents | **unanchored** | The diff gives accounts, counterparties, statements, invoices, categories and tags a dependents check. Entries are referenced by transfers (debit and credit entry ids), and possibly by reconciliations, but entries/service.ts only gains `events.publish('entry.deleted', 'entry', id, { id })`. If a foreign key exists, the delete returns a raw error. If none exists, the transfer is left with a dangling link. Finding 3 asks for `has_dependents` on every kind that other rows point at, and the test only deletes an unreferenced entry. |
| P2 | Webhook rows, including their secret, are copied into the audit log and the event outbox | `this.deps.events.publish('webhook.created', 'webhook', created.id, created);` | The payload is the full row. If the row carries the signing secret, the secret is stored in the outbox, and any webhook subscribed to `webhook.created` or `webhook.updated` is sent it. The audit row already did this. The task says payload is the row, so this follows the letter, but it deserves an explicit decision. |
| P2 | Batch coverage in tests is partial | `const batches: { entity: string; path: string; payloads: () => Record<string, unknown>[] }[] = [ { entity: 'account', ...` | Only five kinds are tested for batches. Transfers, whose batch calls `create` per row, are not tested for one audit row and one event per row with the request id. The change does not show which batch endpoint was originally silent, so it is unclear the test hits it. |
| nit | First idempotent reply sends `idempotency-replayed: false` | `.header('idempotency-replayed', result.replayed ? 'true' : 'false')` | The conventions only describe the header on replay. Sending it on the first reply is harmless if payments does the same, but the diff does not show that. |
| nit | Success-path pay test depends on resetting the status by hand | `ctx.app.repos.invoices.setStatus(invoice.id, 'issued', null);` | Settling already marks the invoice paid, so the pay endpoint is only reachable with enough payments by rewinding status through the repository. This works but tests a state the API cannot reach. |

Acceptance points:

- met: F1: every resource kind's create, update and delete leaves exactly one audit row and one event of the same name (Added `this.deps.audit.record({ ... action: 'note.created' ...})` plus `this.deps.events.publish('note.created', ...)` in attachments, categories, notes and tags. Added `events.publish(...)` next to the existing audit calls in budgets, entries, exchange-rates, statements and webhooks, and added audit calls to counterparties. compliance.test.ts loops over 16 kinds and asserts the action list, before/after and event payloads, including `{ id }` for deletes.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (Test 'a batch leaves one audit row and one event per row with the request id' covers account, category, counterparty, note and tag. `createMany` reuses `create` per row, which audits and publishes. The diff does not show which batch endpoint was originally silent, and no batch test covers transfers or any other kind.)
- met: F1: the transfer audit row's `after` is the row as the API returns it (Audit and event moved after `link`: `this.deps.audit.record({ ..., entityId: linked.id, after: linked, requestId });`)
- met: F1: closing a statement publishes `statement.closed` (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and the test 'closing a statement publishes statement.closed'.)
- met: F1: `invoice.paid` audit row and event appear exactly once, only when the invoice is paid, and a short settlement leaves the invoice alone (In payments/service.ts: `this.deps.audit.record({ actor, action: 'invoice.paid', ... before: invoice, after: paidInvoice, requestId }); this.deps.events.publish('invoice.paid', ...)` inside `if (paid >= invoice.totalCents)`. The test settles 400, asserts no paid row, then settles 600 and asserts exactly one row and one event.)
- met: F2: pay is refused with 409 invalid_transition unless settled payments sum to at least the total; with enough payments it works (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError(...) }`. Tests: 'refuses pay without settled payments', 'refuses pay when the settled payments fall short, pending ones do not count', 'accepts pay when the settled payments cover the total'.)
- met: F3: a taken name or number is `duplicate_name` (409) with `details.name`, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name)` in categories, counterparties and tags; `DuplicateNameError('Invoice', number)` in invoices. Accounts already used it. Tests assert code and `details.name` for create and rename on four kinds, and for invoice number on create.)
- met: F3: a delete blocked by other rows is `has_dependents` (409) with counts in `details`, on every kind that other rows point at (`HasDependentsError` replaces `ConflictError` in categories, counterparties, invoices and tags. Statements gain a `dependents()` method that counts reconciliations, and accounts and counterparties count more referencing tables. Tests assert exact `details` for six kinds. Entries and transfers are not examined (see questions).)
- met: F4: transfers honour Idempotency-Key: replay with `idempotency-replayed: true`, 422 `idempotency_mismatch` for another body, keys scoped per route (`createIdempotent` uses `transfersRoute = 'POST /transfers'`, `this.deps.idempotency.find(transfersRoute, key)` and `throw new IdempotencyMismatchError(key)`. Tests cover replay (one transfer, one audit row), mismatch (422 with `details { key }`), a key shared with `/payments`, and no header writing twice.)
- met: Existing tests that asserted the old behaviour are updated, and replies outside the findings are unchanged (invoice-lifecycle.test.ts now expects `['invoice.created', 'invoice.issued', 'invoice.paid']`, and webhooks.test.ts event counts change from 1 to 3 and from 1 to 2. Hidden tests 19/19, regressions 0.)

Questions a reviewer would ask:

- Which batch endpoint was writing rows with no trace, and is it covered by a test here?
- Do entries (referenced by transfers) and the other referenced kinds, such as transfers, payments and reconciliations, already have a `has_dependents` path? If not, what does deleting such an entry return now?
- Should webhook secrets appear in `webhook.created` and `webhook.updated` event payloads and audit rows?
- Does the payments route also send `idempotency-replayed: false` on first replies, so transfers match it?
