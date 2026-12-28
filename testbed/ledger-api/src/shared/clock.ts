export interface Clock {
  now(): Date;
  sleep(ms: number): Promise<void>;
}

export interface ManualClock extends Clock {
  advance(ms: number): void;
  set(date: Date): void;
}

export const systemClock: Clock = {
  now() {
    return new Date();
  },
  sleep(ms: number) {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  },
};

export function createManualClock(start: Date = new Date('2024-01-01T00:00:00.000Z')): ManualClock {
  let current = start.getTime();
  return {
    now() {
      return new Date(current);
    },
    async sleep(ms: number) {
      current += Math.max(0, ms);
      await Promise.resolve();
    },
    advance(ms: number) {
      current += ms;
    },
    set(date: Date) {
      current = date.getTime();
    },
  };
}

export function isoNow(clock: Clock): string {
  return clock.now().toISOString();
}

export function monthKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function parseIsoDate(value: string): Date | undefined {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
