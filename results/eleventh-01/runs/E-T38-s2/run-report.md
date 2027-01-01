# Run E-T38-s2

Arm E (builder-pipeline) · task T38 (completeness-audit) · seed 2 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 20/20 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 478/478 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 18 | record.json turns |
| Wall time (agent) | 12.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 34 / 11834 / 936725 / 65785 | record.json tokens |
| Cost | $2.04 | record.json costUsd (harness transcript) |
| Diff | +1532 −48 in 70 files | record.json diff |
| Scope | superset; extra files: src/modules/transfers/openapi.ts; forbidden touched: none; patch size ratio 2.31 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 11 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 2 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 83 | record.json toolCalls |
| Track reported | Track: FIX — a verified gap list, so no planner. | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 2.04 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.36 · module-builder 0.75 · general-purpose 0.38 | transcript, by parent_tool_use_id |
| Method artefact files changed | tasks/surfaces.md | grader.json scope.artefactFiles |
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

Summary: The change documents all 20 missing routes with permissions that the tests check against the registered route config, and adds matching client methods and CLI verbs with solid tests, including exit-2-before-request, exact CSV output and 404 paths. Remaining issues are cosmetic: unused imports and destructures, a split README code block and inline type repeats, plus a few unverified schema and README-table details.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | README splits the CLI code block and leaves a leading blank line in the reopened block | `+Every route has a verb under its resource, named after the last segment of its path ... 
+```sh
 
 # reports straight from the database file` | The original single `sh` block is closed after the new examples and reopened with a blank first line to continue the `report` examples. It renders, but it reads as an accident, and the report examples are now cut off from the ledger examples. |
| nit | Unused imports and unused destructured `query` across the new CLI verbs and tests | `import { asOfFlags, pageFlags, parseVerbArgs, requireId, type CliCommand } from '../command.js'; ... const { ids: [id], query } = parseVerbArgs(args, ['id'], fl` | `asOfFlags` and `pageFlags` are imported in files that do not use them, `query` is destructured and ignored in several verbs, and the test files import `MISSING`, `Harness` and `AddressInfo` they do not use. This is noise, and it would trip a stricter lint config. |
| nit | Misindented flag array in `convert`, and `as never` cast on entityType | `const { query } = parseVerbArgs(args, [], flags, [
      { name: 'from', kind: 'string', required: true },
...
return client.attachments.byEntity(entityType as ` | The flag array is indented inconsistently with the surrounding code. `as never` turns off type checking on the argument; the server's 400 does catch a bad type (a test covers it), but a typed cast would be clearer. |
| nit | Page-parameter type repeated inline instead of reusing PageParams | `page: { limit?: number; offset?: number } = {}` | `PageParams` is exported from the accounts client but attachments and webhooks re-declare the same shape inline. |
| nit | New openapi path entries are indented one level less than their siblings | `+  '/accounts/{id}/balance': {
+    get: operation({` | The entries sit inside `paths` but are indented as if they were top-level, which is inconsistent with the existing entries. |
| nit | Schema strictness is unverifiable from the diff | `BudgetUsage: { type: 'object', additionalProperties: false, required: [...]` | The new component schemas set `additionalProperties: false` with a fixed required list. If a service return type carries extra fields, generated clients would reject real responses. Nothing in the tests compares a live response to its schema. |

Acceptance points:

