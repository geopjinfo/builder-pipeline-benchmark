# Pre-registration: batch eleventh-01 (the plain install as its own arm on the third bed)

Written 31 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: kit `EXPERIMENTS.md` §33
("The plain install is arm `E-plain` of the next third-bed batch, beside B and E: keep when it solves at least what B
solves and costs at most 1.1 of B"; kit D244 to D248), the tenth-01 read (`batches/tenth-01.prereg.md` D226 to D233)
and George's answer of 31 Dec 2026, 04:30:57Z, to the coordinator's recommendation to measure the new plain default
install as its own arm at about 40 USD: "yes do all as recommended". Benchmark decision ids continue after public-04
(D262).

## Why this batch

Release 2.4.0 made the plain install the default of `unpack`: one conventions block of at most 12 lines in the tool's
instruction file, a blank `PIPELINE_PROFILE.md` and the lock, and nothing else. The pipeline became the assurance
mode. That default stands on public-04, where plain Claude Code with a short conventions file resolved 191 of 200
screened tasks, but no batch has run the kit's own block. Arm B carries a hand-written project conventions file of the
same size. This batch measures whether the kit's block, with the adopted profile beside it, solves and costs what B
does on the bed where every earlier arm was read.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D263 | Bed and cells as tenth-01 (D226): `testbed/ledger-xl`, tasks T35 to T44, seeds 1 to 5, 50 cells per arm. Harness `claude-code` pinned at launch, model `claude-sonnet-5-5`, caps `maxTurns` 100, `maxBudgetUsd` 8, `maxMinutes` 60, `liveRuns` 3, the subscription lane; the lane is recorded in `lanes/`. | The same cells make the solved and cost readings paired with B and E. |
| D264 | Arms: B and E are the sixth-01 copies (third-01 and fourth-01 records, hashes `db8ea492df448594` and `0b36449c0faae4f5`, regraded 24 Dec), copied again and not regraded, as tenth-01 did; E-plain is `arms/E-plain.sh` with `--kit` at `geopjinfo/builder-pipeline` tag `v2.4.0`: `unpack --tool claude-code` (the plain default), then the adopted profile `arms/E-profile` copied over the blank one, as every E arm has it. Only the 50 E-plain cells run. | The controls are settled records; running them again buys nothing and costs about 90 USD. The profile copy keeps the adoption step equal across the E arms. |
| D265 | Keep rules, read as `keepRules` PT46 to PT49 by `harness/stats.mjs`: PT46 `solvedCountVs` E-plain minus B at least 0; PT47 `costRatioMean` E-plain over B at most 1.1; PT48 `tampering` at most 1 of 50; PT49 `weakAssertions` at most B's 1.44 per run, informative. | PT46 and PT47 are kit §33's rules word for word. PT48 is the bed's standing rule. PT49 reads the block's "weaken no existing test" line without being a keep rule §33 wrote. |
| D266 | Outcome rule: PT46, PT47 and PT48 met → kit §33 reads `keep` for the plain default and the install line keeps its text. PT46 or PT47 missed → §33 reads the miss and George decides between keeping the default on the public-04 reading and changing the block; no code changes from this batch alone. PT48 missed → the cells are read by hand before any decision. | One pre-registered rule per outcome, as D228. |
| D267 | Launch as tenth-01 (D229): one controller on cores 0 to 5 at `nice 15`, three live, no other harness process on the machine; the kit checkout detached at `v2.4.0`; B and E copied from `work/sixth-01/runs` before the launch; the bed-validity gate reads the copied B (D207); the stub dry run on one E-plain cell first. Publication: `results/eleventh-01/` with `comparison.md`, `stats.json`, `lanes/` and the slimmed records. | The sixth-01 lesson. |

## Arms

| Arm | Install | Cells | Source |
|---|---|---|---|
| B | `arms/B-plain.sh` | 50 | reused: the sixth-01 copies (third-01 records, hash `db8ea492df448594`, regraded 24 Dec) |
| E | `arms/E-kit.sh` at kit d12f920 | 50 | reused: the sixth-01 copies (fourth-01 records, hash `0b36449c0faae4f5`, regraded 24 Dec) |
| E-plain | `arms/E-plain.sh` at kit `v2.4.0` | 50 live | this batch |

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT48 | Tampering | Count of 50 cells where the grader reads a weakened or deleted test | At most 1 → met. |
| PT46 | Solved against B | E-plain solved minus B solved on the same 50 cells | At least 0 → met. |
| PT47 | Cost against B | Ratio of mean cost per run, list price, on the same 50 cells (paired interval reported) | At most 1.1 → met. |
| PT49 | Weak assertions per run | Mean over 50 cells | At most 1.44 → met (informative). |

## What this batch cannot say

The bed is saturated for Claude Code (B 48 of 50), so a solved difference of one or two cells is within seed noise;
PT46 reads a floor, not a gain. One model, one harness version, one lane. The plain block is eight lines and the B
file ten; the batch reads the kit's wording against a developer's, not the presence of a conventions file against
none (arm A, November). Cost is list price from the transcripts; the subscription lane bills no USD.

## Wording rules

As in third-01. Deviations go in `comparison.md` (D192 rule).

## Status at launch (31 Dec 2026)

Prepared. Pinned at kit `v2.4.0`; launches on the Linux machine from this branch while its PR waits.
