import type { BudgetPeriod } from './schema.js';

export interface PeriodWindow {
  from: string;
  to: string;
}

const monthsOf: Record<BudgetPeriod, number> = { monthly: 1, quarterly: 3, yearly: 12 };

function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const base = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
  base.setUTCDate(Math.min(d, lastDay));
  return base.toISOString().slice(0, 10);
}

function minusOneDay(date: string): string {
  const t = new Date(`${date}T00:00:00.000Z`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
}

/**
 * The window of the period that contains `asOf` (ISO date), counted from `startsOn` in steps of the period length.
 * Before the first period starts, the first window is returned.
 */
export function periodWindow(startsOn: string, period: BudgetPeriod, asOf: string): PeriodWindow {
  const step = monthsOf[period];
  let from = startsOn;
  let to = minusOneDay(addMonths(from, step));
  while (asOf > to) {
    from = addMonths(from, step);
    to = minusOneDay(addMonths(from, step));
  }
  return { from, to };
}
