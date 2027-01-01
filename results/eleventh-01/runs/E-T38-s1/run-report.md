# Run E-T38-s1

Arm E (builder-pipeline) · task T38 (completeness-audit) · seed 1 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 20/20 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 506/506 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 23 | record.json turns |
| Wall time (agent) | 6.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 40 / 11165 / 1385264 / 84528 | record.json tokens |
| Cost | $1.45 | record.json costUsd (harness transcript) |
| Diff | +969 −69 in 44 files | record.json diff |
| Scope | superset; extra files: src/api/openapi/document.ts, src/client/page.ts, src/modules/transfers/openapi.ts; forbidden touched: src/api/openapi/document.ts; patch size ratio 1.52 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 9 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 65 | record.json toolCalls |
| Track reported | ADDITIVE | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.45 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.49 · module-builder 0.62 | transcript, by parent_tool_use_id |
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

Summary: The change covers all twenty routes in the document, client and CLI with accurate wiring, usage-error handling, unwrapping and raw CSV output, backed by structural tests that pass. The remaining concerns are minor: the new hand-written response schemas are never checked against real replies, and the transfers filter parameters are documented but not exposed by the client or CLI.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Hand-written response schemas and client types are never checked against real responses | ``AccountBalance: { type: 'object', required: ['accountId', 'currency', 'balanceCents', 'entryCount', 'asOf'], ... asOf: { type: 'string', format: 'date-time' } ` | Most of the new schemas (AccountBalance, BudgetUsage, Conversion, WebhookDelivery, StatementLine and others) are typed out by hand, and AccountBalance and TagAttachment are duplicated in the client rather than imported from the module like `BudgetUsage` and `Conversion`. The tests check that a schema exists and that refs resolve, not that a real reply matches it. A wrong field name, nullability or date format would pass every test and mislead the integrators who generate clients from the document. The real-server client tests assert only one or two fields per response. |
| P2 | Transfers operation documents query filters the client and CLI cannot send | ``{ name: 'fromAccountId', in: 'query', schema: { type: 'string', format: 'uuid' } }, { name: 'toAccountId', in: 'query', ... }` under `'/accounts/{id}/transfers` | Either the route honours these filters and the surfaces omit them, or it does not and the document invents parameters. Nothing in the tests exercises them, so a reader cannot tell which. |
| nit | Unused import | ``import { pageFlags, parseVerbArgs, requireId, type CliCommand } from '../command.js';` in src/cli/commands/tags.ts` | `pageFlags` is not used in tags.ts. |
| nit | Existing operations given placeholder body schemas | ``const json = (description: string, schema: JsonSchema = { type: 'object' })` and `responses: { '200': json('Counts') }`` | This satisfies the 'has a body schema' test for health, events stats and similar routes with an empty object schema. It adds little for integrators. Acceptable, but the schema is vacuous. |
| nit | String results bypass JSON by type, not by verb | ``io.stdout(typeof result === 'string' ? result : JSON.stringify(result ?? { ok: true }, null, 2) + '\n');`` | Any future verb that returns a string will be printed raw. It works for `statements csv` today. |
| nit | Inconsistent indentation of added path entries | ``    '/invoices/{id}/balance': {` placed after `   },` in src/modules/invoices/openapi.ts (same in payments, reconciliations and statements)` | The new entries do not line up with the surrounding path items. It is cosmetic and typechecks. |

Acceptance points:

- met: Document describes every route the server registers and no route it does not (openapi.test.ts: `assert.deepEqual(missing, [], 'registered but not documented');` plus the loop asserting `documented but not registered`. The 20 operations are added across module openapi.ts files, e.g. `'/webhooks/dispatch': { post: operation({`.)
- met: Each operation declares path parameters as required, has a unique operationId, and has a 200/201/204 response with an application/json body schema (text/csv for the statement CSV) (Tests 'declares every path parameter as required, and every {placeholder} as a parameter', 'gives every operation a unique operationId', 'gives every operation a success response with a body schema (204 has none)'. CSV: `content: { 'text/csv': { schema: { type: 'string' } } }`.)
- met: x-permission is stated as the route checks it, and omitted for routes that check none (Test 'sets x-permission to exactly the permission the route checks' compares against `route.config.permission`. Attach, detach and run-due have no x-permission line; the others have e.g. `'x-permission': 'tags:read'`.)
- met: Every schema reference resolves (Test 'resolves every $ref against components.schemas'.)
- met: The known-undocumented list is empty and stays empty (The `knownUndocumented` set is deleted and the test now asserts `deepEqual(missing, [])`.)
- met: Client has a method for each of the 20 routes with the specified names and argument shapes (ids first, query options object, page as {limit, offset}) (`balance(id: string)`, `transfers(id: string, page: PageParams = {})`, `attach(tagId, entryId)`, `usage(id, params: BudgetUsageParams = {})`, `convert(params: ConvertParams)`, `runDue(params = {})`, `dispatch(params = {})`, `byEntity(entityType, entityId, page = {})`; test/client/surfaces.test.ts wiring table.)
- met: Client return types: page for list routes, array for the three {data} routes, string for csv, void for detach (`.then((r) => r.data)` in `overdue`, `lines` and `entries`; `csv(id): Promise<string>`; `detach(...): Promise<void>`; test `assert.equal(await client.tags.detach(tag.id, entry.id), undefined)` and `assert.equal(csv, raw.body)`.)
- met: Client errors are reported as the existing methods report them (Tests assert `e instanceof ClientError && e.status === 404 && e.code === 'not_found'` for the new methods, including `statements.csv`.)
- met: CLI has a verb for each route under its resource; ids positional in path order; query parameters are flags named after the parameter (`balance`, `transfers`, `'by-entity'`, `'run-due'`, etc.; `parseVerbArgs(args, flags, ['entityType', 'entityId'], pageFlags)`; the cases table in test/cli/surfaces.test.ts.)
- met: `statements csv` prints the CSV text exactly as the server sent it (`io.stdout(typeof result === 'string' ? result : JSON.stringify(...))`; test asserts `h.out.join('') === csv` with CRLF content.)
- met: A missing id or unknown flag is a usage error (exit 2, named on stderr) before any request (`throw new UsageError(`Missing required argument <${names[i]}> ...`)`; the `bad` table asserts exit 2, `h.calls.length === 0` and the pattern on stderr.)
- met: A reply the server refuses is reported like the existing verbs (Test 'reports a server refusal as a ClientError (exit 1)' checks `JSON.parse(h.err.join('')).error.status === 404`.)
- met: Help text lists every verb under its resource and keeps one line per resource (The per-resource line `${command.resource.padEnd(18)} ${Object.keys(command.verbs).join(', ')}` is unchanged; test 'help lists every new verb'.)
- met: The CLI prints the array for statements lines, invoices overdue and tags entries (The CLI returns the client result directly; the case table's `expected` logic unwraps `data` for those verbs.)
- met: Existing tests keep passing, and the pinned gap test is updated (The old `knownUndocumented` test is rewritten; 'Regressions: 0'.)
- met: README and conventions are in step with the three surfaces (The README section 'Typed client and command-line tools' and the new CONVENTIONS bullets list the verbs, flags and the unwrapping rule.)
- met: Tests added for the three parts (The expanded test/api/openapi.test.ts, plus the new test/client/surfaces.test.ts and test/cli/surfaces.test.ts.)

Questions a reviewer would ask:

- Do POST/DELETE /tags/:id/entries/:entryId and POST /recurring-rules/run-due really check no permission on the server? They are documented without x-permission because `route.config.permission` is unset, which looks like an existing authorization gap rather than something intended.
- Does GET /accounts/:id/transfers honour `fromAccountId` and `toAccountId`? If so, why does `accounts.transfers` expose only `{ limit, offset }`?
- Were the hand-written schemas (AccountBalance, BudgetUsage, Conversion, WebhookDelivery, StatementLine, ...) checked against actual server replies? Could a test validate a real reply against its schema?
- Does GET /reports/{kind} really answer `text/plain` in addition to JSON and CSV, as the changed response now claims?
- The README heading 'Command-line tools' was renamed. Does anything link to that anchor?
