"""Harbor agent for benchmark batch public-01: the kit against plain Claude Code on SWE-Bench Pro V2.

One class serves the arms (benchmark D236, D237, D244). ``--ak arm=B`` writes the repository's ten-line CLAUDE.md
into the task repository before the agent starts. ``--ak arm=E`` installs the kit at a pinned git ref into the
repository (``unpack --tool claude-code --no-experimental``), copies the repository's PIPELINE_PROFILE.md, aligns the
seat models and records the prefix reading, as ``arms/E-kit.sh`` does on the kit's own beds. ``--ak arm=E-low``
(batch public-02) copies the profile first, because ``features.lowTierAuditors`` is read at install, then runs
``unpack --tool claude-code --experimental``; the ``arms_dir`` and ``kit_ref`` options point it at ``arms/public-low``
and the kit tag that carries the key. Every arm then runs Harbor's built-in Claude Code agent unchanged, with the task
text Harbor gives it.

After the run the class writes two files beside the agent logs, as SWE-Bench Pro's locked agents do:

* ``model.patch``: the working-tree diff without the files the arm installed and without the kit's ledgers, so
  ``patch_replay:PatchReplayAgent`` can re-grade it on a pristine image (the authoritative verdict).
* ``full.patch``: the whole diff, for the kit's secondary readings (``harness/lib/grader.mjs``).

Usage (from the SWE-bench_Pro-os checkout, with this repository beside it)::

    PYTHONPATH=../builder-benchmark/harness/harbor:v2/tooling harbor run -p v2/tasks \
      $(sed 's/^/-i /' ../builder-benchmark/batches/public-01.task-ids.txt) \
      -a builder_bench:BuilderBenchClaudeCode -m anthropic/claude-sonnet-5-5 \
      --ak arm=E --ak arms_dir=../builder-benchmark/arms/public --ak max_turns=150 --ak max_budget_usd=12 \
      --ak disallowed_tools=WebFetch,WebSearch --allow-agent-host api.anthropic.com \
      --agent-timeout-multiplier 1.8 -n 2 --job-name public-01-E-s1

The install phase has network (the task's ``[environment] network_mode = "public"``); the agent phase has none
except the model endpoint, which is why the kit and Node are fetched in ``install`` and never in ``run``.
"""
from __future__ import annotations

import re
import shlex
from pathlib import Path
from typing import ClassVar, Literal

from pydantic import Field

from harbor.agents.installed.claude_code import ClaudeCode, ClaudeCodeOptions
from harbor.environments.base import BaseEnvironment
from harbor.models.agent.context import AgentContext

KIT_REPO = "https://github.com/geopjinfo/builder-pipeline"
KIT_REF = "v2.2.1"
KIT_DIR = "/opt/builder-pipeline"
NODE_VERSION = "22.12.0"
# The kit's ledgers (profile section 11 and 16 paths) and run artifacts: written during a kit run, never part of the
# task's answer. Excluded from model.patch together with the files the install created.
KIT_RUNTIME_PATHS = (
    ".pipeline",
    "logs",
    "tasks",
    "handoffs",
    "DECISIONS.md",
    "DEFERRED_TASKS.md",
    "builder.choices.json",
    "builder.lock.json",
)
REPO_ROOT_CMD = (
    "repo=$(git -C /app rev-parse --show-toplevel 2>/dev/null || "
    "git -C /testbed rev-parse --show-toplevel 2>/dev/null || echo /app)"
)
INSTALL_LIST = "/installed-agent/builder-bench-installed.txt"

SLUGS = {
    "NodeBB/NodeBB": "nodebb",
    "ansible/ansible": "ansible",
    "element-hq/element-web": "element-web",
    "internetarchive/openlibrary": "openlibrary",
    "protonmail/webclients": "proton-webclients",
    "qutebrowser/qutebrowser": "qutebrowser",
    "tutao/tutanota": "tutanota",
}
INSTANCE_ID = re.compile(r"instance_([A-Za-z0-9.-]+)__(.+?)-[0-9a-f]{40}")


