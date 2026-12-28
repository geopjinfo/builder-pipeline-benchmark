import { randomUUID } from 'node:crypto';
import { systemClock, type Clock } from '../shared/clock.js';
import { errorMessage } from '../shared/errors.js';
import { silentLogger, type Logger } from '../shared/logger.js';
import { backoffDelay, defaultBackoff, validateBackoff, type BackoffOptions } from './backoff.js';
import { JobMetrics } from './metrics.js';
import { MemoryJobStore } from './store/memory.js';
import { withTimeout } from './timeout.js';
import {
  JobTimeoutError,
  UnknownJobTypeError,
  type EnqueueOptions,
  type EnqueueResult,
  type HandlerOptions,
  type Job,
  type JobContext,
  type JobHandler,
  type JobPayload,
  type JobStore,
  type StatusCounts,
} from './types.js';

export interface JobQueueOptions {
  store?: JobStore;
  clock?: Clock;
  logger?: Logger;
  maxAttempts?: number;
  timeoutMs?: number;
  backoff?: Partial<BackoffOptions>;
  concurrency?: number;
  pollIntervalMs?: number;
}

interface Registration {
  handler: JobHandler;
  options: HandlerOptions;
}

export interface DrainOptions {
  maxJobs?: number;
}

export class JobQueue {
  readonly store: JobStore;
  readonly metrics = new JobMetrics();

  private readonly clock: Clock;
  private readonly logger: Logger;
  private readonly maxAttempts: number;
  private readonly timeoutMs: number;
  private readonly backoff: BackoffOptions;
  private readonly concurrency: number;
  private readonly pollIntervalMs: number;
  private readonly handlers = new Map<string, Registration>();
  private readonly inFlight = new Set<Promise<void>>();
  private running = false;
  private loop: Promise<void> | undefined;

  constructor(options: JobQueueOptions = {}) {
    this.store = options.store ?? new MemoryJobStore();
    this.clock = options.clock ?? systemClock;
    this.logger = options.logger ?? silentLogger;
    this.maxAttempts = options.maxAttempts ?? 3;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.backoff = { ...defaultBackoff, ...options.backoff };
    validateBackoff(this.backoff);
    this.concurrency = Math.max(1, options.concurrency ?? 1);
    this.pollIntervalMs = Math.max(1, options.pollIntervalMs ?? 250);
  }

  register<P extends JobPayload>(type: string, handler: JobHandler<P>, options: HandlerOptions = {}): void {
    if (this.handlers.has(type)) {
      throw new Error(`A handler is already registered for job type "${type}"`);
    }
    this.handlers.set(type, { handler: handler as JobHandler, options });
  }

  unregister(type: string): boolean {
    return this.handlers.delete(type);
  }

  hasHandler(type: string): boolean {
    return this.handlers.has(type);
  }

  registeredTypes(): string[] {
    return [...this.handlers.keys()].sort();
  }

  async enqueue<P extends JobPayload>(type: string, payload: P, options: EnqueueOptions = {}): Promise<EnqueueResult<P>> {
    if (options.idempotencyKey !== undefined) {
      const existing = await this.store.findByIdempotencyKey(type, options.idempotencyKey);
      if (existing) {
        this.metrics.increment('deduplicated');
        return { job: existing as Job<P>, created: false };
      }
    }

    const registration = this.handlers.get(type);
    const now = this.clock.now();
    const runAt = new Date(now.getTime() + Math.max(0, options.delayMs ?? 0));
    const job: Job<P> = {
      id: randomUUID(),
      type,
      payload,
      status: 'pending',
      attempts: 0,
      maxAttempts: options.maxAttempts ?? registration?.options.maxAttempts ?? this.maxAttempts,
      timeoutMs: options.timeoutMs ?? registration?.options.timeoutMs ?? this.timeoutMs,
      runAt: runAt.toISOString(),
      idempotencyKey: options.idempotencyKey ?? null,
      lastError: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      finishedAt: null,
    };

    await this.store.insert(job);
    this.metrics.increment('enqueued');
    this.logger.debug('job enqueued', { jobId: job.id, type, runAt: job.runAt });
    return { job, created: true };
  }

  async getJob(id: string): Promise<Job | undefined> {
    return this.store.get(id);
  }

  async deadLetters(limit = 100): Promise<Job[]> {
    return this.store.listByStatus('dead', limit);
  }

  async counts(): Promise<StatusCounts> {
    return this.store.countByStatus();
  }

