import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createManualClock, monthKey, parseIsoDate, systemClock } from '../../src/shared/clock.js';
import { loadConfig } from '../../src/shared/config.js';
import { AppError, NotFoundError, ValidationError, errorMessage, isAppError, toError } from '../../src/shared/errors.js';
import { createLogger, createMemorySink } from '../../src/shared/logger.js';

describe('config', () => {
  it('uses defaults when the environment is empty', () => {
    const config = loadConfig({});
    assert.equal(config.port, 3000);
    assert.equal(config.host, '0.0.0.0');
    assert.equal(config.databasePath, 'data/ledger.db');
    assert.equal(config.logLevel, 'info');
    assert.equal(config.jobConcurrency, 2);
  });

  it('reads and validates environment values', () => {
    const config = loadConfig({ PORT: '8080', LOG_LEVEL: 'debug', DATABASE_PATH: '/tmp/x.db', JOB_CONCURRENCY: '0' });
    assert.equal(config.port, 8080);
    assert.equal(config.logLevel, 'debug');
    assert.equal(config.databasePath, '/tmp/x.db');
    assert.equal(config.jobConcurrency, 1);
    assert.throws(() => loadConfig({ PORT: 'abc' }), /PORT must be/);
    assert.throws(() => loadConfig({ LOG_LEVEL: 'loud' }), /LOG_LEVEL must be/);
  });
});

describe('clock', () => {
  it('advances a manual clock through sleep', async () => {
    const clock = createManualClock(new Date('2024-01-01T00:00:00.000Z'));
    await clock.sleep(1500);
    clock.advance(500);
    assert.equal(clock.now().toISOString(), '2024-01-01T00:00:02.000Z');
    clock.set(new Date('2025-01-01T00:00:00.000Z'));
    assert.equal(monthKey(clock.now()), '2025-01');
  });

  it('parses dates and reports the current time', () => {
    assert.equal(parseIsoDate('not a date'), undefined);
    assert.equal(parseIsoDate('2024-03-04')?.toISOString(), '2024-03-04T00:00:00.000Z');
    assert.ok(Math.abs(systemClock.now().getTime() - Date.now()) < 1000);
  });
});

describe('errors', () => {
  it('builds response bodies', () => {
    const error = new ValidationError('Invalid body', [{ path: 'name', message: 'required' }]);
    assert.equal(error.statusCode, 400);
    assert.deepEqual(error.toBody(), {
      error: { code: 'validation_error', message: 'Invalid body', details: [{ path: 'name', message: 'required' }] },
    });
    assert.deepEqual(new NotFoundError('Account', 'x').toBody(), {
      error: { code: 'not_found', message: 'Account x not found' },
    });
    assert.equal(new NotFoundError('Account').message, 'Account not found');
  });

  it('identifies and converts errors', () => {
    assert.equal(isAppError(new AppError(500, 'internal_error', 'x')), true);
    assert.equal(isAppError(new Error('x')), false);
    assert.equal(errorMessage('plain'), 'plain');
    assert.equal(errorMessage(new Error('wrapped')), 'wrapped');
    assert.equal(toError(42).message, '42');
  });
});

describe('logger', () => {
  it('filters by level and includes bindings', () => {
    const sink = createMemorySink();
    const logger = createLogger('info', sink).child({ service: 'api' });
    logger.debug('hidden');
    logger.info('started', { port: 3000 });
    logger.error('failed', { error: new Error('boom'), skipped: undefined });
    assert.equal(sink.lines.length, 2);
    assert.match(sink.lines[0] ?? '', /INFO {2}started service="api" port=3000$/);
    assert.match(sink.lines[1] ?? '', /ERROR failed service="api" error="boom"$/);
  });
});
