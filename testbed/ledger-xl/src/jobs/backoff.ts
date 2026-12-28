export interface BackoffOptions {
  baseMs: number;
  factor: number;
  maxMs: number;
  jitter: number;
}

export const defaultBackoff: BackoffOptions = {
  baseMs: 1000,
  factor: 2,
  maxMs: 5 * 60 * 1000,
  jitter: 0,
};

export type RandomSource = () => number;

export function backoffDelay(
  attempt: number,
  options: BackoffOptions = defaultBackoff,
  random: RandomSource = Math.random,
): number {
  if (attempt < 1) {
    return 0;
  }
  const exponential = options.baseMs * options.factor ** (attempt - 1);
  const capped = Math.min(exponential, options.maxMs);
  if (options.jitter <= 0) {
    return Math.round(capped);
  }
  const spread = capped * Math.min(options.jitter, 1);
  const offset = (random() * 2 - 1) * spread;
  return Math.max(0, Math.round(capped + offset));
}

export function backoffSchedule(maxAttempts: number, options: BackoffOptions = defaultBackoff): number[] {
  const delays: number[] = [];
  for (let attempt = 1; attempt < maxAttempts; attempt += 1) {
    delays.push(backoffDelay(attempt, options, () => 0.5));
  }
  return delays;
}

export function validateBackoff(options: BackoffOptions): void {
  if (options.baseMs < 0) {
    throw new RangeError('baseMs must not be negative');
  }
  if (options.factor < 1) {
    throw new RangeError('factor must be at least 1');
  }
  if (options.maxMs < options.baseMs) {
    throw new RangeError('maxMs must be at least baseMs');
  }
  if (options.jitter < 0 || options.jitter > 1) {
    throw new RangeError('jitter must be between 0 and 1');
  }
}
