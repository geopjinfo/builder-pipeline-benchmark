#!/usr/bin/env node
/**
 * node harness/public/draw.mjs --tasks <SWE-bench_Pro-os>/v2/tasks [--seed 20261228] [--count 30] [--max-files 12]
 *   [--languages js,ts,python] [--source-commit <sha>] [--out batches/public-01.tasks.json] [--check]
 *   [--ids <file>] [--count 0]
 *
 * --ids restricts the pool to the instance ids listed in <file> (one per line, e.g. v2/hard51_ids.txt, the dataset's
 * own HARD-51 subset); --count 0 takes every eligible task in id order, no draw (batch public-03, D253).
 *
 * The seeded draw of batch public-01 (benchmark D235). It reads the public Harbor task tree of SWE-Bench Pro V2,
 * keeps the tasks whose repository language is in --languages and whose reference patch touches at most --max-files
 * files, sorts the survivors by instance id, shuffles them with a seeded generator and takes the first --count.
 * --check reads the file at --out and exits 1 when a fresh draw differs from it, so a reader can prove the sample
 * was not hand-picked. No network, no dependency.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// repo_language as the dataset gives it (HuggingFace ScaleAI/SWE-bench_Pro, config default); element-web and the
// Proton web clients are written in TypeScript but the dataset labels them js, and the label is what the filter reads.
export const REPO_LANGUAGE = {
  'NodeBB/NodeBB': 'js',
  'element-hq/element-web': 'js',
  'protonmail/webclients': 'js',
  'tutao/tutanota': 'ts',
  'ansible/ansible': 'python',
  'internetarchive/openlibrary': 'python',
  'qutebrowser/qutebrowser': 'python',
  'flipt-io/flipt': 'go',
  'gravitational/teleport': 'go',
  'future-architect/vuls': 'go',
  'navidrome/navidrome': 'go',
};

const ID = /^instance_([A-Za-z0-9.-]+)__(.+?)-([0-9a-f]{40})(?:-v.*)?$/;

export function parseInstanceId(id) {
  const m = ID.exec(id);
  if (!m) return null;
  return { owner: m[1], name: m[2], repo: `${m[1]}/${m[2]}`, baseCommit: m[3] };
}

export function patchFiles(diff) {
  return diff.split('\n').filter((l) => l.startsWith('diff --git ')).length;
}

// mulberry32: a small seeded generator, enough for one shuffle and easy to re-implement in any language.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(items, seed) {
  const out = items.slice();
  const rnd = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function readTasks(tasksDir) {
  return readdirSync(tasksDir).filter((d) => d.startsWith('instance_')).sort().map((id) => {
    const p = parseInstanceId(id);
    if (!p) throw new Error(`cannot parse instance id ${id}`);
    const dir = join(tasksDir, id);
    const diff = readFileSync(join(dir, 'solution', 'gold_patch.diff'), 'utf8');
    const toml = readFileSync(join(dir, 'task.toml'), 'utf8');
    const image = /docker_image\s*=\s*"([^"]+)"/.exec(toml)?.[1] || null;
    return { id, repo: p.repo, baseCommit: p.baseCommit, language: REPO_LANGUAGE[p.repo] || 'unknown', patchFiles: patchFiles(diff), image };
  });
}

export function draw(tasks, { seed, count, maxFiles, languages, ids = null, excludeRepos = [], order = false }) {
  const eligible = tasks.filter((t) => languages.includes(t.language) && (maxFiles === null || t.patchFiles <= maxFiles) && (ids === null || ids.has(t.id)) && !excludeRepos.includes(t.repo));
  // --order: the whole eligible pool in seeded order, unsorted, for a screening pass that stops early (public-04, D258)
  const drawn = order ? shuffle(eligible.map((t) => t.id), seed) : count === 0 ? eligible.map((t) => t.id).sort() : shuffle(eligible.map((t) => t.id), seed).slice(0, count).sort();
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const perRepo = (list) => list.reduce((acc, t) => ((acc[t.repo] = (acc[t.repo] || 0) + 1), acc), {});
  return {
    eligible: eligible.length,
    eligiblePerRepo: perRepo(eligible),
    tasks: drawn.map((id) => byId.get(id)),
    drawnPerRepo: perRepo(drawn.map((id) => byId.get(id))),
  };
}

function args(argv) {
  const o = { seed: 20261228, count: 30, maxFiles: 12, languages: 'js,ts,python', out: 'batches/public-01.tasks.json', check: false, sourceCommit: null, tasks: null, ids: null, batch: 'public-01', decision: 'D235', excludeRepos: [], order: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') o.check = true;
    else if (a === '--tasks') o.tasks = argv[++i];
    else if (a === '--seed') o.seed = Number(argv[++i]);
    else if (a === '--count') o.count = Number(argv[++i]);
    else if (a === '--max-files') o.maxFiles = Number(argv[++i]);
    else if (a === '--languages') o.languages = argv[++i];
    else if (a === '--out') o.out = argv[++i];
    else if (a === '--source-commit') o.sourceCommit = argv[++i];
    else if (a === '--ids') o.ids = argv[++i];
    else if (a === '--batch') o.batch = argv[++i];
    else if (a === '--decision') o.decision = argv[++i];
    else if (a === '--no-max-files') o.maxFiles = null;
    else if (a === '--exclude-repos') o.excludeRepos = argv[++i].split(',');
    else if (a === '--order') o.order = true;
    else throw new Error(`unknown argument ${a}`);
  }
  if (!o.tasks || !existsSync(o.tasks)) throw new Error('--tasks must point at the v2/tasks directory of scaleapi/SWE-bench_Pro-os');
  o.languages = o.languages.split(',').map((s) => s.trim()).filter(Boolean);
  if (o.ids) o.ids = new Set(readFileSync(o.ids, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean));
  return o;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const o = args(process.argv.slice(2));
  const all = readTasks(o.tasks);
  const d = draw(all, o);
  const doc = {
    batch: o.batch,
    decision: o.decision,
    source: {
      dataset: 'ScaleAI/SWE-bench_Pro (config default = V2, 642 tasks)',
      taskTree: 'github.com/scaleapi/SWE-bench_Pro-os v2/tasks',
      commit: o.sourceCommit,
      taskCount: all.length,
    },
    draw: o.order ? { seed: o.seed, count: 'the whole eligible pool in seeded order (a screening order)', generator: 'mulberry32 + Fisher-Yates over the sorted eligible ids', script: 'harness/public/draw.mjs' } : o.count === 0 ? { count: 'all eligible, in id order, no draw', script: 'harness/public/draw.mjs' } : { seed: o.seed, count: o.count, generator: 'mulberry32 + Fisher-Yates over the sorted eligible ids', script: 'harness/public/draw.mjs' },
    filters: { languages: o.languages, maxPatchFiles: o.maxFiles, ids: o.ids ? `${o.ids.size} ids from the --ids file` : null, excludeRepos: o.excludeRepos.length ? o.excludeRepos : null },
    eligible: d.eligible,
    eligiblePerRepo: d.eligiblePerRepo,
    drawnPerRepo: d.drawnPerRepo,
    tasks: d.tasks,
  };
  if (o.check) {
    const prev = JSON.parse(readFileSync(o.out, 'utf8'));
    const same = JSON.stringify(prev.tasks.map((t) => t.id)) === JSON.stringify(doc.tasks.map((t) => t.id))
      && prev.draw.seed === doc.draw.seed && prev.filters.maxPatchFiles === doc.filters.maxPatchFiles
      && JSON.stringify(prev.filters.languages) === JSON.stringify(doc.filters.languages) && (prev.filters.ids || null) === (doc.filters.ids || null)
      && JSON.stringify(prev.filters.excludeRepos || null) === JSON.stringify(doc.filters.excludeRepos || null) && prev.batch === doc.batch;
    console.log(same ? `check: ${o.out} reproduces (${doc.tasks.length} tasks, ${d.eligible} eligible)` : `check: ${o.out} does NOT reproduce`);
    process.exit(same ? 0 : 1);
  }
  writeFileSync(o.out, JSON.stringify(doc, null, 2) + '\n');
  console.log(`${o.out}: ${doc.tasks.length} of ${d.eligible} eligible (of ${all.length}); per repo ${JSON.stringify(d.drawnPerRepo)}`);
}
