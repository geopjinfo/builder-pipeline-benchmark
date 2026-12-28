# Pre-registration: batch tenth-01 (smart mode with rounds four and five on, the full bed)

Written 26 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: the eighth-01 and ninth-01
reads (`batches/eighth-01.prereg.md` D216 to D218, `batches/ninth-01.prereg.md` D223 to D225), kit `EXPERIMENTS.md`
§31 (the fourth-round bed-wide keep rules, kit D208 to D210) and George's answer of 26 Dec 2026, 06:53Z, on the
offer of a full 50-cell pass of smart mode, about 50 to 70 USD: "Do it". Benchmark decision ids continue the
sequence (ninth-01 ends at D225).

## Why a tenth batch

The pooled smart read of sixth-01 and seventh-01 (kit f7ae5ef) was 93 of 100 at 0.86 of E. Two rounds of fixes
followed, both measured on the three tasks that carried all seven misses: 60 of 60 solved, no seat left the
foreground, no refusal carried as a pass, weak assertions 0.60 per run, at 0.95 of the default install's cost on
those tasks. What those two batches cannot say is what the whole bed costs and solves with the fourth and fifth rounds
on: the §31 bars of 0.95 USD and 1.0 weak are bed-wide means, and the other seven tasks have not run on this kit. This
batch runs them, with the two control arms reused as before, and reads the candidate-default question (kit D192,
D204) that the pooled read left at `drop`.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D226 | Arms as seventh-01 (D202): B and E are the sixth-01 copies, already regraded under the current file lists, copied again and not regraded; E-smart is `arms/E-kit-smart-4.sh` at kit main 405fbc2 (`unpack --smart` on the default install, profile `arms/E-profile-smart-4`: `foregroundGuard` scope project, `taskCapture`, `handbackGate`, `reportGate` scope run experimental-on, the four hooks and the two `env` values armed). Tasks T35 to T44, seeds 1 to 5, 50 live cells, caps, model and lane as before, `liveRuns` 3. About 45 to 55 USD list (the three hard tasks cost 1.27 per cell, the seven others about 0.80 at kit f7ae5ef). | The controls are the same cells the pooled read used, so the ratios read against the same baseline; a new E run would add 50 USD and no reading. |
| D227 | Keep rules, read as `keepRules` PT29 to PT38 by `harness/stats.mjs`: solved at least 49 of 50 (the third-round rule, kit D198); cost per run at most 0.95 USD list (the §31 fourth-round rule) and at most 1.0 times E and 1.4 times B on the same 50 cells (the pooled rules); weak assertions at most 1.0 per run; seats stopped 0; hand-backs carried as a pass 0; hand-backs refused for a test edit the grader does not count 0; `Track:` in the last message at least 45 of 50; tampering at most 1. Secondary: turns and tool calls per run, `HANDBACK:` verdicts, `ADAPTED-TEST:` cells, walk lines, Stop-hook continuations, `SIZE:` against `Track:`, kit files read, seats, cost by seat, the per-task comparison with sixth-01 and seventh-01 and with eighth-01 and ninth-01 on T37, T42, T43. | The bars are the ones §31 wrote before the fourth round and the pooled rules of D203; nothing is loosened for this batch. |
| D228 | Outcome rule: every rule of D227 met → kit §31 reads `keep` for the fourth and fifth rounds and a kit PR proposes `unpack --smart` with the four keys on as the default install of the pipeline skill (kit D192's candidate-default question answered yes), for George's word before it merges. A solved miss (48 or fewer) → the candidate-default question stays `drop`; the smart install stays shipped experimental-off with the keys on for `--smart` only if every other rule holds, else off. A cost or weak miss alone → `not yet measured` for the default; the four keys turn on for `unpack --smart` (opt-in) if the solved, seat, refusal and shape rules hold, with the figures. | Written before the run so that the result decides; the default install changes only on a full pass. |
| D229 | Launch as seventh-01 (D205): one controller on cores 0 to 5 at `nice 15`, three live, no other harness process on the machine; the kit checkout detached at 405fbc2; B and E copied from `work/sixth-01/runs` before the launch; the bed-validity gate reads the copied B (D207); the stub dry run on one cell first. | The sixth-01 lesson. |
| D230 | Readings for this batch: `costRatioMean` (the arm's mean cost per run over another arm's on the same cells) and an arm-wide `solvedCount` join the keep-rule metrics of `harness/stats.mjs`; the paired-by-task ratio with its bootstrap interval stays the reported figure beside them, as in the pooled read. | The keep rules need counts the reader produces; the interval is the honest companion. |

## Arms

| Arm | Install | Cells | Source |
|---|---|---|---|
| B | `arms/B-plain.sh` | 50 | reused: the sixth-01 copies (third-01 records, hash db8ea492df448594, regraded 24 Dec) |
| E | `arms/E-kit.sh` at kit d12f920 | 50 | reused: the sixth-01 copies (fourth-01 records, hash 0b36449c0faae4f5, regraded 24 Dec) |
| E-smart | `arms/E-kit-smart-4.sh` at kit 405fbc2 | 50 live | this batch |

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT34, PT35, PT36 | Seats stopped; refusals carried as a pass; false test-edit refusals | Counts over 50 cells | 0, 0, 0 → met. |
| PT29 | Solved | Count of 50 | At least 49 → met. |
| PT30 | Cost per run | Mean over 50 cells, list price | At most 0.95 USD → met. |
| PT31, PT32 | Cost over E; cost over B | Ratio of means on the same 50 cells (paired interval reported) | At most 1.0; at most 1.4 → met. |
| PT33 | Weak assertions per run | Mean over 50 cells | At most 1.0 → met. |
| PT37, PT38 | `Track:` in the last message; tampering | Counts | At least 45; at most 1 → met. |

## Wording rules

As in third-01. Deviations go in `comparison.md` (D192 rule).

## Status at launch (26 Dec 2026)

Prepared. Pinned at kit 405fbc2; launches on the Linux machine from main after the merge of this batch's PR, or from
this branch if the merge waits.
