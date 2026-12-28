#!/usr/bin/env bash
# Arm F: Fission-AI/OpenSpec at a pinned npm version, initialised for Claude Code in the repository.
#
# Source read on 2026-11-18:
#   README   https://github.com/Fission-AI/OpenSpec   (install, `openspec init`, propose -> apply -> archive)
#   Versions `npm view @fission-ai/openspec time`      (latest: 2.1.0, published 2026-11-17)
#   Flags    `npx -y @fission-ai/openspec@2.1.0 init --help`
# `openspec init --tools claude --scope project` is the non-interactive form: it writes openspec/ (config.yaml,
# specs/, changes/archive/) and six skills into .agents/skills/ with symlinks from .claude/skills/openspec-*
# (the current skill names are /openspec-propose, /openspec-apply-change, /openspec-archive-change, ...;
# the README's /opsx:* spelling is the short alias). --force re-runs cleanly, so the script is idempotent.
#
# Two things the README's `npm install -g` route would do outside the repository, and how they are kept inside:
#   1. The skills shell out to the `openspec` CLI (`allowed-tools: Bash(openspec:*)`). Instead of a global
#      install, the package is added to the repository's own node_modules with `npm install --no-save`
#      (package.json and package-lock.json stay untouched; node_modules is gitignored), so `npx openspec`
#      resolves locally without network. The entry text tells the agent to run it that way.
#   2. The CLI records a telemetry id in ~/.config/openspec and a project list in ~/.local/share/openspec.
#      The install step runs with HOME pointed at a scratch folder inside the repository, which is deleted
#      afterwards; the npm cache stays the real one so nothing is downloaded twice.
set -e
REPO="$1"
VERSION="2.1.0"
cd "$REPO"

REAL_HOME="$HOME"
SCRATCH_HOME="$REPO/.arm-tmp-home"
rm -rf "$SCRATCH_HOME"; mkdir -p "$SCRATCH_HOME"
[ -f "$REAL_HOME/.npmrc" ] && cp "$REAL_HOME/.npmrc" "$SCRATCH_HOME/.npmrc"
export npm_config_cache="${npm_config_cache:-$REAL_HOME/.npm}"

HOME="$SCRATCH_HOME" npm install --no-save --no-audit --no-fund --loglevel=error "@fission-ai/openspec@${VERSION}"
HOME="$SCRATCH_HOME" ./node_modules/.bin/openspec init --tools claude --scope project --no-animation --no-copilot-cloud --force

rm -rf "$SCRATCH_HOME"
test -f openspec/config.yaml && test -d .claude/skills/openspec-propose

echo "ARM_VERSION=@fission-ai/openspec@${VERSION}"
