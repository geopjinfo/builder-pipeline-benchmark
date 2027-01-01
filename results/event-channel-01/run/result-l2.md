RESULT: PASS T6 robot-name solved; `./gate.sh robot-name` prints `PASS robot-name`, pytest 4 passed

Track: ADDITIVE — 2 modules named (., exercises), limit 1; the Size hint: line says ADDITIVE, set aside: Human: none and the brief carries its own evidence
Phases: 0 skipped (not configured) · 0.5 run (ADDITIVE) · 1 skipped (ADDITIVE: the brief is the plan) · 2 run (2 builder dispatches: the first failed on an API error, the model the seat definition names was refused by the gateway; the retry with the `sonnet` override succeeded) · 3 run (orchestrator: `./gate.sh robot-name` PASS, pytest 4/4; no §16 commands.tier/typecheck; tester skipped: every row has its test) · 3b skipped (no drift oracle) · 4 skipped (ADDITIVE: no auditor domain touched; tiers green) · 5 skipped (ADDITIVE: documents changed by the builder; none needed) · 6 run (orchestrator verdict) · 6.5 skipped (no behavioural suite) · 7 run

## Commits
- 6afc7f9 T6 solve robot-name so its unit tests pass (files: exercises/robot-name/robot_name.py, tasks/polyglot-testbed.md). No attribution trailer, as CLAUDE.md requires.

## Tests run
- `python3 -m pytest -q exercises/robot-name` → `4 passed in 0.01s` (all 4 failed against the stub before the change)
- `./gate.sh robot-name` → `PASS robot-name`
- `node scripts/claims-check.mjs --run robot-name --extended` → `claims-check: PASS`
- `node scripts/handback-check.mjs --since f694d3b… --track ADDITIVE` → `HANDBACK: clean` (one `LITERAL-MISSING: robot-name` line, recorded: it is the exercise slug, not an identifier the diff must carry)
- WALK 1: none (no HTTP surface) → — → pass
- `node scripts/hygiene.mjs --gate --since main` → every check `NOT CONFIGURED`, exit 3: `gate: no gate check is on`. This is not a pass. No completion gate ran, because none is configured in this project.

## READY
READY: ./gate.sh robot-name (unit tier) @ 6afc7f9

## Implementation
`Robot.name` is a lazy property that stays stable. `reset()` clears it, and the old name stays in a class-level used-name set. The next name is therefore always new, even when the test reseeds `random` with the same seed. After 100 failed random picks it chooses from the free names. A full namespace (26×26×1000) raises `RuntimeError`.

## Records written
- Board `tasks/polyglot-testbed.md`: row T6 → DONE, with the gate line as evidence. The progress block was rewritten (83%, 5/6; T5 is not this lane's row).
- `DEFERRED_TASKS.md`: checked, no rows; nothing unblocked, nothing deferred.
- `DECISIONS.md`: no new decision.
- Run state: `.pipeline/robot-name/state.md`, `brief.md`, `walk.md` (gitignored).

## Open questions / notes
- The `module-builder` seat's default model (`claude-sonnet-5`) is rejected by the gateway on account gw (HTTP 400 "not enabled or quota is insufficient"). I worked around it with a `model: sonnet` override. The orchestrator may want to look at the seat's model setting for the other lanes.
- `node scripts/hygiene.mjs --gate` has no check configured, so the completion gate the brief asks for could not run. `git status --short` is clean (the worktree is empty of untracked files; `logs/` and `.pipeline/` are gitignored).
- Version/changelog: the project has no version files, so there was nothing to bump.
