# Run E-plain-T38-s1

Arm E-plain (builder-pipeline-plain) · task T38 (completeness-audit) · seed 1 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 20/20 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 450/450 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 34 | record.json turns |
| Wall time (agent) | 5.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 66 / 36341 / 2841340 / 130103 | record.json tokens |
| Cost | $1.17 | record.json costUsd (harness transcript) |
| Diff | +840 −56 in 44 files | record.json diff |
| Scope | superset; extra files: src/api/openapi/common.ts, src/client/params.ts; forbidden touched: none; patch size ratio 1.31 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 7 tests) | grader.json visibleTestsEdited |
| Tests added | 3; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 33 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.17 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.90 | transcript, by parent_tool_use_id |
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

Summary: The change documents all 20 missing routes, adds all 20 client methods and CLI verbs with the specified names, signatures and return shapes, and replaces the known-gaps list with strict openapi tests and new client and CLI route tests. The one real doubt is that verbs taking no flags appear to ignore unknown flags instead of exiting 2 as the task requires, and no test covers it.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P1 | Unknown flags are probably not rejected on verbs that take no flags | `balance: (client, args) => client.accounts.balance(requireId(args)),
    settle: (client, args) => client.payments.settle(requireId(args)),
    csv: (client, ar` | The task says an unknown flag is a usage error before any request. These verbs (balance, attach, detach, entries, settle, lines, csv, refresh, ping) never call coerceFlags, so unless main.ts validates flags centrally, `ledger statements csv <id> --bogus` sends the request and succeeds. The usage-error test only tries unknown flags on verbs that do call coerceFlags (transfers, usage, overdue, dispatch). |
| P2 | README claims every route in the table has a client method and a CLI verb | `Every route above is in `GET /openapi.json`, has a method on the typed client (`src/client`) and has a verb on the
`ledger` CLI.` | The table that precedes this sentence includes `/events`, `/events/stats`, `/events/for/...`, `POST /events/:id/republish` and `/reports/:kind`. Nothing in the diff adds client methods or verbs for those, so the sentence may be false for them. Code wins over docs per CONVENTIONS. |
| P2 | Body-schema test is lenient | `if (content === undefined && !path.startsWith('/audit') && !path.startsWith('/reports') && !path.startsWith('/events')) assert.fail(`no body schema: ${label}`);` | It exempts whole path prefixes and does not check that the content type is application/json (text/csv for the statement CSV export). A route could ship with a wrong content type and still pass. The text/csv assertion exists only for the single CSV route in a separate test. |
| nit | Duplicate import and double cast | `import type { ListExchangeRatesParams } from '../../client/exchange-rates.js';
import type { ConvertParams } from '../../client/exchange-rates.js';` | Two imports from the same module should be merged. `coerceFlags(flags, convertFlags) as unknown as ConvertParams` hides the required-flag typing behind a cast. |
| nit | Query appended as 4th positional argument of HttpClient.post | `post<T>(path: string, body?: unknown, headers?: Record<string, string>, query?: RequestOptions['query']): Promise<T>` | Callers must write `post(path, undefined, undefined, params)`. An options-object signature would read better, though it works. |

Acceptance points:

- met: Document describes exactly the registered routes (20 missing added, none invented), known-gap list empty (knownUndocumented set deleted; test 'describes exactly the registered routes' uses assert.deepEqual([...actual].filter((route) => !documented.has(route)), []))
- met: Every operation declares path params as required, has a unique operationId, one 200/201/204 response with a body schema (text/csv for the statement CSV) (test 'declares path parameters, unique ids, success bodies and resolvable references'; '/statements/{id}/csv' uses content: { 'text/csv': { schema: { type: 'string' } } }; attach is 201, detach is 204)
- met: x-permission matches what the route checks; routes with no permission carry none (test 'states the permission each route checks...' compares operation['x-permission'] to route.config.permission for every registered route; run-due and tag attach/detach have no 'x-permission' line)
- met: Every schema reference resolves (collect(document) then assert.ok(reference.replace('#/components/schemas/', '') in document.components.schemas))
- met: Typed client has all 20 methods on the right resource with ids first, query as one options object, and page params as { limit, offset } (accounts.balance(id), accounts.transfers(id, page: PageParams = {}), tags.attach(tagId, entryId), budgets.usage(id, params: AsOfParams = {}), exchangeRates.convert(params: ConvertParams), webhooks.dispatch(params), attachments.byEntity(entityType, entityId, page); test/client/routes.test.ts)
- met: Return types: pages as { data, pagination }, csv as string, no-pagination routes as arrays, detach resolves void, errors as ClientError (lines(): Promise<StatementLine[]> ... .then((r) => r.data); csv(): Promise<string>; detach(): Promise<void>; tests 'reports a refusal as a ClientError' and assert.equal(await client.tags.detach(...), undefined))
- met: CLI has all 18 verb names under the right resources, ids positional in path order, query params as flags ('run-due', 'by-entity', attach: requireArgs(args, ['tagId','entryId']), convertFlags with from/to/amountCents/asOf; test/cli/routes.test.ts)
- met: `statements csv` prints the server's CSV text exactly; other verbs print JSON (io.stdout(typeof result === 'string' ? result : JSON.stringify(...)); test asserts out.at(-1) equals the exact CSV string)
- NOT met: Missing id or unknown flag is a usage error (exit 2, named on stderr) before any request (Verbs that take flags go through coerceFlags, and the tests assert exit 2 and requests === 0 for them. Verbs that take no flags never read them: `balance: (client, args) => client.accounts.balance(requireId(args))`. Nothing in the diff shows an unknown flag on those verbs being rejected, and no test covers it.)
- met: Server refusals reported the way existing verbs report them (test 'reports a refusal the way the other verbs do' expects exit 1 and error.status 404 / code 'not_found')
- met: Help text lists every verb under its resource, with the one-line-per-resource layout kept (test 'lists every verb under its resource in the help text' checks each verb appears on its resource's line; usage() is not modified)
- met: Three no-pagination routes return the inner array and the CLI prints that array (overdue(), lines() and entries() all `.then((r) => r.data)`; CLI test asserts deepEqual(json(), [seed.entry.id]))
- met: Existing gap-pinning test updated, new tests for the three parts, README and CONVENTIONS updated (openapi.test.ts rewritten; new test/client/routes.test.ts, test/cli/routes.test.ts, test/routes-fixture.ts; README and docs/CONVENTIONS.md edited)

Questions a reviewer would ask:

- Does main.ts reject unknown flags for every verb, or only those that call coerceFlags? If only the latter, should `ledger statements csv <id> --bogus` exit 2?
- Do the `/events` and `/reports` routes listed in the README table have client methods and CLI verbs? If not, should the new README sentence be narrowed?
- Is it intended that tag attach and detach declare no x-permission? The tests pin it to what route.config.permission says. Is that route-level check actually absent?
- Does `by-entity` need client-side validation of entityType, or is the server's 400 enough?
