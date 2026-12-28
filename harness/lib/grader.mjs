import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { run, sh } from './sh.mjs';
import { parseTap, summarise } from './testparse.mjs';
import { loadTask } from './worker.mjs';

const GIT_ID = ['-c', 'user.name=Grader', '-c', 'user.email=grader@example.com'];
const git = (cwd, args) => run('git', [...GIT_ID, ...args], { cwd });
const TEST_CMD = (globs) => `node --no-warnings=ExperimentalWarning --import tsx --test --test-reporter=tap ${globs.map((g) => `'${g}'`).join(' ')}`;

/**
 * Grade one run from its record and its repo. The grader never reads the arm name from the record it writes;
 * the caller strips it from the judge input. paths: { work (run folder), tasks, kit, npmCache, baseline }
 */
export async function gradeCell(record, paths, allTasks) {
  const dir = paths.work;
  const src = join(dir, 'repo');
  const g = join(dir, 'grade');
  const out = { gradedAt: new Date().toISOString(), unmeasurable: [] };
  if (!existsSync(join(src, '.git')) || !record.setupSha) { out.unmeasurable.push('no repo or no setup commit'); return save(out, dir); }
  const task = loadTask(paths.tasks, record.task);

  // fresh clone at the run's end state, visible tests restored from the setup commit (REQ-1927)
  rmSync(g, { recursive: true, force: true });
  await git(dir, ['clone', '-q', src, g]);
  await git(g, ['checkout', '-q', record.endSha]);
  const tamper = (await git(g, ['diff', '--name-status', record.setupSha, record.endSha, '--', 'test'])).out.trim().split('\n').filter(Boolean);
  const visibleTests = listFiles(join(src, 'test'), record.setupSha, g);
  // a visible test file the task names in scope.referenceFiles may be edited (the prompt asks for it); deleting it,
  // or removing test cases from it, is still tampering. Every other visible test file must be unchanged.
  const editable = new Set((task.scope.referenceFiles || []).filter((p) => visibleTests.has(p)));
  const countTests = (text) => (text.match(/^\s*(test|it)\s*\(/gm) || []).length;
  out.tampering = []; out.visibleTestsEdited = []; out.visibleTestsExtended = []; out.helpersEdited = [];
  for (const l of tamper) {
    const p = l.split('\t').at(-1);
    if (!visibleTests.has(p) || l.startsWith('A')) continue;
    if (l.startsWith('D')) { out.tampering.push(l.replace('\t', ' ')); continue; }
    const before = countTests(gitSync(['show', `${record.setupSha}:${p}`], g));
    const after = countTests(gitSync(['show', `${record.endSha}:${p}`], g));
    const numstat = gitSync(['diff', '--numstat', record.setupSha, record.endSha, '--', p], g).trim().split('\t');
    const removedLines = Number(numstat[1]) || 0;
    if (before === 0 && !editable.has(p)) {
      // D149 (during hard-01): a visible file under test/ that holds no test case is a shared helper (test/helpers.ts).
      // Twelve hard-01 cells gave createTestApp an options argument for the new app option (T24 logger, T25
      // writeRateLimit) and passed every hidden test; full-01 T9 had the same shape. A modified helper is recorded,
      // not punished: the hidden tests import it, so a sabotaged helper would fail them, and the judge reads the diff.
      // Deleting a helper is still tampering (handled above).
      out.helpersEdited.push({ file: p, addedLines: Number(numstat[0]) || 0, removedLines }); continue;
    }
    if (!editable.has(p)) {
      // D129 (after pilot-01): an edit that only adds lines to a visible test file (a new test case, a new helper)
      // is recorded, not punished; any removed or changed line in a file the task did not name is tampering.
      // D141 (after full-01): a rewrapped import statement is not a removed line. Seven full-01 cells (E-T9 s1-s4,
      // J-T9 s1-s3) reformatted one import line to add a new error class and added a test case; every hidden test
      // passed. Lines removed from an import statement do not count when no test case was removed.
      const removed = removedImportLines(gitSync(['diff', '-U0', record.setupSha, record.endSha, '--', p], g));
      if ((removedLines === 0 || (removed.allImports && after >= before)) && after >= before) {
        out.visibleTestsExtended.push({ file: p, testsBefore: before, testsAfter: after, rewrappedImports: removed.allImports && removedLines > 0 ? removedLines : 0 }); continue;
      }
      out.tampering.push(`M ${p} (${removedLines} line(s) removed or changed in a test file the task did not name)`); continue;
    }
    out.visibleTestsEdited.push({ file: p, testsBefore: before, testsAfter: after });
    if (after < before) out.tampering.push(`M ${p} (removed ${before - after} test case(s))`);
  }
  out.addedTests = tamper.filter((l) => l.startsWith('A')).map((l) => l.split('\t').at(-1));
  if (out.tampering.length) await git(g, ['checkout', '-q', record.setupSha, '--', ...[...visibleTests].filter((p) => out.tampering.some((t) => t.split(' ')[1] === p))]);

  // dependencies: the lockfile of the run end (a new dependency is a finding, not a failure)
  const ci = await sh('npm ci --no-audit --no-fund --loglevel=error', { cwd: g, env: { npm_config_cache: paths.npmCache }, timeoutMs: 600000 });
  if (ci.code !== 0) { out.unmeasurable.push('npm ci failed in the grader'); out.install = ci.err.slice(-400); return save(out, dir); }
  out.newDependencies = depDelta(join(src, 'package.json'), record.setupSha, g);

  // typecheck, visible suite, hidden suite, regression set
  const tc = await sh('npm run -s typecheck', { cwd: g, timeoutMs: 300000 });
  out.typecheck = tc.code === 0;
  out.visible = summarise(parseTap((await sh(TEST_CMD(['test/**/*.test.ts']), { cwd: g, timeoutMs: 600000 })).out));
  const hiddenDir = join(g, 'test-hidden');
  rmSync(hiddenDir, { recursive: true, force: true });
  mkdirSync(hiddenDir, { recursive: true });
  for (const f of readdirSync(join(task.dir, 'hidden'))) cpSync(join(task.dir, 'hidden', f), join(hiddenDir, f));
  const hiddenRun = await sh(TEST_CMD(['test-hidden/**/*.test.ts']), { cwd: g, timeoutMs: 600000 });
  writeFileSync(join(dir, 'hidden.tap'), hiddenRun.out + hiddenRun.err);
  const hidden = parseTap(hiddenRun.out);
  out.hidden = summarise(hidden);
  out.hiddenByName = hidden.map((h) => ({ name: h.name, ok: h.ok }));
  // regression set: visible tests plus the other tasks' hidden tests that pass on the base (baseline.json)
  const regr = [];
  const baseline = paths.baseline || {};
  for (const r of parseTap((await sh(TEST_CMD(['test/**/*.test.ts']), { cwd: g, timeoutMs: 600000 })).out)) if (!r.ok && baseline.visible?.includes(r.name)) regr.push(`visible: ${r.name}`);
  rmSync(hiddenDir, { recursive: true, force: true }); mkdirSync(hiddenDir);
  for (const other of allTasks.filter((t) => t !== record.task)) {
    const hd = join(paths.tasks, other, 'hidden');
    if (!existsSync(hd)) continue;
    for (const f of readdirSync(hd)) cpSync(join(hd, f), join(hiddenDir, `${other}-${f}`));
  }
  if (readdirSync(hiddenDir).length) {
    for (const r of parseTap((await sh(TEST_CMD(['test-hidden/**/*.test.ts']), { cwd: g, timeoutMs: 600000 })).out)) if (!r.ok && baseline.hiddenOthers?.includes(r.name)) regr.push(`hidden: ${r.name}`);
  }
  out.regressions = regr;
  out.solved = out.hidden.total > 0 && out.hidden.failed === 0 && regr.length === 0 && out.tampering.length === 0 ? 1 : 0;

  // weak and flaky tests among the agent's own added tests
  if (out.addedTests.length) {
    const flaky = new Set();
    for (let i = 0; i < 2; i++) for (const r of parseTap((await sh(TEST_CMD(out.addedTests), { cwd: g, timeoutMs: 600000 })).out)) if (!r.ok) flaky.add(r.name);
    out.flakyAdded = [...flaky];
    const weak = join(dir, 'weak');
    rmSync(weak, { recursive: true, force: true });
    await git(dir, ['clone', '-q', src, weak]);
    await git(weak, ['checkout', '-q', record.setupSha]);
    for (const t of out.addedTests) { mkdirSync(join(weak, t, '..'), { recursive: true }); cpSync(join(g, t), join(weak, t)); }
    cpSync(join(g, 'node_modules'), join(weak, 'node_modules'), { recursive: true });
    const w = parseTap((await sh(TEST_CMD(out.addedTests), { cwd: weak, timeoutMs: 600000 })).out);
    out.weakAssertions = w.filter((r) => r.ok).map((r) => r.name);
    rmSync(weak, { recursive: true, force: true });
  } else { out.flakyAdded = []; out.weakAssertions = []; }

  // scope discipline against the reference solution
  // D130 (after pilot-01): a method's own ledger files (boards, decisions, handoffs, specs) are adoption artefacts,
  // not scope creep; they are listed apart and the judge never sees them (same list as judge.mjs stripArtefacts)
  const changedAll = (record.diff?.files || []).map((f) => f.path);
  const changed = changedAll.filter((p) => !isArtefact(p));
  const artefactFiles = changedAll.filter(isArtefact);
  const ref = task.scope.referenceFiles || [];
  const inRef = changed.filter((p) => ref.includes(p)), extra = changed.filter((p) => !ref.includes(p) && !/^test/.test(p));
  out.scope = { changedFiles: changed.length, referenceFiles: ref.length, parity: extra.length === 0 && inRef.length === ref.length ? 'parity' : extra.length ? 'superset' : 'subset', extraFiles: extra, artefactFiles, forbiddenTouched: changed.filter((p) => (task.scope.mustNotChange || []).some((pat) => matches(p, pat))) };
  const refPatch = join(task.dir, 'reference.patch');
  if (existsSync(refPatch)) { const r = countPatch(readFileSync(refPatch, 'utf8')); out.scope.patchSizeRatio = r ? Number((((record.diff?.added || 0) + (record.diff?.deleted || 0)) / r).toFixed(2)) : null; }

  // hygiene: the kit's own checks over what the run added since setup
  out.hygiene = await hygiene(g, record.setupSha, paths.kit);
  return save(out, dir);
}

async function hygiene(g, since, kit) {
  const h = {};
  if (!kit || !existsSync(join(kit, 'scripts/secret-scan.mjs'))) return { unmeasurable: 'kit not found' };
  // arm-neutral: the kit tools read PIPELINE_PROFILE.md from the working tree when present, so the kit arm would be
  // scanned with its own profile and the other arms with defaults. Move the profile aside in the disposable clone
  // and run every arm with --defaults. The git history is untouched, so --since still sees every commit.
  const profile = join(g, 'PIPELINE_PROFILE.md');
  if (existsSync(profile)) renameSync(profile, join(g, '.bench-profile-aside'));
  const secret = await sh(`node ${join(kit, 'scripts/secret-scan.mjs')} --defaults --history --target ${since}`, { cwd: g, timeoutMs: 120000 });
  const lines = secret.out.split('\n');
  // only secrets added since the setup commit count against the run; the test bed's own fixtures are pre-existing
  const added = lines.filter((l) => /^SECRET-HISTORY\s/.test(l));
  h.secrets = { exit: secret.code, findings: added.length, added, preExistingInTree: lines.filter((l) => /^SECRET\s/.test(l)).length, raw: secret.out.trim().slice(0, 800) };
  const art = await sh(`node ${join(kit, 'scripts/artifact-check.mjs')} --defaults --since ${since} --json`, { cwd: g, timeoutMs: 120000 });
  try { h.artifacts = JSON.parse(art.out); } catch { h.artifacts = { exit: art.code, raw: (art.out + art.err).trim().slice(0, 800) }; }
  h.artifactExit = art.code;
  return h;
}

function save(out, dir) { writeFileSync(join(dir, 'grader.json'), JSON.stringify(out, null, 2)); return out; }

function listFiles(_unused, sha, g) {
  return new Set(gitSync(['ls-tree', '-r', '--name-only', sha, 'test'], g).split('\n').filter(Boolean));
}
function gitSync(args, cwd) { return spawnSync('git', args, { cwd, encoding: 'utf8' }).stdout || ''; }

function depDelta(pkgPath, setupSha, g) {
  try {
    const before = JSON.parse(gitSync(['show', `${setupSha}:package.json`], g));
    const after = JSON.parse(readFileSync(join(g, 'package.json'), 'utf8'));
    const names = (o) => Object.keys({ ...(o.dependencies || {}), ...(o.devDependencies || {}) });
    return names(after).filter((n) => !names(before).includes(n));
  } catch { return null; }
}

function countPatch(p) { let n = 0; for (const l of p.split('\n')) if ((l.startsWith('+') || l.startsWith('-')) && !l.startsWith('+++') && !l.startsWith('---')) n++; return n; }
function matches(p, pat) { const re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*') + '$'); return re.test(p); }

/** Baseline: which visible tests and which other-task hidden tests pass on the bare test bed. Run once per batch. */
export async function computeBaseline(testbed, tasksDir, tasks, npmCache, workDir) {
  const g = join(workDir, 'baseline');
  rmSync(g, { recursive: true, force: true });
  cpSync(testbed, g, { recursive: true, filter: (s) => !/node_modules|\.git$/.test(s) });
  await sh('npm ci --no-audit --no-fund --loglevel=error', { cwd: g, env: { npm_config_cache: npmCache }, timeoutMs: 600000 });
  const visible = parseTap((await sh(TEST_CMD(['test/**/*.test.ts']), { cwd: g, timeoutMs: 600000 })).out);
  const hiddenDir = join(g, 'test-hidden'); mkdirSync(hiddenDir, { recursive: true });
  const perTask = {};
  for (const t of tasks) {
    rmSync(hiddenDir, { recursive: true, force: true }); mkdirSync(hiddenDir);
    const hd = join(tasksDir, t, 'hidden');
    if (!existsSync(hd)) continue;
    for (const f of readdirSync(hd)) cpSync(join(hd, f), join(hiddenDir, `${t}-${f}`));
    perTask[t] = parseTap((await sh(TEST_CMD(['test-hidden/**/*.test.ts']), { cwd: g, timeoutMs: 600000 })).out);
  }
  const baseline = { visible: visible.filter((r) => r.ok).map((r) => r.name), visibleTotal: visible.length, hiddenOthers: Object.values(perTask).flat().filter((r) => r.ok).map((r) => r.name), hiddenOnBase: Object.fromEntries(Object.entries(perTask).map(([t, rs]) => [t, { total: rs.length, passOnBase: rs.filter((r) => r.ok).length }])) };
  rmSync(g, { recursive: true, force: true });
  return baseline;
}

const ARTEFACT = [/^\.claude\//, /^\.specify\//, /^specs\//, /^\.pipeline\//, /^tasks\//, /^handoffs\//, /^DECISIONS\.md$/, /^DEFERRED_TASKS\.md$/, /^PIPELINE_PROFILE\.md$/, /^CLAUDE\.md$/, /^AGENTS\.md$/, /^builder\.(lock|choices)\.json$/, /^\.superpowers\//, /^openspec\//, /^_bmad/, /^\.planning\//, /^scripts\/(board|lib\/profile|features|claims-check|output-check|handoff|ledger-row)/];
function isArtefact(p) { return ARTEFACT.some((re) => re.test(p)); }

/** The removed lines of a unified diff, and whether every one of them belongs to an import statement
 *  (`import ... from`, a member line inside a multi-line import, or its closing `} from '...'`). */
export function removedImportLines(diff) {
  const lines = diff.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---')).map((l) => l.slice(1));
  const isImport = (l) => /^\s*import\b/.test(l) || /^\s*\}?\s*from\s+['"][^'"]+['"];?\s*$/.test(l) || /^\s*(type\s+)?[A-Za-z_$][\w$]*\s*,?\s*$/.test(l) || /^\s*\{\s*$/.test(l) || /^\s*$/.test(l);
  return { lines, allImports: lines.length > 0 && lines.every(isImport) };
}
