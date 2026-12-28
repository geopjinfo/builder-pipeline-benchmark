import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { AuditLog } from '../../src/core/audit.js';
import { execute, openMemoryDatabase, queryAll, queryCounter, queryOne, transaction, type Database } from '../../src/core/db.js';
import { EventOutbox } from '../../src/core/events.js';
import { hashRequest, IdempotencyStore } from '../../src/core/idempotency.js';
import { migrations, pendingMigrations, runMigrations, tableNames } from '../../src/core/migrations.js';
import { formatIssues, pageQuerySchema, parseWith, toListResponse } from '../../src/core/schemas.js';
import { createManualClock } from '../../src/shared/clock.js';
import { AppError, errorCatalogue, errorCodes } from '../../src/shared/errors.js';

describe('core database helpers', () => {
  let db: Database;

  beforeEach(() => {
    db = openMemoryDatabase();
    runMigrations(db);
  });

  afterEach(() => {
    db.close();
  });

  it('runs every migration once, in version order, with unique versions', () => {
    const versions = migrations.map((m) => m.version);
    assert.deepEqual(versions, [...versions].sort((a, b) => a - b));
    assert.equal(new Set(versions).size, versions.length);
    assert.deepEqual(pendingMigrations(db), []);
    const tables = tableNames(db);
    for (const table of ['accounts', 'entries', 'api_keys', 'jobs', 'invoices', 'payments', 'webhooks', 'webhook_deliveries', 'audit_log', 'domain_events', 'idempotency_keys']) {
      assert.ok(tables.includes(table), table);
    }
  });

  it('counts queries and rolls a transaction back on error', () => {
    const counter = queryCounter(db);
    counter.reset();
    execute(db, "INSERT INTO tags (id, name, color, created_at, updated_at) VALUES ('t1', 'a', '#000000', 'x', 'x')");
    assert.equal(counter.count(), 1);
    assert.throws(() =>
      transaction(db, () => {
        execute(db, "INSERT INTO tags (id, name, color, created_at, updated_at) VALUES ('t2', 'b', '#000000', 'x', 'x')");
        throw new Error('boom');
      }),
    );
    assert.equal(queryOne<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM tags')?.n, 1);
    const nested = transaction(db, () => transaction(db, () => queryAll(db, 'SELECT 1 AS one').length));
    assert.equal(nested, 1);
    assert.ok(counter.count() >= 4);
    assert.ok(counter.statements().some((row) => row.sql.startsWith('SELECT COUNT(*)')));
  });

  it('records audit rows with before and after, and lists them by actor and action', () => {
    const clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
    const audit = new AuditLog(db, clock);
    const actor = { kind: 'api-key' as const, id: 'k1' };
    audit.record({ actor, action: 'account.created', entityType: 'account', entityId: 'a1', after: { name: 'x' }, requestId: 'r1' });
    clock.advance(1000);
    audit.record({ actor, action: 'account.updated', entityType: 'account', entityId: 'a1', before: { name: 'x' }, after: { name: 'y' } });
    audit.record({ actor: { kind: 'job', id: 'recurring.materialize' }, action: 'entry.created', entityType: 'entry', entityId: 'e1' });
    const rows = audit.forEntity('account', 'a1');
    assert.deepEqual(rows.map((row) => row.action), ['account.created', 'account.updated']);
    assert.deepEqual(rows[1]?.before, { name: 'x' });
    assert.equal(rows[0]?.requestId, 'r1');
    assert.equal(audit.list({ actorId: 'k1', limit: 10, offset: 0 }).total, 2);
    assert.equal(audit.list({ action: 'entry.created', limit: 10, offset: 0 }).items[0]?.actorKind, 'job');
    assert.equal(audit.count(), 3);
  });

  it('keeps domain events until they are marked published', () => {
    const outbox = new EventOutbox(db, createManualClock());
    const event = outbox.publish('account.created', 'account', 'a1', { name: 'x' });
    outbox.publish('account.deleted', 'account', 'a1', { id: 'a1' });
    assert.equal(outbox.unpublished().length, 2);
    outbox.markPublished(event.id);
    assert.deepEqual(outbox.unpublished().map((e) => e.name), ['account.deleted']);
    assert.equal(outbox.forEntity('account', 'a1').length, 2);
    assert.equal(outbox.byName('account.created')[0]?.publishedAt !== null, true);
    assert.equal(outbox.count(), 2);
  });

  it('stores one reply per route and key and purges old keys', () => {
    const clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
    const store = new IdempotencyStore(db, clock);
    const hash = hashRequest({ a: 1 });
    assert.equal(hash, hashRequest({ a: 1 }));
    assert.notEqual(hash, hashRequest({ a: 2 }));
    store.save('POST /payments', 'k', hash, 201, { id: 'p1' });
    assert.deepEqual(store.find('POST /payments', 'k')?.body, { id: 'p1' });
    assert.equal(store.find('POST /transfers', 'k'), undefined);
    clock.advance(48 * 3600 * 1000);
    assert.equal(store.purgeOlderThan(new Date(clock.now().getTime() - 3600 * 1000).toISOString()), 1);
    assert.equal(store.find('POST /payments', 'k'), undefined);
  });
});

describe('core schemas and errors', () => {
  it('parses page queries with defaults and reports issues by path', () => {
    assert.deepEqual(parseWith(pageQuerySchema, {}, 'query'), { limit: 20, offset: 0 });
    assert.throws(() => parseWith(pageQuerySchema, { limit: 1000 }, 'query'), (error: unknown) => error instanceof AppError && error.code === 'validation_error');
    const result = pageQuerySchema.safeParse({ limit: 'x' });
    assert.equal(result.success, false);
    if (!result.success) {
      assert.deepEqual(formatIssues(result.error).map((i) => i.path), ['limit']);
    }
    assert.deepEqual(toListResponse({ items: [1, 2], total: 5 }, { limit: 2, offset: 0 }), { data: [1, 2], pagination: { limit: 2, offset: 0, total: 5, hasMore: true } });
  });

  it('maps every catalogue code to a status and keeps the body shape', () => {
    for (const code of errorCodes) {
      const status = errorCatalogue[code].status;
      assert.ok(status >= 400 && status < 600, code);
      const error = new AppError(code, 'm');
      assert.equal(error.statusCode, status);
      assert.deepEqual(error.toBody(), { error: { code, message: 'm' } });
    }
    assert.equal(new AppError('bad_request', 'too big', undefined, 413).statusCode, 413);
  });
});
