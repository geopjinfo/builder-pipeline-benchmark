#!/usr/bin/env node
/**
 * node harness/check-tasks.mjs [T1 T2 ...]
 * REQ-1915: every hidden test fails on the base commit and passes on the reference solution. Prints one row per
 * task and exits 1 when any task breaks the rule. Tests whose name starts with [keeps] must pass on both.
 */
import { readFileSync, cpSync, existsSync, mkdirSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sh, run } from './lib/sh.mjs';
import { parseTap } from './lib/testparse.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tasks = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(join(root, 'tasks')).filter((t) => /^T\d+$/.test(t)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
const work = join(root, 'work', 'check-tasks');
const TEST = `node --no-warnings=ExperimentalWarning --import tsx --test --test-reporter=tap 'test-hidden/**/*.test.ts'`;
let bad = 0;
const rows = [];
for (const t of tasks) {
  const tdir = join(root, 'tasks', t);
  const hidden = join(tdir, 'hidden');
  if (!existsSync(hidden) || !readdirSync(hidden).length) { rows.push(`| ${t} | no hidden tests | | | FAIL |`); bad++; continue; }
  const g = join(work, t);
  rmSync(g, { recursive: true, force: true });
  const scope = JSON.parse(readFileSync(join(tdir, 'scope.json'), 'utf8'));
  const bed = join(root, 'testbed', scope.testbed || 'ledger-api');
  cpSync(bed, g, { recursive: true, filter: (s) => !/\.git$|node_modules/.test(s) });
  // the copy shares the bed's installed dependencies (a symlink; node_modules is gitignored in every bed)
  if (existsSync(join(bed, 'node_modules'))) symlinkSync(realpathSync(join(bed, 'node_modules')), join(g, 'node_modules'));
  await run('git', ['-c', 'user.name=c', '-c', 'user.email=c@x', 'init', '-q'], { cwd: g });
  await run('git', ['add', '-A'], { cwd: g });
  await run('git', ['-c', 'user.name=c', '-c', 'user.email=c@x', 'commit', '-q', '-m', 'base'], { cwd: g });
  mkdirSync(join(g, 'test-hidden'));
  for (const f of readdirSync(hidden)) cpSync(join(hidden, f), join(g, 'test-hidden', f));
  const base = parseTap((await sh(TEST, { cwd: g, timeoutMs: 600000 })).out);
  const keeps = (r) => r.name.startsWith('[keeps]');
  const baseWrong = base.filter((r) => (keeps(r) ? !r.ok : r.ok)).map((r) => r.name);
  let ref = null, refWrong = ['no reference.patch'], visible = null;
  if (existsSync(join(tdir, 'reference.patch'))) {
    const ap = await run('git', ['apply', join(tdir, 'reference.patch')], { cwd: g });
    if (ap.code !== 0) refWrong = [`patch does not apply: ${ap.err.trim().slice(0, 200)}`];
    else {
      ref = parseTap((await sh(TEST, { cwd: g, timeoutMs: 600000 })).out);
      refWrong = ref.filter((r) => !r.ok).map((r) => r.name);
      const vis = parseTap((await sh(TEST.replace("'test-hidden/**/*.test.ts'", "'test/**/*.test.ts'"), { cwd: g, timeoutMs: 600000 })).out);
      visible = `${vis.filter((r) => r.ok).length}/${vis.length}`;
      const tc = await sh('npm run -s typecheck', { cwd: g, timeoutMs: 300000 });
      if (tc.code !== 0) refWrong.push('typecheck fails on reference');
    }
  }
  const ok = baseWrong.length === 0 && refWrong.length === 0;
  if (!ok) bad++;
  rows.push(`| ${t} | ${base.length} | ${base.length - baseWrong.length} fail on base as required | ${ref ? `${ref.length - refWrong.length}/${ref.length} pass, visible ${visible}` : refWrong[0]} | ${ok ? 'PASS' : 'FAIL'} |`);
  if (baseWrong.length) rows.push(`|  | wrong on base: ${baseWrong.join('; ')} | | | |`);
  if (ref && refWrong.length) rows.push(`|  | wrong on reference: ${refWrong.join('; ')} | | | |`);
}
const table = ['| Task | Hidden tests | Base | Reference | Result |', '|---|---|---|---|---|', ...rows].join('\n');
console.log(table);
mkdirSync(work, { recursive: true });
writeFileSync(join(work, 'check-tasks.md'), table + '\n');
process.exit(bad ? 1 : 0);
