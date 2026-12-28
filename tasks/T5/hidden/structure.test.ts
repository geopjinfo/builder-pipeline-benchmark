import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const root = new URL('../', import.meta.url);

async function load(path: string): Promise<Record<string, unknown>> {
  try {
    return (await import(new URL(path, root).href)) as Record<string, unknown>;
  } catch (error) {
    assert.fail(`${path} could not be imported: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function assertFunctions(moduleExports: Record<string, unknown>, names: string[], file: string): void {
  for (const name of names) {
    assert.equal(typeof moduleExports[name], 'function', `${file} should export a function named ${name}`);
  }
}

const renderers = ['renderMonthly', 'renderCategories', 'renderAccounts'];
const helpers = ['formatMoney', 'formatSignedMoney', 'formatPercent', 'formatMonth', 'truncate', 'renderTable', 'renderCsv'];

describe('report module split', () => {
  it('moves the text renderers to src/report/formats/text.ts', async () => {
    assertFunctions(await load('src/report/formats/text.ts'), renderers, 'formats/text.ts');
  });

  it('moves the json renderers to src/report/formats/json.ts', async () => {
    assertFunctions(await load('src/report/formats/json.ts'), renderers, 'formats/json.ts');
  });

  it('moves the csv renderers to src/report/formats/csv.ts', async () => {
    assertFunctions(await load('src/report/formats/csv.ts'), renderers, 'formats/csv.ts');
  });

  it('moves the shared formatting helpers to src/report/format.ts', async () => {
    assertFunctions(await load('src/report/format.ts'), helpers, 'format.ts');
  });

  it('keeps src/report/report.ts under 150 lines', () => {
    const source = readFileSync(new URL('src/report/report.ts', root), 'utf8');
    const lines = source.replace(/\n$/, '').split('\n').length;
    assert.ok(lines < 150, `report.ts has ${lines} lines`);
  });

  it('keeps renderReport, reportTitle and contentTypeFor in report.ts and re-exports the helpers', async () => {
    const report = await load('src/report/report.ts');
    assertFunctions(report, ['renderReport', 'reportTitle', 'contentTypeFor', ...helpers], 'report.ts');
    const format = await load('src/report/format.ts');
    for (const name of helpers) {
      assert.equal(report[name], format[name], `report.ts should re-export ${name} from format.ts`);
    }
  });
});
