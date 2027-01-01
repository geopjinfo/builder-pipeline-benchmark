#!/usr/bin/env node
/**
 * node harness/public/deepswe-draw.mjs --tasks <deep-swe>/tasks [--seed 20270101] [--count 15]
 *   [--languages typescript,javascript,python] [--source-commit <sha>] [--out batches/deepswe-01.tasks.json] [--check]
 *
 * The seeded draw of batch deepswe-01 (benchmark D269). It reads the public Harbor task tree of DeepSWE v1.1
 * (datacurve-ai/deep-swe), keeps the tasks whose `language` in task.toml is in --languages, sorts the survivors by
 * task id, shuffles them with the same seeded generator as draw.mjs and takes the first --count. --check reads the
 * file at --out and exits 1 when a fresh draw differs from it, so a reader can prove the sample was not hand-picked.
 * No network, no dependency.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { shuffle } from './draw.mjs';

const field = (toml, key) => new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, 'm').exec(toml)?.[1] ?? null;

export function readTasks(tasksDir) {
  return readdirSync(tasksDir)
    .filter((d) => existsSync(join(tasksDir, d, 'task.toml')))
    .sort()
    .map((id) => {
      const toml = readFileSync(join(tasksDir, id, 'task.toml'), 'utf8');
      const url = field(toml, 'repository_url') || '';
      return {
        id,
        repo: url.replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, ''),
        baseCommit: field(toml, 'base_commit_hash'),
        language: field(toml, 'language'),
        category: field(toml, 'category'),
        image: field(toml, 'docker_image'),
      };
    });
}

export function draw(tasks, { seed, count, languages }) {
  const eligible = tasks.filter((t) => languages.includes(t.language));
  const drawn = shuffle(eligible, seed).slice(0, count).sort((a, b) => a.id.localeCompare(b.id));
  return { eligible, drawn };
}

export function buildDoc(tasks, opts) {
  const { eligible, drawn } = draw(tasks, opts);
  const perLanguage = (list) => list.reduce((acc, t) => ((acc[t.language] = (acc[t.language] || 0) + 1), acc), {});
  return {
    batch: opts.batch,
    decision: opts.decision,
    source: {
      dataset: 'DeepSWE v1.1 (datacurve-ai/deep-swe, 113 tasks)',
      taskTree: 'github.com/datacurve-ai/deep-swe tasks',
      commit: opts.sourceCommit,
      taskCount: tasks.length,
    },
    draw: { seed: opts.seed, count: opts.count, generator: 'mulberry32 + Fisher-Yates over the sorted eligible ids', script: 'harness/public/deepswe-draw.mjs' },
    filters: { languages: opts.languages },
    eligible: eligible.length,
    eligiblePerLanguage: perLanguage(eligible),
    drawnPerLanguage: perLanguage(drawn),
    tasks: drawn,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const tasksDir = opt('--tasks');
  if (!tasksDir) { console.error('usage: deepswe-draw.mjs --tasks <deep-swe>/tasks [--seed n] [--count n] [--languages a,b] [--source-commit sha] [--out file] [--check]'); process.exit(2); }
  const opts = {
    seed: Number(opt('--seed', 20270101)),
    count: Number(opt('--count', 15)),
    languages: opt('--languages', 'typescript,javascript,python').split(','),
    sourceCommit: opt('--source-commit', null),
    batch: opt('--batch', 'deepswe-01'),
    decision: opt('--decision', 'D269'),
  };
  const out = opt('--out', 'batches/deepswe-01.tasks.json');
  const doc = buildDoc(readTasks(tasksDir), opts);
  if (argv.includes('--check')) {
    const have = JSON.parse(readFileSync(out, 'utf8'));
    const same = JSON.stringify(have.tasks.map((t) => t.id)) === JSON.stringify(doc.tasks.map((t) => t.id)) && have.draw.seed === doc.draw.seed && have.eligible === doc.eligible;
    console.log(same ? `check: ${out} reproduces (${doc.tasks.length} tasks of ${doc.eligible} eligible)` : `check: ${out} differs from a fresh draw`);
    process.exit(same ? 0 : 1);
  }
  writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
  console.log(`wrote ${out}: ${doc.tasks.length} tasks of ${doc.eligible} eligible (${JSON.stringify(doc.drawnPerLanguage)})`);
}
