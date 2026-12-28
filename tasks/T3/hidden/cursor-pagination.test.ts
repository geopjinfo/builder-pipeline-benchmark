import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { Entry } from '../src/api/repositories/entries.js';
import { createAccount, createEntry, createTestApp, type TestContext } from '../test/helpers.js';

interface ListBody {
  data: Entry[];
  pagination: Record<string, unknown> & { nextCursor?: string | null };
}

async function list(ctx: TestContext, query: string): Promise<{ status: number; body: ListBody }> {
  const response = await ctx.app.inject({ method: 'GET', url: `/entries${query}`, headers: ctx.headers });
  return { status: response.statusCode, body: response.json<ListBody>() };
}

async function firstPage(ctx: TestContext, query = '?limit=10'): Promise<ListBody> {
  const { status, body } = await list(ctx, query);
  assert.equal(status, 200);
  return body;
}

/** Requests the first page, then follows nextCursor until it is null. Returns every page body. */
async function walk(ctx: TestContext, limit: number, filters = '', between?: (pageIndex: number) => Promise<void>): Promise<ListBody[]> {
  const pages: ListBody[] = [];
  let page = await firstPage(ctx, `?limit=${limit}${filters}`);
  pages.push(page);
  let guard = 0;
  while (page.pagination.nextCursor !== null) {
    const cursor = page.pagination.nextCursor;
    assert.equal(typeof cursor, 'string', 'nextCursor should be a string while pages remain');
    if (between) await between(pages.length);
    const { status, body } = await list(ctx, `?limit=${limit}&cursor=${encodeURIComponent(cursor as string)}${filters}`);
    assert.equal(status, 200, JSON.stringify(body));
    page = body;
    pages.push(page);
    guard += 1;
    assert.ok(guard < 50, 'cursor walk did not terminate');
  }
  return pages;
}

function ids(pages: ListBody[]): string[] {
  return pages.flatMap((page) => page.data.map((entry) => entry.id));
}

function day(index: number): string {
  return `2024-05-${String(index + 1).padStart(2, '0')}`;
}

