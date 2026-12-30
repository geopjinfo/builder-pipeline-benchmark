# Run A-T42-s2

Arm A (bare) · task T42 (compliance-audit) · seed 2 · manifest 6d1d177b64ea8466

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 19/19 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 432/432 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | gpt-6.3-astra / unrecorded | record.json modelSeen, lane.json |
| Turns | 44 | record.json turns |
| Wall time (agent) | 6.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 100755 / 13215 / 3054724 / 0 | record.json tokens |
| Cost | unmeasured | record.json costUsd (harness transcript) |
| Diff | +632 −351 in 33 files | record.json diff |
| Scope | superset; extra files: src/core/events.ts, src/core/idempotency.ts, src/core/migrations.ts, src/core/mutations.ts, src/core/schemas.ts, src/modules/accounts/repository.ts, src/modules/accounts/service.ts, src/modules/counterparties/repository.ts, src/modules/invoices/openapi.ts, src/modules/invoices/repository.ts, src/modules/invoices/schema.ts, src/modules/payments/routes.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/statements/repository.ts; forbidden touched: src/core/events.ts, src/core/idempotency.ts, src/core/migrations.ts; patch size ratio 7.74 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/integration/invoice-lifecycle.test.ts (3 to 4 tests); test/modules/webhooks.test.ts (12 to 12 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 0 files, 0 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 38 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | unmeasured | record.json modelUsage |
| Cost by seat (list price) | unmeasured | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/transfers.test.ts | grader.json visibleTestsExtended |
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

not judged (unparsed)
