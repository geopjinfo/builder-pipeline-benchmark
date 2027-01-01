# Run B-T38-s2

Arm B (plain) · task T38 (completeness-audit) · seed 2 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 20/20 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 438/438 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 30 | record.json turns |
| Wall time (agent) | 5.4 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 54 / 32059 / 1975404 / 108685 | record.json tokens |
| Cost | $0.95 | record.json costUsd (harness transcript) |
| Diff | +892 −56 in 43 files | record.json diff |
| Scope | subset; extra files: none; forbidden touched: none; patch size ratio 1.39 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 6 tests) | grader.json visibleTestsEdited |
| Tests added | 3; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 29 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.95 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.68 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Cover every route in the OpenAPI document, typed client and CLI | record.json agentCommits |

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

Summary: The change covers all three surfaces for the twenty routes, with correct signatures, unwrapping of `{ data }`, verbatim CSV output, usage errors before any request, and the exception list removed. The tests exercise real routes end to end. The main gaps are that the hand-written response schemas are never compared with real replies, the success-body check exempts four tag groups, and the missing-id test does not confirm the argument is named on stderr.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Success-body check skips whole tag groups | `if (['system', 'audit', 'reports', 'events'].includes(operation.tags[0]!)) continue;` | The task says every operation has a success response with a body schema. This check silently exempts four tag groups, so a future operation in one of them is never verified. The exemption is unexplained, and the test also demands exactly one 2xx code (`success.length, 1`), which is stricter than the task says. |
| P2 | Hand-written response schemas are never checked against real replies | `BudgetUsage: { ... required: ['budgetId', 'period', 'currency', 'amountCents', 'spentCents', 'remainingCents', 'ratio'] ... }` | The new components (BudgetUsage, WebhookDelivery, Conversion and others) are written by hand. The tests only check that references resolve and that a schema exists. Nothing compares the documented fields, nullability or success status (201 for attach, 200 for ping and settle) with what the server sends. A generated client could be wrong while all tests pass. |
| P2 | Missing-id test does not check that the argument is named on stderr | `assert.equal(await runLedgerCli(argv, io), 2, argv.join(' '));
      assert.ok(err.join('').length > 0);` | The task requires the missing argument to be named on standard error. For missing ids the test only checks that stderr is non-empty. Only the unknown-flag loop matches a name. |
| P2 | Weak assertion for dispatch | `check: (result) => assert.equal(typeof (result as { delivered: unknown }).delivered, 'number')` | The dispatch case only checks that `delivered` is a number, not the counts, so a wrong result shape in the other fields would pass. |
| nit | New path entries are indented as if outside the previous block | `+    '/invoices/{id}/balance': {` | In invoices, payments, reconciliations and statements the new entries follow a closing `  },` at a shallower indent. The code is valid and typechecks, but the formatting suggests a different nesting. |
| nit | Client reaches into module internals for types, and imports are duplicated | `import type { BudgetUsage } from '../modules/budgets/service.js';` | Existing client files import from each module's index. The CLI files also add second import lines from the same module (`import type { Attachment } from '../../modules/attachments/index.js';`). |
| nit | Dead variable in the CLI test | `const unwrapped = surface.name === 'tags.entries' ? (result as { length: number }) : result;` | Both branches return the same value, so the ternary does nothing. |

Acceptance points:

- met: Document describes every registered route and no other; the known-missing list is empty and stays empty (The `knownUndocumented` set is deleted from test/api/openapi.test.ts, and the test now does `assert.deepEqual(missing, [])`. The 20 operations are added across the module openapi.ts files. Hidden tests 20/20.)
- met: Each operation declares path parameters as required, has a unique operationId, and has one success response with a JSON body schema (`text/csv` for the statement CSV) (New operations use `required: true` on path parameters and unique ids such as `accountBalance`, `listAccountTransfers`, `attachTag`, `detachTag`. The CSV route has `content: { 'text/csv': { schema: { type: 'string' } } }`. The new test 'declares path parameters, unique operation ids, success bodies and resolvable references' covers these.)
- met: `x-permission` is stated, and omitted for routes that check none ('x-permission': 'transfers:read' on the transfers route. No `x-permission` on `/recurring-rules/run-due` or on the tag attach and detach routes, asserted in 'states the permission of the formerly missing routes'.)
- met: Every schema reference resolves (New components AccountBalance, BudgetUsage, Conversion, InvoiceBalance, MaterializeResult, RunDueResult, StatementLine, TagEntryLink, DispatchResult and WebhookDelivery. The test scans every `#/components/schemas/X` reference.)
- met: Part 2: every route has a client method with the named signatures; ids first, query as an options object, page as {limit, offset} (`balance(id)`, `transfers(id, page: PageParams = {})`, `usage(id, query: AsOfParams = {})`, `convert(query: ConvertParams)`, `byEntity(entityType, entityId, page)`, `runDue(query)`, `dispatch(query)`.)
- met: Client return types: arrays unwrapped for lines, overdue and entries; csv as a string; detach resolves with no value; errors as the existing methods report them (`.then((r) => r.data)` in `lines`, `overdue` and `entries`. `csv(id): Promise<string>`. `detach(...): Promise<void>` via `this.http.delete`. Test 'reports failures as ClientError'.)
- met: Part 3: a verb for every route; ids positional in path order; query parameters as flags; JSON output; csv printed verbatim (Verbs `balance`, `transfers`, `attach`, `detach`, `entries`, `usage`, `overdue`, `settle`, `lines`, `csv`, `refresh`, `convert`, `run`, `run-due`, `dispatch`, `ping`, `deliveries` and `by-entity`. main.ts has `typeof result === 'string' ? result : JSON.stringify(...)`. Test 'prints the csv exactly as the server sent it'.)
- met: A missing id or an unknown flag is exit 2 before any request; a server refusal is reported like the existing verbs (`requireArg` and `coerceFlags(flags, [])` run before the client call. The test asserts exit code 2 and `assert.equal(requests, 0)`. 'reports a refused reply like the existing verbs' expects exit 1 and a JSON error.)
- met: Help text lists every verb under its resource, keeping one line per resource (`usage()` builds each line from `Object.keys(command.verbs)`. Test 'lists every verb in the help text and in the registry'.)
- met: README and conventions kept in step; tests added for the three parts (A new README paragraph, a CONVENTIONS bullet, and test/api/openapi.test.ts, test/client/surface.test.ts and test/cli/surface.test.ts built on the shared test/surface.ts.)

Questions a reviewer would ask:

- Were the schemas for BudgetUsage, WebhookDelivery, Conversion and the other new components copied from the service types or derived from real replies? Is there a check that they match?
- Why are the system, audit, reports and events tags exempt from the body-schema check? Do any of their operations lack a success body?
- Does `exchange-rates convert` with a missing `--from`, `--to` or `--amountCents` exit 2 before any request, and name the flag? Only the unknown-flag case is tested.
- Should `convert`, `overdue` and `dispatch` reject stray positional arguments, or is ignoring them intended?
- Does the server really answer 201 for tag attach and 200 for webhook ping and payment settle, as documented? No test asserts the status codes.
