# deepswe-01: the kit against plain Claude Code on DeepSWE

Run 1 January 2027, 09:42Z to 12:13Z, on George's Linux machine. Harbor 0.32.0, Docker 29.10.2, Claude Code 2.1.358
in the task images, model `claude-sonnet-5-5`, subscription lane. Benchmark commit 45daab2, deep-swe commit
0b9fabbb, kit tag v2.5.0. Spend 32.18 USD at list price of the 150 USD approved, the dry cell included. The
pre-registration is `batches/deepswe-01.prereg.md` (D268 to D274); the read is D275 and D276 there.

## Outcome, in the pre-registered words

**No measured solve-rate benefit on this bed, cost within bound.**

| Id | Test | Statistic | Verdict |
|---|---|---|---|
| PT41 | bed validity: B resolved at seed 1, at most 10 of 15 | 5 of 15 | valid |
| PT39 | E minus B, resolved per task (paired, 15 tasks) | mean -0.067 [-0.267, 0.133] | no evidence (interval includes 0) |
| PT40 | E over B cost ratio on the same tasks (keep: at most 1.5) | 1.16 [1.11, 1.24] | met |
| PT43 | E-plain minus B, resolved per task (paired, 15 tasks; informative) | mean +0.133 [-0.133, 0.400] | no evidence (interval includes 0) |

This is the first public bed where plain Claude Code is not saturated: arm B resolved 5 of 15 tasks. The assurance
install resolved 4 of 15 and the plain install 7 of 15. With 15 tasks at one seed a difference under about three
tasks reads "no evidence" by construction (D273); the read says so, and says nothing more.

## Per arm

| Arm | Install | Resolved of 15 | Rate | Mean USD per cell | Total USD | Mean minutes per cell | Errors |
|---|---|---|---|---|---|---|---|
| B | ten-line CLAUDE.md per language | 5 | 0.33 | 0.62 | 9.27 | 4.6 | 0 |
| E | kit v2.5.0 `unpack --assurance`, profile per language | 4 | 0.27 | 0.72 | 10.79 | 4.5 | 0 |
| E-plain | kit v2.5.0 `unpack` (plain default), profile per language | 7 | 0.47 | 0.77 | 11.56 | 5.3 | 0 |

Every cell ended on its own (`end_turn`); no cell hit the turn cap (300), the budget cap (8 or 16 USD) or the time
cap (90 or 120 minutes). The cells inspected ran 19 to 38 turns and 0.37 to 2.68 USD. The bed allows three hours per
task; Claude Code used 3 to 22 minutes.

## Per task

Resolved is the bed's verdict. f2p is the count of the task's new behaviour tests that passed; p2p the count of the
existing tests that still pass.

| Task | B | E | E-plain |
|---|---|---|---|
| awilix-async-container-initialization | 0 (23/24, 162/162) | 0 (23/24, 162/162) | **1** |
| csstree-shorthand-expansion-compression | 0 (70/79) | 0 (74/79) | 0 (74/79) |
| effect-sse-httpapi-streaming | 0 (46/47) | 0 (45/47) | **1** |
| eicrud-keyset-pagination-cursor | 0 (0/14, 161/168) | 0 (0/14, 161/168) | 0 (0/14, 161/168) |
| fastapi-deprecation-response-headers | **1** | **1** | **1** |
| fastapi-implicit-head-options | 0 (38/43) | **1** | **1** |
| koota-pair-relation-tracking | **1** | 0 (33/38) | **1** |
| obsidian-linter-auto-table-of-contents | 0 (35/41) | 0 (37/41) | 0 (37/41) |
| obsidian-linter-link-format-conversion | 0 (58/60) | 0 (58/60) | 0 (57/60) |
| optique-conditional-option-dependencies | 0 (35/36) | 0 (34/36) | 0 (34/36) |
| pwntools-tube-multiplexing | **1** | **1** | **1** |
| quill-shared-toolbar-focus | **1** | **1** | **1** |
| sqlfmt-create-table-ddl-formatting | 0 (30/32, 1243/1273) | 0 (30/32, 1271/1273) | 0 (30/32, 1271/1273) |
| sqlite-utils-safe-import-checkpoints | 0 (58/60) | 0 (58/60) | 0 (58/60) |
| superjson-error-stack-serialization | **1** | 0 (79/80) | 0 (78/80) |

