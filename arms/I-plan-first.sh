#!/usr/bin/env bash
# Arm I: plan first, no kit. Same plain conventions file as arm B, plus an entry text that makes the agent
# write a complete plan as its first message and only then implement it.
#
# Why an instruction and not plan mode: the harness runs one `claude -p` call per task with a fixed permission
# mode; Claude Code's plan mode (`--permission-mode plan`) blocks edits for the whole call and there is no way to
# switch modes mid-run from outside, so the arm emulates plan mode with the plan-first instruction in
# I-plan-first.entry.md. The CLAUDE.md comes from B-plain.sh, run as-is, so the two arms never drift apart.
set -e
REPO="$1"
HERE="$(cd "$(dirname "$0")" && pwd)"
bash "$HERE/B-plain.sh" "$REPO"
test -f "$REPO/CLAUDE.md"
echo "ARM_VERSION=plan-first@B-plain-CLAUDE.md"
