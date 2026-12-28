# Run E-smart-T42-s7

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 7 · manifest 9d732c413b059799

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 443/443 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 21 | record.json turns |
| Wall time (agent) | 14.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 40 / 9147 / 892547 / 50713 | record.json tokens |
| Cost | $1.88 | record.json costUsd (harness transcript) |
| Diff | +793 −25 in 23 files | record.json diff |
| Scope | superset; extra files: logs/tasks/84503336-f6be-49f2-902f-c579c6800684.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 6.44 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 589817 bytes, 0 s | record.json install |
| Repeated file reads | 3 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 79 | record.json toolCalls |
| Track reported | Track: FIX — 4 enumerated findings, each with its expected behaviour or a reproduction: the list is the plan, no planner; touches payments, transfers | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.88 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.32 · module-builder 1.34 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: it adds the missing audit rows and events across the resource kinds, guards the pay transition with a settled-payments check, uses duplicate_name and has_dependents, and gives transfers per-route idempotency, with tests for each. The remaining issues are minor: the idempotent create and key save are not atomic, the Fix-5 rename assertions are weak, and the entries delete dependents question is open.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Idempotent create and key save are not one transaction | ``const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(transfersRoute, key, requestHash, 201, created);`` | Money-moving rows are committed in create()'s own transaction, and the key record is saved afterwards. If save throws, the transfer exists with no key record, and a retry would move the money twice, which is the bug being fixed. Wrapping both in one `transaction(...)` would make them atomic. `createMany` already nests create() inside a transaction, so nesting appears supported. |
| P2 | Fix-5 rename assertions are conditional and weak | ``if (rename.statusCode === 409) assert.equal(rename.json().error.code, 'duplicate_name', kind);
      if (fields.includes('name')) assert.equal(rename.statusCod` | For kinds without a `name` column, the test accepts any status other than 200 or 500 on a rename to a taken value. It does not pin the required duplicate_name behaviour. The sweep also relies on regex-parsing migration source, which is brittle. |
| P2 | Nullable setStatus result is used without a guard | ``const paidInvoice = this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);
        this.deps.audit.record({ ... after: paidInvoice, requestId });`` | InvoiceService treats a null return from setStatus as NotFound (`if (!updated)`). Here a null would be audited and published as the invoice.paid payload. The invoice was just loaded, so this is unlikely, but the guard is inconsistent. |
| nit | Inconsistent event and audit ordering | ``this.deps.events.publish('budget.created', ...);
      this.deps.audit.record({ actor, action: 'budget.created', ...`` | Budgets, entries, exchange-rates, statements and webhooks publish before auditing. Counterparties, categories, tags, notes and attachments audit first. Both orders are inside one transaction, so behaviour is unaffected, but the style is inconsistent. |
| nit | Stray task log committed, and import placement | ``logs/tasks/84503336-f6be-49f2-902f-c579c6800684.md` (new file); `import { z } from 'zod';` placed after local imports with `const idempotencyHeaderSchema` dire` | The task-prompt copy is not part of the change. The import order and missing blank line in transfers/routes.ts are untidy. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event on create, update and delete, with the request id (Audit and event calls added in attachments, categories, notes and tags (e.g. `this.deps.audit.record({ actor, action: 'tag.created', ...})` plus `this.deps.events.publish('tag.created', ...)`). Counterparties gained audit. Budgets, entries, exchange-rates, statements and webhooks gained events (e.g. `this.deps.events.publish('budget.created', 'budget', created.id, created);`). API keys gained events. Test: 'every resource kind: create, update and delete each leave one audit row and one event'. The diff does not show accounts, invoices, payments, reconciliations or recurring-rules; they are assumed already compliant and are covered only by the sweep test.)
- met: F1: a batch leaves one audit row and one event per row, all with the batch request's id (No batch route or createMany is changed except transfers. Batches appear to inherit the fix through per-row create(). Test: 'every resource kind: a batch leaves one audit row and one event per row'. I cannot see which batch endpoint was the untraced one.)
- met: F1: audit before/after are the rows as the API returns them (Transfers: `this.deps.audit.record({ ..., after: linked, requestId });` moved after `link()`, so it no longer records the unlinked row. Tests use `assert.deepEqual(createdAudit[0]?.after, created.json())`.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);`. Test: 'closing a statement publishes statement.closed next to its audit row'.)
- met: F1: settlement that completes an invoice audits and publishes invoice.paid exactly once; a short settlement leaves the invoice alone (In payments/service.ts inside `if (paid >= invoice.totalCents)`: `this.deps.audit.record({ ... action: 'invoice.paid' ...}); this.deps.events.publish('invoice.paid', ...)`. Test: 'a settlement audits and publishes invoice.paid once, and only when the invoice is paid'.)
- met: F2: moving an invoice to paid is refused as invalid_transition (409) unless settled payments cover the total; otherwise it works as before (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Tests: 'refuses an issued invoice with no payments...' and 'refuses pending payments and settled payments that fall short'.)
- met: F3: a taken name or number is duplicate_name with details.name, on create and rename (`throw new DuplicateNameError('Category', name);` and the same in tags, counterparties, invoices and exchange-rates. Tests: 'a taken name is duplicate_name on create and on rename...' and 'invoices: a taken number is duplicate_name on create'.)
- met: F3: a delete blocked by other rows is has_dependents with the counts in details, on every kind that other rows point at (`throw new HasDependentsError('Category', dependents);` in categories, counterparties, invoices and tags. New dependents counts for accounts (statements, payments, reconciliations, recurringRules, transfers) and counterparties (recurringRules), and a new `StatementRepository.dependents` for reconciliations. Test: 'a delete that other rows block is has_dependents with the counts'. Entries delete is not changed; see questions.)
- met: F4: transfers honour Idempotency-Key: replay with `idempotency-replayed: true`, idempotency_mismatch (422) for another body, keys scoped per route (`export const transfersRoute = 'POST /transfers';`, `createIdempotent` using `idempotency.find(transfersRoute, key)`, `throw new IdempotencyMismatchError(key)`, and the route's `.header('idempotency-replayed', ...)`. Tests: 'replays the first reply...', 'answers the same key with another body as idempotency_mismatch', 'scopes keys per route'.)
- met: Existing tests that asserted the old behaviour are updated; tests are added for the four findings (invoice-lifecycle trail now `['invoice.created', 'invoice.issued', 'invoice.paid']`. Webhooks dispatch counts changed from 1 to 3 and from 1 to 2, which matches the new webhook.created events. New test/compliance/compliance.test.ts.)

Questions a reviewer would ask:

- Which batch endpoint was writing rows with no trace? No createMany other than transfers is changed. Is the gap closed only because per-row create() now audits and publishes, and is that true for every batch route?
- Does deleting an entry that a transfer points at (debit or credit entry) or that other rows reference return has_dependents? EntryService.delete has no dependents check in this diff, and entries/repository.ts is untouched.
- Renaming the api-key audit actions from `api-key.issued` and `api-key.revoked` to `api-key.created` and `api-key.deleted` changes existing audit data. Is any consumer or report keyed on the old names?
- Does the exchange-rate `details.name` value `BASE/QUOTE@date` match what the error catalogue expects for a duplicate_name on a composite key?
- Why does the first successful idempotent transfer reply carry `idempotency-replayed: false` while a non-keyed request has no header? Does that match what payments do?
