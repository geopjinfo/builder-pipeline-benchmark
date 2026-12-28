export type CounterName =
  | 'enqueued'
  | 'deduplicated'
  | 'started'
  | 'succeeded'
  | 'failed'
  | 'retried'
  | 'timedOut'
  | 'dead';

export interface MetricsSnapshot extends Record<CounterName, number> {
  byType: Record<string, TypeMetrics>;
  totalDurationMs: number;
}

export interface TypeMetrics {
  started: number;
  succeeded: number;
  failed: number;
  totalDurationMs: number;
}

const counterNames: CounterName[] = [
  'enqueued',
  'deduplicated',
  'started',
  'succeeded',
  'failed',
  'retried',
  'timedOut',
  'dead',
];

export class JobMetrics {
  private counters: Record<CounterName, number> = JobMetrics.emptyCounters();
  private byType = new Map<string, TypeMetrics>();
  private totalDurationMs = 0;

  private static emptyCounters(): Record<CounterName, number> {
    const counters = {} as Record<CounterName, number>;
    for (const name of counterNames) {
      counters[name] = 0;
    }
    return counters;
  }

  private forType(type: string): TypeMetrics {
    let metrics = this.byType.get(type);
    if (!metrics) {
      metrics = { started: 0, succeeded: 0, failed: 0, totalDurationMs: 0 };
      this.byType.set(type, metrics);
    }
    return metrics;
  }

  increment(name: CounterName, by = 1): void {
    this.counters[name] += by;
  }

  get(name: CounterName): number {
    return this.counters[name];
  }

  recordStart(type: string): void {
    this.increment('started');
    this.forType(type).started += 1;
  }

  recordSuccess(type: string, durationMs: number): void {
    this.increment('succeeded');
    const metrics = this.forType(type);
    metrics.succeeded += 1;
    metrics.totalDurationMs += durationMs;
    this.totalDurationMs += durationMs;
  }

  recordFailure(type: string, durationMs: number): void {
    this.increment('failed');
    const metrics = this.forType(type);
    metrics.failed += 1;
    metrics.totalDurationMs += durationMs;
    this.totalDurationMs += durationMs;
  }

  snapshot(): MetricsSnapshot {
    const byType: Record<string, TypeMetrics> = {};
    for (const [type, metrics] of this.byType) {
      byType[type] = { ...metrics };
    }
    return { ...this.counters, byType, totalDurationMs: this.totalDurationMs };
  }

  reset(): void {
    this.counters = JobMetrics.emptyCounters();
    this.byType.clear();
    this.totalDurationMs = 0;
  }
}
