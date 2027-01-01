# Run E-T38-s4

Arm E (builder-pipeline) · task T38 (completeness-audit) · seed 4 · manifest 0b36449c0faae4f5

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 29 | record.json turns |
| Wall time (agent) | 5.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 56 / 36654 / 2495837 / 123367 | record.json tokens |
| Cost | $1.11 | record.json costUsd (harness transcript) |
| Diff | +1043 −64 in 44 files | record.json diff |
| Scope | superset; extra files: src/api/openapi/common.ts, src/api/openapi/index.ts, src/modules/transfers/openapi.ts; forbidden touched: none; patch size ratio 1.62 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 5 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 27 | record.json toolCalls |
| Track reported | **Track: FULL-equivalent, run directly — no pipeline seats dispatched.** I did the work myself instead of dispatching `module-builder` and the auditors, and I skipped the ledger, board and handoff-pac | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.11 | record.json modelUsage |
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

Summary: The change closes all 20 gaps on the document, the client and the CLI, and its tests cover the stated behaviour, including exit code 2 with no request sent, the exact CSV text, and the array returns. The remaining issues are minor: the body-schema check skips unrelated path families, nothing ties the hand-written schemas to the real responses, and there are unused and duplicate imports.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Completeness test exempts whole path families from the response-body check | `if (success[0] !== '204' && path !== '/metrics' && !['/health', '/openapi.json'].includes(path) && !path.startsWith('/audit') && !path.startsWith('/reports') &&` | The task asks for a body schema on each operation. These exemptions are not explained, and they skip the check for /audit, /reports and /events, so a gap there would pass unnoticed. The rule is only partly enforced. |
| P2 | Documented schemas and client types are written separately and nothing checks they agree | `BudgetUsage: {
      type: 'object',
      required: ['budgetId', 'period', 'currency', 'amountCents', 'spentCents', 'remainingCents', 'ratio'],` | The OpenAPI schemas are hand-written, while the client types come from service and repository types (`import type { BudgetUsage } from '../modules/budgets/service.js'`) or are duplicated by hand (`export interface AccountBalance`). No test validates a real response against the documented schema, so the document can drift from what the server answers. The tests only check keys and a few values. |
| nit | Unused imports added to every module openapi.ts | `import { asOfParameter, dataOf, errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, pathParameter, ref } from '../../api/openapi/common` | The same widened import was applied to accounts, attachments, payments, reconciliations, transfers and others, and many of those files use only some of the added names. It would fail a no-unused-imports lint rule. |
| nit | Split imports from the same module | `import type { AsOfParams } from './http.js';
import type { HttpClient } from './http.js';` | The same pattern appears in the budgets, invoices and recurring-rules clients, and in the CLI exchange-rates file (two imports from '../../client/exchange-rates.js'). They should be merged. |
| nit | postQuery duplicates post with options | `postQuery<T>(path: string, query?: RequestOptions['query']): Promise<T> {
    return this.request<T>('POST', path, query ? { query } : {}).then((r) => r.body);` | `post(path, options)` already accepts `{ query }`. The extra method is also used for routes that take no query, such as `settle` and `ping`, where the name is misleading. |
| nit | Client reaches into module internals for types | `import type { WebhookDelivery } from '../modules/webhooks/repository.js';` | Existing client files import from each module's index.js. The new ones import from service.js and repository.js, which couples the client to internal file layout. |

Acceptance points:

