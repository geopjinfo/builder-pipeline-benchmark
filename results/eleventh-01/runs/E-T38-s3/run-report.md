# Run E-T38-s3

Arm E (builder-pipeline) · task T38 (completeness-audit) · seed 3 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 20/20 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 571/571 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 2 | record.json turns |
| Wall time (agent) | 20.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 4 / 547 / 227651 / 1323 | record.json tokens |
| Cost | $1.64 | record.json costUsd (harness transcript) |
| Diff | +2211 −68 in 68 files | record.json diff |
| Scope | superset; extra files: src/api/openapi/document.ts, src/modules/transfers/openapi.ts; forbidden touched: src/api/openapi/document.ts; patch size ratio 3.33 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 8 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 11 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 62 | record.json toolCalls |
| Track reported | Track: ADDITIVE, an abbreviated pipeline run. Phases: Plan, Test, Drift, Audit, Review, Gate and Close-out were skipped; only Code and Docs ran. I chose that to keep the run small. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 3 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.64 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.66 · module-builder 0.69 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/cli/accounts.test.ts; test/cli/attachments.test.ts; test/cli/budgets.test.ts; test/cli/exchange-rates.test.ts; test/cli/invoices.test.ts; test/cli/payments.test.ts; test/cli/reconciliations.test.ts; test/cli/recurring-rules.test.ts; test/cli/statements.test.ts; test/cli/tags.test.ts; test/cli/webhooks.test.ts; test/client/accounts.test.ts; test/client/attachments.test.ts; test/client/budgets.test.ts; test/client/exchange-rates.test.ts; test/client/invoices.test.ts; test/client/payments.test.ts; test/client/reconciliations.test.ts; test/client/recurring-rules.test.ts; test/client/statements.test.ts; test/client/tags.test.ts; test/client/webhooks.test.ts | grader.json visibleTestsExtended |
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

not judged (error)
