#!/usr/bin/env node
/**
 * Copy one batch's records and reports into the project Library, and the task prompts beside them (REQ-1933).
 * usage: node harness/sync-library.mjs <batchDir> <libraryDir>
 * Excluded: the agent repos and grader clones (repo/, grade/, weak/, baseline/, node_modules/) and the task secrets
 * (hidden/, hidden-notes.md, reference.patch). No external tools: plain fs copies, so it runs anywhere Node runs.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const [batch, lib] = process.argv.slice(2);
if (!batch || !lib || !existsSync(batch)) { console.error('usage: sync-library.mjs <batchDir> <libraryDir>'); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
const dest = join(lib, basename(resolve(batch)));
const skipDirs = new Set(['repo', 'grade', 'weak', 'baseline', 'node_modules', 'hidden']);
const skipFiles = new Set(['reference.patch', 'hidden-notes.md']);
const filter = (src) => { const parts = src.split(sep); return !parts.some((p) => skipDirs.has(p)) && !skipFiles.has(basename(src)); };

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(resolve(batch), dest, { recursive: true, filter });
cpSync(join(here, '..', 'tasks'), join(dest, 'tasks-src'), { recursive: true, filter });
const r = spawnSync(process.execPath, [join(here, 'report.mjs'), dest, '--library', lib], { stdio: 'inherit' });
process.exit(r.status ?? 1);
