`src/report/report.ts` has grown to about 440 lines: types, formatting helpers, nine `kind:format` renderers and three switches. Split it without changing behaviour:

- Move the text renderers to `src/report/formats/text.ts`, the JSON renderers to `src/report/formats/json.ts` and the CSV renderers to `src/report/formats/csv.ts`. Each file exports one function per report kind (`renderMonthly`, `renderCategories`, `renderAccounts`) for its format.
- Move the shared formatting helpers (`formatMoney`, `formatSignedMoney`, `formatPercent`, `formatMonth`, `truncate`, `renderTable`, `renderCsv`) to `src/report/format.ts`.
- `src/report/report.ts` keeps the report types, `renderReport`, `reportTitle` and `contentTypeFor`, and re-exports the helpers so that every existing import of `./report.js` keeps working. It must be under 150 lines.
- Every current output stays byte-for-byte identical. The existing tests must pass unchanged. The CLI behaviour is unchanged.
- No new dependencies, no behaviour changes, no renamed exports.
