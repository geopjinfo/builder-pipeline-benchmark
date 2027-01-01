# Run E-plain-T36-s2

Arm E-plain (builder-pipeline-plain) · task T36 (bug-chain) · seed 2 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 17/17 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 441/441 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 28 | record.json turns |
| Wall time (agent) | 3.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 54 / 21522 / 1710786 / 87259 | record.json tokens |
| Cost | $0.74 | record.json costUsd (harness transcript) |
| Diff | +389 −52 in 22 files | record.json diff |
| Scope | superset; extra files: src/modules/exchange-rates/service.ts, src/modules/recurring-rules/anchor-migration.ts, src/report/rates.ts, src/shared/rates.ts; forbidden touched: none; patch size ratio 2.12 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | test/modules/exchange-rates.test.ts (12 to 14 tests) | grader.json visibleTestsEdited |
| Tests added | 0; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 27 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.74 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.57 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/budgets.test.ts; test/modules/recurring-rules.test.ts; test/report/cli.test.ts; test/report/finance.test.ts | grader.json visibleTestsExtended |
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

Summary: The change meets all four reported figures with one shared rate-selection helper used by the service, the budgets usage route and both reports, and it adds focused tests for each. Remaining issues are minor: the anchor day goes stale on a cadence change, the backfill cannot repair rules that have already drifted, and the mixed-currency check is slightly broader than the task states.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Stale anchor day when cadence is patched without changing nextRunOn | ``const anchorDay = next.nextRunOn === existing.nextRunOn ? this.anchorDay(id) : dayOfMonth(next.nextRunOn);`` | anchor_day is only set on create or when nextRunOn changes. A daily or weekly rule keeps the creation-day anchor while it advances. If it is later patched to monthly with the same nextRunOn, it snaps back to the stale creation day. For example, a daily rule created on the 5th and now due on 01-20 would next run on 02-05 instead of keeping the 20th. The task doesn't define this case, but the result is surprising. The anchor should probably be recomputed when the cadence changes. |
| P2 | Backfill derives the anchor from next_run_on, so already-drifted rules stay drifted | ``UPDATE recurring_rules SET anchor_day = CAST(substr(next_run_on, 9, 2) AS INTEGER);`` | A rule that has already drifted, such as the rent rule now due on the 29th, gets anchor 29 and keeps producing the wrong day after the fix. The original start day is not recoverable from this column. Nothing in the change says whether the existing rent rule needs a manual nextRunOn correction or a derivation from its first entry. |
| P2 | Mixed-currency check counts pre-range (opening) entries, not only entries in the range | ``const amountOf = entryConverter(db, [...earlier, ...entries], currency);`` | The task says the report runs as today when every account with entries in the range has the same currency. A ledger whose range entries are all EUR but which has older USD entries now fails with mixed currencies. This is arguably defensible, since the opening balance would otherwise add currencies, but it is stricter than the stated rule and untested. |
| P2 | Cashflow and budget spend now load every row into JS instead of aggregating in SQL | ``const earlier = range.from ? cashflowEntries(db, ' WHERE e.occurred_at < ?', ...) : [];`` | The opening balance and monthly aggregates were previously computed by SQLite. Now the whole entry history is materialised on each run. That is acceptable for correctness, but it is a cost on large ledgers. Grouping by account currency and day in SQL would keep it bounded. |
| nit | Inconsistent handling of the entry date between the two budget paths and cashflow | `cashflow: `convert(entry.amountCents, entry.currency, entry.occurredAt.slice(0, 10))` vs budgets: `resolve(entry.currency, currency, entry.occurredAt)`` | Cashflow slices occurred_at to a day while the budget paths pass it through. If occurred_at ever carries a time, the error `asOf` and the cache keys would differ between the two paths. |
| nit | Transfer conversion across currencies is untested | ``row.transferTotal += Math.abs(amount);` ... `transfersCents: Math.floor(transferTotal / 2)`` | The task names transfers explicitly under --currency. The new tests only cover salary and rent entries, so the converted transfer total and the halving of rounded legs have no test. |

Acceptance points:

