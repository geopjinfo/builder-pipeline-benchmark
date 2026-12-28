import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Clock } from '../../shared/clock.js';
import { RateLimitedError } from '../../shared/errors.js';

/**
 * A fixed-window limiter per API key (anonymous requests share one bucket keyed by address). Windows are aligned to
 * the clock, so every key resets at the same second. Off unless `registerRateLimit` is called (CONVENTIONS.md §6).
 */
export interface RateLimitOptions {
  clock: Clock;
  /** Requests allowed per window per key. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
  /** Only these HTTP methods count; defaults to writes. */
  methods?: string[];
  /** Routes that are never limited, by URL prefix. */
  exemptPrefixes?: string[];
}

interface Bucket {
  windowStart: number;
  count: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly options: Pick<RateLimitOptions, 'clock' | 'limit' | 'windowSeconds'>) {
    if (options.limit < 1 || options.windowSeconds < 1) {
      throw new RangeError('limit and windowSeconds must be at least 1');
    }
  }

  private windowStart(nowMs: number): number {
    const windowMs = this.options.windowSeconds * 1000;
    return Math.floor(nowMs / windowMs) * windowMs;
  }

  /** Consumes one request for the key and says whether it was allowed. */
  take(key: string): RateLimitDecision {
    const nowMs = this.options.clock.now().getTime();
    const windowStart = this.windowStart(nowMs);
    const resetAt = windowStart + this.options.windowSeconds * 1000;
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.windowStart !== windowStart) {
      bucket = { windowStart, count: 0 };
      this.buckets.set(key, bucket);
    }
    if (bucket.count >= this.options.limit) {
      return { allowed: false, limit: this.options.limit, remaining: 0, resetAt, retryAfterSeconds: Math.max(1, Math.ceil((resetAt - nowMs) / 1000)) };
    }
    bucket.count += 1;
    return { allowed: true, limit: this.options.limit, remaining: this.options.limit - bucket.count, resetAt, retryAfterSeconds: 0 };
  }

  /** Drops the buckets of past windows; called from the request path every so often. */
  sweep(): number {
    const windowStart = this.windowStart(this.options.clock.now().getTime());
    let removed = 0;
    for (const [key, bucket] of this.buckets) {
      if (bucket.windowStart !== windowStart) {
        this.buckets.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  size(): number {
    return this.buckets.size;
  }
}

function keyFor(request: FastifyRequest): string {
  const apiKey = request.headers['x-api-key'];
  if (typeof apiKey === 'string' && apiKey.length > 0) {
    return `key:${apiKey.slice(-12)}`;
  }
  return `ip:${request.ip}`;
}

function setHeaders(reply: FastifyReply, decision: RateLimitDecision): void {
  reply.header('ratelimit-limit', String(decision.limit));
  reply.header('ratelimit-remaining', String(decision.remaining));
  reply.header('ratelimit-reset', String(Math.ceil((decision.resetAt - Date.now()) / 1000)));
}

export function registerRateLimit(app: FastifyInstance, options: RateLimitOptions): RateLimiter {
  const limiter = new RateLimiter(options);
  const methods = new Set(options.methods ?? ['POST', 'PATCH', 'PUT', 'DELETE']);
  const exempt = options.exemptPrefixes ?? ['/health', '/openapi.json'];
  let requests = 0;
  app.addHook('onRequest', async (request, reply) => {
    if (!methods.has(request.method) || exempt.some((prefix) => request.url.startsWith(prefix))) {
      return;
    }
    if (++requests % 1000 === 0) {
      limiter.sweep();
    }
    const decision = limiter.take(keyFor(request));
    setHeaders(reply, decision);
    if (!decision.allowed) {
      reply.header('retry-after', String(decision.retryAfterSeconds));
      throw new RateLimitedError(decision.limit, decision.retryAfterSeconds);
    }
  });
  return limiter;
}
