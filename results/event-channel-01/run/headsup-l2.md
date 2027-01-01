# HEADS-UP — eb-01/l2 stopped at dry-merge

- Lane branch: `orch/eb-01-l2` — intact, nothing deleted, reset or force-pushed.
- Conflicting files: `tasks/polyglot-testbed.md`
- Hot files among them: none
- Detail: git merge-tree main orch/eb-01-l2 reports conflicts

Next (orchestrator): the lane worker merges the target into its branch in its own worktree and resolves the
conflict keeping BOTH sides' planned work, re-runs the gates, then `orch enqueue` again. Tell the human.
