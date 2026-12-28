import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Entry, EntryFilter } from './repository.js';
import type { CreateEntryInput, UpdateEntryInput } from './schema.js';

export interface EntryServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Entries are the signed movements on an account, in integer cents. The category is free text that reports group by.
 * Writes go through `transaction`; every mutation records an audit row.
 */
export class EntryService {
  constructor(private readonly deps: EntryServiceDeps) {}

  get(id: string): Entry {
    const entry = this.deps.repos.entries.findById(id);
    if (!entry) {
      throw new NotFoundError('Entry', id);
    }
    return entry;
  }

  list(filter: EntryFilter, page: Page): PageResult<Entry> {
    return this.deps.repos.entries.list(filter, page);
  }

  create(input: CreateEntryInput, actor: Actor, requestId: string | null): Entry {
    this.assertAccountIdExists(input.accountId);
    this.assertCounterpartyIdExists(input.counterpartyId);
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.entries.create(input);
      this.deps.audit.record({ actor, action: 'entry.created', entityType: 'entry', entityId: created.id, after: created, requestId });
      return created;
    });
  }

  /** Creates several entries in one transaction: either every row is written or none is. */
  createMany(inputs: CreateEntryInput[], actor: Actor, requestId: string | null): Entry[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Entry[] {
    const found = this.deps.repos.entries.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Entry', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateEntryInput, actor: Actor, requestId: string | null): Entry {
    const existing = this.get(id);
    if (input.accountId !== undefined) {
      this.assertAccountIdExists(input.accountId);
    }
    if (input.counterpartyId !== undefined) {
      this.assertCounterpartyIdExists(input.counterpartyId);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.entries.update(id, input);
      if (!updated) {
        throw new NotFoundError('Entry', id);
      }
      this.deps.audit.record({ actor, action: 'entry.updated', entityType: 'entry', entityId: id, before: existing, after: updated, requestId });
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.entries.delete(id);
      this.deps.audit.record({ actor, action: 'entry.deleted', entityType: 'entry', entityId: id, before: existing, requestId });
    });
  }

  private assertAccountIdExists(accountId: string): void {
    if (!this.deps.repos.accounts.findById(accountId)) {
      throw new ValidationError('Invalid entry', [{ path: 'accountId', message: 'account does not exist' }]);
    }
  }

  private assertCounterpartyIdExists(counterpartyId: string | null | undefined): void {
    if (counterpartyId === null || counterpartyId === undefined) {
      return;
    }
    if (!this.deps.repos.counterparties.findById(counterpartyId)) {
      throw new ValidationError('Invalid entry', [{ path: 'counterpartyId', message: 'counterparty does not exist' }]);
    }
  }

}
