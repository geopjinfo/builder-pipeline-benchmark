import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const W = '/home/user/kit-61eec64';
const store = require(join(W, 'scripts/lib/orch-store.cjs'));
const N = 200;
function measure(label, setup) {
  const root = mkdtempSync(join(tmpdir(), 'ovh-'));
  setup(root);
  const lock = join(root, 'probe.lock');
  const t = [];
  for (let i = 0; i < 20; i++) store.withLock(lock, () => {}); // warm-up
  for (let i = 0; i < N; i++) { const a = process.hrtime.bigint(); store.withLock(lock, () => {}); t.push(Number(process.hrtime.bigint() - a) / 1e6); }
  t.sort((x, y) => x - y);
  const p = (q) => t[Math.min(t.length - 1, Math.floor(q * t.length))].toFixed(3);
  console.log(`${label}: n=${N} p50=${p(0.5)} ms p95=${p(0.95)} ms max=${t[t.length - 1].toFixed(3)} ms`);
  rmSync(root, { recursive: true, force: true });
}
measure('key off', () => { delete process.env.BUILDER_EVENT_BUS_ON; });
const bus = require(join(W, 'scripts/lib/event-bus.cjs'));
measure('key on, lockEvents faults', (root) => { process.env.BUILDER_EVENT_BUS_ON = '1'; bus.configure({ root, lockEvents: 'faults', ctx: { cmd: 'overhead' } }); });
measure('key on, lockEvents all', (root) => { process.env.BUILDER_EVENT_BUS_ON = '1'; bus.configure({ root, lockEvents: 'all', ctx: { cmd: 'overhead' } }); });
console.log('dropped by this process:', bus.droppedCount ? bus.droppedCount() : 'n/a');
