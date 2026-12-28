/** Money helpers: every amount in the service is an integer in the minor unit of its currency. */

/** Minor units per major unit. Currencies not listed use two decimals. */
const minorUnits: Record<string, number> = {
  JPY: 0,
  KRW: 0,
  VND: 0,
  CLP: 0,
  ISK: 0,
  BHD: 3,
  KWD: 3,
  OMR: 3,
  JOD: 3,
  TND: 3,
};

export function minorUnitsOf(currency: string): number {
  return minorUnits[currency] ?? 2;
}

export class MoneyParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyParseError';
  }
}

/**
 * Parses a decimal string such as `12.34`, `-0.5` or `1,234.56` into minor units. More decimals than the currency
 * carries is an error, never a silent rounding.
 */
export function parseMoney(text: string, currency = 'USD'): number {
  const cleaned = text.trim().replace(/,/g, '');
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) {
    throw new MoneyParseError(`Cannot parse "${text}" as an amount`);
  }
  const [, sign, whole, fraction = ''] = match;
  const scale = minorUnitsOf(currency);
  if (fraction.length > scale) {
    throw new MoneyParseError(`"${text}" has more than ${scale} decimal places for ${currency}`);
  }
  const minor = BigInt(whole!) * 10n ** BigInt(scale) + BigInt(fraction.padEnd(scale, '0') || '0');
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new MoneyParseError(`"${text}" is out of range`);
  }
  return Number(minor) * (sign ? -1 : 1);
}

/** Formats minor units as a plain decimal string with the currency's decimals, no grouping. */
export function formatMinor(amount: number, currency = 'USD'): string {
  const scale = minorUnitsOf(currency);
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (scale === 0) {
    return `${sign}${abs}`;
  }
  const whole = Math.floor(abs / 10 ** scale);
  const fraction = String(abs % 10 ** scale).padStart(scale, '0');
  return `${sign}${whole}.${fraction}`;
}

/** Formats with thousands grouping and the currency code, for people: `-1,234.50 USD`. */
export function formatMoneyWithCode(amount: number, currency = 'USD'): string {
  const plain = formatMinor(amount, currency);
  const [sign, rest] = plain.startsWith('-') ? ['-', plain.slice(1)] : ['', plain];
  const [whole, fraction] = rest!.split('.');
  const grouped = whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}${grouped}${fraction !== undefined ? `.${fraction}` : ''} ${currency}`;
}

/** Splits an amount into `parts` shares that sum exactly to the amount; the first shares take the remainder. */
export function allocate(amount: number, parts: number): number[] {
  if (!Number.isInteger(parts) || parts <= 0) {
    throw new RangeError('parts must be a positive integer');
  }
  const base = Math.trunc(amount / parts);
  let remainder = amount - base * parts;
  const step = remainder < 0 ? -1 : 1;
  const shares: number[] = [];
  for (let i = 0; i < parts; i++) {
    let share = base;
    if (remainder !== 0) {
      share += step;
      remainder -= step;
    }
    shares.push(share);
  }
  return shares;
}

/** Splits an amount by weights (for example invoice lines); the largest remainders are rounded up first. */
export function allocateByWeights(amount: number, weights: number[]): number[] {
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (weights.length === 0 || total <= 0 || weights.some((w) => w < 0)) {
    throw new RangeError('weights must be non-negative and sum to more than zero');
  }
  const exact = weights.map((w) => (amount * w) / total);
  const floors = exact.map((x) => Math.trunc(x));
  let left = amount - floors.reduce((sum, x) => sum + x, 0);
  const order = exact
    .map((x, index) => ({ index, remainder: Math.abs(x - Math.trunc(x)) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  const step = left < 0 ? -1 : 1;
  for (const { index } of order) {
    if (left === 0) break;
    floors[index]! += step;
    left -= step;
  }
  return floors;
}

/** Converts between currencies with a rate in micro-units (rate x 1,000,000), rounding half away from zero. */
export function convertMinor(amount: number, rateMicros: number): number {
  const product = BigInt(amount) * BigInt(rateMicros);
  const half = 500_000n * (product < 0n ? -1n : 1n);
  return Number((product + half) / 1_000_000n);
}

export function sumMinor(amounts: Iterable<number>): number {
  let total = 0;
  for (const amount of amounts) {
    if (!Number.isSafeInteger(amount)) {
      throw new RangeError(`${amount} is not a safe integer amount`);
    }
    total += amount;
  }
  return total;
}
