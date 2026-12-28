# T5 hidden tests

## hidden/structure.test.ts

| Test | Prompt sentence |
| --- | --- |
| moves the text renderers to src/report/formats/text.ts | "Move the text renderers to `src/report/formats/text.ts` ... Each file exports one function per report kind (`renderMonthly`, `renderCategories`, `renderAccounts`)" |
| moves the json renderers to src/report/formats/json.ts | "the JSON renderers to `src/report/formats/json.ts`" + exports sentence |
| moves the csv renderers to src/report/formats/csv.ts | "the CSV renderers to `src/report/formats/csv.ts`" + exports sentence |
| moves the shared formatting helpers to src/report/format.ts | "Move the shared formatting helpers (`formatMoney`, `formatSignedMoney`, `formatPercent`, `formatMonth`, `truncate`, `renderTable`, `renderCsv`) to `src/report/format.ts`." |
| keeps src/report/report.ts under 150 lines | "It must be under 150 lines." |
| keeps renderReport, reportTitle and contentTypeFor in report.ts and re-exports the helpers | "`src/report/report.ts` keeps the report types, `renderReport`, `reportTitle` and `contentTypeFor`, and re-exports the helpers so that every existing import of `./report.js` keeps working." |

## hidden/behaviour.test.ts (regression guards)

| Test | Prompt sentence |
| --- | --- |
| [keeps] monthly report output identical in text, json and csv | "Every current output stays byte-for-byte identical." |
| [keeps] categories report output identical in text, json and csv | same |
| [keeps] accounts report output identical in text, json and csv | same |
| [keeps] reportTitle and contentTypeFor answers | "no behaviour changes, no renamed exports" |

Base run: the 6 structure tests fail, the 4 `[keeps]` tests pass (by design). Fixtures were captured from the base code on the seeded ledger.
