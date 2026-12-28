import Fastify, { type FastifyInstance, type RouteOptions } from 'fastify';
import type { Database } from '../core/db.js';
import { runMigrations } from '../core/migrations.js';
import { AuditLog } from '../core/audit.js';
import { EventOutbox } from '../core/events.js';
import { IdempotencyStore } from '../core/idempotency.js';
import { registerAuth } from './plugins/auth.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { generateRequestId, registerRequestId } from './plugins/request-id.js';
import { registerOpenApiRoute } from './routes/openapi.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerAuditRoutes } from './routes/audit.js';
import { registerEventRoutes } from './routes/events.js';
import { registerReportRoutes } from './routes/reports.js';
import {
  createRepositories,
  createServices,
  registerModuleRoutes,
  type ModuleContext,
  type Repositories,
  type Services,
} from '../modules/index.js';
import { systemClock, type Clock } from '../shared/clock.js';
import { createLogger, type Logger } from '../shared/logger.js';

export interface BuildAppOptions {
  /** Observes every route as it is registered (tests use it to compare the route table with the OpenAPI document). */
  onRoute?: (route: RouteOptions) => void;
  db: Database;
  clock?: Clock;
  logger?: Logger;
  version?: string;
  migrate?: boolean;
}

declare module 'fastify' {
  interface FastifyInstance {
    repos: Repositories;
    services: Services;
    audit: AuditLog;
    events: EventOutbox;
    idempotency: IdempotencyStore;
  }
}

export type LedgerApp = FastifyInstance;

export const appVersion = '0.4.0';

export function buildApp(options: BuildAppOptions): LedgerApp {
  const clock = options.clock ?? systemClock;
  const logger = options.logger ?? createLogger('info');
  const version = options.version ?? appVersion;

  if (options.migrate ?? true) {
    runMigrations(options.db);
  }

  const audit = new AuditLog(options.db, clock);
  const events = new EventOutbox(options.db, clock);
  const idempotency = new IdempotencyStore(options.db, clock);
  const repos = createRepositories(options.db, clock);
  const context: ModuleContext = { db: options.db, clock, logger, audit, events, idempotency, repos };
  const services = createServices(context);

  const app = Fastify({
    logger: false,
    genReqId: generateRequestId,
    requestIdHeader: false,
    bodyLimit: 256 * 1024,
  });

  app.decorate('repos', repos);
  app.decorate('services', services);
  app.decorate('audit', audit);
  app.decorate('events', events);
  app.decorate('idempotency', idempotency);

  if (options.onRoute) {
    app.addHook('onRoute', options.onRoute);
  }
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
  registerOpenApiRoute(app, { version });
  registerAuditRoutes(app, { audit });
  registerEventRoutes(app, { events });
  registerReportRoutes(app, { db: options.db, clock });
  registerModuleRoutes(app, { ...context, services });

  return app as LedgerApp;
}
