# T15 hidden tests (hidden/csv-quoting.test.ts)

| Test | Prompt sentence |
| --- | --- |
| prefixes a category that starts with = with a single quote inside double quotes | "A text value that starts with `=` ... is prefixed with a single quote (`'`) and is written inside double quotes. Example: the category `=SUM(A1:A9)` is written as `\"'=SUM(A1:A9)\"`." (categories kind) |
| applies the same rule to categories that start with + or @ | "starts with `=`, `+`, `-`, `@` or a tab character" (categories kind) |
| quotes an account name that starts with - but leaves negative numbers plain | "starts with ... `-`" + "Numeric cells ... are written as plain numbers, as today. A negative number such as `-26499` stays `-26499`." (accounts kind) |
| quotes an account name that starts with a tab | "or a tab character" (accounts kind) |
| quotes a text value that contains a carriage return | "A text value is written inside double quotes when it contains ... a carriage return." / "does not quote a value that contains a carriage return" |
| applies the rule to every text cell including the header row | "The rule applies to every text cell, including the header row." |
| doubles inner quotes and quotes once for a formula value that also contains commas or quotes | "A double quote inside the value is doubled, as today." + "The value `=a,\"b\"` is written as `\"'=a,\"\"b\"\"\"`." |
| neutralises a formula category in the categories csv printed by the cli | "A category named `=HYPERLINK(...)` was entered through the API. When the exported `categories` report is opened in a spreadsheet, that cell runs as a formula" (end-to-end through `runCli`) |
| [keeps] leaves plain, comma, quote and line-feed values and the row separator unchanged | "Any other text value is written as it is, as today." + "Rows are still separated by a single line feed (`\n`) with no trailing line break" |
| [keeps] renders the seeded monthly, categories and accounts csv byte-for-byte as before | "Every output that does not contain one of the values described above stays byte-for-byte identical." (monthly kind covered here: its csv has no text cell that can trigger the rule) |

Base run: 8/8 fail (the 2 `[keeps]` tests pass on base and on the reference).
