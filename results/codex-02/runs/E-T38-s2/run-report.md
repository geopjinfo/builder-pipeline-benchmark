# Run E-T38-s2

Arm E (builder-pipeline) · task T38 (completeness-audit) · seed 2 · manifest 6d1d177b64ea8466

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 20/20 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 434/434 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | gpt-6.3-astra / unrecorded | record.json modelSeen, lane.json |
| Turns | 43 | record.json turns |
| Wall time (agent) | 11.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 89624 / 8936 / 3103100 / 0 | record.json tokens |
| Cost | unmeasured | record.json costUsd (harness transcript) |
| Diff | +853 −69 in 47 files | record.json diff |
| Scope | superset; extra files: src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/routes/openapi.ts, src/cli/args.ts; forbidden touched: src/api/openapi/document.ts; patch size ratio 1.35 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 4 tests) | grader.json visibleTestsEdited |
| Tests added | 3; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 232 files, 337587 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 38 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | unmeasured | record.json modelUsage |
| Cost by seat (list price) | unmeasured | transcript, by parent_tool_use_id |
| Method artefact files changed | handoffs/2026-12-30-api-parity-handoff.md, tasks/api-parity.md | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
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

none

## Judge (blind)

not judged (unparsed)
