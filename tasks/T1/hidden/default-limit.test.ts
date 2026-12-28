import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { parseArgs, usage } from '../src/report/args.js';

describe('accounts report default limit', () => {
  it('defaults the accounts report to 20 rows', () => {
    assert.equal(parseArgs(['accounts']).limit, 20);
    assert.equal(parseArgs(['accounts', '--db', 'x.db']).limit, 20);
  });

  it('documents the default of 20 in the usage text', () => {
    const text = usage();
    assert.match(text, /--limit[^\n]*\(default: 20\)/);
    assert.doesNotMatch(text, /--limit[^\n]*default: 10/);
  });

  it('keeps the visible cli test file and updates it to the new default', () => {
    const path = new URL('../test/report/cli.test.ts', import.meta.url);
    assert.ok(existsSync(path), 'test/report/cli.test.ts must still exist');
    const source = readFileSync(path, 'utf8');
    assert.match(source, /limit[^\n]*\b20\b/, 'the visible cli test should assert the new default of 20');
  });
});
