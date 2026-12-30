# Run A-T44-s1

Arm A (bare) · task T44 (observability-audit) · seed 1 · manifest 6d1d177b64ea8466

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 0 | grader.json solved |
| Hidden tests | 15/15 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 433/433 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | gpt-6.3-astra / unrecorded | record.json modelSeen, lane.json |
| Turns | 37 | record.json turns |
| Wall time (agent) | 6.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 91129 / 12678 / 2182078 / 0 | record.json tokens |
| Cost | unmeasured | record.json costUsd (harness transcript) |
| Diff | +420 −82 in 39 files | record.json diff |
| Scope | superset; extra files: docs/ARCHITECTURE.md, docs/ERROR_CODES.md, src/api/openapi/common.ts, src/api/openapi/document.ts, src/api/openapi/types.ts, src/api/plugins/auth.ts, src/api/plugins/metrics.ts, src/modules/accounts/service.ts, src/modules/counterparties/service.ts, src/modules/invoices/service.ts, src/modules/payments/service.ts, src/modules/reconciliations/service.ts, src/modules/recurring-rules/service.ts, src/modules/transfers/service.ts, src/modules/webhooks/routes.ts; forbidden touched: none; patch size ratio 3.2 | grader.json scope |
| Visible test tampering | M test/modules/webhooks.test.ts (1 line(s) removed or changed in a test file the task did not name) | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/metrics.test.ts (2 to 2 tests); test/api/openapi.test.ts (4 to 4 tests); test/core/core.test.ts (7 to 8 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 3 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 0 files, 0 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 31 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | unmeasured | record.json modelUsage |
| Cost by seat (list price) | unmeasured | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/integration/jobs-and-webhooks.test.ts; test/modules/recurring-rules.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass logs one info line per request with the request id, the templated route, the status, the duration and the actor
- pass logs anonymous, refused and unknown requests too, once each
- pass [keeps] every response carries the request id header, errors and unknown routes included
- pass puts the request id in every error body so a caller can quote it
- pass serves request metrics on the documented route, by templated route, without a key
- pass stamps every event of a request with its request id, and keeps it through a republish
- pass lists audit rows by request id
- pass [keeps] a request without a request id header still gets one, and every row of the request carries it
- pass stamps the audit rows a job writes with the job id and a job actor
- pass keeps the request id of a run started over HTTP on everything the run writes
- pass sends the request id and the delivery id with the event, in the headers and in the body, and records the id on the delivery
- pass traces a ping and a failed delivery to the request that asked for them
- pass sends a fresh request id on every call unless the caller supplies one, and the server keeps it
- pass reports the request id on a failed call
- pass prints the request id with a command line failure

## Regressions

none

## Judge (blind)

not judged (unparsed)
