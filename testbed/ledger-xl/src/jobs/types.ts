export type JobStatus = 'pending' | 'running' | 'succeeded' | 'failed' | 'dead';

export type JobPayload = Record<string, unknown>;

export interface Job<P extends JobPayload = JobPayload> {
  id: string;
  type: string;
  payload: P;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  timeoutMs: number;
  runAt: string;
  idempotencyKey: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
}

export interface JobContext {
  jobId: string;
  attempt: number;
  maxAttempts: number;
  enqueuedAt: string;
}

export type JobHandler<P extends JobPayload = JobPayload, R = unknown> = (
  payload: P,
  context: JobContext,
) => Promise<R> | R;

export interface HandlerOptions {
  maxAttempts?: number;
  timeoutMs?: number;
}

export interface EnqueueOptions {
  idempotencyKey?: string;
  maxAttempts?: number;
  timeoutMs?: number;
  delayMs?: number;
}

export interface EnqueueResult<P extends JobPayload = JobPayload> {
  job: Job<P>;
  created: boolean;
}

export interface StatusCounts {
  pending: number;
  running: number;
  succeeded: number;
  failed: number;
  dead: number;
}

export interface JobStore {
  insert(job: Job): Promise<Job>;
  get(id: string): Promise<Job | undefined>;
  findByIdempotencyKey(type: string, key: string): Promise<Job | undefined>;
  claimNext(now: string): Promise<Job | undefined>;
  nextRunAt(): Promise<string | undefined>;
  update(job: Job): Promise<Job>;
  listByStatus(status: JobStatus, limit?: number): Promise<Job[]>;
  countByStatus(): Promise<StatusCounts>;
  clear(): Promise<void>;
}

export class JobTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(jobId: string, timeoutMs: number) {
    super(`Job ${jobId} timed out after ${timeoutMs}ms`);
    this.name = 'JobTimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

export class UnknownJobTypeError extends Error {
  readonly jobType: string;

  constructor(jobType: string) {
    super(`No handler registered for job type "${jobType}"`);
    this.name = 'UnknownJobTypeError';
    this.jobType = jobType;
  }
}

export function emptyStatusCounts(): StatusCounts {
  return { pending: 0, running: 0, succeeded: 0, failed: 0, dead: 0 };
}

export function isTerminal(status: JobStatus): boolean {
  return status === 'succeeded' || status === 'dead';
}
