# Run E-plain-T38-s5

Arm E-plain (builder-pipeline-plain) · task T38 (completeness-audit) · seed 5 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 20/20 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 447/447 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 32 | record.json turns |
| Wall time (agent) | 5.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 64 / 34826 / 2456940 / 108032 | record.json tokens |
| Cost | $1.03 | record.json costUsd (harness transcript) |
| Diff | +828 −71 in 42 files | record.json diff |
| Scope | superset; extra files: src/modules/transfers/openapi.ts; forbidden touched: none; patch size ratio 1.31 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/api/openapi.test.ts (4 to 8 tests) | grader.json visibleTestsEdited |
| Tests added | 2; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 1 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 31 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.03 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.77 | transcript, by parent_tool_use_id |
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

Summary: The change covers all twenty routes on the document, client and CLI, deletes the known-undocumented list, and adds meaningful tests for naming, argument order, usage errors, {data} unwrapping, CSV passthrough and permission parity. I found no blocking defects; the remaining issues are hand-duplicated schemas and types with no check against real responses, thin live-app coverage, overly broad test exemptions and some formatting nits.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Response schemas and client types are written twice by hand, with no test tying them to real bodies | ``AccountBalance: {"type":"object","required":["accountId","currency","balanceCents","entryCount","asOf"], ...` in src/modules/accounts/openapi.ts and `export in` | The same shapes are kept as compact inline JSON in openapi.ts, as separate client interfaces (AccountBalance, TagEntryLink) and as service types for the rest. Nothing compares a live response with its documented schema, so they can drift apart. The compact quoted-JSON style also differs from the neighbouring schema definitions. |
| P2 | Documented success status codes are never checked against the server, and most new routes are only run against stubbed fetch | ``'201': jsonResponse('The link', ref('TagEntryLink'))`, `'200': jsonResponse('The delivery', ref('WebhookDelivery'))`; the live-app tests only cover balance/tra` | The registered-routes test compares only method and URL. Settle, ping, dispatch, run, run-due, convert, usage, refresh and by-entity are checked only against a canned fetch that returns whatever the test supplies. A wrong status code or body shape in the document or client type would pass. |
| P2 | Response-schema assertion exempts whole route families, and the permission check can skip silently | ``if (!path.startsWith('/audit') && !path.startsWith('/reports') && !path.startsWith('/events') && success[0] !== '204' && !['/health', '/openapi.json', '/metric` | A future route under /audit, /reports or /events gets no body-schema check. The permission test ignores any route whose document entry it cannot find, and relies on the other test to catch that. |
| nit | Closing brace is glued to the last verb line, with trailing spaces, in eleven command files | ``transfers: (client, args, flags) => client.accounts.transfers(requireArg(args, 0, 'id'), coerceFlags(flags, pageFlags)),  },`` | It compiles, but a formatter or lint would reformat every one of these lines. The same oddity appears in invoices, payments, statements, tags, webhooks and others. |
| nit | postQuery duplicates what post already supports | ``postQuery<T>(path: string, query: NonNullable<RequestOptions['query']>): Promise<T> { return this.request<T>('POST', path, { query }).then((r) => r.body); }`` | `post<T>(path, options)` already forwards `options` (including query) to `request`, so this adds a second way to do the same thing. |
| nit | Duplicate import from the same module | ``import type { ConvertParams } from '../../client/exchange-rates.js';` followed by `import type { ListExchangeRatesParams } from '../../client/exchange-rates.js` | The two should be one import. |
| nit | entityType is typed as a plain string although the document gives a closed enum | ``byEntity(entityType: string, entityId: string, page: PageParams = {})` versus `schema: { type: 'string', enum: ['entry', 'invoice', 'payment', 'counterparty'] ` | The client could take the union type and catch a bad value at compile time. |
| nit | Any string result is now printed raw by the CLI | ``io.stdout(typeof result === 'string' ? result : JSON.stringify(result ?? { ok: true }, null, 2) + '\n');`` | This is the correct behaviour for csv, but it is an implicit rule. A future verb that returns a string would silently skip JSON formatting. |

Acceptance points:

- met: Document describes every route the server registers, and no route the server does not (test/api/openapi.test.ts: 'describes exactly the registered routes' asserts `assert.deepEqual(missing, [])` and fails on any 'documented but not registered' route; 20 new path entries added across the module openapi.ts files)
- met: The list of known-undocumented routes is empty and stays empty (`-const knownUndocumented = new Set([ ... ]);` removed entirely, with no replacement allow-list)
- met: Every path parameter is required, operation ids are unique, and each operation has a success response (200/201/204) with an application/json body schema (text/csv for the CSV export) (test 'declares path parameters as required, unique operation ids and a success response with a body'; csv entry `content: { 'text/csv': { schema: { type: 'string' } } }`)
- met: x-permission states the permission the route checks, and is absent where the route checks none (test 'states the permission each registered route checks' compares against `route.config.permission`; tags attach/detach and `/recurring-rules/run-due` have no `'x-permission'`)
- met: Every schema reference resolves (test 'resolves every schema reference'; new component schemas AccountBalance, BudgetUsage, Conversion, InvoiceBalance, MaterializeResult, RunDueResult, StatementLine, TagEntryLink, WebhookDelivery, DispatchResult)
- met: Every route has a client method on its resource, named after the last path segment in camelCase, ids first, query as one options object, page as {limit, offset} (e.g. `transfers(id: string, page: PageParams = {})`, `runDue(params: AsOfParams = {})`, `byEntity(entityType, entityId, page)`; all 20 listed methods are present)
- met: Client methods return the typed body: pages as ListResponse, the three {data} routes as arrays, csv as string, detach resolves void (`.then((r) => r.data)` in statements.lines, invoices.overdue and tags.entries; `csv(id): Promise<string>`; `detach(...): Promise<void>`; test 'returns the CSV text as a string and resolves detach with no value')
- met: Client errors are reported like the existing methods (new methods go through the same HttpClient; test 'reports a refused request as a ClientError')
- met: Every route has a CLI verb named after the last segment as written (run-due, by-entity), ids positional in path order, query params as flags (`'run-due': (client, _args, flags) => ...`, `'by-entity': ...requireArg(args, 0, 'entityType'), requireArg(args, 1, 'entityId')`; test 'sends ids positionally in path order and query parameters as flags')
- met: Missing id or unknown flag is a usage error (exit 2, named on stderr) before any request (`requireArg`/`noFlags`/`coerceFlags`; test 'refuses a missing id or an unknown flag with exit 2 and no request' asserts `result.requests` is empty)
- met: statements csv prints the CSV exactly as sent; other verbs print JSON; a server-refused reply is reported like existing verbs (`io.stdout(typeof result === 'string' ? result : JSON.stringify(...))`; tests 'prints the CSV exactly as the server sent it' and 'reports a refused reply the way the existing verbs do')
- met: Help text lists every verb under its resource and keeps its one-line-per-resource layout (test 'lists every verb under its resource in the help text' checks the resource line contains each verb; usage() itself is not changed in the diff)
- met: The three { data } routes: client returns the array and the CLI prints it (test 'prints what the client returns for the routes without pagination')
- met: README and CONVENTIONS updated; tests added for the three parts; tests that pinned the gaps updated (README paragraph and CLI examples; docs/CONVENTIONS.md section 7; new test/client/hand-written-routes.test.ts and test/cli/hand-written-verbs.test.ts; openapi.test.ts rewritten)

Questions a reviewer would ask:

- Were the 201 on tag attach and the 200 on ping, settle and run checked against what the server actually answers? No test pins the documented status codes.
- Is it intended that tag attach/detach and recurring-rules run-due check no permission? The tests derive this from route config, so I take it as confirmed, but it is worth a deliberate yes.
- Why define AccountBalance and TagEntryLink inside the client when the other new types are imported from the module services? Is there a module type they should share?
- Should the schema-body check really skip all of /audit, /reports and /events, or only the routes whose body is not JSON?
- Can the remaining new routes (settle, ping, dispatch, run, run-due, convert, usage, refresh, by-entity) get at least one test against the live app?
