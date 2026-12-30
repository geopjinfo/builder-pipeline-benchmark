# Pre-registration: batch codex-02 (the kit on Codex against bare Codex, after the Codex fixes of 2.3.0)

Written 28 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: the version 3 plan (project
document "Builder pipeline kit version 3 plan", REQ-2074, lane L2: "kit on Codex against bare Codex, 50 cells each;
keep rule: solved not below bare, turns at most 1.3 times, tokens at most 1.5 times"), kit `specs/codex-target.spec.md`
(REQ-2074, REQ-2077, kit D214), George's word of 28 Dec 08:56Z that the kit stays generic and keeps Codex, and his
standing OK of 09:27Z. Benchmark decision ids continue after public-02 (D247).

## Why this batch

The November Codex batch (third-codex, D162) read the kit on Codex at 19 of 50 against 24 of 50 for bare Codex, with
2.0 times the turns and 4.3 times the tokens, and the kit called Codex a legacy target on that reading. George kept
the target on 28 Dec ("our goal is generic, not tied to claude only"); kit 2.3.0 withdrew the legacy label, put the
foreground and hand-back rules into the Codex pointer block in words, proved the router, the playbooks, `size-task`
and `handback-check` byte- and exit-code-equal on a Codex install, and counts the Codex seats in `prefix-check`. This
batch measures the kit on Codex again, against bare Codex, on the same bed and cells as November.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D248 | Bed and cells as third-codex: `testbed/ledger-xl`, tasks T35 to T44, seeds 1 to 5, 50 cells per arm, 100 cells. Harness `codex` (the controller's `codex exec --json` launcher, D162), the codex lane's configured model recorded at launch (`model` is `PIN_AT_LAUNCH`; the drift gate of REQ-1914 pins `codex --version` and the served model). | The same cells make the November reading the before row; the controller already runs Codex. |
| D249 | Arms: A (`arms/A-bare.sh`, bare Codex, no instruction file) and E (`arms/E-kit-codex.sh` with `--kit` at `geopjinfo/builder-pipeline` tag `v2.3.0`: `unpack --tool codex --no-experimental`, profile `arms/E-profile`). Both arms run live; the November A cells are not reused, because the Codex CLI and its served model have moved since 24 Nov. | A paired read needs both arms on the same harness version. |
| D250 | Keep rules from the plan, read by `harness/stats.mjs` from `keepRules`: PT43 `solvedCountVs` E minus A at least 0; PT44 `turnsRatioMean` E over A at most 1.3; PT45 `tokensRatioMean` E over A at most 1.5 (tokens = input + output + cache read + cache write from the Codex usage events). PT46 secondary: `Track:` present, hand-backs, tool calls, the kit files read, the `prefix-check --tool codex` figures recorded once per arm. Outcome rule: all three met → kit EXPERIMENTS §28 gains the row and `codex` keeps its native standing with the figures; PT43 missed → the row says the kit on Codex solves fewer tasks and the next Codex work is a fix round, not a default change; PT44 or PT45 missed with PT43 met → the row records the overhead and names the cost items. No rule removes the target: that decision is George's (28 Dec 08:56Z). | Written before the run; the plan's three rules in the stats reader's own metrics. |
| D251 | Caps as third-codex: `maxTurns` 100, `maxMinutes` 60 (kit 120); `maxBudgetUsd` is nominal on the ChatGPT Pro lane, which bills no USD (`costUsd` stays null; DL-4). `liveRuns` 2 on the Linux machine (OOM at three cells on 26 Dec). Judge as third-01 (`harness/judge-prompt.md`, the lane's model), off with `--no-judge` for the dry cell. Bed validity: A at most 80 percent solved; A was 48 percent in November, and the batch continues when saturated because the question is the kit's overhead on Codex, not the bed. | Same caps make the before row comparable. |
| D252 | Order: after public-01 and public-02 on the Linux machine, because the Codex lane is on that machine too and three concurrent cells OOM it. Publication as the kit's beds: `results/codex-02/` with `comparison.md`, mirrored to the public copy. | One machine, one queue. |

## Arms

| Arm | Install | Cells | Prompt |
|---|---|---|---|
| A | `arms/A-bare.sh` (bare Codex) | 50 | the task brief, as third-01 |
| E | `arms/E-kit-codex.sh`, kit tag v2.3.0, `--tool codex` | 50 | the brief, with the Codex entry file `arms/E-kit-codex.entry.md` |

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT43 | Solved | E solved count minus A solved count over 50 cells | at least 0 → met |
| PT44 | Turns | mean turns per run, E over A | at most 1.3 → met |
| PT45 | Tokens | mean tokens per run, E over A | at most 1.5 → met |
| PT46 | Secondary | `Track:` present, hand-backs, tool calls, kit files read, prefix figures | reported, no rule |

## What this batch cannot say

No USD: the lane bills none and the kit ships no OpenAI rates. The bed is the kit's own third bed, saturated for
Claude Code (plain 48 of 50) but not for Codex (24 of 50 in November), so the solved reading is informative here. One
model, one harness version.

## Status (28 Dec 2026)

Pre-registered. Nothing has run. The controller path is the one third-codex used; the only changes are the kit pin
(v2.3.0) and the three stats metrics of D250.