describe('GET /entries cursor pagination', () => {
  let ctx: TestContext;
  let accountId: string;

  beforeEach(async () => {
    ctx = await createTestApp();
    accountId = (await createAccount(ctx)).id;
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function seed(count: number, overrides: (index: number) => Partial<{ occurredAt: string; category: string }> = (index) => ({ occurredAt: day(index) })): Promise<Entry[]> {
    const entries: Entry[] = [];
    for (let index = 0; index < count; index += 1) {
      entries.push(await createEntry(ctx, accountId, overrides(index)));
    }
    return entries;
  }

  it('rejects a request that sends both cursor and offset with a validation error', async () => {
    await seed(15);
    const first = await firstPage(ctx);
    const cursor = first.pagination.nextCursor;
    assert.equal(typeof cursor, 'string', 'first page should hand out a cursor');
    const { status, body } = await list(ctx, `?cursor=${encodeURIComponent(cursor as string)}&offset=5`);
    assert.equal(status, 400);
    assert.equal((body as unknown as { error: { code: string } }).error.code, 'validation_error');
    const zero = await list(ctx, `?cursor=${encodeURIComponent(cursor as string)}&offset=0`);
    assert.equal(zero.status, 400);
  });

  it('rejects an unknown or malformed cursor with a validation error', async () => {
    await seed(15);
    const first = await firstPage(ctx);
    const cursor = first.pagination.nextCursor as string;
    const valid = await list(ctx, `?cursor=${encodeURIComponent(cursor)}`);
    assert.equal(valid.status, 200, 'a cursor from the first page must be accepted');
    for (const bad of ['not-a-cursor', '!!!', `${cursor}corrupt`, encodeURIComponent('{"x":1}')]) {
      const { status, body } = await list(ctx, `?cursor=${bad}`);
      assert.equal(status, 400, `cursor ${bad} should be rejected`);
      assert.equal((body as unknown as { error: { code: string } }).error.code, 'validation_error');
    }
  });

  it('adds nextCursor to the first page while keeping limit, offset, total and hasMore', async () => {
    await seed(25);
    const first = await firstPage(ctx, '?limit=10');
    assert.equal(first.data.length, 10);
    const { nextCursor, ...rest } = first.pagination;
    assert.deepEqual(rest, { limit: 10, offset: 0, total: 25, hasMore: true });
    assert.equal(typeof nextCursor, 'string');
    assert.ok((nextCursor as string).length > 0);
  });

  it('returns null nextCursor on a first page that is also the last page', async () => {
    await seed(3);
    const first = await firstPage(ctx, '?limit=10');
    assert.equal(first.data.length, 3);
    assert.deepEqual(first.pagination, { limit: 10, offset: 0, total: 3, hasMore: false, nextCursor: null });
  });

  it('returns limit, hasMore and nextCursor but no offset or total on a cursor page', async () => {
    const created = await seed(25);
    const first = await firstPage(ctx, '?limit=10');
    const { status, body } = await list(ctx, `?limit=10&cursor=${encodeURIComponent(first.pagination.nextCursor as string)}`);
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(body.pagination).sort(), ['hasMore', 'limit', 'nextCursor']);
    assert.equal(body.pagination.limit, 10);
    assert.equal(body.pagination.hasMore, true);
    assert.equal(typeof body.pagination.nextCursor, 'string');
    assert.equal(body.data.length, 10);
    const sample = body.data[0]!;
    const original = created.find((entry) => entry.id === sample.id);
    assert.ok(original, 'cursor page should return real entries');
    assert.deepEqual(sample, original);
    assert.deepEqual(Object.keys(sample).sort(), Object.keys(created[0]!).sort());
  });

  it('walks every page with cursors and returns each entry exactly once', async () => {
    const created = await seed(25);
    const pages = await walk(ctx, 10);
    assert.deepEqual(pages.map((page) => page.data.length), [10, 10, 5]);
    const seen = ids(pages);
    assert.equal(new Set(seen).size, 25, 'no entry should be returned twice');
    assert.deepEqual([...seen].sort(), created.map((entry) => entry.id).sort());
    const dates = pages.flatMap((page) => page.data.map((entry) => entry.occurredAt));
    assert.deepEqual(dates, [...dates].sort().reverse(), 'cursor pages keep the newest-first order');
  });

  it('respects the limit on cursor pages and reports hasMore false with a null cursor on the last page', async () => {
    await seed(12);
    const pages = await walk(ctx, 5);
    assert.deepEqual(pages.map((page) => page.data.length), [5, 5, 2]);
    for (const page of pages.slice(1)) {
      assert.equal(page.pagination.limit, 5);
    }
    const last = pages[pages.length - 1]!;
    assert.equal(last.pagination.hasMore, false);
    assert.equal(last.pagination.nextCursor, null);
    for (const page of pages.slice(0, -1)) {
      assert.equal(page.pagination.hasMore, true);
    }
  });

  it('keeps a stable total order across pages when entries share the same date', async () => {
    // 25 entries, all with the same occurredAt and (manual clock) the same createdAt.
    const created = await seed(25, () => ({ occurredAt: '2024-05-10' }));
    const pages = await walk(ctx, 10);
    const seen = ids(pages);
    assert.equal(seen.length, 25);
    assert.equal(new Set(seen).size, 25, 'ties on the sort key must not produce duplicates or gaps');
    assert.deepEqual([...seen].sort(), created.map((entry) => entry.id).sort());
    const ascending = [...seen].sort();
    const descending = [...ascending].reverse();
    assert.ok(
      seen.every((id, index) => id === ascending[index]) || seen.every((id, index) => id === descending[index]),
      'entries with equal sort keys should be ordered by id as the tiebreak',
    );
  });

  it('does not skip or repeat entries when an entry is inserted before the current position mid-walk', async () => {
    const created = await seed(25);
    const inserted: Entry[] = [];
    const pages = await walk(ctx, 10, '', async (pageIndex) => {
      if (pageIndex === 1) {
        // Newer than everything already returned: it would shift an offset walk by one.
        inserted.push(await createEntry(ctx, accountId, { occurredAt: '2024-05-30' }));
        inserted.push(await createEntry(ctx, accountId, { occurredAt: '2024-05-26' }));
      }
    });
    const seen = ids(pages);
    assert.equal(new Set(seen).size, seen.length, 'no entry may be returned twice');
    for (const entry of created) {
      assert.equal(seen.filter((id) => id === entry.id).length, 1, `entry ${entry.occurredAt} should appear exactly once`);
    }
    for (const entry of inserted) {
      assert.ok(!seen.includes(entry.id), 'an entry inserted before the current position is not reached by the walk');
    }
  });

  it('applies the filters on cursor pages', async () => {
    const other = await createAccount(ctx, { name: 'Card', type: 'liability' });
    const food: Entry[] = [];
    for (let index = 0; index < 12; index += 1) {
      food.push(await createEntry(ctx, accountId, { category: 'food', occurredAt: day(index) }));
      await createEntry(ctx, accountId, { category: 'rent', occurredAt: day(index) });
      await createEntry(ctx, other.id, { category: 'food', occurredAt: day(index) });
    }
    const byCategory = await walk(ctx, 5, `&category=food&accountId=${accountId}`);
    const seen = ids(byCategory);
    assert.deepEqual(byCategory.map((page) => page.data.length), [5, 5, 2]);
    assert.deepEqual([...seen].sort(), food.map((entry) => entry.id).sort());
    for (const page of byCategory) {
      for (const entry of page.data) {
        assert.equal(entry.category, 'food');
        assert.equal(entry.accountId, accountId);
      }
    }

    const byRange = await walk(ctx, 4, '&from=2024-05-03&to=2024-05-08');
    const dates = byRange.flatMap((page) => page.data.map((entry) => entry.occurredAt));
    assert.equal(dates.length, 18);
    assert.ok(dates.every((date) => date >= '2024-05-03' && date <= '2024-05-08'));
  });

  it('leaves a plain limit/offset response unchanged apart from nextCursor', async () => {
    await seed(5);
    const offsetPage = await firstPage(ctx, '?limit=2&offset=4');
    assert.equal(offsetPage.data.length, 1);
    assert.equal(offsetPage.data[0]!.occurredAt, '2024-05-01');
    const { nextCursor: _ignored, ...rest } = offsetPage.pagination;
    assert.deepEqual(rest, { limit: 2, offset: 4, total: 5, hasMore: false });

    const defaults = await firstPage(ctx, '');
    assert.equal(defaults.data.length, 5);
    assert.deepEqual(defaults.pagination, { limit: 20, offset: 0, total: 5, hasMore: false, nextCursor: null });

    const first = await firstPage(ctx, '?limit=2');
    assert.deepEqual(first.data.map((entry) => entry.occurredAt), ['2024-05-05', '2024-05-04']);
    const { nextCursor, ...firstRest } = first.pagination;
    assert.deepEqual(firstRest, { limit: 2, offset: 0, total: 5, hasMore: true });
    assert.equal(typeof nextCursor, 'string');
  });

  it('still validates limit and offset as before while accepting a cursor without offset', async () => {
    await seed(3);
    const tooBig = await list(ctx, '?limit=500');
    assert.equal(tooBig.status, 400);
    const negative = await list(ctx, '?offset=-1');
    assert.equal(negative.status, 400);
    const first = await firstPage(ctx, '?limit=2');
    const page = await list(ctx, `?cursor=${encodeURIComponent(first.pagination.nextCursor as string)}&limit=2`);
    assert.equal(page.status, 200);
    assert.equal(page.body.data.length, 1);
    assert.equal(page.body.pagination.nextCursor, null);
  });
});
