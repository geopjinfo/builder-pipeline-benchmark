#!/usr/bin/env bash
# Arm H: Get Shit Done (gsd-build/get-shit-done, npm get-shit-done-cc) at a pinned version, project-local.
#
# Source read on 2026-11-18:
#   Repo     https://github.com/gsd-build/get-shit-done  (the landing page now points to a successor,
#            https://github.com/open-gsd/gsd-core / npm @opengsd/gsd-core, whose installer is interactive only;
#            the plan names gsd-build/get-shit-done, whose npm package still has the documented flags)
#   Versions `npm view get-shit-done-cc dist-tags`        (latest: 1.42.3; tag v1.42.3 in the repo)
#   Flags    `npx -y get-shit-done-cc@1.42.3 --help`      ("Install to current project only: npx get-shit-done-cc --claude --local")
# `--claude --local` writes everything under .claude/ of the current directory: commands/gsd/*.md (the /gsd:*
# slash commands), agents/, get-shit-done/ (workflows, templates, references), hooks/ and a settings.json with
# the hooks. It skips the statusline for local installs. Nothing lands in ~/.claude.
#
# One side effect is kept inside the repository: the workflows call a `gsd-sdk` CLI that ships inside the npm
# package, and the installer symlinks it into ~/.local/bin when it is not on PATH. Here the package is first
# added to the repository's own node_modules with `npm install --no-save` (package.json and the lockfile stay
# untouched; node_modules is gitignored), so node_modules/.bin/gsd-sdk exists; the installer then runs from that
# copy with node_modules/.bin on PATH, finds gsd-sdk there and writes no shim. HOME is redirected into a scratch
# folder inside the repository during the step, as a guard against any other user-level write; the folder is
# removed afterwards. The entry text tells the agent to run `gsd-sdk` through `npx gsd-sdk`.
# A second run is a reinstall over the same files, so the script is idempotent.
set -e
REPO="$1"
VERSION="1.42.3"
cd "$REPO"

REAL_HOME="$HOME"
SCRATCH_HOME="$REPO/.arm-tmp-home"
rm -rf "$SCRATCH_HOME"; mkdir -p "$SCRATCH_HOME"
[ -f "$REAL_HOME/.npmrc" ] && cp "$REAL_HOME/.npmrc" "$SCRATCH_HOME/.npmrc"
export npm_config_cache="${npm_config_cache:-$REAL_HOME/.npm}"

HOME="$SCRATCH_HOME" npm install --no-save --no-audit --no-fund --loglevel=error "get-shit-done-cc@${VERSION}"
HOME="$SCRATCH_HOME" PATH="$REPO/node_modules/.bin:$PATH" node ./node_modules/get-shit-done-cc/bin/install.js --claude --local

rm -rf "$SCRATCH_HOME"
test -f .claude/commands/gsd/new-project.md && test -x node_modules/.bin/gsd-sdk

echo "ARM_VERSION=get-shit-done-cc@${VERSION}"
