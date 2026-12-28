import { ClientError } from './http.js';

/**
 * Retries a client call on network errors and on 429 (honouring Retry-After through the error's details when the
 * server sent one), never on other 4xx. 5xx is retried only when `retryServerErrors` is set, because a POST that
 * reached the server may have been applied: pass an Idempotency-Key when you turn that on.
 */
export interface RetryOptions {
  attempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  retryServerErrors?: boolean;
  sleep?: (ms: number) => Promise<void>;
  /** Called before each retry with the attempt number (1-based) and the delay. */
  onRetry?: (attempt: number, delayMs: number, error: ClientError) => void;
}

export function retryDelayMs(attempt: number, baseDelayMs: number, maxDelayMs: number, retryAfterSeconds?: number): number {
  if (retryAfterSeconds !== undefined && retryAfterSeconds > 0) {
    return Math.min(maxDelayMs, retryAfterSeconds * 1000);
  }
  return Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
}

export function isRetryable(error: unknown, retryServerErrors: boolean): error is ClientError {
  if (!(error instanceof ClientError)) {
    return false;
  }
  if (error.status === 0 || error.status === 429) {
    return true;
  }
  return retryServerErrors && error.status >= 500;
}

function retryAfterOf(error: ClientError): number | undefined {
  const details = error.details as { retryAfterSeconds?: unknown } | undefined;
  return typeof details?.retryAfterSeconds === 'number' ? details.retryAfterSeconds : undefined;
}

export async function withRetry<T>(call: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const attempts = Math.max(1, options.attempts ?? 3);
  const baseDelayMs = options.baseDelayMs ?? 200;
  const maxDelayMs = options.maxDelayMs ?? 5_000;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  let attempt = 0;
  for (;;) {
    attempt += 1;
    try {
      return await call();
    } catch (error) {
      if (attempt >= attempts || !isRetryable(error, options.retryServerErrors ?? false)) {
        throw error;
      }
      const delay = retryDelayMs(attempt, baseDelayMs, maxDelayMs, retryAfterOf(error));
      options.onRetry?.(attempt, delay, error);
      await sleep(delay);
    }
  }
}
