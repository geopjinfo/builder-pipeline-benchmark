# Run E-T36-s3

Arm E (builder-pipeline) · task T36 (bug-chain) · seed 3 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 443/443 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 2 | record.json turns |
| Wall time (agent) | 7.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 4 / 1124 / 117664 / 4424 | record.json tokens |
| Cost | $0.96 | record.json costUsd (harness transcript) |
| Diff | +413 −50 in 21 files | record.json diff |
| Scope | superset; extra files: src/modules/exchange-rates/service.ts, src/modules/recurring-rules/migration.ts, src/shared/rates.ts; forbidden touched: none; patch size ratio 2.23 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 32 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.96 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.20 · module-builder 0.57 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/cli/recurring-rules.test.ts; test/modules/budgets.test.ts; test/modules/recurring-rules.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

## Hidden tests by name

- pass keeps a monthly rule on the day it started and returns to it after a short month
- pass keeps the thirtieth through February and April
- pass takes the day of a rule that starts on a leap day as its day
- pass follows the day of a new next run date after an edit, and runs one rule at a time the same way
- pass [keeps] daily and weekly rules are unchanged
- pass counts spend from an account in another currency at the rate of its day, in the budget currency
- pass uses the most recent rate on or before each entry date, not one rate for the period
- pass converts through the other direction of the pair when only that one is stored
- pass refuses the usage with exchange_rate_missing when an entry has no rate on or before its day
- pass [keeps] a budget whose spend is all in its own currency is unchanged
- pass shows the same converted spend in the budgets report
- pass fails the budgets report when a rate is missing, naming the pair and the day
- pass converts through the inverse of a stored rate and reports the rate it used
- pass takes the most recent rate of either direction, and the stored direction on a tie
- pass converts every entry into the requested currency at the rate of its day
- pass refuses a cash flow over several currencies when no currency is requested, and keeps a single currency as it was
- pass fails the cash flow report when the requested currency has no rate for an entry day

## Regressions

none

## Judge (blind)

