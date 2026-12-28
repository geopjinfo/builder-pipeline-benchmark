import {
  emptyStatusCounts,
  type Job,
  type JobStatus,
  type JobStore,
  type StatusCounts,
} from '../types.js';

function cloneJob(job: Job): Job {
  return { ...job, payload: structuredClone(job.payload) };
}

export class MemoryJobStore implements JobStore {
  private readonly jobs = new Map<string, Job>();
  private sequence = 0;
  private readonly order = new Map<string, number>();

  async insert(job: Job): Promise<Job> {
    if (this.jobs.has(job.id)) {
      throw new Error(`Job ${job.id} already exists`);
    }
    if (job.idempotencyKey !== null) {
      const existing = await this.findByIdempotencyKey(job.type, job.idempotencyKey);
      if (existing) {
        throw new Error(`Job with idempotency key "${job.idempotencyKey}" already exists for type "${job.type}"`);
      }
    }
    this.sequence += 1;
    this.order.set(job.id, this.sequence);
    this.jobs.set(job.id, cloneJob(job));
    return cloneJob(job);
  }

  async get(id: string): Promise<Job | undefined> {
    const job = this.jobs.get(id);
    return job ? cloneJob(job) : undefined;
  }

  async findByIdempotencyKey(type: string, key: string): Promise<Job | undefined> {
    for (const job of this.jobs.values()) {
      if (job.type === type && job.idempotencyKey === key) {
        return cloneJob(job);
      }
    }
    return undefined;
  }

  private runnable(now: string): Job[] {
    const candidates: Job[] = [];
    for (const job of this.jobs.values()) {
      if (job.status === 'pending' && job.runAt <= now) {
        candidates.push(job);
      }
    }
    candidates.sort((a, b) => {
      if (a.runAt !== b.runAt) {
        return a.runAt < b.runAt ? -1 : 1;
      }
      return (this.order.get(a.id) ?? 0) - (this.order.get(b.id) ?? 0);
    });
    return candidates;
  }

  async claimNext(now: string): Promise<Job | undefined> {
    const next = this.runnable(now)[0];
    if (!next) {
      return undefined;
    }
    next.status = 'running';
    next.updatedAt = now;
    return cloneJob(next);
  }

  async nextRunAt(): Promise<string | undefined> {
    let earliest: string | undefined;
    for (const job of this.jobs.values()) {
      if (job.status === 'pending' && (earliest === undefined || job.runAt < earliest)) {
        earliest = job.runAt;
      }
    }
    return earliest;
  }

  async update(job: Job): Promise<Job> {
    if (!this.jobs.has(job.id)) {
      throw new Error(`Job ${job.id} does not exist`);
    }
    this.jobs.set(job.id, cloneJob(job));
    return cloneJob(job);
  }

  async listByStatus(status: JobStatus, limit = 100): Promise<Job[]> {
    const result: Job[] = [];
    for (const job of this.jobs.values()) {
      if (job.status === status) {
        result.push(cloneJob(job));
      }
    }
    result.sort((a, b) => (this.order.get(a.id) ?? 0) - (this.order.get(b.id) ?? 0));
    return result.slice(0, limit);
  }

  async countByStatus(): Promise<StatusCounts> {
    const counts = emptyStatusCounts();
    for (const job of this.jobs.values()) {
      counts[job.status] += 1;
    }
    return counts;
  }

  async clear(): Promise<void> {
    this.jobs.clear();
    this.order.clear();
    this.sequence = 0;
  }

  size(): number {
    return this.jobs.size;
  }
}
