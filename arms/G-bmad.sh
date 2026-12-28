#!/usr/bin/env bash
# Arm G: BMAD-METHOD (bmad-code-org/BMAD-METHOD) at a pinned npm version, installed non-interactively into the
# repository for Claude Code.
#
# Source read on 2026-11-18:
#   README   https://github.com/bmad-code-org/BMAD-METHOD  ("Stable: v6.12", `npx bmad-method install`; the v7
#            preview uses a different installer, `npx skills add ...`, and is alpha, so it is not used here)
#   Versions `npm view bmad-method dist-tags`              (latest: 6.12.4)
#   Flags    `npx -y bmad-method@6.12.4 install --help`, `--list-tools`, `--list-options`
# The v6 installer has a documented non-interactive, project-local form: `install --yes` with `--modules` and
# `--tools` (both required for a fresh --yes install), `--directory .` and `--user-name`. It writes _bmad/
# (core + bmm modules, config, python helper scripts), _bmad-output/ (planning and implementation artifacts) and
# 29 skills under .claude/skills/bmad-* (agents: bmad-agent-analyst, -pm, -architect, -dev, -ux-designer; workflows:
# bmad-prd, bmad-architecture, bmad-create-epics-and-stories, bmad-spec, bmad-build, bmad-code-review,
# bmad-qa-generate-e2e-tests, ...). It writes nothing under ~/.claude (checked with a redirected HOME).
# A second run is detected as an existing installation and becomes a "quick update", so the script is idempotent.
# The README asks for Python 3.10+ because the skills call `uv run _bmad/scripts/*.py` for config resolution;
# every skill says to fall back to reading the config files directly when that fails, so no Python is installed here.
set -e
REPO="$1"
VERSION="6.12.4"
cd "$REPO"

REAL_HOME="$HOME"
SCRATCH_HOME="$REPO/.arm-tmp-home"
rm -rf "$SCRATCH_HOME"; mkdir -p "$SCRATCH_HOME"
[ -f "$REAL_HOME/.npmrc" ] && cp "$REAL_HOME/.npmrc" "$SCRATCH_HOME/.npmrc"
export npm_config_cache="${npm_config_cache:-$REAL_HOME/.npm}"

# HOME is redirected into the repository as a guard: should a future patch release write a user-level file,
# it lands in the scratch folder and is removed, never in the shared ~/.claude.
HOME="$SCRATCH_HOME" npx -y "bmad-method@${VERSION}" install --yes --modules bmm --tools claude-code --directory . \
  --user-name Dev --communication-language English --document-output-language English

rm -rf "$SCRATCH_HOME"
test -d _bmad && test -d .claude/skills/bmad-agent-dev

echo "ARM_VERSION=bmad-method@${VERSION}"
