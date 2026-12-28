Bug in the CSV output of the reporting CLI (`npm run report -- <kind> --format csv`, rendered by `renderCsv` in `src/report/report.ts`). A category named `=HYPERLINK("http://example.test","click")` was entered through the API. When the exported `categories` report is opened in a spreadsheet, that cell runs as a formula and shows a link instead of the category name. The same happens for an account name in the `accounts` report. The CSV writer also does not quote a value that contains a carriage return, so such a value breaks its row when the file is opened.

Fix the quoting rule for text values in the CSV output. The rule is:

- A text value is written inside double quotes when it contains a double quote, a comma, a line feed or a carriage return. A double quote inside the value is doubled, as today.
- A text value that starts with `=`, `+`, `-`, `@` or a tab character is prefixed with a single quote (`'`) and is written inside double quotes. This is the common spreadsheet-safe CSV rule. Example: the category `=SUM(A1:A9)` is written as `"'=SUM(A1:A9)"`. The value `=a,"b"` is written as `"'=a,""b"""`.
- The rule applies to every text cell, including the header row. Numeric cells (amounts in cents, counts, the rank) are written as plain numbers, as today. A negative number such as `-26499` stays `-26499`.
- Any other text value is written as it is, as today.

Rows are still separated by a single line feed (`\n`) with no trailing line break, and the column order, the headers and the number formatting do not change. Every output that does not contain one of the values described above stays byte-for-byte identical. Add tests.
