import { buildApp } from './app.js';
import { openDatabase } from './db.js';
import { loadConfig } from '../shared/config.js';
import { createLogger } from '../shared/logger.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);
  const db = openDatabase({ path: config.databasePath });
  const app = buildApp({ db, logger });

  if (app.repos.apiKeys.count() === 0) {
    const issued = app.repos.apiKeys.issue('bootstrap');
    logger.warn('no API keys found, issued a bootstrap key', { apiKey: issued.secret });
  }

  const shutdown = async (signal: string): Promise<void> => {
    logger.info('shutting down', { signal });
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
