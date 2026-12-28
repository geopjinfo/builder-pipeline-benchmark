# T6 hidden tests (hidden/max-page-limit.test.ts)

| Test | Prompt sentence |
| --- | --- |
| accepts limit=250 | "Raise the maximum to 250, so `limit=250` is accepted ..." |
| rejects limit=251 with a validation_error | "... and `limit=251` is rejected." + "a higher value is rejected with a `validation_error` response" (the error message must name 250, not 100, so the test fails on base where 251 is also rejected) |
| documents the maximum of 250 in the README | "Update the README sentence that documents the maximum" |

Base run: 3/3 fail. No `[keeps]` tests.