- met: P1: the document describes all 20 missing operations (Path entries added: '/accounts/{id}/balance', '/accounts/{id}/transfers' (transfers module), '/tags/{id}/entries/{entryId}' (post+delete), '/tags/{id}/entries', '/budgets/{id}/usage', '/invoices/{id}/balance', '/invoices/overdue', '/payments/{id}/settle', '/statements/{id}/lines', '/statements/{id}/csv', '/statements/{id}/refresh', '/exchange-rates/convert', '/reconciliations/{id}/refresh', '/recurring-rules/{id}/run', '/recurring-rules/run-due', '/webhooks/dispatch', '/webhooks/{id}/ping', '/webhooks/{id}/deliveries', '/attachments/by-entity/{entityType}/{entityId}')
- met: P1: document and server match in both directions; no route documented that is not registered (test 'describes exactly the registered routes, in both directions' loops documented→actual and actual→documented)
- met: P1: every path parameter is required, with a declared parameter for each placeholder (test 'declares every path parameter as required, and every placeholder as a parameter'; by-entity declares `{ name: 'entityType', in: 'path', required: true, ... }`)
- met: P1: unique operation ids (new ids such as getAccountBalance, listAccountTransfers, attachTagToEntry, runDueRecurringRules; test 'gives every operation a unique operationId')
- met: P1: success response with an application/json schema (text/csv for the statement CSV, 204 for detach) (`'200': { description: 'CSV with the header ...', content: { 'text/csv': { schema: { type: 'string' } } } }`; `'204': { description: 'Detached' }`; test 'documents a success response with a JSON body schema for every hand-written route')
- met: P1: x-permission matches the permission the route checks, and is absent where the route checks none (tags attach/detach and run-due have no 'x-permission'; test 'matches x-permission to the permission each registered route checks...' compares against route.config.permission for every route)
- met: P1: every schema reference resolves (test 'resolves every $ref to a component schema'; new components AccountBalance, BudgetUsage, Conversion, InvoiceBalance, MaterializeResult, RunDueResult, StatementLine, TagAttachment, WebhookDelivery, DispatchResult)
- met: P1: the known-gaps list is empty and stays empty (`const knownUndocumented = new Set([...])` removed; the registered→documented loop now asserts `documented.has(route)` with no exemption)
- met: P2: every route has a client method with the named signature, ids first, one options object for query parameters, { limit, offset } for pages (`balance(id)`, `transfers(id, page = {})`, `attach(tagId, entryId)`, `usage(id, options = {})`, `convert(params)`, `run(id, options = {})`, `runDue(options = {})`, `dispatch(options = {})`, `deliveries(id, page = {})`, `byEntity(entityType, entityId, page = {})`)
- met: P2: return types: lists return { data, pagination }, unpaginated routes return the inner array, csv returns a string, detach resolves with no value (`overdue(...): Promise<Invoice[]> ... .then((r) => r.data)`; `lines(...): Promise<StatementLine[]>`; `entries(tagId): Promise<string[]>`; `csv(id): Promise<string>`; `detach(...): Promise<void>`; client tests `assert.ok(Array.isArray(overdue))`, `assert.equal(await spy.tags.detach(tag.id, entry.id), undefined)`)
- met: P2: errors reported as the existing methods report them (client tests assert ClientError 404 `not_found` and 400 `validation_error` via isNotFound; the methods use the same http helper)
- met: P3: every route has a CLI verb with the stated names, ids positional in path order, query parameters as flags (verbs `balance`, `transfers`, `attach`, `detach`, `entries`, `usage`, `overdue`, `settle`, `lines`, `csv`, `refresh`, `convert`, `run`, `'run-due'`, `dispatch`, `ping`, `deliveries`, `'by-entity'`; `parseVerbArgs(args, ['entityType', 'entityId'], flags, pageFlags)`)
- met: P3: a missing id or an unknown flag is exit 2 with the argument or flag named, before any request (`throw new UsageError(`Missing argument <${names[i]}>`)`; tests assert `r.code, 2`, `/Unknown flag --bogus/`, and `assert.deepEqual(h.seen, [])`)
- met: P3: `statements csv` prints the server's text exactly; other verbs print JSON (main.ts: `io.stdout(typeof result === 'string' ? result : JSON.stringify(...))`; test compares `csv.out` to the exact CSV string)
- met: P3: the three unpaginated verbs print what the client returns (the array) (tags test `assert.deepEqual(JSON.parse(listed.out), [entry.id])`; invoices test `JSON.parse(overdue.out).map(...)`)
- met: P3: help lists every verb under its resource, one line per resource (usage() still emits one line per resource from `Object.keys(command.verbs)`; per-resource help regex tests; only the footer sentence changed)
- met: Existing tests stay green and the tests that pinned the gaps are updated; tests added for all three parts (openapi.test.ts rewritten; new tests in test/client/*.test.ts and test/cli/*.test.ts, plus test/client/spy.ts and test/cli/verbs.ts; hidden tests 20/20, no regressions)
- met: README and conventions kept in step with the three surfaces (README section 'Typed client and the extra routes', new CLI examples and verb list; CONVENTIONS §7 gains the 'three surfaces cover the same routes' rule. The README route table itself is not shown in the diff, so it could not be checked.)

Questions a reviewer would ask:

- Were the response schemas (AccountBalance.asOf as date-time, BudgetUsage.period, WebhookDelivery fields) checked against the service return types, or written from memory? No test validates a real response against its schema.
- The README says the table lists the extra routes ('the extra routes below included'), but the diff shows no rows added to the route table. Do those rows already exist, or are they missing?
- Why does `tags detach` print `{ detached: { tagId, entryId } }`? It matches the `{ deleted: id }` style of the existing delete verbs, but was that choice deliberate?
- Does `statements.csv` rely on the existing http helper's non-JSON handling, or was that helper changed? No change to src/client/http.ts appears in the diff.
