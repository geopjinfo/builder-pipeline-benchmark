import type { Clock } from '../shared/clock.js';
import { systemClock } from '../shared/clock.js';
import type { Logger } from '../shared/logger.js';
import { silentLogger } from '../shared/logger.js';
import type { JobQueue } from './queue.js';
import type { JobPayload } from './types.js';

/**
 * A fixed schedule: each entry is enqueued once per period with the period key as the idempotency key, so a
 * scheduler that restarts never enqueues the same run twice. `tick()` is called by the server loop and by tests.
 */
export type Period = 'minute' | 'hour' | 'day';

export interface ScheduleEntry {
  type: string;
  period: Period;
  /** Payload builder; receives the period key (for example `2024-06-15` for a daily entry). */
  payload?: (periodKey: string, now: Date) => JobPayload;
}

export interface SchedulerOptions {
  clock?: Clock;
  logger?: Logger;
  entries: ScheduleEntry[];
}

export interface TickResult {
  periodKeys: Record<string, string>;
  enqueued: string[];
  skipped: string[];
}

export function periodKey(period: Period, now: Date): string {
  const iso = now.toISOString();
  switch (period) {
    case 'minute':
      return iso.slice(0, 16);
    case 'hour':
      return iso.slice(0, 13);
    case 'day':
      return iso.slice(0, 10);
    default: {
      const unreachable: never = period;
      throw new Error(`Unknown period ${String(unreachable)}`);
    }
  }
}

export class Scheduler {
  private readonly clock: Clock;
  private readonly logger: Logger;
  private readonly entries: ScheduleEntry[];
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly queue: JobQueue,
    options: SchedulerOptions,
  ) {
    this.clock = options.clock ?? systemClock;
    this.logger = options.logger ?? silentLogger;
    this.entries = options.entries;
    const types = new Set<string>();
    for (const entry of this.entries) {
      if (types.has(entry.type)) {
        throw new Error(`Schedule entry ${entry.type} is listed twice`);
      }
      types.add(entry.type);
    }
  }

  /** Enqueues every entry whose period has not been enqueued yet. Safe to call as often as wanted. */
  async tick(): Promise<TickResult> {
    const now = this.clock.now();
    const result: TickResult = { periodKeys: {}, enqueued: [], skipped: [] };
    for (const entry of this.entries) {
      const key = periodKey(entry.period, now);
      result.periodKeys[entry.type] = key;
      const { created } = await this.queue.enqueue(entry.type, entry.payload ? entry.payload(key, now) : {}, { idempotencyKey: `${entry.type}:${key}` });
      if (created) {
        result.enqueued.push(entry.type);
        this.logger.debug('scheduled job enqueued', { type: entry.type, periodKey: key });
      } else {
        result.skipped.push(entry.type);
      }
    }
    return result;
  }

  start(intervalMs = 60_000): void {
    if (this.timer) {
      return;
    }
    const run = (): void => {
      this.tick().catch((error: unknown) => {
        this.logger.error('scheduler tick failed', { error: error instanceof Error ? error.message : String(error) });
      });
    };
    run();
    this.timer = setInterval(run, intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  isRunning(): boolean {
    return this.timer !== undefined;
  }
}

/** The production schedule: materialize recurring rules once a day, dispatch webhooks every minute. */
export const defaultSchedule: ScheduleEntry[] = [
  { type: 'recurring.materialize', period: 'day', payload: (key) => ({ asOf: key }) },
  { type: 'webhooks.dispatch', period: 'minute', payload: () => ({ limit: 100 }) },
];
