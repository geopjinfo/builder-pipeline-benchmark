import type { Database } from '../db.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';
import { AccountRepository } from './accounts.js';
import { ApiKeyRepository } from './api-keys.js';
import { EntryRepository } from './entries.js';

export interface Repositories {
  accounts: AccountRepository;
  entries: EntryRepository;
  apiKeys: ApiKeyRepository;
}

export function createRepositories(db: Database, clock: Clock = systemClock): Repositories {
  return {
    accounts: new AccountRepository(db, clock),
    entries: new EntryRepository(db, clock),
    apiKeys: new ApiKeyRepository(db, clock),
  };
}

export { AccountRepository } from './accounts.js';
export type { Account, AccountFilter } from './accounts.js';
export { ApiKeyRepository, hashApiKey } from './api-keys.js';
export type { ApiKey, IssuedApiKey } from './api-keys.js';
export { EntryRepository } from './entries.js';
export type { Entry, EntryFilter, EntryPage, Page } from './entries.js';
