# Pre-registration: batch public-02 (the auditors and the tester on the low tier, on the public bed)

Written 28 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: the version 3 plan
(project document "Builder pipeline kit version 3 plan", REQ-2080, lane L3: "one 50-cell batch on the public hard
bed, arm E against arm E-low; keep rule: solved not below E, weak score not above E plus 0.1, cost at most 0.87 of
E"), kit `specs/low-tier-auditors.spec.md` (REQ-2080, kit D219, D221) and George's standing OK of 28 Dec 2026
09:27Z and "do it all" of 19:32Z. Benchmark decision ids continue after public-01 (D242).

## Why this batch

The peer survey (28 Dec) found that every peer that spends a cheap model spends it on the seats that read and judge,
and the third bed showed the kit's four auditors and the tester dispatched in a small share of runs with a strong-tier
prefix each time. Kit 2.3.0 ships `features.lowTierAuditors` (`experimental-off`): on, the five seats render with
`tier: low` and run the declared low model. This batch measures the key on the public bed of public-01.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D243 | Bed and sample: the public-01 bed (D234) and its frozen 30-task sample (D235, `batches/public-01.tasks.json`). Runner, grader and regrade as D237. | Same tasks make the two batches comparable and the sample needs no new draw. |
| D244 | Arms, both at kit tag `v2.3.0`: E (the default install, `unpack --tool claude-code --no-experimental`, profile `arms/public/<slug>/PIPELINE_PROFILE.md`) and E-low (`arms/public-low/<slug>/PIPELINE_PROFILE.md`, the same profile with `features.lowTierAuditors` `experimental-on` and `models.low` `claude-haiku-5-5`, copied before `unpack --tool claude-code --experimental`; the Harbor agent class `--ak arm=E-low`). The install log must show the `low tier (features.lowTierAuditors)` line naming the five seats and `seat models: in step` with `low=claude-haiku-5-5`, else the cell is an error. The 2.2.1 E cells of public-01 are not reused: the 2.3.0 default install differs from 2.2.1 in hook and skill text (1,109 diff lines on a dry install), so both arms run at 2.3.0. | A paired read needs the same kit version on both sides; the only difference between the arms is the key. |
| D245 | 30 tasks, one repeat each, two arms: 60 cells, Sonnet 5.5 for the strong and mid tiers, Haiku 5.5 for the low tier of E-low. Caps as public-01 arm E (`maxTurns` 150, `maxBudgetUsd` 12, timeout multiplier 1.8). Budget about 60 to 90 USD list from public-01's E cost; stop at 100 USD. | The plan names 50 cells; 60 keeps the 30-task pairing whole. |
| D246 | Planned tests, read by `harness/public/summarize.mjs` with `outcomeRule` `low-tier`: PT39 resolved, paired E-low minus E per task with a bootstrap interval; PT40 cost ratio E-low over E on the same tasks, keep at most 0.87; PT42 weak assertions per run from `full.patch` through `harness/lib/grader.mjs`, keep at most E plus 0.1 (read by hand from the two patches, recorded in `comparison.md`); PT41 not applicable (the bed's validity is public-01's PT41). Outcome rule: PT39 mean at or above 0 and PT40 met → kit EXPERIMENTS §27 gains the row and `lowTierAuditors` becomes `on` by default in the next release; otherwise the key stays `experimental-off` and the row says which rule missed. PT42 missed with the other two met → the row records it and the default change waits for a fix. | The plan's three rules, written before the run. |
| D247 | Order and dependency: public-02 runs after public-01's four jobs and before its regrade if the machine is free, else after; it does not depend on public-01's outcome, only on its dry run having proven the agent class. Publication as D241 under `results/public-02/`. | The arm E of this batch is also a second reading of the kit at 2.3.0 on the bed. |

## Arms

| Arm | Install | Cells | Prompt |
|---|---|---|---|
| E | kit v2.3.0 default install, `arms/public/<slug>/PIPELINE_PROFILE.md` | 30 | the task text as Harbor gives it |
| E-low | kit v2.3.0, `arms/public-low/<slug>/PIPELINE_PROFILE.md` (lowTierAuditors experimental-on, low = claude-haiku-5-5), `unpack --experimental` | 30 | the same text |

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT39 | Resolved | paired E-low minus E per task, bootstrap 95 percent interval over 30 tasks | mean at or above 0 → holds |
| PT40 | Cost | mean USD per cell; ratio E-low over E on the same tasks | at most 0.87 → met |
| PT42 | Weak assertions | per run, from `full.patch` through the kit grader | at most E plus 0.1 → met |

## What this batch cannot say

One repeat per task: the interval is wide, and a cost ratio between 0.87 and 1.0 reads as "missed" even when the
seats did run cheaper, because the auditors are dispatched in few runs. The batch also does not say whether the low
tier changes the findings the auditors write; that is a read of the hand-off packs, not a count.

## Status (28 Dec 2026)

Pre-registered. The E-low profiles are generated and validated at kit main (post-2.3.0 release commit `ea719e5`): the
install prints the low-tier line, `seat-models` reads `in step` with `low=claude-haiku-5-5`, `--tiers` shows the five
seats on `low`, prefix 8,986 bytes. The agent class accepts `--ak arm=E-low`. Nothing has run.

## Amendments

| When | Change | Reason |
|---|---|---|
| 29 Dec 2026, 15:01Z, before any cell | Billed lane: the claude.ai subscription, not the claude-gw credit lane George asked for on 29 Dec 07:33Z. | The driver's credit-lane check failed (the lane wrapper exported an empty `ANTHROPIC_API_KEY` beside the gateway token, and Harbor took the empty key as the credential); the driver fell back to the subscription as designed and the job started before the one-line fix could be applied. The lane changes who is billed, not a number in the reading: cost is the agent's reported list price on either lane. Recorded in `results/public-02/lane.txt`. |
| 29 Dec 2026, 18:36Z, after the batch | PT42 not read; see `results/public-02/RUN.md`. | The planned by-hand read needs the kit grader's Node beds; this bed's test runs need the task images. The outcome rule of D246 was decided by PT40 alone. |
