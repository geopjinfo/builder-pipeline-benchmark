# T7 hidden tests (hidden/default-backoff.test.ts)

| Test | Prompt sentence |
| --- | --- |
| defaults the backoff base to 500 ms | "Change the default base delay to 500 ms" (and `factor`/`jitter` left as they are: "Nothing else should change.") |
| builds the default schedule as 500, 1000 and 2000 ms | "the delays before attempts 2, 3 and 4 are 500, 1000 and 2000 ms" |
| waits 500 ms before the first retry with the default options | "with the default options the first retry waits 500 ms" + "Add an assertion for the new default to the existing backoff test in `test/jobs/backoff.test.ts`" (checks the visible file still exists and now mentions 500) |

Base run: 3/3 fail. Note: no visible test asserts the default schedule on the base (the visible backoff test uses `baseMs: 100`), and neither README.md nor any doc comment in `src/jobs` states the 1000 ms default, so the prompt names no documentation to update.
