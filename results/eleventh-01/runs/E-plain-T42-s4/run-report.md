# Run E-plain-T42-s4

Arm E-plain (builder-pipeline-plain) · task T42 (compliance-audit) · seed 4 · manifest 1ee39306c0a9dca0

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 32 | record.json turns |
| Wall time (agent) | 7.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 64 / 31566 / 2926720 / 131307 | record.json tokens |
| Cost | $1.13 | record.json costUsd (harness transcript) |
| Diff | +492 −35 in 26 files | record.json diff |
| Scope | superset; extra files: src/core/db.ts, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: src/core/db.ts; patch size ratio 4.15 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 7; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 31 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.13 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.92 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/categories.test.ts; test/modules/counterparties.test.ts; test/modules/invoices.test.ts; test/modules/tags.test.ts | grader.json visibleTestsExtended |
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

Summary: The change closes all four findings by adding the missing audit and publish calls, a settled-payments guard on the pay transition, DuplicateNameError and HasDependentsError use with fuller dependent counts, and a route-scoped idempotent transfer create; the tests cover each case and all pass. Remaining risks are small: webhook rows as event payloads, unverified delete and duplicate-name behaviour for kinds the tests do not touch, and idempotency code duplicated from payments.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Webhook rows are published as event payloads, which may expose a signing secret to other subscribers | ``this.deps.events.publish('webhook.created', 'webhook', created.id, created);` and `publish('webhook.updated', 'webhook', id, updated);`` | The payload is the whole row and is dispatched to any webhook subscribed to webhook.* events. If the webhook row carries a secret or signing key, it now leaves the service. The api-keys change avoids this and has a test; the webhook change has none. |
| P2 | has_dependents coverage is only demonstrated for some kinds, and only four batch endpoints are tested | **unanchored** | Entries are pointed at by transfers and possibly by payments or reconciliations, and nothing in the diff checks them on delete. No test shows what other kinds do on delete or on duplicate names. Batch endpoints for entries, transfers and other kinds are not asserted, although transfers go through `create`. |
| P2 | Idempotency logic is copied into the transfers module instead of shared with payments | ``const idempotencyHeaderSchema = z.string().trim().min(1).max(200);` in transfers/routes.ts and `createIdempotent` in transfers/service.ts` | Payments already implement the same find, compare-hash, save pattern. The copy can drift from the payment behaviour the conventions describe (header validation, replay header value, stored status). This is a maintenance risk, not a behavioural bug. |
| nit | Raw SQL fragments passed into dependentCounts and a mid-file import | ``const row = queryOne<{ count: number }>(db, `SELECT COUNT(*) AS count ${from}`, [id]);` and `import { z } from 'zod';` placed after the local imports in transf` | The fragments are internal constants, so there is no injection risk, but string-built SQL is a pattern a reviewer would rather not extend. The zod import breaks the import grouping. |
| nit | Test hedges on whether idempotency is exposed on the app | ``assert.equal(ctx.app.idempotency?.find('POST /transfers', 'k-3'), undefined);`` | The optional chain would make the assertion pass vacuously if the property were missing. Assert the store exists first. |

Acceptance points:

