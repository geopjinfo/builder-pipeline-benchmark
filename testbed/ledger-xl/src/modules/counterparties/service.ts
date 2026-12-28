import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Counterparty, CounterpartyFilter } from './repository.js';
import type { CreateCounterpartyInput, UpdateCounterpartyInput } from './schema.js';

export interface CounterpartyServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Counterparties are the people and companies on the other side of entries and invoices.
 * Writes go through `transaction`; audit rows are not recorded yet and publishes a domain event.
 */
export class CounterpartyService {
  constructor(private readonly deps: CounterpartyServiceDeps) {}

  get(id: string): Counterparty {
    const counterparty = this.deps.repos.counterparties.findById(id);
    if (!counterparty) {
      throw new NotFoundError('Counterparty', id);
    }
    return counterparty;
  }

  list(filter: CounterpartyFilter, page: Page): PageResult<Counterparty> {
    return this.deps.repos.counterparties.list(filter, page);
  }

  create(input: CreateCounterpartyInput, actor: Actor, requestId: string | null): Counterparty {

    this.assertNameAvailable(input.name);
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.counterparties.create(input);
      this.deps.events.publish('counterparty.created', 'counterparty', created.id, created);
      return created;
    });
  }

  /** Creates several counterparties in one transaction: either every row is written or none is. */
  createMany(inputs: CreateCounterpartyInput[], actor: Actor, requestId: string | null): Counterparty[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Counterparty[] {
    const found = this.deps.repos.counterparties.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Counterparty', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateCounterpartyInput, actor: Actor, requestId: string | null): Counterparty {
    const existing = this.get(id);

    if (input.name !== undefined) {
      this.assertNameAvailable(input.name, id);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.counterparties.update(id, input);
      if (!updated) {
        throw new NotFoundError('Counterparty', id);
      }
      this.deps.events.publish('counterparty.updated', 'counterparty', id, updated);
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);
    const dependents = this.deps.repos.counterparties.dependents(id);
    if (Object.keys(dependents).length > 0) {
      throw new ConflictError('Counterparty is still referenced and cannot be deleted', dependents);
    }
    transaction(this.deps.db, () => {
      this.deps.repos.counterparties.delete(id);
      this.deps.events.publish('counterparty.deleted', 'counterparty', id, { id });
    });
  }

  private assertNameAvailable(name: string, exceptId?: string): void {
    const existing = this.deps.repos.counterparties.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new ConflictError(`A counterparty named "${name}" already exists`);
    }
  }

}
