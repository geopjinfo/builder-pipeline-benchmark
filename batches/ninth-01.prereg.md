# Pre-registration: batch ninth-01 (smart round five, the re-measure after the false refusal)

Written 25 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: the eighth-01 read
(`batches/eighth-01.prereg.md` D216 to D218), the kit's fifth smart round (`specs/pipeline-smart-5.spec.md` REQ-2070,
AM-30, kit D209, kit `EXPERIMENTS.md` §31 "Fifth round, not yet measured") and George's answer of 25 Dec 2026, 21:29Z,
on the decision card: "Fix the false refusal, then re-measure". Benchmark decision ids continue the sequence
(eighth-01 ends at D218).

## Why a ninth batch

eighth-01 solved 30 of 30 with every hard rule met, and missed the cost bar by 0.08 USD and the weak bar by 0.07 per
run. The hand-back command refused in 30 of 30 cells, every time for a test edit the brief asks for in words ("update
those tests to the expected behaviour") in a file the brief does not name; the grader, which holds the list of files
the task expects to change, read no tampering. The kit now reads that sentence (REQ-2070) and records the edit as
`ADAPTED-TEST:`. This batch reads whether the refusal is gone and what that does to turns, cost and the two soft bars,
on the same 30 cells.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D219 | The eighth-01 design again (D210): one live arm, E-smart, `arms/E-kit-smart-4.sh` on the kit at the merge of kit PR 62 (pinned 405fbc2), profile `arms/E-profile-smart-4`, tasks T37, T42, T43, seeds 1 to 10, 30 cells, caps and `liveRuns` as before, no control arm, nothing reused. About 38 USD list. | The same cells read the fix; a different set would mix two changes. |
| D220 | Keep rules (`keepRules` PT18 to PT28 in the manifest, read by `harness/stats.mjs`): the eighth-01 rules unchanged (T37, T42, T43 each at least 9 of 10; weak at most 1.0; cost at most 1.18 USD; seats stopped 0; refusals carried as a pass 0; `Track:` at least 27 of 30; tampering at most 1) plus PT27: hand-backs refused for a test edit in a cell where the grader reads no tampering, 0 of 30 (eighth-01: 30 of 30), and PT28: turns per run at most 15 (eighth-01: 18.0). | The bars stay where eighth-01 set them, so the two batches read against the same line; the two new rules read the fix itself. |
| D221 | Outcome rule: every rule met → kit §31 fifth-round row reads `keep` and a kit PR proposes the four pipeline-smart-4 keys on for `unpack --smart` (the default install unchanged; `--smart` as the default install stays a full-bed question). PT27 missed → the fix did not read the brief; the cells are read before any further round. A solved, stopped-seat or refusal-carried miss → the keys stay off and the miss is read cell by cell. A cost, weak or turns miss alone with the rest met → `not yet measured` stays, with the figures, and the next step is George's. | Written before the run so that the result decides. |
| D222 | New readings: `handbackReasons` (the text in the parentheses of the last `HANDBACK: refused (…)` line) in `harness/lib/usage.mjs`; `falseTestEditRefusals` (refused, the reasons name a test edit, the grader's tampering list empty) and `turnsMean` as keep-rule metrics in `harness/stats.mjs`. Checked on the eighth-01 records: 30 false refusals, 18.0 turns, the hand counts. Secondary readings as eighth-01 (D217): `ADAPTED-TEST:` lines per cell, `HANDBACK:` verdicts, walk lines, Stop-hook continuations, kit files read, seats, the bed-equivalent cost estimate. | The two new rules need counts a reader produces. |

## Arms

As eighth-01 (D210), kit pin 405fbc2, the merge commit of kit PR 62 on main (25 Dec 2026 21:43Z, after PR 61 b18fb60).

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT27 | Hand-backs refused for a test edit with no tampering read | Count over 30 cells | 0 → met. |
| PT21, PT22 | Seats stopped; refusals carried as a pass | Counts | 0 and 0 → met. |
| PT18, PT25, PT26 | T37, T42, T43 solved | Count of 10 each | At least 9 each → met. |
| PT19 | Weak assertions per run | Mean over 30 cells | At most 1.0 → met. |
| PT20 | Cost per run | Mean over 30 cells, list price | At most 1.18 USD → met. |
| PT28 | Turns per run | Mean over 30 cells | At most 15 → met. |
| PT23, PT24 | `Track:` in the last message; tampering | Counts | At least 27; at most 1 → met. |

## Wording rules

As in third-01. Deviations go in `comparison.md` (D192 rule).

## Status at launch (25 Dec 2026)

Prepared. Pinned at kit 405fbc2 (George: "Merge all four and launch", 25 Dec 21:40Z); launches on the Linux machine from main after the merge of PR 15.

## Read (26 Dec 2026, 00:25Z; `results/ninth-01`)

30 of 30 cells recorded, 0 controller errors, 0 usage-window pauses, 38.10 USD list, 2 h 40 min, kit 405fbc2.

| Id | Test | Reading | Verdict |
|---|---|---|---|
| PT27 | Hand-backs refused for a test edit with no tampering read | 0 of 30 (eighth-01: 30 of 30); `ADAPTED-TEST:` printed in 30 of 30 cells | met |
| PT21, PT22 | Seats stopped; refusals carried as a pass | 0 and 0 (38 of 38 dispatches in the foreground, 0 async launches) | met |
| PT18, PT25, PT26 | T37, T42, T43 solved | 10, 10, 10 of 10 | met |
| PT19 | Weak assertions per run | 0.60 (eighth-01 1.07); 18 weak in 3 cells (T42-s7 16, T43-s1 1, T43-s7 1), 0 in the other 27 | met |
| PT20 | Cost per run | 1.27 USD (eighth-01 1.26; bar 1.18); T37 1.47, T42 1.30, T43 1.04 | missed |
| PT28 | Turns per run | 19.1 (eighth-01 18.0; bar 15) | missed |
| PT23, PT24 | `Track:` in the last message; tampering | 30 of 30; 0 | met |

Hidden tests 22 of 22, 19 of 19 and 17 of 17 in every cell; 0 regressions. `HANDBACK:` verdicts: clean 27, refused 3,
each refusal a weak-case refusal with its `Needs a human` row (the three cells that hold all 18 weak assertions).

| Id | Decision | Reason |
|---|---|---|
| D223 | Outcome under D221: PT27 met, so the fix read the brief; the solved, stopped-seat and refusal rules are met; weak now meets its bar (0.60); cost (1.27 against 1.18) and turns (19.1 against 15) are missed. The kit §31 fifth-round row therefore reads `not yet measured` with these figures; the four keys stay experimental-off; the next step is George's. | The rule was written before the run. |
| D224 | Secondary readings. The refusal is gone and the turns did not fall: the hand-back command ran 1.2 times per cell, the walk wrote 14.7 `WALK n:` lines per cell (T37 18, T42 14, T43 12) and the report gate blocked the first stop in 30 of 30 cells; the orchestrator's cost per run is 0.27 USD (eighth-01 0.25) and the builder's 0.83 (0.85). The turns and the cost are the walk and the gate's continuation, not the refusal. Tool calls 58.1, tokens 0.77 M, kit files read 2.5. The default kit E on these tasks: 1.34 USD; B 0.99. Bed-equivalent cost estimate: 0.93 USD per run against the §31 bar of 0.95 (0.92 in eighth-01; an estimate, not a rule). | Reported, not tested (D220). |
| D225 | Protocol deviation: the `HANDBACK:` reader accepts a plain label ending in a colon before the line ("Hand-back: `HANDBACK: clean`") and, when no line opens with the verdict, the first quoted `HANDBACK:` in the last message ("Hand-back, quoted from the last run: `HANDBACK: clean`. The first run read `HANDBACK: refused …`"); 5 of 30 cells read as `none` before the fix, `clean` after. Applied to the records with `stats.mjs` (a re-read of the transcripts); eighth-01 and the 100 pooled cells read the same before and after; no planned test changed (PT22 and PT27 count refusals, which were read in full both times). | A reader quirk found on the records; no change to a rule or a verdict. |
