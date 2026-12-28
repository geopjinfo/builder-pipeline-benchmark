import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { DuplicateNameError, HasDependentsError, NotFoundError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Account, AccountFilter } from './repository.js';
import type { CreateAccountInput, UpdateAccountInput } from './schema.js';

export interface AccountServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Accounts are the ledgers money moves through. A name is unique; an account with entries cannot be deleted.
 * Writes go through `transaction`; every mutation records an audit row and publishes a domain event.
 */
export class AccountService {
  constructor(private readonly deps: AccountServiceDeps) {}

  get(id: string): Account {
    const account = this.deps.repos.accounts.findById(id);
    if (!account) {
      throw new NotFoundError('Account', id);
    }
    return account;
  }

  list(filter: AccountFilter, page: Page): PageResult<Account> {
    return this.deps.repos.accounts.list(filter, page);
  }

  create(input: CreateAccountInput, actor: Actor, requestId: string | null): Account {

    this.assertNameAvailable(input.name);
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.accounts.create(input);
      this.deps.audit.record({ actor, action: 'account.created', entityType: 'account', entityId: created.id, after: created, requestId });
      this.deps.events.publish('account.created', 'account', created.id, created);
      return created;
    });
  }

  /** Creates several accounts in one transaction: either every row is written or none is. */
  createMany(inputs: CreateAccountInput[], actor: Actor, requestId: string | null): Account[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Account[] {
    const found = this.deps.repos.accounts.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Account', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateAccountInput, actor: Actor, requestId: string | null): Account {
    const existing = this.get(id);

    if (input.name !== undefined) {
      this.assertNameAvailable(input.name, id);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.accounts.update(id, input);
      if (!updated) {
        throw new NotFoundError('Account', id);
      }
      this.deps.audit.record({ actor, action: 'account.updated', entityType: 'account', entityId: id, before: existing, after: updated, requestId });
      this.deps.events.publish('account.updated', 'account', id, updated);
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);
    const dependents = this.deps.repos.accounts.dependents(id);
    if (Object.keys(dependents).length > 0) {
      throw new HasDependentsError('Account', dependents);
    }
    transaction(this.deps.db, () => {
      this.deps.repos.accounts.delete(id);
      this.deps.audit.record({ actor, action: 'account.deleted', entityType: 'account', entityId: id, before: existing, requestId });
      this.deps.events.publish('account.deleted', 'account', id, { id });
    });
  }

  private assertNameAvailable(name: string, exceptId?: string): void {
    const existing = this.deps.repos.accounts.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new DuplicateNameError('Account', name);
    }
  }

}
