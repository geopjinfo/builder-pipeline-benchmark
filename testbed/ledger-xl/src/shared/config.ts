import { isLogLevel, type LogLevel } from './logger.js';

export interface Config {
  host: string;
  port: number;
  databasePath: string;
  logLevel: LogLevel;
  jobPollIntervalMs: number;
  jobConcurrency: number;
}

export type Env = Record<string, string | undefined>;

const defaults: Config = {
  host: '0.0.0.0',
  port: 3000,
  databasePath: 'data/ledger.db',
  logLevel: 'info',
  jobPollIntervalMs: 500,
  jobConcurrency: 2,
};

function readInteger(env: Env, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${name} must be a non-negative integer, got "${raw}"`);
  }
  return parsed;
}

function readLogLevel(env: Env, fallback: LogLevel): LogLevel {
  const raw = env['LOG_LEVEL'];
  if (raw === undefined || raw === '') {
    return fallback;
  }
  if (!isLogLevel(raw)) {
    throw new Error(`LOG_LEVEL must be one of debug, info, warn, error, silent, got "${raw}"`);
  }
  return raw;
}

export function loadConfig(env: Env = process.env): Config {
  return {
    host: env['HOST'] || defaults.host,
    port: readInteger(env, 'PORT', defaults.port),
    databasePath: env['DATABASE_PATH'] || defaults.databasePath,
    logLevel: readLogLevel(env, defaults.logLevel),
    jobPollIntervalMs: readInteger(env, 'JOB_POLL_INTERVAL_MS', defaults.jobPollIntervalMs),
    jobConcurrency: Math.max(1, readInteger(env, 'JOB_CONCURRENCY', defaults.jobConcurrency)),
  };
}
