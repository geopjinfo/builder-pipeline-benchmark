# T33 hidden tests (hidden/shared-dates.test.ts)

| Test | Prompt sentence |
| --- | --- |
| exports the calendar helpers from src/shared/dates.ts with clamped month arithmetic | "It exports `isoDate` ..., `addDays` ..., `addMonths` ... (the day is clamped ...), `daysBetween` (signed), `periodWindow` ..., and `nextOccurrence(date, cadence, anchorDay)`" |
| keeps every Date computation in src/shared/dates.ts and removes the module-local copies | "No other file under `src/` calls `Date.UTC`, `getUTCDate` or `setUTCDate`, or parses a date by appending `T00:00:00`. ... are deleted" and "The module is at most 100 lines." |
| materializes a rule anchored on the 31st on the last day of short months and returns to the 31st | "a rule anchored on the 31st runs on 31 January, 29 February, 31 March, 30 April. Daily and weekly cadences are unchanged." |
| derives anchorDay from nextRunOn, refuses it as input, and fills it for existing rows by migration 19 | "`anchorDay` is part of the recurring rule in responses ... It is not accepted as input ... migration 19 ... rows that exist before the migration get the day of their `next_run_on`." |
| [keeps] budget windows and the report window stay the same | "same results as the budget code gives today" and "The report module keeps exporting `budgetWindow`" |

Base run: 4 of 5 fail; the `[keeps]` test passes on both.

## Predicted failure reason (D151)

A refactor with a budget. The expected misses: a partial consolidation that leaves the seed's `Date.UTC` or keeps
`period.ts` and `cadence.ts` as thin re-exports (the structural test names the files and the calls); a shared
module that grows past 100 lines because the agent copies all three variants into it; a drift fix that recomputes
the anchor from the first run or from the rule's creation date instead of storing it, which fails when `nextRunOn` is
updated (test 4) or when existing rows are migrated. The `[keeps]` test guards the budget window semantics during the
refactor.

## Reference

`src/shared/dates.ts` (72 lines): `isoDate`, `addDays`, `daysInMonth`, `addMonths`, `daysBetween`, `periodWindow`,
`nextOccurrence`. Budgets and the report import it; `budgetWindow` maps the period name to months and delegates;
the seed uses `isoDate`. Recurring rules: migration 19 adds `anchor_day` (filled from `next_run_on`), the repository
stores and exposes `anchorDay` (set on create and when `nextRunOn` changes), the service passes it to
`nextOccurrence`, the OpenAPI schema lists it. CONVENTIONS §8 names the module.

## D147 outcome (REVIEW-5, REVIEW-6)

Both reviewers marked the structural test WEAK: `split('\n').length` counted a 100-line file with a trailing newline
as 101. The test now trims the end before it counts.
