#!/usr/bin/env bash
# Arm C: GitHub spec-kit (Spec-Driven Development) initialised for Claude Code inside the repository.
#
# Source read on 2026-11-18:
#   README        https://github.com/github/spec-kit
#   Install docs  https://github.github.io/spec-kit/installation.html
#   Tags          git ls-remote --tags https://github.com/github/spec-kit.git  (latest stable: v1.4.2, 2026-11-17)
# The documented path is the `specify` CLI from the spec-kit repository, run through uv. `specify init --here`
# writes the kit into the current directory: .specify/ (memory, scripts, templates, workflows) and one
# SKILL.md per /speckit-* command under .claude/skills/ (since v1.x the Claude integration installs skills,
# not .claude/commands/). Nothing is written outside the project.
#
# Flags, from `specify init --help` at v1.4.2:
#   --here --force       initialise the current (non-empty) directory and skip the merge confirmation
#   --non-interactive    never prompt (the harness has no keyboard); fail instead of hanging
#   --integration claude the agent (the old `--ai claude` spelling is gone in v1.x)
#   --script sh          POSIX scripts (the default would be chosen from the OS anyway)
#   --ignore-agent-tools do not look for a `claude` executable at install time
# `--here --force` makes a second run merge over the first, so the script is idempotent.
# The git step: `specify init` initialises git only in a new directory; with --here it leaves the existing
# repository alone, so no --no-git is needed (the flag no longer exists).
set -e
REPO="$1"
TAG="v1.4.2"
cd "$REPO"

INIT_ARGS=(init --here --force --non-interactive --integration claude --script sh --ignore-agent-tools)
if command -v uvx >/dev/null 2>&1; then
  # uv caches the built tool under its own cache dir (~/.cache/uv), which is a cache like the npx cache, not an install.
  uvx --from "git+https://github.com/github/spec-kit.git@${TAG}" specify "${INIT_ARGS[@]}"
else
  # No uv on the machine: build a throw-away virtualenv inside the repository (spec-kit needs Python >= 3.11),
  # run the same command from it, and remove it so the only trace is what `specify init` wrote.
  VENV="$REPO/.arm-tmp-venv"
  rm -rf "$VENV"
  python3 -m venv "$VENV"
  "$VENV/bin/pip" install --quiet "git+https://github.com/github/spec-kit.git@${TAG}"
  "$VENV/bin/specify" "${INIT_ARGS[@]}"
  rm -rf "$VENV"
fi

# The installer writes .specify/.gitignore; make sure the kit's own files are committed by the harness as
# project setup (the harness runs `git add -A` after this script) and nothing it wrote is ignored by mistake.
test -d .specify && test -d .claude/skills/speckit-specify

echo "ARM_VERSION=spec-kit@${TAG}"