- met: Create, update and delete of every resource kind leave one audit row (<entity>.created/updated/deleted, before/after as the API returns them) and one event of the same name (Services that had gaps now pair each record with a publish, e.g. `this.deps.audit.record({ ... action: 'category.created' ...}); this.deps.events.publish('category.created', 'category', created.id, created);`, and `publish('entry.deleted', 'entry', id, { id })`. The loop in compliance.test.ts ('audits and publishes the create, update and delete of a ${kind.entity}') covers 16 kinds and checks before/after, request id and payload. Only the audit-vs-events pairing was checked in the diff; the services not touched (accounts, payments, reconciliations, recurring rules) are assumed correct on the strength of that test.)
- met: API keys: issue and revoke publish events as well as audit rows (`this.deps.events.publish('api-key.issued', 'api-key', issued.key.id, issued.key);` and `publish('api-key.revoked', 'api-key', id, { id })`; test 'audits and publishes the issue and revocation of an api key' also checks the secret is not in the events.)
- met: A batch leaves one audit row and one event per row, with the request id (The diff changes no batch code. It relies on each batch calling the audited create (`createMany` -> `inputs.map((input) => this.create(...))`). Tests 'leaves one audit row and one event per row of a ${batch.path} batch' cover tags, notes, categories and attachments. Entry, payment and other batches are not tested.)
- met: Closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);`; test 'publishes statement.closed when a statement is closed'.)
- met: A settlement that brings an invoice to paid writes one invoice.paid audit row and one event; a partial settlement leaves the invoice alone (`if (invoice.status === 'issued' && paid >= invoice.totalCents) { this.markInvoicePaid(...) }` with audit.record 'invoice.paid' and events.publish 'invoice.paid'; test 'audits and publishes invoice.paid once when a settlement pays the invoice, and not for a partial settlement'; the invoice-lifecycle test now expects ['invoice.created','invoice.issued','invoice.paid'] and exactly one invoice.paid event.)
- met: Marking an invoice paid is refused with 409 invalid_transition unless settled payments sum to at least the total (`if (to === 'paid' && this.deps.repos.payments.sumForInvoice(id, 'settled') < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }` inside the transaction; tests 'refuses to mark an invoice paid without settled payments...' and 'refuses the pay request while the settled payments fall short...' (which also checks the accepted case).)
- met: Taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind that has names or numbers (`throw new DuplicateNameError('Category', name)`, plus the same change in tags, counterparties and invoices. The accounts service is untouched and is assumed to use it already. Test 'answers duplicate_name for a taken ${kind.path} name on create and on rename' covers accounts, categories, counterparties and tags; invoice number is covered in invoices.test.ts. No test or change for other kinds with unique fields (exchange rates, webhooks, API key names), which may not exist.)
- met: A delete blocked by other rows is has_dependents (409) with the counts in details, on every kind that other rows point at (`throw new HasDependentsError('Counterparty', dependents)` in categories, counterparties, tags and invoices. Accounts now count entries, statements, reconciliations, payments, transfers and recurring rules; counterparties add recurringRules; statements gain `dependents()` checking reconciliations. Tests in the 'error catalogue' describe cover these. Whether other referenced kinds (e.g. entries referenced by transfers or payments) are blocked is not shown.)
- met: Transfers honour Idempotency-Key: replay with idempotency-replayed: true, 422 idempotency_mismatch for another body, keys scoped per route (`createIdempotent` finds the stored reply by `(transfersRoute, key)`, throws `IdempotencyMismatchError(key)` when `stored.requestHash !== requestHash`, and returns `replayed: true`. `transfersRoute = 'POST /transfers'`. The three tests in 'transfer idempotency' cover replay, mismatch and cross-route scope; a fourth shows a refused transfer leaves no key stored.)
- met: Replies outside the four findings are unchanged; tests asserting old behaviour are updated; tests added for all four findings (Webhook dispatch counts changed (`events: 1` -> `events: 3`, `1` -> `2`), a direct consequence of the new events. The 409 tests gain code assertions. compliance.test.ts covers all four findings. The hidden suite passes (19/19, 0 regressions).)

Questions a reviewer would ask:

- Does the webhook row include a secret or signing key? If so, should webhook.created and webhook.updated publish a redacted payload?
- Which batch endpoint was untraced before? The diff changes no batch code, so please confirm that every batch route (entries, transfers, payments and others) goes through the audited create.
- Do any other kinds have unique names or numbers (exchange rates, webhooks, recurring rules, statements per account and period) that still answer with the generic conflict code?
- Can an entry referenced by a transfer or a settled payment still be deleted, and what does the API answer if it is blocked?
- Does the payments route send `idempotency-replayed: false` on a first request, as transfers now do?
- Where is `idempotency` wired into TransferServiceDeps? It is not in the diff.
