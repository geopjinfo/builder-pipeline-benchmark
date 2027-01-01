# Run B-T42-s4

Arm B (plain) · task T42 (compliance-audit) · seed 4 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 463/463 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 36 | record.json turns |
| Wall time (agent) | 7.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 70 / 27410 / 2398747 / 101420 | record.json tokens |
| Cost | $0.92 | record.json costUsd (harness transcript) |
| Diff | +522 −45 in 22 files | record.json diff |
| Scope | superset; extra files: src/core/db.ts, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: src/core/db.ts; patch size ratio 4.46 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 8; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 35 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.92 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.74 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Close compliance findings: audit and events everywhere, paid needs payments, specific error codes, transfer idempotency | record.json agentCommits |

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

Summary: The change closes all four findings: audit rows and events are added for each resource kind and batch, invoice payment is gated on settled payments, duplicate_name and has_dependents replace the generic conflict, and transfers get route-scoped idempotency. It is backed by a broad parametrised test file and updates existing tests only where they asserted the old behaviour. The remaining concerns are minor: a possible duplicate invoice.paid on an already-paid invoice, a brittle parameter-counting helper, and a few unconfirmed assumptions about the unseen payments route and settle path.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Settlement may re-emit invoice.paid on an invoice that is already paid | ``if (paid >= invoice.totalCents) {
        const paidInvoice = this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);`` | The branch has no check that the invoice is not already paid. If a second pending payment can be settled after the invoice is paid (overpayment, or two pending payments that each cover the total), it writes a second invoice.paid audit row and event and overwrites paidAt. The task says invoice.paid must appear exactly once. This is only a problem if the settle path doesn't already block it, and no test covers it. |
| P2 | countReferences infers the bind parameter count by splitting the SQL on '?' | ``const params = Array.from({ length: sql.split('?').length - 1 }, () => id);`` | This is a fragile convention. A literal '?' in the SQL, or a clause that needs a different value, silently produces wrong bindings. Passing an explicit parameter count or list per query would be safer. |
| nit | Inconsistent ordering of event publish and audit record | ``this.deps.events.publish('budget.created', 'budget', created.id, created);
      this.deps.audit.record({ actor, action: 'budget.created', ...`` | Some services publish then audit (budgets, entries, exchange-rates, webhooks) and others audit then publish (categories, tags, notes). Both sit in one transaction so behaviour is the same, but one order would read better. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event per create, update and delete, named <entity>.<verb>, with before/after as the API returns them and { id } for a delete (Added audit.record and events.publish calls in attachments, categories, notes, tags, counterparties, entries, budgets, exchange-rates, statements, webhooks and api-keys, e.g. `this.deps.events.publish('budget.updated', 'budget', id, updated);` and `this.deps.events.publish('tag.deleted', 'tag', id, { id });`. The compliance test loops over 16 kinds and asserts action names, before/after and payloads.)
- met: F1: transfer audit and event carry the row as the API returns it (Audit and publish moved after `link`: `this.deps.audit.record({ actor, action: 'transfer.created', entityType: 'transfer', entityId: linked.id, after: linked, requestId });`. Test: 'audits a transfer as the API returns it, with its entries linked'.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (Batches reuse the single-row create path (e.g. `createMany` maps `this.create(...)`). Test 'records an audit row and an event per row of a batch, with the request id' covers tags, categories, notes and attachments. I can't see which batch endpoint was the untraced one.)
- met: F1: closing a statement publishes statement.closed (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);`. Test 'publishes statement.closed when a statement is closed'.)
- met: F1: a settlement that pays the invoice records invoice.paid audit and event once; a short settlement leaves the invoice alone (`this.deps.audit.record({ actor, action: 'invoice.paid', ... before: invoice, after: paidInvoice, requestId });` and `this.deps.events.publish('invoice.paid', ...)` inside `if (paid >= invoice.totalCents)`. Test 'audits and publishes invoice.paid once, only when the settlement pays the invoice'. invoice-lifecycle.test.ts was updated to expect 'invoice.paid'.)
- met: F2: paying an invoice is refused as invalid_transition (409) unless settled payments cover the total; works as before otherwise (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Tests: 'refuses an issued invoice with no payments...', 'refuses when the settled payments fall short, pending ones not counting', 'marks the invoice paid when the settled payments cover the total'.)
- met: F3: taken name or number is duplicate_name (409) with details.name, on create and rename, on every kind with names or numbers (`throw new DuplicateNameError('Category', name);` in categories, counterparties, tags and invoices. Accounts is left unchanged and I assume it already complied. Tests cover accounts, categories, counterparties and tags on create and rename, and invoices on create only.)
- met: F3: delete blocked by referencing rows is has_dependents (409) with counts in details, on every kind other rows point at (`throw new HasDependentsError('Category', dependents);` in categories, counterparties, invoices and tags. Statements gain `dependents` and a check. The account and counterparty repo `dependents` queries were widened. Tests: 'answers a delete blocked by other rows with has_dependents and the counts' and 'blocks deleting an account that statements, rules, reconciliations or transfers point at'.)
- met: F4: transfers honour Idempotency-Key (replay with header true, mismatch 422 idempotency_mismatch, scoped per route) (`createIdempotent` uses `this.deps.idempotency.find(transfersRoute, key)` with `transfersRoute = 'POST /transfers'`, and throws `IdempotencyMismatchError(key)` on a hash mismatch. The route sets `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Tests: 'replays the first reply...', 'answers the same key with another body as idempotency_mismatch', 'scopes keys per route'.)
- met: Existing tests updated only where they asserted the old behaviour; new tests added for the four findings (Changes to invoice-lifecycle.test.ts (adds 'invoice.paid') and webhooks.test.ts (event counts 1→3 and 1→2, caused by the new webhook.created and counterparty events). New test/modules/compliance.test.ts covers all four findings.)

Questions a reviewer would ask:

- Which batch endpoint was writing rows without a trace? Does the batch test cover every batch route the API has (entries, transfers and others), or only tags, categories, notes and attachments?
- Can a settlement run on an invoice that is already paid, for example two pending payments that each cover the total? If so, should invoice.paid be guarded on the invoice not already being paid?
- Do the payments route and the existing tests send `idempotency-replayed: false` on the first reply? The new transfer route does, and the conventions only specify `true` on a replay.
- Renaming the api-key audit actions from `api-key.issued` and `api-key.revoked` to `api-key.created` and `api-key.deleted` changes the vocabulary of existing audit rows. Does any consumer filter on the old names?
- Do exchange-rates (pair per day), webhooks or recurring-rules still raise the generic ConflictError for a taken key? Are they intentionally outside 'names or numbers'?
- Does the invoice rename path (`PATCH`) get its own test for duplicate_name? The invoice test only covers create.
