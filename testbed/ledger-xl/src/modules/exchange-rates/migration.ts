import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 16,
  name: 'create_exchange_rates',
  up: `
    CREATE TABLE exchange_rates (
      id TEXT PRIMARY KEY,
      base TEXT NOT NULL,
      quote TEXT NOT NULL,
      as_of TEXT NOT NULL,
      rate_micros INTEGER NOT NULL,
      source TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX exchange_rates_pair_day_idx ON exchange_rates (base, quote, as_of);
  `,
};
