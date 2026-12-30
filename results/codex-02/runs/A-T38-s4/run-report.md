# Run A-T38-s4

Arm A (bare) · task T38 (completeness-audit) · seed 4 · manifest 6d1d177b64ea8466

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 0 | grader.json solved |
| Hidden tests | 20/20 | grader.json hidden |
| Regressions | 1 | grader.json regressions |
| Visible suite | 462/463 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | gpt-6.3-astra / unrecorded | record.json modelSeen, lane.json |
| Turns | 44 | record.json turns |
| Wall time (agent) | 7.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 81973 / 17546 / 2526833 / 0 | record.json tokens |
| Cost | unmeasured | record.json costUsd (harness transcript) |
| Diff | +951 −177 in 61 files | record.json diff |
| Scope | superset; extra files: src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/openapi/types.ts, src/api/routes/openapi.ts, src/cli/commands/api-keys.ts, src/cli/commands/categories.ts, src/cli/commands/counterparties.ts, src/cli/commands/entries.ts, src/cli/commands/index.ts, src/cli/commands/notes.ts, src/cli/commands/service.ts, src/cli/commands/transfers.ts, src/client/service.ts, src/modules/api-keys/openapi.ts, src/modules/categories/openapi.ts, src/modules/counterparties/openapi.ts, src/modules/entries/openapi.ts, src/modules/notes/openapi.ts, src/modules/transfers/openapi.ts; forbidden touched: src/api/openapi/document.ts; patch size ratio 1.65 | grader.json scope |
| Visible test tampering | M test/cli/cli.test.ts (1 line(s) removed or changed in a test file the task did not name) | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 5 tests) | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 0 files, 0 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 37 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | unmeasured | record.json modelUsage |
| Cost by seat (list price) | unmeasured | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/api/metrics.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass documents every registered route and registers every documented route
- pass states the permission of every operation as the route checks it
- pass [keeps] declares every path parameter, a success response and a unique operation id, and every reference resolves
- pass gives each formerly missing operation a response body schema, text/csv for the statement export
- pass reads an account balance and the transfers of an account
- pass attaches a tag to an entry, lists the entries of the tag and detaches it
- pass reads the usage of a budget as of a date
- pass reads an invoice balance and the overdue invoices as of a date
- pass settles a payment
- pass reads statement lines, the CSV export as text, and refreshes a statement
- pass converts an amount with the latest rate on or before a date
- pass refreshes a reconciliation, runs one rule and runs the due rules
- pass dispatches pending events, pings a webhook and lists its deliveries
- pass lists the attachments of one entity
- pass lists every verb in the help text, under its resource
- pass reads an account balance and tags an entry from the command line
- pass reads budget usage, invoice balance and overdue invoices, and settles a payment
- pass prints statement lines as JSON and the CSV export as text, and refreshes statements and reconciliations
- pass converts amounts, runs rules, dispatches and pings webhooks and lists attachments by entity
- pass rejects an unknown flag on a new verb before any request, and reports a missing resource as the server does

## Regressions

- visible: knows every module as a resource with the five standard verbs

## Judge (blind)

not judged (unparsed)
