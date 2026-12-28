# T12 hidden tests (hidden/backoff-cap.test.ts)

| Test | Prompt sentence |
| --- | --- |
| never returns more than maxMs when jitter pushes the capped delay up | "With `baseMs: 100, factor: 2, maxMs: 1000, jitter: 0.5` and `random()` returning 1, attempt 5 returns 1500. It must return 1000." |
| stays at maxMs for every random value above one half once the cap is reached | "When the capped delay has reached `maxMs` and `random()` is above one half ... the returned delay is above `maxMs`." + "the delay never exceeds `maxMs`" |
| caps every attempt past the cap with full jitter | "the delay never exceeds `maxMs` ... This holds for every attempt number" |
| caps the delay with the default options when jitter is enabled | "and for the default options with jitter enabled" |
| caps the delay for very large attempt numbers | "including very large ones" |
| keeps every jittered delay an integer between 0 and maxMs | "the delay never exceeds `maxMs`, never goes below 0 and is an integer" |
| spreads the delay symmetrically around the capped value but lets the cap win | "Jitter still spreads the delay symmetrically around the capped value, but the cap wins: ... attempt 4 returns 400 ..., 800 ... and 1000 ..." |
| [keeps] spreads the delay symmetrically around the capped value below the cap | "Delays below the cap do not change." |
| [keeps] leaves the fixed-seed schedule for explicit options unchanged | "The values `backoffSchedule` returns for the default options stay as they are." |
| schedules a retry no later than maxMs after the failure when jitter is on | "The job queue uses this delay to schedule retries, so a retried job can be scheduled later than `maxMs` after it failed." |

[keeps] tests: 2 (pass on base and on the reference). Base run: 8/8 fail.