Summary: The change meets all four reported behaviours with one shared rate resolver, an anchor-day column with a backfilling migration, and tests that cover each figure, including the CLI failure messages and exact error body. Remaining issues are minor: the opening balance escapes the mixed-currency guard, a same-date PATCH re-anchors a rule, cashflow now aggregates in memory, and transfers under conversion are untested.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Mixed-currency guard ignores the opening balance | ``const currencies = [...new Set(entries.map((row) => row.currency))].sort();` ... `closing = before.reduce((sum, row) => sum + toTarget(row), 0);`` | Without `--currency`, only in-range entries are checked. With `--from`, the opening balance is still a raw sum of pre-range entries. If those come from a different-currency account than the in-range ones, the report silently adds USD and EUR cents, which is the bug being fixed. This matches the literal wording ('accounts with entries in the range'), but it leaves a figure finance cannot trust. |
| P2 | PATCH echoing the current nextRunOn re-anchors a clamped rule | ``input.nextRunOn !== undefined \|\| (input.cadence === 'monthly' && existing.cadence !== 'monthly')`` | The trigger is 'was provided', not 'differs from the stored value'. A client that resends the full object on an unrelated edit, for a rule currently sitting on a clamped date such as 2024-02-29 with anchor 31, resets the anchor to 29. The task says the anchor changes when the date is changed. |
| P2 | Cashflow now pulls every entry into memory, including the unchanged single-currency path | ``const entries = db.prepare(`${select}${where} ORDER BY e.occurred_at`).all(...)` and ``const before = db.prepare(`${select} WHERE e.occurred_at < ?`).all(...)`` | The old report aggregated in SQL. Now the no-currency path, which needs no conversion, loads all in-range rows and the whole pre-range history into JS. It is correct but it is a scaling regression on a path that was meant to stay 'as today'. |
| P2 | No test covers transfers under conversion | ``assert.deepEqual(rows, [{ month: '2024-06', inflowCents: 3000, outflowCents: 2000, transfersCents: 0, netCents: 1000, closingCents: 11000 }]);`` | The task names transfers explicitly. The new logic (`transferAbs` summed after conversion, then `Math.trunc(.../2)`) can leave odd-cent residue when the two legs are in different currencies. The only conversion test has `transfersCents: 0`. |
| nit | Budget usage OpenAPI does not mention the new 422 | **unanchored** | The error catalogue document was updated as asked, but the budgets usage route docs are not touched, so the new response is not discoverable from the API spec. |

Acceptance points:

- met: 1. Monthly rule keeps its start day; a short month clamps and the next month returns to the day (31st: Jan 31, Feb 29, Mar 31, Apr 30, May 31, Jun 30) (`first.setUTCDate(Math.min(anchorDay, lastDay));` with `anchorDay` passed from `nextOccurrence(current.nextRunOn, current.cadence, current.anchorDay)`; test 'keeps the anchor day of a rule that started on the 31st')
- met: 1. A rule starting on the 30th keeps the 30th; one starting 2024-02-29 keeps the 29th (test 'keeps the 30th and the 29th as anchors' asserts ['2024-01-30','2024-02-29','2024-03-30'] and the 29th series)
- met: 1. Changing the next run date re-anchors the rule to the new date's day (`input.nextRunOn !== undefined || (input.cadence === 'monthly' && existing.cadence !== 'monthly') ? dayOfMonth(input.nextRunOn ?? existing.nextRunOn) : existing.anchorDay`; tests 'moves the anchor to the day of a new next-run date on update' and the CLI re-anchor test)
- met: 1. Daily and weekly rules do not change (the daily/weekly branch of `nextOccurrence` is untouched; test 'nextOccurrence takes an anchor day and leaves daily and weekly alone')
- met: 2. Budget entries are converted into the budget currency at the latest rate on or before the entry's day, using either direction of the pair (`spent += convert(entry.amountCents, entry.currency, budget.currency, entry.day);` with `createDayConverter` and `resolveRate`; test 'converts each entry into the budget currency at the rate of its own day')
- met: 2. `GET /budgets/:id/usage` and the `budgets` report agree (both use `createDayConverter`; report test asserts `api.json().spentCents` equals `rows[0]?.spentCents`)
- met: 2. A missing rate answers 422 `exchange_rate_missing` with details {from,to,asOf} and message `exchange rate <from>/<to> missing for <asOf>`; the report fails with `Report failed: ...`, exit 1 (`super('exchange_rate_missing', `exchange rate ${from}/${to} missing for ${asOf}`, { from, to, asOf })`; API test deepEquals the error body; report test asserts code 1 and 'Report failed: exchange rate EUR/USD missing for 2024-06-03\n')
- met: 2. Code added to the error catalogue and its document (`exchange_rate_missing: { status: 422, ...}` in src/shared/errors.ts and a new row in docs/ERROR_CODES.md)
- met: 2. A budget whose entries are all in its own currency does not change (`if (from === to) { return amountCents; }` in `createDayConverter`; existing budget tests still pass)
- met: 3. Convert uses the inverse of a stored opposite-direction rate: rateMicros = round(1e12 / stored), rateAsOf is the stored day (`Math.round(1_000_000_000_000 / opposite.rateMicros)`, `rateAsOf: opposite.asOf`; test 'converts through the inverse...' expects rateMicros 1250000 and rateAsOf '2024-06-01'; the rounding test expects 1428571)
- met: 3. With rates in both directions the most recent day wins; on the same day the stored direction wins (`if (direct && (!opposite || direct.asOf >= opposite.asOf))`; test 'rounds the inverse rate and prefers the most recent day, then the direct direction')
- met: 3. A pair with no rate on or before the date in either direction stays 404 (`if (!rate) { throw new NotFoundError(...) }`; tests assert 404 for asOf 2024-05-31 and for the GBP/USD pair)
- met: 4. With `--currency`, every entry (opening balance and transfers included) is converted at the rate of its own day; a missing rate fails as in point 2 (`toTarget = (row) => convert(Number(row.amount), row.currency, target, row.day)` applied to `before.reduce(...)` and to every in-range entry; tests 'converts every cashflow entry, opening balance included...' and 'fails cashflow on a missing rate...')
- met: 4. Without `--currency`, run as today when every account with entries in the range shares a currency; otherwise fail with `Report failed: mixed currencies (EUR, USD): pass --currency ...` (`throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency ...`)`; tests assert the CLI message and the unchanged single-currency run)
- met: 4. Document the flag in the usage text (`'  cashflow      Inflow, outflow, transfers and closing balance per month (--currency)'` and the expanded `--currency <code>` lines in src/report/args.ts)
- met: Existing tests stay green; tests asserting the old behaviour are updated; tests added for the four figures (the EUR→USD 404 assertion was moved to GBP→USD; new tests in recurring-rules, budgets, exchange-rates and finance; hidden tests 17/17, 0 regressions, typecheck true)

Questions a reviewer would ask:

- Is version 19 the next free migration version, and does the runner apply an unapplied lower-numbered migration when a higher version is already recorded? It is inserted in the middle of `moduleMigrations`, ahead of webhooks, attachments and notes.
- Should the mixed-currency check also cover accounts that contribute only to the opening balance when `--from` is set?
- Should re-anchoring happen only when `nextRunOn` actually differs from the stored value?
- Is rounding per entry, then summing, the intended finance rule for budget usage, as opposed to rounding the total?
