import type { RecurringRuleCadence } from './schema.js';

/** The date after `date` on the cadence. Monthly clamps the day to the last day of the month. */
export function nextOccurrence(date: string, cadence: RecurringRuleCadence): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  if (cadence === 'daily' || cadence === 'weekly') {
    const t = new Date(Date.UTC(y, m - 1, d));
    t.setUTCDate(t.getUTCDate() + (cadence === 'daily' ? 1 : 7));
    return t.toISOString().slice(0, 10);
  }
  const first = new Date(Date.UTC(y, m, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, lastDay));
  return first.toISOString().slice(0, 10);
}
