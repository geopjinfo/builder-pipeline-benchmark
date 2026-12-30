# Pre-registration: batch public-03 (the kit against plain Claude Code on the HARD-51 subset)

Written 28 Dec 2026, 21:10Z, before any cell of this batch has run and while public-01 runs. The analysis follows
this document. A change to it after the first cell has run is a protocol deviation and is reported as one in
`comparison.md`. Source: public-01's pre-registration (D234 to D242, bed validity PT41) and its first group's reading
on 28 Dec 20:55Z (plain Claude Code resolved 15 of the first 15 tasks of seed 1, about 0.11 USD per cell); George's
approval of 08:19Z ("2 - yes", a hard public bed where plain Claude Code solves under 70 percent) and his standing OK
of 09:27Z. Benchmark decision ids continue after codex-02 (D252).

## Why this batch

public-01's sample was drawn from the whole V2 set with a filter on patch size (at most 12 files). The first 15 tasks
of its plain arm all resolved in minutes, so PT41 is heading for "saturated": the bed answers the kit question only
when plain Claude Code fails on a good share of the tasks. SWE-Bench Pro publishes its own hard subset, HARD-51 (the
51 tasks its maintainers flag `hard`, `v2/hard51_ids.txt`). 31 of the 51 are in the three languages the arms cover.
This batch runs the same two arms on those 31 tasks, with no size filter, so the sample is the dataset's own choice
and not ours.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D253 | Trigger: this batch runs only if public-01's PT41 reads `saturated` (plain Claude Code over 21 of 30 at seed 1). If public-01 reads `valid`, this batch does not run and this file is marked so. When it runs, public-01 is reported as saturated with its cells done (D240 says so first) and the kit reading moves here. | A second sample is drawn only when the first cannot answer the question. |
| D254 | Sample: the HARD-51 subset filtered to repository language `js`, `ts` or `python`, no patch-size filter, every eligible task, in id order: 31 tasks (ansible 8, openlibrary 8, Proton web clients 5, element-web 4, qutebrowser 4, NodeBB 1, tutanota 1), frozen in `batches/public-03.tasks.json` (`draw.mjs --ids v2/hard51_ids.txt --count 0 --no-max-files --check` reproduces it). Five of the 31 are also in public-01's sample; their public-01 cells are not reused. | The maintainers' hard flag is the only outside definition of "hard" on this bed. |
| D255 | Arms, runner, model, caps, prompt, regrade and capture as public-01 (D236 to D238, as amended): B and E at kit `v2.2.1`, Harbor on Docker, Sonnet 5.5, two repeats, 31 × 2 × 2 = 124 cells. Budget: at public-01's observed 0.11 USD per cell about 15 USD, allowance up to the remainder of the 150 USD stop after public-01's spend. The `maxBudgetUsd` caps stay 6 and 12 because hard tasks run longer. | Same arms keep the two batches comparable; only the sample changes. |
| D256 | Planned tests as D240 with the counts rescaled: PT41 bed validity, B at most 70 percent at seed 1 (21 of 31); PT39 paired resolved E minus B over 31 tasks with the bootstrap interval; PT40 cost ratio at most 1.3; PT42 secondary. Outcome wording as D240. If PT41 reads saturated here too, the README states that plain Claude Code on Sonnet 5.5 resolves the HARD-51 three-language tasks above 70 percent and the kit question has no public bed at this level today; the next candidate is the Go tasks (a profile the kit has not got) or Terminal-Bench. | The rule and the wording are fixed before the cells. |
| D257 | Publication: `results/public-03/` beside `results/public-01/` with one `REPRODUCE.md`, mirrored to the public copy (D241). | One public record for both samples. |

## Status (28 Dec 2026, 21:10Z)

Pre-registered, conditional on public-01's PT41. The sample is frozen. Nothing has run.
