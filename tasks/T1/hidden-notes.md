# T1 hidden tests (hidden/default-limit.test.ts)

| Test | Prompt sentence |
| --- | --- |
| defaults the accounts report to 20 rows | "The `accounts` report ... defaults to 10 rows. Change the default to 20 rows." |
| documents the default of 20 in the usage text | "...and the usage text that documents it." |
| keeps the visible cli test file and updates it to the new default | "Update the one existing test that asserts the default" (checks `test/report/cli.test.ts` still exists and now asserts a limit of 20) |

Base run: 3/3 fail. Note: no visible test currently asserts the default of 10 (the visible test passes `--limit 3`), so the third test checks that the visible file exists and gained an assertion mentioning `limit` and `20` on one line.