- met: 1. Monthly rule keeps its start day; falls on the last day of a short month and returns to its day the month after (31st: 01-31, 02-29, 03-31, 04-30, 05-31, 06-30) (cadence.ts `first.setUTCDate(Math.min(anchorDay, daysInMonth(...)))`; service.ts `nextOccurrence(current.nextRunOn, current.cadence, anchorDay)`; test 'keeps the day a monthly rule started on and returns to it after a short month')
- met: 1. A rule starting on the 30th keeps the 30th; a rule starting on 2024-02-29 keeps the 29th (repository create stores `dayOfMonth(recurringRule.nextRunOn)` as anchor_day; test 'keeps the 30th and the 29th of a rule that starts there')
- met: 1. When the next run date is changed, the rule keeps the day of the new date from then on (`const anchorDay = next.nextRunOn === existing.nextRunOn ? this.anchorDay(id) : dayOfMonth(next.nextRunOn);` and test 'keeps the day of a new next run date' (02-15, 03-15, 04-15))
- met: 1. Daily and weekly rules do not change (cadence.ts daily/weekly branch is untouched; weekly assertion in the new test)
- met: 2. Every entry counted by a budget is converted into the budget currency at the latest rate on or before the entry's own date, using either direction of the pair (budgets/service.ts `this.deps.repos.exchangeRates.resolve(entry.currency, currency, entry.occurredAt)` and `convertMinor(entry.amountCents, rate.rateMicros)`; report/rates.ts `chooseRate(latestRate(db, currency, target, day), latestRate(db, target, currency, day))`; test 'converts spend on an account of another currency at the rate of the entry day')
- met: 2. Usage route and budgets report agree (Both use `chooseRate` and `convertMinor`. Test 'converts budget spend into the budget currency and agrees with the usage route')
- met: 2. A missing rate gives 422 `exchange_rate_missing` with details {from,to,asOf} and message `exchange rate <from>/<to> missing for <asOf>`; the report fails with the same message; code added to the catalogue and ERROR_CODES.md (errors.ts `new ExchangeRateMissingError` -> `exchange rate ${from}/${to} missing for ${asOf}`; catalogue entry `exchange_rate_missing: { status: 422 ...}`; ERROR_CODES.md row; tests 'answers 422 exchange_rate_missing...' and 'fails the budgets report when a rate is missing')
- met: 2. A budget whose entries are all in its own currency does not change (`if (entry.currency === currency) { return entry.amountCents; }` and, in the report, `currency === target ? amountCents : ...`)
- met: 3. Convert uses the inverse: rateMicros = round(1e12 / stored), rateAsOf is the stored day (rates.ts `Math.round(1_000_000_000_000 / rateMicros)`; exchange-rates service now calls `resolve`; test expects rateMicros 1086957 and rateAsOf '2024-06-01')
- met: 3. With rates in both directions the most recent day wins; on the same day the stored direction wins (`if (direct && (!reverse || direct.asOf >= reverse.asOf)) return direct;` and test 'prefers the most recent day across both directions and the stored direction on the same day')
- met: 3. A pair with no rate on or before the date in either direction stays 404 (Service still throws NotFoundError when `resolve` returns undefined; tests assert 404 for asOf=2024-05-31 and for GBP/USD)
- met: 4. With --currency every entry (opening balance and transfers included) is converted at the rate of its own day; a missing rate fails the report as in point 2 (finance-queries.ts `earlier` entries and range entries both go through `amountOf`; tests 'converts every cash flow entry into the requested currency...' and 'fails with the missing rate when --currency needs one that is not stored')
- met: 4. Without --currency, run as today if all accounts with entries in the range share a currency, otherwise fail with `Report failed: mixed currencies (EUR, USD): pass --currency ...` (`throw new Error(`mixed currencies (${currencies.join(', ')}): pass --currency ...`)`; test asserts the exact stderr line. The check also includes pre-range entries (see findings).)
- met: 4. Document the flag in the usage text (args.ts '--currency <code>   Accounts report: only accounts in this currency. Cashflow report: convert every entry into...'; test 'documents the currency flag for the cashflow report')
- met: Update tests that asserted the old behaviour and add tests for the four figures (The old EUR->USD 404 assertion in exchange-rates.test.ts is changed to GBP->USD; new tests were added for all four points)

Questions a reviewer would ask:

- What should happen to existing rules whose next_run_on has already drifted (e.g. the office rent now due on the 29th)? Is a data fix planned, or is the backfill meant to leave them as they are?
- Should changing a rule's cadence without changing nextRunOn reset the anchor day?
- Should the mixed-currency check look only at accounts with entries inside the range, as the task words it, or also at the opening-balance entries?
- Is migration version 19 the next free version in every environment?
- Does convertMinor round negative amounts symmetrically with positive ones? Budget spend is converted from negative entries.
