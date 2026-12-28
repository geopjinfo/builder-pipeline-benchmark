# Run E-smart-T42-s4

Arm E-smart (builder-pipeline-smart) · task T42 (compliance-audit) · seed 4 · manifest 25212c4fc0d984b3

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
| Turns | 18 | record.json turns |
| Wall time (agent) | 10.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 32 / 6905 / 666423 / 43614 | record.json tokens |
| Cost | $1.31 | record.json costUsd (harness transcript) |
| Diff | +631 −23 in 23 files | record.json diff |
| Scope | superset; extra files: logs/tasks/1ee948d7-42b6-4bbb-bce0-2ba0a2227be3.md, src/modules/accounts/repository.ts, src/modules/api-keys/service.ts, src/modules/counterparties/repository.ts, src/modules/statements/repository.ts; forbidden touched: none; patch size ratio 5.15 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 3 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 241 files, 590099 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 55 | record.json toolCalls |
| Track reported | FIX | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.31 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.25 · module-builder 0.95 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: audit rows and events are added across the missing kinds, `invoice.paid` is recorded once on settlement, pay is refused without settled money, and transfers are idempotent per route. Tests are broad and sensible, and the remaining concerns are the possible secret leak in webhook event payloads, the duplicated paid-sum logic, and unverified dependents coverage for kinds the diff does not show.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Domain event payload for webhooks may carry the signing secret to other subscribers | `this.deps.events.publish('webhook.created', 'webhook', created.id, created);` | The payload is the whole row. If the webhook row includes `secret`, the event outbox now holds it and dispatch can deliver it to any endpoint subscribed to `webhook.created`. The api-key path avoids this by publishing `issued.key`, and the test helper strips `secret` only for api-keys. This needs confirming against the webhook row shape. |
| P2 | Two independent ways of computing settled money | `this.deps.repos.invoices.paidCents(id) < existing.totalCents   /   const paid = this.deps.repos.payments.sumForInvoice(invoice.id, 'settled');` | The pay transition and the settlement path use different queries for the same quantity. They can drift apart, and the 'works as today' test only passes by writing `status='settled'` directly with SQL. |
| P2 | Non-string or repeated Idempotency-Key silently falls back to a non-idempotent create | `if (typeof header === 'string') {` | If the header arrives as an array, the transfer is written with no idempotency protection and no error. On a money-moving route this should be refused or normalised. |
| P2 | Dependent-row coverage for delete is not shown for every kind that is pointed at | **unanchored** | Entries are referenced by transfers through the debit and credit entry ids, and possibly by reconciliations. The diff adds no `dependents` check for entries, and no test covers that delete. If the database foreign keys fire, the caller gets a generic error instead of `has_dependents`. |
| nit | Test bodies use bare blocks that shadow variables, with broken indentation | `    // and it works as before when settled payments add up to the total
    {
    const invoice = await createInvoice(ctx, { totalCents: 1000 });` | Two scenarios are packed into one `it`, and the shadowed `invoice`, `account` and `headers` hurt readability. A failure also cannot be attributed to one scenario. Split them into separate tests. |

Acceptance points:

- met: F1: every resource kind leaves exactly one audit row and one event (`<entity>.created/updated/deleted`) per create, update and delete, with before/after and request id (Audit and event calls added for attachment, category, tag, note and api-key, and events added for budget, entry, exchange-rate, statement, webhook and counterparty. Test 'every resource kind: create, update and delete each leave one audit row and one event with the request id' loops over 17 kinds. Resource kinds not touched by the diff (accounts, invoices, payments, reconciliations, recurring-rules, transfers) are covered only by that test; I cannot see their services.)
- met: F1: a batch leaves one audit row and one event per row, with the request id (Test 'every resource kind with a batch route...' checks both rows of a two-row batch for 16 kinds. `createMany` reuses `this.create`, so transfers are covered. I cannot see which endpoint was the untraced one, so I rely on this test.)
- met: F1: closing a statement publishes `statement.closed` (`this.deps.events.publish(`statement.${to}`, 'statement', id, updated);` and test 'closing a statement publishes statement.closed'.)
- met: F1: a settlement that pays an invoice writes `invoice.paid` audit and event exactly once; a short settlement leaves the invoice alone (`if (paid >= invoice.totalCents && current.status !== 'paid') {... this.deps.audit.record({... action: 'invoice.paid' ...}); this.deps.events.publish('invoice.paid', ...)`. Tests 'a settlement that pays the invoice records invoice.paid once...' and 'settling a payment for an invoice that is already paid does not repeat invoice.paid'. invoice-lifecycle trail updated to include 'invoice.paid'.)
- met: F2: moving an invoice to paid is refused with 409 invalid_transition unless settled payments cover the total; works otherwise (`if (to === 'paid' && this.deps.repos.invoices.paidCents(id) < existing.totalCents) { throw new InvalidTransitionError('Invoice', existing.status, to); }`. Tests 'refuses pay on an issued invoice with no payments' and 'refuses pay without enough settled payments...'.)
- met: F3: a taken name or number is `duplicate_name` (409) with `details.name`, on create and rename, for every kind with names or numbers (`throw new DuplicateNameError('Category', name)`, and the same for Counterparty, Tag and Invoice. Test 'every named kind: a taken name is duplicate_name on create, batch and rename' covers accounts, categories, counterparties and tags. The invoice test covers create and batch but not rename.)
- met: F3: a delete blocked by other rows is `has_dependents` (409) with counts in `details`, for every kind other rows point at (`throw new HasDependentsError('Category', dependents)`, and the same for Counterparty, Tag, Invoice and Statement. New `statements.dependents`, and new counts on accounts (statements, transfers, payments, recurring_rules, reconciliations) and counterparties (recurring_rules). The delete-blocking tests cover accounts, categories, counterparties, tags, invoices and statements. Kinds not covered (entries, webhooks, others) are unverified.)
- met: F4: transfers honour Idempotency-Key: replay with `idempotency-replayed: true`, mismatch is 422 `idempotency_mismatch`, keys scoped per route (`createIdempotent` with `transfersRoute = 'POST /transfers'`, `IdempotencyMismatchError(key)`, and the route sets `.header('idempotency-replayed', result.replayed ? 'true' : 'false')`. Tests under 'finding 4: transfers are idempotent', including a shared key used on /payments and then /transfers.)
- met: Existing behaviour of replies outside the findings is kept, and tests that asserted the old behaviour are updated (invoice-lifecycle trail now includes 'invoice.paid'. The webhook dispatch counts change to `{ events: 3, ... }` and `{ events: 2, ... }`, a direct consequence of the new events. Regressions: 0.)

Questions a reviewer would ask:

- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]