  async retryDead(id: string): Promise<Job | undefined> {
    const job = await this.store.get(id);
    if (!job || job.status !== 'dead') {
      return undefined;
    }
    const now = this.clock.now().toISOString();
    const revived: Job = {
      ...job,
      status: 'pending',
      attempts: 0,
      runAt: now,
      lastError: null,
      updatedAt: now,
      finishedAt: null,
    };
    return this.store.update(revived);
  }

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.loop = this.runLoop();
  }

  async stop(): Promise<void> {
    this.running = false;
    await this.loop;
    this.loop = undefined;
    await Promise.allSettled([...this.inFlight]);
  }

  isRunning(): boolean {
    return this.running;
  }

  async drain(options: DrainOptions = {}): Promise<number> {
    const maxJobs = options.maxJobs ?? Number.POSITIVE_INFINITY;
    let processed = 0;

    while (processed < maxJobs) {
      const job = await this.store.claimNext(this.clock.now().toISOString());
      if (job) {
        await this.process(job);
        processed += 1;
        continue;
      }

      const next = await this.store.nextRunAt();
      if (next === undefined) {
        break;
      }
      const waitMs = new Date(next).getTime() - this.clock.now().getTime();
      await this.clock.sleep(Math.max(1, waitMs));
    }

    return processed;
  }

  async processOne(): Promise<boolean> {
    const job = await this.store.claimNext(this.clock.now().toISOString());
    if (!job) {
      return false;
    }
    await this.process(job);
    return true;
  }

  private async runLoop(): Promise<void> {
    while (this.running) {
      let claimed = false;
      while (this.running && this.inFlight.size < this.concurrency) {
        const job = await this.store.claimNext(this.clock.now().toISOString());
        if (!job) {
          break;
        }
        claimed = true;
        const task = this.process(job).finally(() => {
          this.inFlight.delete(task);
        });
        this.inFlight.add(task);
      }
      if (!claimed) {
        await this.clock.sleep(this.pollIntervalMs);
      } else if (this.inFlight.size >= this.concurrency) {
        await Promise.race([...this.inFlight]);
      }
    }
  }

  private async process(job: Job): Promise<void> {
    const registration = this.handlers.get(job.type);
    const startedAt = this.clock.now();
    const attempt = job.attempts + 1;
    const context: JobContext = {
      jobId: job.id,
      attempt,
      maxAttempts: job.maxAttempts,
      enqueuedAt: job.createdAt,
    };

    this.metrics.recordStart(job.type);
    this.logger.debug('job started', { jobId: job.id, type: job.type, attempt });

    if (!registration) {
      await this.fail(job, attempt, new UnknownJobTypeError(job.type), startedAt);
      return;
    }

    try {
      const execution = Promise.resolve().then(() => registration.handler(job.payload, context));
      await withTimeout(execution, job.timeoutMs, job.id);
      await this.succeed(job, attempt, startedAt);
    } catch (error) {
      await this.fail(job, attempt, error, startedAt);
    }
  }

  private async succeed(job: Job, attempt: number, startedAt: Date): Promise<void> {
    const now = this.clock.now();
    const durationMs = now.getTime() - startedAt.getTime();
    await this.store.update({
      ...job,
      status: 'succeeded',
      attempts: attempt,
      lastError: null,
      updatedAt: now.toISOString(),
      finishedAt: now.toISOString(),
    });
    this.metrics.recordSuccess(job.type, durationMs);
    this.logger.info('job succeeded', { jobId: job.id, type: job.type, attempt, durationMs });
  }

  private async fail(job: Job, attempt: number, error: unknown, startedAt: Date): Promise<void> {
    const now = this.clock.now();
    const durationMs = now.getTime() - startedAt.getTime();
    const message = errorMessage(error);
    const timedOut = error instanceof JobTimeoutError;
    const unknownType = error instanceof UnknownJobTypeError;

    this.metrics.recordFailure(job.type, durationMs);
    if (timedOut) {
      this.metrics.increment('timedOut');
    }

    const exhausted = attempt >= job.maxAttempts || unknownType;
    if (exhausted) {
      await this.store.update({
        ...job,
        status: 'dead',
        attempts: attempt,
        lastError: message,
        updatedAt: now.toISOString(),
        finishedAt: now.toISOString(),
      });
      this.metrics.increment('dead');
      this.logger.warn('job moved to dead letters', { jobId: job.id, type: job.type, attempt, error: message });
      return;
    }

    const delayMs = backoffDelay(attempt, this.backoff);
    const runAt = new Date(now.getTime() + delayMs);
    await this.store.update({
      ...job,
      status: 'pending',
      attempts: attempt,
      lastError: message,
      runAt: runAt.toISOString(),
      updatedAt: now.toISOString(),
      finishedAt: null,
    });
    this.metrics.increment('retried');
    this.logger.warn('job failed, retry scheduled', {
      jobId: job.id,
      type: job.type,
      attempt,
      error: message,
      runAt: runAt.toISOString(),
    });
  }
}

export function createJobQueue(options: JobQueueOptions = {}): JobQueue {
  return new JobQueue(options);
}
