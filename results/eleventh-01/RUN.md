# eleventh-01: the plain install as arm E-plain on the third bed

Pre-registration: `batches/eleventh-01.prereg.md` (D263 to D267). Manifest hash 1ee39306c0a9dca0.

## Setup

- Arm E-plain: `arms/E-plain.sh` with the kit at tag v2.4.0: `unpack --tool claude-code` (the plain default), then
  the adopted profile `arms/E-profile`. B and E: the sixth-01 copies (third-01 and fourth-01 records, regraded 24 Dec).
- Harness Claude Code 2.1.356, model `claude-sonnet-5-5`, caps as tenth-01, three live cells, the subscription lane,
  the Linux machine, cores 0 to 5 at nice 15.

## Log

| Time (UTC) | Event |
|---|---|
| 04:39 | Stub dry run of E-plain-T35-s1: solved, 6 of 6 hidden tests, 0 USD |
| 04:40 | Launch; bed-validity gate on the copied B: 0.96 solved rate, between |
| 05:19 | First miss, E-plain-T37-s2 |
| 06:48 | Judge of E-plain-T40-s5 returned an unreadable result; the grade stands |
| 07:00 | 50 of 50 cells graded and judged; 0 controller errors, 0 usage-window pauses |

## Readings

| Arm | Solved | Cost per run (USD, list) | Turns | Weak assertions per run |
|---|---|---|---|---|
| B | 48 of 50 | 0.75 | 27.0 | 1.44 |
| E | 50 of 50 | 1.05 | 23.4 | 1.74 |
| E-plain | 47 of 50 | 0.84 | 27.0 | 2.06 |

E-plain spend at list price: 41.8 USD over 50 cells, billed to the subscription lane. The read against the bars is in
`comparison.md`.

## Files

`comparison.md`, `stats.json`, `stats.txt`, `baseline.json`, `bed-validity.json`, `gaps.md`, `manifest.json`,
`lanes/`, and `runs/` with each cell's record, grade, judge, diff and transcript.
