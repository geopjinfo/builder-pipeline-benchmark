import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readTasks, draw, buildDoc } from './deepswe-draw.mjs';

function bed(n) {
  const dir = mkdtempSync(join(tmpdir(), 'deepswe-'));
  const langs = ['typescript', 'python', 'go', 'javascript'];
  for (let i = 0; i < n; i++) {
    const id = `task-${String(i).padStart(2, '0')}`;
    mkdirSync(join(dir, id));
    writeFileSync(join(dir, id, 'task.toml'), `[metadata]\nlanguage = "${langs[i % 4]}"\nrepository_url = "https://github.com/org/${id}.git"\nbase_commit_hash = "${'a'.repeat(40)}"\ncategory = "feature_request"\n[environment]\ndocker_image = "public.ecr.aws/x/y:${id}"\n`);
  }
  writeFileSync(join(dir, 'README.md'), 'not a task');
  return dir;
}

test('reads task.toml fields and skips folders without one', () => {
  const tasks = readTasks(bed(8));
  assert.equal(tasks.length, 8);
  assert.equal(tasks[0].repo, 'org/task-00');
  assert.equal(tasks[0].language, 'typescript');
  assert.equal(tasks[0].image, 'public.ecr.aws/x/y:task-00');
});

test('the draw filters by language, is seeded and sorted, and the doc counts per language', () => {
  const tasks = readTasks(bed(40));
  const a = draw(tasks, { seed: 7, count: 5, languages: ['typescript', 'python'] });
  const b = draw(tasks, { seed: 7, count: 5, languages: ['typescript', 'python'] });
  assert.equal(a.eligible.length, 20);
  assert.deepEqual(a.drawn.map((t) => t.id), b.drawn.map((t) => t.id));
  assert.deepEqual(a.drawn.map((t) => t.id), a.drawn.map((t) => t.id).slice().sort());
  assert.ok(a.drawn.every((t) => t.language !== 'go'));
  const doc = buildDoc(tasks, { seed: 7, count: 5, languages: ['typescript', 'python'], batch: 'x', decision: 'Dn', sourceCommit: 'abc' });
  assert.equal(doc.eligible, 20);
  assert.equal(Object.values(doc.drawnPerLanguage).reduce((x, y) => x + y, 0), 5);
});
