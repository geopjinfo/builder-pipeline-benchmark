import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { InvalidTransitionError, NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Reconciliation, ReconciliationFilter } from './repository.js';
import type { CreateReconciliationInput, UpdateReconciliationInput } from './schema.js';

export interface ReconciliationServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Reconciliations compare the balance a bank reports with the ledger balance of an account at a date.
 * Writes go through `transaction`; every mutation records an audit row and publishes a domain event.
 */
export class ReconciliationService {
  constructor(private readonly deps: ReconciliationServiceDeps) {}

  get(id: string): Reconciliation {
    const reconciliation = this.deps.repos.reconciliations.findById(id);
    if (!reconciliation) {
      throw new NotFoundError('Reconciliation', id);
    }
    return reconciliation;
  }

  list(filter: ReconciliationFilter, page: Page): PageResult<Reconciliation> {
    return this.deps.repos.reconciliations.list(filter, page);
  }

  create(input: CreateReconciliationInput, actor: Actor, requestId: string | null): Reconciliation {
    this.assertAccountIdExists(input.accountId);
    this.assertStatementIdExists(input.statementId);
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.reconciliations.create(input, this.deps.repos.reconciliations.actualBalance(input.accountId, input.asOf));
      this.deps.audit.record({ actor, action: 'reconciliation.created', entityType: 'reconciliation', entityId: created.id, after: created, requestId });
      this.deps.events.publish('reconciliation.created', 'reconciliation', created.id, created);
      return created;
    });
  }

  /** Creates several reconciliations in one transaction: either every row is written or none is. */
  createMany(inputs: CreateReconciliationInput[], actor: Actor, requestId: string | null): Reconciliation[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Reconciliation[] {
    const found = this.deps.repos.reconciliations.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Reconciliation', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateReconciliationInput, actor: Actor, requestId: string | null): Reconciliation {
    const existing = this.get(id);
    if (input.statementId !== undefined) {
      this.assertStatementIdExists(input.statementId);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.reconciliations.update(id, input);
      if (!updated) {
        throw new NotFoundError('Reconciliation', id);
      }
      this.deps.audit.record({ actor, action: 'reconciliation.updated', entityType: 'reconciliation', entityId: id, before: existing, after: updated, requestId });
      this.deps.events.publish('reconciliation.updated', 'reconciliation', id, updated);
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.reconciliations.delete(id);
      this.deps.audit.record({ actor, action: 'reconciliation.deleted', entityType: 'reconciliation', entityId: id, before: existing, requestId });
      this.deps.events.publish('reconciliation.deleted', 'reconciliation', id, { id });
    });
  }

  /** The reconciliation state machine: complete: open|matched -> completed. */
  transition(id: string, to: Reconciliation['status'], actor: Actor, requestId: string | null): Reconciliation {
    const existing = this.get(id);
    const allowed = {"completed":["open","matched"]} as Record<string, string[]>;
    if (!(allowed[to] ?? []).includes(existing.status)) {
      throw new InvalidTransitionError('Reconciliation', existing.status, to);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.reconciliations.setStatus(id, to, to === 'completed' ? this.deps.clock.now().toISOString() : existing.completedAt);
      if (!updated) {
        throw new NotFoundError('Reconciliation', id);
      }
      this.deps.audit.record({ actor, action: `reconciliation.${to}`, entityType: 'reconciliation', entityId: id, before: existing, after: updated, requestId });
      this.deps.events.publish(`reconciliation.${to}`, 'reconciliation', id, updated);
      return updated;
    });
  }

  private assertAccountIdExists(accountId: string): void {
    if (!this.deps.repos.accounts.findById(accountId)) {
      throw new ValidationError('Invalid reconciliation', [{ path: 'accountId', message: 'account does not exist' }]);
    }
  }

  private assertStatementIdExists(statementId: string | null | undefined): void {
    if (statementId === null || statementId === undefined) {
      return;
    }
    if (!this.deps.repos.statements.findById(statementId)) {
      throw new ValidationError('Invalid reconciliation', [{ path: 'statementId', message: 'statement does not exist' }]);
    }
  }

  /** Reads the ledger balance again and updates the difference and status. */
  refresh(id: string, actor: Actor, requestId: string | null): Reconciliation {
    const existing = this.get(id);
    if (existing.status === 'completed') {
      throw new InvalidTransitionError('Reconciliation', existing.status, 'refreshed');
    }
    return transaction(this.deps.db, () => {
      const actual = this.deps.repos.reconciliations.actualBalance(existing.accountId, existing.asOf);
      const updated = this.deps.repos.reconciliations.setActual(id, actual);
      if (!updated) {
        throw new NotFoundError('Reconciliation', id);
      }
      this.deps.audit.record({ actor, action: 'reconciliation.refreshed', entityType: 'reconciliation', entityId: id, before: existing, after: updated, requestId });
      return updated;
    });
  }
}
