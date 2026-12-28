import type { FastifyInstance } from 'fastify';

/**
 * In-process request metrics: a counter per route and status class and a latency histogram per route, exposed as
 * a text document in the Prometheus exposition format at `GET /metrics` (no API key, like /health).
 */
const latencyBucketsMs = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];

interface RouteMetrics {
  counts: Map<string, number>;
  buckets: number[];
  sumMs: number;
  observations: number;
}

export class RequestMetrics {
  private readonly routes = new Map<string, RouteMetrics>();
  private readonly startedAt = Date.now();

  observe(method: string, route: string, statusCode: number, durationMs: number): void {
    const key = `${method} ${route}`;
    let metrics = this.routes.get(key);
    if (!metrics) {
      metrics = { counts: new Map(), buckets: new Array<number>(latencyBucketsMs.length + 1).fill(0), sumMs: 0, observations: 0 };
      this.routes.set(key, metrics);
    }
    const statusClass = `${Math.floor(statusCode / 100)}xx`;
    metrics.counts.set(statusClass, (metrics.counts.get(statusClass) ?? 0) + 1);
    metrics.sumMs += durationMs;
    metrics.observations += 1;
    const index = latencyBucketsMs.findIndex((bound) => durationMs <= bound);
    metrics.buckets[index === -1 ? latencyBucketsMs.length : index]! += 1;
  }

  snapshot(): Array<{ route: string; counts: Record<string, number>; observations: number; meanMs: number }> {
    return [...this.routes.entries()]
      .map(([route, m]) => ({ route, counts: Object.fromEntries(m.counts), observations: m.observations, meanMs: m.observations === 0 ? 0 : m.sumMs / m.observations }))
      .sort((a, b) => a.route.localeCompare(b.route));
  }

  reset(): void {
    this.routes.clear();
  }

  /** The Prometheus text format. Labels are escaped; the histogram is cumulative as the format requires. */
  render(): string {
    const lines: string[] = [];
    lines.push('# HELP ledger_requests_total Requests by route and status class.', '# TYPE ledger_requests_total counter');
    const label = (value: string): string => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    for (const [route, m] of [...this.routes.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const [method, path] = route.split(' ', 2) as [string, string];
      for (const [status, count] of [...m.counts.entries()].sort(([a], [b]) => a.localeCompare(b))) {
        lines.push(`ledger_requests_total{method="${method}",route="${label(path)}",status="${status}"} ${count}`);
      }
    }
    lines.push('# HELP ledger_request_duration_ms Request latency in milliseconds.', '# TYPE ledger_request_duration_ms histogram');
    for (const [route, m] of [...this.routes.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const [method, path] = route.split(' ', 2) as [string, string];
      let cumulative = 0;
      latencyBucketsMs.forEach((bound, index) => {
        cumulative += m.buckets[index]!;
        lines.push(`ledger_request_duration_ms_bucket{method="${method}",route="${label(path)}",le="${bound}"} ${cumulative}`);
      });
      cumulative += m.buckets[latencyBucketsMs.length]!;
      lines.push(`ledger_request_duration_ms_bucket{method="${method}",route="${label(path)}",le="+Inf"} ${cumulative}`);
      lines.push(`ledger_request_duration_ms_sum{method="${method}",route="${label(path)}"} ${m.sumMs.toFixed(3)}`);
      lines.push(`ledger_request_duration_ms_count{method="${method}",route="${label(path)}"} ${m.observations}`);
    }
    lines.push('# HELP ledger_uptime_seconds Seconds since the process started collecting.', '# TYPE ledger_uptime_seconds gauge');
    lines.push(`ledger_uptime_seconds ${Math.floor((Date.now() - this.startedAt) / 1000)}`);
    return lines.join('\n') + '\n';
  }
}

export function registerMetrics(app: FastifyInstance, metrics: RequestMetrics = new RequestMetrics()): RequestMetrics {
  app.addHook('onResponse', async (request, reply) => {
    const route = request.routeOptions.url ?? request.url;
    if (route === '/metrics') {
      return;
    }
    metrics.observe(request.method, route, reply.statusCode, reply.elapsedTime);
  });
  app.get('/metrics', { config: { public: true } }, async (_request, reply) => reply.type('text/plain; version=0.0.4; charset=utf-8').send(metrics.render()));
  return metrics;
}
