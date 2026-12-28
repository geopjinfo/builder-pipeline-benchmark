import { buildApp } from './app.js';
import { openDatabase } from '../core/db.js';
import { loadConfig } from '../shared/config.js';
import { createLogger } from '../shared/logger.js';
import { JobQueue } from '../jobs/queue.js';
import { SqliteJobStore } from '../jobs/store/sqlite.js';
import { Scheduler, defaultSchedule } from '../jobs/scheduler.js';
import { registerJobHandlers } from '../modules/index.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  const db = openDatabase({ path: config.databasePath });
  const app = buildApp({ db, logger });

  if (app.repos.apiKeys.count() === 0) {
    const issued = app.repos.apiKeys.issue('bootstrap', 'admin');
    logger.warn('no API keys found, issued a bootstrap admin key', { keyId: issued.key.id });
    process.stdout.write(`bootstrap api key: ${issued.secret}\n`);
  }

  const queue = new JobQueue({
    store: new SqliteJobStore(db),
    logger,
    pollIntervalMs: config.jobPollIntervalMs,
    concurrency: config.jobConcurrency,
  });
  registerJobHandlers(queue, { db, clock: app.services.clock, logger, repos: app.repos, services: app.services, audit: app.audit, events: app.events, idempotency: app.idempotency });
  queue.start();
  const scheduler = new Scheduler(queue, { logger, entries: defaultSchedule });
  scheduler.start();

  const shutdown = async (signal: string): Promise<void> => {
    logger.info('shutting down', { signal });
    scheduler.stop();
    await queue.stop();
    await app.close();
    db.close();
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));

  const address = await app.listen({ host: config.host, port: config.port });
  logger.info('listening', { address, database: config.databasePath });
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exit(1);
});
