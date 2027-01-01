# Run B-T36-s5

Arm B (plain) · task T36 (bug-chain) · seed 5 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 437/437 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 23 | record.json turns |
| Wall time (agent) | 3.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 44 / 17891 / 1225844 / 71002 | record.json tokens |
| Cost | $0.59 | record.json costUsd (harness transcript) |
| Diff | +295 −50 in 20 files | record.json diff |
| Scope | superset; extra files: src/modules/budgets/spend.ts, src/modules/exchange-rates/resolve.ts, src/modules/exchange-rates/service.ts, src/modules/recurring-rules/anchor-migration.ts; forbidden touched: none; patch size ratio 1.66 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 22 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.59 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.43 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/budgets.test.ts; test/modules/recurring-rules.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Fix monthly rule day, budget/cashflow currency conversion, inverse rates | record.json agentCommits |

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

Summary: The change meets all four reported figures with a shared rate resolver and day converter used by the budget usage, the budgets report, convert and cashflow, and adds tests for each. The remaining issues are minor: a cadence-only PATCH re-anchors a rule, an existing clamped rule gets the wrong anchor, negative amounts round asymmetrically, and NULL-category entries may now count as inflow or outflow.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Cadence-only PATCH re-anchors the rule | `const anchorDay = input.nextRunOn !== undefined \|\| input.cadence !== undefined ? dayOfMonth(next.nextRunOn) : this.anchorDay(id);` | The task re-anchors only when the next run date is changed. Sending `cadence` (even the same value) on a rule whose nextRunOn was clamped to 02-29 overwrites an anchor of 31 with 29, so the rule loses its day. Re-anchor only when `nextRunOn` is supplied. |
| P2 | Backfill cannot recover the start day of rules already clamped | `UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);` | A rule that started on the 31st and has already drifted to the 29th gets anchor 29, so existing rent rules keep running on the wrong day. This may be unavoidable with the stored data, but it is not stated and the migration is not tested. |
| P2 | Rounding of converted negative amounts is asymmetric | `return Math.round((amountCents * rateMicros) / MICROS);` | Math.round rounds halves toward +infinity, so -2.5 cents becomes -2 while +2.5 becomes 3. Spend and outflow (negative entries) therefore round differently from inflow. Rounding the absolute value and restoring the sign would be consistent. |
| P2 | Cashflow classification changed for entries without a category | `if (entry.category === 'transfer') {
      row.transfersCents += Math.abs(amount);
    } else if (amount > 0) {` | The old SQL used `category <> 'transfer'`, which is NULL and so excluded from inflow and outflow when category is NULL. The new code counts such entries. If category is nullable this changes existing figures, and the task says to keep everything else as it is. |
| P2 | Opening balance is not covered by the mixed-currency check | `const currencies = mixedCurrencies(entries);
  ...
  const openingEntries = range.from ? (db.prepare(`${select} WHERE e.occurred_at < ?`)...` | Without --currency the check looks only at in-range entries, but the opening balance sums entries of every currency before the range unconverted. Reading the task literally, this is allowed, but it can still report a mixed-currency opening figure. |
| nit | Hard-coded migration version and no CLI-level test of the failure format | `version: 19,` | The version must follow the highest existing one; a collision would only show at runtime. The 'Report failed: ...' and exit 1 behaviour for the two new report failures is asserted only on the thrown message. |

Acceptance points:

