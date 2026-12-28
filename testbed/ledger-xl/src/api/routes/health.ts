import type { FastifyInstance } from 'fastify';
import type { Database } from '../../core/db.js';
import { queryOne } from '../../core/db.js';
import type { Clock } from '../../shared/clock.js';

export interface HealthRouteOptions {
  db: Database;
  clock: Clock;
  version: string;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  version: string;
  time: string;
  database: 'ok' | 'error';
}

export function checkDatabase(db: Database): boolean {
  try {
    const row = queryOne<{ ok: number }>(db, 'SELECT 1 AS ok');
    return row?.ok === 1;
  } catch {
    return false;
  }
}

export function registerHealthRoutes(app: FastifyInstance, options: HealthRouteOptions): void {
  app.get('/health', { config: { public: true } }, async (_request, reply) => {
    const databaseOk = checkDatabase(options.db);
    const body: HealthResponse = {
      status: databaseOk ? 'ok' : 'degraded',
      version: options.version,
      time: options.clock.now().toISOString(),
      database: databaseOk ? 'ok' : 'error',
    };
    return reply.status(databaseOk ? 200 : 503).send(body);
  });
}
