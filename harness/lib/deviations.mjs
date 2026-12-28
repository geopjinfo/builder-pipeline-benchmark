import { existsSync, readFileSync } from 'node:fs';

// The pre-registration promises that every protocol deviation is reported in comparison.md. The report reads them
// from the prereg's decision table, so a regenerated report keeps them: a row is a deviation when its decision text
// names one, says that the reading departs from an earlier rule, or records a change made during the run
// (hard-01 D148 and D149 read "during hard-01").
const DEVIATION = /deviation|departs from|during the run|during [a-z0-9]+-\d+\b/i;

export function deviationsIn(markdown) {
  const out = [];
  for (const line of markdown.split('\n')) {
    const m = /^\|\s*(D\d+)\s*\|(.*)\|\s*[^|]*\|\s*$/.exec(line);
    if (!m) continue;
    const text = m[2].trim();
    if (DEVIATION.test(text)) out.push({ id: m[1], text });
  }
  return out;
}

export function deviationsFor(preregPath) {
  if (!existsSync(preregPath)) return null;
  return deviationsIn(readFileSync(preregPath, 'utf8'));
}
