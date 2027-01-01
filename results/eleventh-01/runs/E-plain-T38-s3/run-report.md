# Run E-plain-T38-s3

Arm E-plain (builder-pipeline-plain) · task T38 (completeness-audit) · seed 3 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 20/20 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 448/448 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 35 | record.json turns |
| Wall time (agent) | 5.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 66 / 34257 / 2631445 / 111508 | record.json tokens |
| Cost | $1.05 | record.json costUsd (harness transcript) |
| Diff | +869 −51 in 41 files | record.json diff |
| Scope | subset; extra files: none; forbidden touched: none; patch size ratio 1.35 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 8 tests) | grader.json visibleTestsEdited |
| Tests added | 3; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 34 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.05 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.82 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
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

Summary: The change covers all 20 routes on the three surfaces. The document test now requires an empty missing list, and the client and CLI are tested against a seeded server, including usage errors raised before any request. The remaining problems are minor: whole modules are exempt from the success-response test, the new response schemas are written by hand with no check against real replies, and a few indentation and import nits.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Success-response test exempts whole modules | `const system = new Set(['audit', 'reports', 'events', 'system']);
    for (const { route, operation } of operations()) {
      if (system.has(operation.tags[0]!` | The task says each operation declares a success response with a JSON body schema. The test skips four tag groups without saying why, so a regression in those operations goes unnoticed. The exemption should be explained or narrowed to the routes that really have no JSON body. |
| P2 | Hand-written response schemas are not checked against what the server returns | `AccountBalance: { ... asOf: { type: 'string', format: 'date-time' } } },
    Conversion: { ... asOf: { type: 'string', format: 'date' }, ... }` | These schemas duplicate the TypeScript interfaces (`AccountBalance` in src/client/accounts.ts, plus types imported from the services) by hand. Nothing ties them to the real replies; the tests check only that references resolve. The mix of `date-time` and `date` formats shows how easily they can drift from the actual shapes. |
| nit | New path entries are mis-indented in four openapi files | `    }),
  },
+    '/invoices/{id}/balance': {` | In invoices, payments, reconciliations and statements the new entries sit at 4 spaces right after a 2-space `  },`, so they look as if they were outside `paths`. The typecheck and tests pass, so the structure appears fine, but it reads wrongly. Note that the preceding entries already have this odd formatting. |
| nit | Split imports from the same module | `import type { ListResponse } from '../core/schemas.js';
...
import type { Page } from '../core/schemas.js';

import type { ConvertParams } from '../../client/ex` | Imports from one module are repeated on separate lines in accounts.ts, attachments.ts, webhooks.ts and the exchange-rates CLI file. They should be merged. |
| nit | Repeated verb boilerplate | `const id = requireId(args);
      coerceFlags(flags, []);
      return client.accounts.balance(id);` | The same three-line pattern is copied into about 12 verbs. A small helper would remove the repetition and make it harder to forget the flag check on a future verb. |

Acceptance points:

