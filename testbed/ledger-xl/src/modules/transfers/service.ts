import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Transfer, TransferFilter } from './repository.js';
import type { CreateTransferInput, UpdateTransferInput } from './schema.js';
import { CurrencyMismatchError, InsufficientFundsError } from '../../shared/errors.js';
export interface TransferServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Transfers move money between two accounts of the same currency as a pair of entries. A transfer is immutable.
 * Writes go through `transaction`; every mutation records an audit row and publishes a domain event.
 */
export class TransferService {
  constructor(private readonly deps: TransferServiceDeps) {}

  get(id: string): Transfer {
    const transfer = this.deps.repos.transfers.findById(id);
    if (!transfer) {
      throw new NotFoundError('Transfer', id);
    }
    return transfer;
  }

  list(filter: TransferFilter, page: Page): PageResult<Transfer> {
    return this.deps.repos.transfers.list(filter, page);
  }

  create(input: CreateTransferInput, actor: Actor, requestId: string | null): Transfer {
    this.assertFromAccountIdExists(input.fromAccountId);
    this.assertToAccountIdExists(input.toAccountId);
    if (input.fromAccountId === input.toAccountId) {
      throw new ValidationError('Invalid transfer', [{ path: 'toAccountId', message: 'destination must differ from source' }]);
    }
    const from = this.deps.repos.accounts.findById(input.fromAccountId);
    const to = this.deps.repos.accounts.findById(input.toAccountId);
    if (!from || !to) {
      throw new NotFoundError('Account', from ? input.toAccountId : input.fromAccountId);
    }
    if (from.currency !== to.currency) {
      throw new CurrencyMismatchError(from.currency, to.currency);
    }
    if (!from.allowNegative) {
      const balance = this.deps.repos.accounts.balance(from.id).balanceCents;
      if (balance < input.amountCents) {
        throw new InsufficientFundsError(from.id, balance, input.amountCents);
      }
    }
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.transfers.create(input);
      this.deps.audit.record({ actor, action: 'transfer.created', entityType: 'transfer', entityId: created.id, after: created, requestId });
      this.deps.events.publish('transfer.created', 'transfer', created.id, created);
      const debit = this.deps.repos.entries.create({ accountId: created.fromAccountId, amountCents: -created.amountCents, category: 'transfer', memo: created.memo, occurredAt: created.occurredAt });
      const credit = this.deps.repos.entries.create({ accountId: created.toAccountId, amountCents: created.amountCents, category: 'transfer', memo: created.memo, occurredAt: created.occurredAt });
      const linked = this.deps.repos.transfers.link(created.id, debit.id, credit.id);
      if (!linked) {
        throw new NotFoundError('Transfer', created.id);
      }
      return linked;
    });
  }

  /** Creates several transfers in one transaction: either every row is written or none is. */
  createMany(inputs: CreateTransferInput[], actor: Actor, requestId: string | null): Transfer[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Transfer[] {
    const found = this.deps.repos.transfers.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Transfer', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateTransferInput, actor: Actor, requestId: string | null): Transfer {
    const existing = this.get(id);

    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.transfers.update(id, input);
      if (!updated) {
        throw new NotFoundError('Transfer', id);
      }
      this.deps.audit.record({ actor, action: 'transfer.updated', entityType: 'transfer', entityId: id, before: existing, after: updated, requestId });
      this.deps.events.publish('transfer.updated', 'transfer', id, updated);
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.transfers.delete(id);
      this.deps.audit.record({ actor, action: 'transfer.deleted', entityType: 'transfer', entityId: id, before: existing, requestId });
      this.deps.events.publish('transfer.deleted', 'transfer', id, { id });
    });
  }

  private assertFromAccountIdExists(fromAccountId: string): void {
    if (!this.deps.repos.accounts.findById(fromAccountId)) {
      throw new ValidationError('Invalid transfer', [{ path: 'fromAccountId', message: 'source account does not exist' }]);
    }
  }

  private assertToAccountIdExists(toAccountId: string): void {
    if (!this.deps.repos.accounts.findById(toAccountId)) {
      throw new ValidationError('Invalid transfer', [{ path: 'toAccountId', message: 'destination account does not exist' }]);
    }
  }

}
