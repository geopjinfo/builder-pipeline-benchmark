import Fastify, { type FastifyInstance } from 'fastify';
import type { Database } from './db.js';
import { runMigrations } from './migrations.js';
import { registerAuth } from './plugins/auth.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { generateRequestId, registerRequestId } from './plugins/request-id.js';
import { createRepositories, type Repositories } from './repositories/index.js';
import { registerAccountRoutes } from './routes/accounts.js';
import { registerEntryRoutes } from './routes/entries.js';
import { registerHealthRoutes } from './routes/health.js';
import { systemClock, type Clock } from '../shared/clock.js';
import { createLogger, type Logger } from '../shared/logger.js';

export interface BuildAppOptions {
  db: Database;
  clock?: Clock;
  logger?: Logger;
  version?: string;
  migrate?: boolean;
}

declare module 'fastify' {
  interface FastifyInstance {
    repos: Repositories;
  }
}

export type LedgerApp = FastifyInstance;

export const appVersion = '0.1.0';

export function buildApp(options: BuildAppOptions): LedgerApp {
  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? createLogger('info');
  const version = options.version ?? appVersion;

  if (options.migrate ?? true) {
    runMigrations(options.db);
  }

  const repos = createRepositories(options.db, clock);

  const app = Fastify({
    logger: false,
    genReqId: generateRequestId,
    requestIdHeader: false,
    bodyLimit: 64 * 1024,
  });

  app.decorate('repos', repos);

  registerRequestId(app);
  registerErrorHandler(app, logger);
  registerAuth(app, { apiKeys: repos.apiKeys });

  app.addHook('onResponse', async (request, reply) => {
    logger.debug('request completed', {
      requestId: request.id,
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      durationMs: Math.round(reply.elapsedTime),
    });
  });

  registerHealthRoutes(app, { db: options.db, clock, version });
  registerAccountRoutes(app, { repos, clock });
  registerEntryRoutes(app, { repos });

  return app as LedgerApp;
}