Where no p2p count is given it is complete. Cost per task is in `comparison.md`.

## What the cells say

- **The misses are near misses.** Of the 29 unresolved cells, 26 pass at least 85 percent of the new behaviour
  tests and every existing test. The agents end the task with the visible tests green and one to nine hidden
  behaviours missing. The bed's verifier is hidden, so neither the conventions file nor the kit's gates can catch
  what the agent did not think of; the kit's tester seat writes tests from the brief, and these briefs are long.
- **eicrud-keyset-pagination-cursor is a bed-side defect.** In all three arms the 14 new tests and 7 existing tests
  of the AppController suite fail with "Exceeded timeout of 30000 ms for a hook"; the stack shows a MikroORM insert
  into MongoDB in the suite's setup after the verifier logged "MongoDB is up". All three agents reported the feature
  done and the tests green in the sandbox. Sensitivity: without that task B is 5 of 14, E 4 of 14, E-plain 7 of 14;
  the paired tests do not move, because the task's difference is 0 in every pair. The verdict stands as the bed gave
  it (D272: no regrade).
- **The plain install's two extra solves are on awilix and effect-sse**, where B and E each passed all but one or
  two new tests. The assurance install lost koota (33 of 38) and superjson (79 of 80) that B solved and won
  fastapi-implicit-head-options that B missed. One seed cannot separate these from run noise.
- **Cost.** The assurance install cost 1.16 of plain Claude Code, the lowest ratio measured for it (third-01 1.5,
  fourth-01 1.4, eleventh-01's plain install 1.12). Per cell it is 0.62 against 0.72 USD; the kit's prefix and
  ledgers add about 0.10 USD at these short runs. The plain install cost 1.25 of B, carried by koota (1.87 USD) and
  sqlfmt (2.68 USD), where it read more of the repository.
- **Every arm committed.** The task asks for a branch and a commit; every cell made exactly one commit past the
  base. The "left uncommitted" column of `comparison.md` (13, 14 and 15 cells) counts the arm's own files, which the
  agents correctly left out of their commits: the arm's CLAUDE.md in B, the kit's files and ledgers in E and
  E-plain. One cell differs: E quill committed the kit's 199 installed files into its branch, and passed.

## Harness readings (PT42), and two fixes for the next batch

- `agent/model.patch` and `agent/full.patch` were empty in 44 of 45 cells: the capture diffed the index against
  HEAD, and the agents had committed their work. The verdict is unaffected, because the bed's own collect step
  diffs the base against HEAD (`artifacts/logs/artifacts/model.patch`, 12 to 76 KB per cell) and the verifier runs
  in a pristine container. The capture now diffs against the base commit when the bed records one (D276).
- In the optique repository `CLAUDE.md` is a link to `AGENTS.md`, and the B arm's write through the link replaced
  the repository's 556-line guidance with the arm's eleven lines (the one non-empty `full.patch`). All three arms
  missed optique by one or two tests, so the read does not move. The B arm now appends its lines under an existing
  file and never writes through a link (D276). The records of this batch are as run.
- Seats stopped and hand-backs from the kit transcripts are not read here; the transcripts (`sessions/`, `*.jsonl`)
  stay on the Linux machine under `deepswe-01-jobs/` per D274.

## What this batch cannot say

One seed per arm, 15 tasks, one model, one harness version. The interval of PT39 spans -4 to +2 tasks; the batch
can see a gain of three tasks or more and saw none. The arm files are generic per language, so the kit reading is a
floor for a kit with a project-filled profile and the B reading a floor for a developer's own conventions file. A
batch that can see a two-task difference needs about 45 tasks at two seeds, about 80 to 120 USD at the costs
measured here; 59 eligible tasks remain undrawn.

## Reproduction

`batches/deepswe-01.LAUNCH.md` has the commands. `harness/public/deepswe-draw.mjs --check` reproduces the draw;
`node harness/public/summarize.mjs results/deepswe-01 --json` reproduces `stats.json` and `comparison.md` from the job
folders in `results/deepswe-01/jobs/`.
