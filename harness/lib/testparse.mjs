/**
 * Parse node:test TAP output into leaf tests { name, ok }. In node:test TAP, a parent's children print before the
 * parent's own ok line at a deeper indent, so an ok line that follows deeper ok lines is a parent and is skipped.
 */
export function parseTap(text) {
  const results = [];
  const re = /^(\s*)(not )?ok (\d+) - (.*?)(?: # (SKIP|TODO).*)?$/;
  let lastDepth = -1;
  for (const line of text.split('\n')) {
    const m = re.exec(line);
    if (!m) continue;
    const depth = m[1].length;
    const isParent = lastDepth > depth;
    lastDepth = depth;
    if (isParent || m[5]) continue;
    results.push({ name: m[4].trim(), ok: !m[2], depth });
  }
  return results;
}

export function summarise(results) {
  const total = results.length;
  const passed = results.filter((r) => r.ok).length;
  return { total, passed, failed: total - passed, rate: total ? passed / total : null, failedNames: results.filter((r) => !r.ok).map((r) => r.name) };
}