- met: 1. Monthly rule keeps its start day and returns to it after a short month (01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (nextOccurrence now uses `first.setUTCDate(Math.min(anchorDay, lastDay));` with `anchorDay` read once via `const anchorDay = this.deps.repos.recurringRules.anchorDay(id);` and persisted in `anchor_day`. Test 'returns to the start day after a short month' asserts the exact six dates.)
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 02-29 keeps the 29th (Test 'keeps the 30th and the 29th of a rule that starts on them' asserts ['2024-01-30','2024-02-29','2024-03-30'] and ['2024-02-29','2024-03-29','2024-04-29']. The anchor is set on create by `dayOfMonth(recurringRule.nextRunOn)`.)
- met: 1. Changing a rule's next run date re-anchors it to the new date's day (`const anchorDay = input.nextRunOn !== undefined || input.cadence !== undefined ? dayOfMonth(next.nextRunOn) : this.anchorDay(id);` Test 'keeps the day of a changed next run date' PATCHes 2024-02-15 and expects nextRunOn '2024-05-15' after 3 runs. The `|| input.cadence !== undefined` part goes beyond the task (see findings).)
- met: 1. Daily and weekly rules do not change (The daily/weekly branch of nextOccurrence is untouched in the diff. The existing tests are unchanged.)
- met: 2. Every entry counting toward a budget is converted into the budget currency at the latest rate on or before the entry's own date, in either direction (`spentInCurrency` joins accounts for currency and calls `convert(Number(row.amount_cents), row.currency, row.occurred_at)`. `dayConverter` uses `resolveRate`, which tries both directions. Tests 'converts spend into the budget currency at the rate of each entry day' (23000) and 'uses the inverse of a stored rate' (21000).)
- met: 2. GET /budgets/:id/usage and the budgets report agree (Both call the same `spentInCurrency`: `return spentInCurrency(this.db, categoryName, window, currency);` in the repository and `const spentCents = spentInCurrency(db, b.category, window, b.currency);` in the report. The first test asserts 23000 from both.)
- met: 2. Missing rate gives 422 exchange_rate_missing with details {from,to,asOf} and message 'exchange rate <from>/<to> missing for <asOf>'; the report fails with the same message (`super('exchange_rate_missing', `exchange rate ${from}/${to} missing for ${asOf}`, { from, to, asOf });` The route test deepEquals code, message and details. The report test uses `assert.throws(() => budgetVsActual(...), /exchange rate USD\/EUR missing for 2024-06-10/)`. The 'Report failed: ...' prefix and exit 1 come from CLI code that is not in the diff, and no test covers it.)
- met: 2. Code added to the error catalogue and its document (`exchange_rate_missing: { status: 422, ... }` in src/shared/errors.ts and a new row in docs/ERROR_CODES.md.)
- met: 2. A budget whose entries are all in its own currency does not change (`if (from === to) { return amountCents; }` in dayConverter. The SQL filter is the same, only joined to accounts.)
- met: 3. Convert uses the inverse: rateMicros = round(1e12 / stored), rateAsOf = stored day (`rateMicros: Math.round((MICROS * MICROS) / inverse.rateMicros), rateAsOf: inverse.asOf`. Test expects rateMicros 1086957, rateAsOf '2024-06-01', convertedCents 10870.)
- met: 3. Most recent day wins across directions; the stored direction wins on the same day (`if (direct && (!inverse || direct.asOf >= inverse.asOf))`. Test 'prefers the most recent day in either direction and the stored direction on a tie' covers newer inverse, older direct and the tie.)
- met: 3. A pair with no rate on or before the date in either direction stays 404 (`if (!rate) { throw new NotFoundError(...) }` is kept. Tests: asOf 2024-05-31 returns 404, and the old EUR/USD missing assertion was changed to GBP/USD.)
- met: 4. With --currency every entry (including opening balance and transfers) is converted at the rate of its own day; a missing rate fails as in point 2 (`const amountOf = (entry) => convert(Number(entry.amount_cents), entry.currency, entry.occurred_at);` is used for `opening` and for every month entry, including the transfer branch. Tests assert the per-month rows, `closingCents: 10800` with `{ from: '2024-06' }`, and the throw `/exchange rate USD\/EUR missing for 2024-05-10/`.)
- met: 4. Without --currency: unchanged when all accounts with entries in range share a currency, else 'mixed currencies (EUR, USD): pass --currency ...' (`if (!currency && currencies.length > 1) { throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency ...`); }` with sorted currencies. Test regex `/^Error: mixed currencies \(EUR, USD\): pass --currency \.\.\./` and the empty-range case returns length 0.)
- met: 4. Document the flag in the usage text ('  --currency <code>   Accounts: only this currency. Cashflow: convert every entry into it (required when accounts differ)'. Test `assert.match(usage(), /--currency.*Cashflow/)`.)
- met: Update tests that asserted the old behaviour and add tests for the four figures (The EUR→USD 404 assertion in exchange-rates.test.ts was changed to GBP→USD. New tests were added in recurring-rules, budgets, exchange-rates and finance report tests.)

Questions a reviewer would ask:

- Is 19 the next free migration version, and what should happen to existing rules whose next_run_on was already clamped (e.g. the rent rule now at the 29th)?
- Is entries.category nullable? If so, is it intended that NULL-category entries now count as inflow or outflow in cashflow?
- Should changing only the cadence re-anchor the rule, or only a changed nextRunOn?
- Where is the 'Report failed:' prefix and exit code applied, and does it cover the new errors from budgets and cashflow?
- Are the cross-currency transfer legs expected to be converted separately at each leg's own rate, so that they may not offset exactly?