def repo_slug(task_name: str) -> str:
    """``swebench-pro/instance_NodeBB__NodeBB-<sha>-v...`` -> ``nodebb``."""
    m = INSTANCE_ID.search(task_name)
    if not m:
        raise ValueError(f"task name {task_name!r} is not a SWE-Bench Pro instance id")
    repo = f"{m.group(1)}/{m.group(2)}"
    try:
        return SLUGS[repo]
    except KeyError as exc:
        raise ValueError(f"no arm files for repository {repo}; add arms/public/<slug>/") from exc


class BuilderBenchOptions(ClaudeCodeOptions):
    arm: Literal["B", "E", "E-low"] = Field(
        description="B: ten-line CLAUDE.md. E: the kit's default install. E-low: the install with features.lowTierAuditors on."
    )
    arms_dir: str = Field(description="Host path of arms/public (one folder per repository slug).")
    kit_repo: str = Field(default=KIT_REPO, description="Git URL of the kit.")
    kit_ref: str = Field(default=KIT_REF, description="Kit tag or commit to install in arm E.")
    node_version: str = Field(default=NODE_VERSION, description="Node tarball version for images without Node 18+.")


class BuilderBenchClaudeCode(ClaudeCode):
    options_model: ClassVar[type[BuilderBenchOptions]] = BuilderBenchOptions
    options: BuilderBenchOptions

    @staticmethod
    def name() -> str:
        return "builder-bench-claude-code"

    # -- setup phase (network on) ---------------------------------------------------------------------------------

    async def install(self, environment: BaseEnvironment) -> None:
        """Claude Code through the native bootstrap installer (no apt Node, which fails on the bullseye images), then,
        for arm E, Node 18+ and the kit at its pinned ref."""
        if not await self.is_requested_version_installed(environment):
            await self._ensure_curl(environment)
            version_flag = f" {self._version}" if self._version else ""
            await self.exec_as_agent(
                environment,
                command=(
                    "set -euo pipefail; "
                    f"curl -fsSL https://downloads.claude.ai/claude-code-releases/bootstrap.sh | bash -s --{version_flag} && "
                    "echo 'export PATH=\"$HOME/.local/bin:$PATH\"' >> ~/.bashrc && "
                    'export PATH="$HOME/.local/bin:$PATH" && claude --version'
                ),
            )
        if self.options.arm in ("E", "E-low"):
            await self._ensure_node(environment)
            await self.exec_as_root(
                environment,
                command=(
                    f"set -e; rm -rf {KIT_DIR}; "
                    f"git clone -q --depth 1 --branch {shlex.quote(self.options.kit_ref)} {shlex.quote(self.options.kit_repo)} {KIT_DIR} && "
                    f"git -C {KIT_DIR} rev-parse HEAD > {KIT_DIR}.commit && chmod -R a+rX {KIT_DIR}"
                ),
                timeout_sec=600,
            )

    async def _ensure_curl(self, environment: BaseEnvironment) -> None:
        chk = await environment.exec(command="command -v curl && command -v bash && echo TOOLS_OK", user="root", timeout_sec=60)
        if "TOOLS_OK" in (chk.stdout or ""):
            return
        try:
            await self.ensure_system_dependencies(environment, ("curl", "bash", "procps"))
        except Exception as exc:  # EOL Debian images: deb.debian.org answers 404, archive.debian.org still serves them
            self.logger.warning(f"apt install failed ({str(exc)[:100]}); retrying against archive.debian.org")
            await environment.exec(
                command=(
                    "sed -i -e 's|deb.debian.org/debian-security|archive.debian.org/debian-security|g' "
                    "-e 's|security.debian.org|archive.debian.org|g' -e 's|deb.debian.org|archive.debian.org|g' "
                    "-e '/-updates/d' /etc/apt/sources.list 2>/dev/null; "
                    "echo 'Acquire::Check-Valid-Until \"false\";' > /etc/apt/apt.conf.d/99no-check-valid 2>/dev/null || true; "
                    "apt-get -o Acquire::Check-Valid-Until=false update >/dev/null 2>&1; "
                    "apt-get install -y --no-install-recommends curl bash procps >/dev/null 2>&1 || true"
                ),
                user="root",
                timeout_sec=900,
            )
            chk = await environment.exec(command="command -v curl && command -v bash && echo TOOLS_OK", user="root", timeout_sec=60)
            if "TOOLS_OK" not in (chk.stdout or ""):
                raise

    async def _ensure_node(self, environment: BaseEnvironment) -> None:
        """The kit needs Node 18+. Python images have none; a static tarball from nodejs.org goes to /opt/node and is linked
        into /usr/local/bin. Images that ship an older Node of their own (the Proton images: Alpine, Node 16) keep it for
        their own tests: the kit's Node is then linked only into the agent's ~/.local/bin, which the run command puts first
        on PATH. Alpine is musl, so it gets the musl build from unofficial-builds.nodejs.org. The gzip tarball: the ansible
        images have no xz."""
        chk = await environment.exec(
            command=(
                "v=$(node --version 2>/dev/null | sed 's/^v//'); echo \"NODE=${v:-none}\"; "
                "ls /lib/ld-musl-* >/dev/null 2>&1 && echo LIBC=musl || echo LIBC=glibc"
            ),
            user="root",
            timeout_sec=30,
        )
        m = re.search(r"NODE=(\d+)\.", chk.stdout or "")
        if m and int(m.group(1)) >= 18:
            return
        ver = self.options.node_version
        if "LIBC=musl" in (chk.stdout or ""):
            url = f"https://unofficial-builds.nodejs.org/download/release/v{ver}/node-v{ver}-linux-x64-musl.tar.gz"
        else:
            url = f"https://nodejs.org/dist/v{ver}/node-v{ver}-linux-x64.tar.gz"
        links = " && ".join(f"ln -sf /opt/node/bin/{b} {{d}}/{b}" for b in ("node", "npm", "npx"))
        await self.exec_as_root(
            environment,
            command=(
                f"set -e; mkdir -p /opt/node && curl -fsSL {url} | tar -xz -C /opt/node --strip-components=1 && "
                f"if ! command -v node >/dev/null 2>&1; then {links.format(d='/usr/local/bin')}; fi && /opt/node/bin/node --version"
            ),
            timeout_sec=600,
        )
        await self.exec_as_agent(
            environment,
            command=f"set -e; mkdir -p ~/.local/bin && {links.format(d='~/.local/bin')} && ~/.local/bin/node --version",
        )

    async def setup(self, environment: BaseEnvironment) -> None:
        await super().setup(environment)
        await self._prepare_repo(environment)

    def _task_name(self) -> str:
        # Harbor writes the trial config beside the agent logs; the task path ends with the instance id.
        import json

        cfg = self.logs_dir.parent / "config.json"
        try:
            return Path(json.loads(cfg.read_text())["task"]["path"]).name
        except Exception:
            return self.logs_dir.parent.name

    async def _prepare_repo(self, environment: BaseEnvironment) -> None:
        slug = repo_slug(self._task_name())
        arm_dir = Path(self.options.arms_dir) / slug
        if self.options.arm == "B":
            src = arm_dir / "CLAUDE.md"
            if not src.exists():
                raise FileNotFoundError(src)
            await environment.exec(command=f"{REPO_ROOT_CMD}; echo \"$repo\" > /installed-agent/repo-root", user="root")
            root = (await environment.exec(command="cat /installed-agent/repo-root", user="root")).stdout.strip()
            await environment.upload_file(src, f"{root}/CLAUDE.md")
            await environment.exec(command=f"printf 'CLAUDE.md\\n' > {INSTALL_LIST}", user="root")
            return

        profile = arm_dir / "PIPELINE_PROFILE.md"
        if not profile.exists():
            raise FileNotFoundError(profile)
        low = self.options.arm == "E-low"
        await environment.exec(command=f"{REPO_ROOT_CMD}; echo \"$repo\" > /installed-agent/repo-root", user="root")
        root = (await environment.exec(command="cat /installed-agent/repo-root", user="root")).stdout.strip()
        if low:
            # the low-tier key is read at install time, so the profile lands before unpack
            await environment.upload_file(profile, f"{root}/PIPELINE_PROFILE.md")
        flag = "--experimental" if low else "--no-experimental"
        # Everything the install creates is listed before the agent starts, so model.patch can leave it out.
        await environment.exec(
            command=(
                f"set -e; export PATH=/opt/node/bin:$PATH; cd {shlex.quote(root)}; "  # the kit's Node first: root's PATH may hold an older one of the image
                f"node {KIT_DIR}/cli.js unpack --tool claude-code {flag} > /installed-agent/kit-install.log 2>&1"
            ),
            user="root",
            timeout_sec=600,
        )
        if not low:
            await environment.upload_file(profile, f"{root}/PIPELINE_PROFILE.md")
        await environment.exec(
            command=(
                f"set -e; export PATH=/opt/node/bin:$PATH; cd {shlex.quote(root)}; "  # the kit's Node first: root's PATH may hold an older one of the image
                f"node {KIT_DIR}/scripts/seat-models.mjs --write >> /installed-agent/kit-install.log 2>&1; "
                f"node {KIT_DIR}/scripts/seat-models.mjs >> /installed-agent/kit-install.log 2>&1; "
                f"node {KIT_DIR}/scripts/prefix-check.mjs >> /installed-agent/kit-install.log 2>&1 || true; "
                f"node {KIT_DIR}/cli.js features >> /installed-agent/kit-install.log 2>&1; "
                # untracked and modified paths after the install: the kit's files, the profile, any .gitignore line
                f"git status --porcelain --untracked-files=all | cut -c4- > {INSTALL_LIST}; "
                # own only what the install created: a recursive chown of a Node repository's node_modules copies up
                # every file on overlayfs and took six minutes on NodeBB, past Harbor's setup timeout
                f"{{ cat {INSTALL_LIST}; for f in $(cat {INSTALL_LIST}); do d=$(dirname \"$f\"); "
                f"while [ \"$d\" != . ]; do echo \"$d\"; d=$(dirname \"$d\"); done; done; }} | sort -u | "
                "xargs -d '\\n' -r chown --reference=. 2>/dev/null || true"
            ),
            user="root",
            timeout_sec=600,
        )
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        log = await environment.exec(command=f"cat /installed-agent/kit-install.log; echo; cat {KIT_DIR}.commit", user="root")
        text = log.stdout or ""
        (self.logs_dir / "kit-install.log").write_text(text)
        if low and "low tier (features.lowTierAuditors)" not in text:
            raise RuntimeError("arm E-low: the install did not report the low-tier seats; check the profile's section 16")
        if "seat models: in step" not in text:
            raise RuntimeError("the seat-models check did not read `in step` after the install")

    # -- run phase (network off except the model) ------------------------------------------------------------------

    async def run(self, instruction: str, environment: BaseEnvironment, context: AgentContext) -> None:
        try:
            await super().run(instruction, environment, context)
        finally:
            try:
                await self._capture(environment)
            except Exception as exc:  # never mask the trial outcome
                self.logger.warning(f"patch capture failed: {exc}")

    async def _capture(self, environment: BaseEnvironment) -> None:
        agent_dir = self.environment_logs_dir.as_posix()
        excludes = " ".join(
            f"':(exclude){p}' ':(exclude){p}/**'" for p in KIT_RUNTIME_PATHS
        )
        cmd = (
            f"mkdir -p {agent_dir}; {REPO_ROOT_CMD}; cd \"$repo\" && "
            "git add -A 2>/dev/null; "
            f"git diff --cached > {agent_dir}/full.patch 2>/dev/null; "
            # drop the installed files from the index, then diff without the kit's runtime paths
            f"if [ -s {INSTALL_LIST} ]; then git reset -q -- $(cat {INSTALL_LIST}) 2>/dev/null; "
            f"git ls-files -z --others --exclude-standard | tr '\\0' '\\n' | grep -Fxf {INSTALL_LIST} > /dev/null 2>&1; fi; "
            f"git diff --cached -- . {excludes} > {agent_dir}/model.patch 2>/dev/null; "
            f"cp {INSTALL_LIST} {agent_dir}/installed-files.txt 2>/dev/null; "
            "git reset -q 2>/dev/null; "
            f"wc -c < {agent_dir}/model.patch; true"
        )
        r = await environment.exec(command=cmd, user="root", timeout_sec=300)
        self.logger.info(f"model.patch bytes: {(r.stdout or '').strip()}")