- met: Part 1: the document describes every registered route and no other; the known-missing list is empty and stays empty (The `knownUndocumented` set is deleted. `it('describes every registered route and no other'` asserts `assert.deepEqual(missing, [])`. All 20 routes gain entries, e.g. `'/accounts/{id}/balance'`, `'/attachments/by-entity/{entityType}/{entityId}'`, `'/webhooks/dispatch'`.)
- met: Part 1: every path parameter is required and every operation id is unique (Path parameters use `idParameter` or an explicit `required: true`. The test 'declares every path parameter as required and gives each operation a unique id' checks `assert.equal(parameter.required, true, ...)` and `duplicate operationId`.)
- met: Part 1: success response 200/201/204 with a JSON body schema; text/csv for the CSV export (`'200': { description: 'The CSV text', content: { 'text/csv': { schema: { type: 'string' } } } }`. attach answers `'201': jsonResponse('The link that now exists', ref('TagEntryLink'))` and detach answers `'204'`. The test is skipped for some modules (see findings).)
- met: Part 1: x-permission stated as the route checks it, and none for routes that check none (The attach, detach and run-due operations have no `'x-permission'` line. The test 'states the permission each route checks' compares `operation['x-permission']` with `registered.permission`.)
- met: Part 1: every schema reference resolves (New schemas AccountBalance, BudgetUsage, Conversion, InvoiceBalance, RecurringRuleRun, RecurringRuleRunDue, StatementLine, TagEntryLink, WebhookDelivery and WebhookDispatchResult are added. Test 'resolves every schema reference'.)
- met: Part 2: all 20 client methods, with the specified names, argument order and options objects (`balance(id)`, `transfers(id, page: Partial<Page> = {})`, `attach(tagId, entryId)`, `usage(id, params)`, `convert(params: ConvertParams)`, `run(id, params)`, `runDue(params)`, `dispatch(params)`, `deliveries(id, page)`, `byEntity(entityType, entityId, page)`. The other methods are present in the diff.)
- met: Part 2: return types — page for list routes, array for the three unpaginated routes, CSV as string, detach resolves with no value (`overdue(...): Promise<Invoice[]> ... .then((r) => r.data)`, `lines(...): Promise<StatementLine[]>`, `entries(tagId): Promise<string[]>`, `csv(id): Promise<string>`, `detach(...): Promise<void>`. The client test asserts `assert.equal(await client.tags.detach(...), undefined)`.)
- met: Part 2: errors reported as the existing methods report them (The methods use the same `http.get/post/delete/request`. The test 'reports errors the way the existing methods do' expects `ClientError` with status 404 or 400.)
- met: Part 3: every verb exists with the specified names, positional ids in path order, and query flags (Verbs are `balance`, `transfers`, `attach`, `detach`, `entries`, `usage`, `overdue`, `settle`, `lines`, `csv`, `refresh`, `convert`, `run`, `'run-due'`, `dispatch`, `ping`, `deliveries`, `'by-entity'`. Flags come from `pageFlags`, `asOfFlags` and `convertFlags` (`from`, `to`, `amountCents`, `asOf`).)
- met: Part 3: `statements csv` prints the server text exactly (`io.stdout(typeof result === 'string' ? result : JSON.stringify(...) + '\n')`. Test 'prints the statement CSV exactly as the server sent it'.)
- met: Part 3: a missing id or unknown flag gives exit 2 naming the argument, before any request; a refused request is reported as existing verbs do (`requireArg` throws `UsageError`, and `coerceFlags(flags, [])` is called on the no-flag verbs. The test asserts `assert.equal(requests, 0)` and exit code 2. The refused-request test expects exit 1 with `error.status` 404.)
- met: Part 3: help lists every verb under its resource and keeps the one-line-per-resource layout (`usage()` still builds `${command.resource.padEnd(18)} ${Object.keys(command.verbs).join(', ')}`. The test 'lists every verb under its resource in the help text' covers it.)
- met: Docs kept in step (README and conventions); existing tests updated; new tests added for the three parts (README.md and docs/CONVENTIONS.md section 7 are edited. New files are test/client/extra-routes.test.ts, test/cli/extra-verbs.test.ts and test/route-fixture.ts, and test/api/openapi.test.ts is rewritten.)

Questions a reviewer would ask:

- The README says 'every route in the tables below'. Do the README route tables list all 20 routes? The diff does not touch the tables, so were they already complete?
- Do the tag attach, tag detach and run-due routes really check no permission on the server? They are documented without `x-permission`, and the test passes only if the registered config has none too.
- Why are the audit, reports, events and system operations exempt from the success-response test?
- Were the hand-written schemas (`AccountBalance`, `Conversion`, `BudgetUsage` and the others) checked against real replies, in particular the `date` and `date-time` formats?
- Should extra positional arguments, for example `accounts balance <id> extra`, be a usage error? They are silently ignored now.