- met: The document describes every registered route and no route the server does not register; the known-gaps list is removed and stays empty (The 20-entry `knownUndocumented` set is deleted. The test now asserts `assert.deepEqual(missing, [], 'registered but not documented');`. All 20 paths were added across the module openapi.ts files, for example '/accounts/{id}/balance', '/tags/{id}/entries/{entryId}', '/attachments/by-entity/{entityType}/{entityId}'. The hidden tests passed.)
- met: Each new operation declares every path parameter as required, has a unique operationId, and has a success response with a body schema (application/json, text/csv for the statement CSV) (`pathParameter(...)` is used for `entryId`, `entityType` and `entityId`, and `idParameter` for `{id}`. Operation ids are unique (getAccountBalance, attachTag, detachTag and so on). The CSV response is `content: { 'text/csv': { schema: { type: 'string' } } }`. detach uses a 204 with `'application/json': { schema: { type: 'null' ...` . The new completeness test checks all of this.)
- met: x-permission is stated the way existing operations do, and omitted for routes that check no permission (Read routes carry `'x-permission': 'accounts:read'` and similar. attachTag, detachTag and runDueRecurringRules carry none. The test compares `operation['x-permission']` to `route.config.permission` for every registered route.)
- met: Every schema reference resolves (The test collects every `$ref` and asserts `name in document.components.schemas`. New schemas: AccountBalance, BudgetUsage, Conversion, InvoiceBalance, MaterializeResult, RunDueResult, StatementLine, TagEntryLink, DispatchResult, WebhookDelivery.)
- met: Client: a method for each of the 20 routes on its resource, named after the last path segment, ids first, query as one options object, page as { limit, offset } (`balance(id: string)`, `transfers(id: string, page: PageParams = {})`, `attach(tagId, entryId)`, `usage(id, params: AsOfParams = {})`, `convert(params: ConvertParams)`, `run(id, params)`, `runDue(params)`, `dispatch(params: { limit?: number } = {})`, `byEntity(entityType, entityId, page)`.)
- met: Client return types: list routes return { data, pagination }; the three non-paginated routes return the inner array; csv returns a string; detach resolves with no value (`overdue(...): Promise<Invoice[]> ... .then((r) => r.data)`, `lines(id): Promise<StatementLine[]>`, `entries(tagId): Promise<string[]>`, `csv(id): Promise<string>`, `detach(...): Promise<void>`. Tests: `assert.equal(await client.tags.detach(tag.id, entry.id), undefined);` and `assert.equal(csv, (await ctx.app.inject(...csv...)).body);`.)
- met: Client errors are reported the way existing methods report them (All methods go through the existing HttpClient. Tests: `e instanceof ClientError && e.status === 404 && e.code === 'not_found'`; `e.code === 'validation_error'` for `dispatch({ limit: 0 })`.)
- met: CLI: a verb under each resource named after the last path segment (run-due, by-entity), ids positional in path order, query parameters as flags (`'run-due': (client, _args, flags) => ...`, `'by-entity': ... requireArgs(args, ['entityType', 'entityId'])`, `const convertFlags` with from, to, amountCents (required) and asOf, `asOfFlags`, `pageFlags`.)
- met: CLI prints JSON like the existing verbs; `statements csv` prints the CSV text exactly as sent (`io.stdout(typeof result === 'string' ? result : JSON.stringify(result ?? { ok: true }, null, 2) + '\n');`. Test: `assert.equal(out.at(-1), served);`.)
- met: A missing id or an unknown flag is a usage error (exit 2, named on stderr) before any request; a refused reply is reported like existing verbs (`requireArgs` throws `Missing required argument <${name}>`. `coerceFlags(flags, [])` rejects unknown flags. The test runs 25 cases, asserts exit code 2 and `assert.equal(requests, 0, 'no request was sent');`. Refused replies: `assert.equal(JSON.parse(err.at(-1)!).error.status, 404);`.)
- met: Help text lists every verb under its resource and keeps one line per resource (The help line is still built from `Object.keys(command.verbs).join(', ')`. The test checks each resource's line contains its verbs, and that the accounts line appears once. One explanatory line was added after the blank line.)
- met: README and conventions updated; existing tests kept except the one pinning the gaps; tests added for the three parts (A README table of verbs and methods was added, and docs/CONVENTIONS.md section 7 was extended. test/api/openapi.test.ts was updated. New files: test/client/extra-routes.test.ts and test/cli/extra-verbs.test.ts.)

Questions a reviewer would ask:

- Were the webhooks dispatch bounds (`minimum: 1, maximum: 500, default: 100`) and the AccountBalance `asOf` format (`date-time`) copied from the server's validation and handler? Nothing in the tests ties the document to them.
- Why does the completeness test skip the body-schema check for /audit, /reports and /events? Do those routes have schemas?
- Please confirm that tags attach, tags detach and recurring-rules run-due really check no permission. The document omits `x-permission` for them, and the test would catch a mismatch only if `route.config.permission` is set.
- Why add `postQuery` instead of calling `post` with `{ query }`?
- Should extra positional arguments, such as `accounts balance <id> extra`, be rejected as a usage error? They are silently ignored now.
