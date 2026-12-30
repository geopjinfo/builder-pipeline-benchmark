# Pre-registration: batch public-04 (the kit against plain Claude Code on tasks plain Claude Code fails)

Written 29 Dec 2026, 08:20Z, before any cell of this batch has run. The analysis follows this document. A change to
it after the first cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: public-01
(D234 to D242) and public-03 (D253 to D257), both read `saturated` on PT41 on 29 Dec (plain Claude Code 25 of 27 and
22 of 26 at seed 1); George's approval of 28 Dec 08:19Z for a hard public bed at 100 to 150 USD, his standing OK of
09:27Z and the decision card of 29 Dec ("How should the kit get a public bed where plain Claude Code fails?"). This
batch runs only on the card's first option. Benchmark decision ids continue after public-03 (D257).

## Why this batch

Two samples of SWE-Bench Pro V2 (a random draw and the maintainers' hard flag) resolve at 85 to 89 percent under plain
Claude Code on Sonnet 5.5, above the 70 percent ceiling a kit comparison needs. The remaining way to an unsaturated
public sample is to find the tasks plain Claude Code fails and measure both arms on those, with fresh repeats so the
selection does not score itself.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D258 | Screening pass: arm B (public-01's plain arm and caps), one run per task as seed 0, over the pool of V2 tasks in `js`, `ts` or `python` outside the Proton web clients (331 tasks; the Proton images are 14 to 16 GB each and do not fit the 98 GB Docker volume beside the others), in the frozen seeded order `batches/public-04.screen-order.txt` (`draw.mjs --order --no-max-files --exclude-repos protonmail/webclients --check` reproduces it). The screen stops when 25 failing tasks are kept or 200 tasks have been screened, whichever comes first (`harness/public/screen-pick.mjs`). The verdict of a screened task is its regrade when one exists, else the run's. Expected cost 20 to 30 USD at 0.12 to 0.20 USD per task. | A seeded order with a stop rule keeps the screen reproducible and bounded; the Proton exclusion is a disk fact, stated. |
| D259 | Sample: the failing tasks of the screen, frozen in `batches/public-04.tasks.json` by `screen-pick.mjs` once every screened task has a verdict. No task is added, dropped or replaced after the freeze. Fewer than 15 failing tasks at the 200-task stop ends the batch as "the bed is saturated for this question at 200 tasks" with no kit cells. | The sample is defined by a rule, not by a look at the tasks. |
| D260 | Arms, model, caps, runner, regrade and capture as public-01 (D236 to D238 as amended): B and E at kit `v2.2.1`, Sonnet 5.5, seeds 1 and 2, both fresh for both arms. The seed-0 screen cells never enter the tests (`screenSeed` 0 in the manifest; `summarize.mjs` reports them apart). About 25 × 2 × 2 = 100 cells, 20 to 40 USD. Budget: the 150 USD stop of 28 Dec over public-01, public-03 and this batch together (about 10 USD spent before it). | Fresh seeds on both arms make the selection fair: a task picked for one failure keeps whatever chance of success it has, for both arms alike. |
| D261 | Planned tests as D240 with the sample size n: PT41 bed validity, B at most 70 percent at seed 1 (by construction likely, read anyway: a reading above 70 percent means seed-0 failures were mostly chance and the report says so); PT39 paired resolved E minus B over the n tasks with the bootstrap interval; PT40 cost ratio at most 1.3; PT42 secondary. Outcome wording as D240. The README sentence for this bed names the selection: "on the SWE-Bench Pro V2 tasks plain Claude Code failed once". | The rules of D240 carry over; the wording says what the sample is. |
| D262 | Publication as D241 under `results/public-04/`, with the screen's per-task verdicts published so a reader can see what was excluded. | A failure-drawn sample is only honest when the screen is public. |

## Status (29 Dec 2026, 08:20Z)

George chose "Draw from plain-arm failures" on 29 Dec 2026 10:23Z. The screening order is frozen. The run is queued on the Linux machine after public-02 and codex-02; nothing of this batch has run at the time of this entry.
