import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { InvalidTransitionError, NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Statement, StatementFilter } from './repository.js';
import type { CreateStatementInput, UpdateStatementInput } from './schema.js';
import { PeriodOverlapError } from '../../shared/errors.js';
import type { StatementLine } from './repository.js';
export interface StatementServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Statements freeze the opening and closing balance of an account over a period. Periods of one account must not overlap.
 * Writes go through `transaction`; every mutation records an audit row.
 */
export class StatementService {
  constructor(private readonly deps: StatementServiceDeps) {}

  get(id: string): Statement {
    const statement = this.deps.repos.statements.findById(id);
    if (!statement) {
      throw new NotFoundError('Statement', id);
    }
    return statement;
  }

  list(filter: StatementFilter, page: Page): PageResult<Statement> {
    return this.deps.repos.statements.list(filter, page);
  }

  create(input: CreateStatementInput, actor: Actor, requestId: string | null): Statement {
    this.assertAccountIdExists(input.accountId);
    if (input.periodEnd < input.periodStart) {
      throw new ValidationError('Invalid statement', [{ path: 'periodEnd', message: 'periodEnd must not be before periodStart' }]);
    }
    const overlapping = this.deps.repos.statements.overlapping(input.accountId, input.periodStart, input.periodEnd);
    if (overlapping) {
      throw new PeriodOverlapError('Statement', overlapping.id);
    }
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.statements.create(input, this.deps.repos.statements.totals(input.accountId, input.periodStart, input.periodEnd));
      this.deps.audit.record({ actor, action: 'statement.created', entityType: 'statement', entityId: created.id, after: created, requestId });
      return created;
    });
  }

  /** Creates several statements in one transaction: either every row is written or none is. */
  createMany(inputs: CreateStatementInput[], actor: Actor, requestId: string | null): Statement[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Statement[] {
    const found = this.deps.repos.statements.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Statement', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateStatementInput, actor: Actor, requestId: string | null): Statement {
    const existing = this.get(id);

    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.statements.update(id, input);
      if (!updated) {
        throw new NotFoundError('Statement', id);
      }
      this.deps.audit.record({ actor, action: 'statement.updated', entityType: 'statement', entityId: id, before: existing, after: updated, requestId });
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.statements.delete(id);
      this.deps.audit.record({ actor, action: 'statement.deleted', entityType: 'statement', entityId: id, before: existing, requestId });
    });
  }

  /** The statement state machine: close: open -> closed. */
  transition(id: string, to: Statement['status'], actor: Actor, requestId: string | null): Statement {
    const existing = this.get(id);
    const allowed = {"closed":["open"]} as Record<string, string[]>;
    if (!(allowed[to] ?? []).includes(existing.status)) {
      throw new InvalidTransitionError('Statement', existing.status, to);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.statements.setStatus(id, to, to === 'closed' ? this.deps.clock.now().toISOString() : existing.closedAt);
      if (!updated) {
        throw new NotFoundError('Statement', id);
      }
      this.deps.audit.record({ actor, action: `statement.${to}`, entityType: 'statement', entityId: id, before: existing, after: updated, requestId });
      return updated;
    });
  }

  private assertAccountIdExists(accountId: string): void {
    if (!this.deps.repos.accounts.findById(accountId)) {
      throw new ValidationError('Invalid statement', [{ path: 'accountId', message: 'account does not exist' }]);
    }
  }

  lines(id: string): StatementLine[] {
    return this.deps.repos.statements.lines(this.get(id));
  }

  /** Recomputes the totals of an open statement from the entries as they stand now. */
  refresh(id: string, actor: Actor, requestId: string | null): Statement {
    const existing = this.get(id);
    if (existing.status !== 'open') {
      throw new InvalidTransitionError('Statement', existing.status, 'refreshed');
    }
    return transaction(this.deps.db, () => {
      const totals = this.deps.repos.statements.totals(existing.accountId, existing.periodStart, existing.periodEnd);
      const updated = this.deps.repos.statements.setTotals(id, totals);
      if (!updated) {
        throw new NotFoundError('Statement', id);
      }
      this.deps.audit.record({ actor, action: 'statement.refreshed', entityType: 'statement', entityId: id, before: existing, after: updated, requestId });
      return updated;
    });
  }

  csv(id: string): string {
    const statement = this.get(id);
    const lines = this.deps.repos.statements.lines(statement);
    const escape = (value: string | null): string => (value === null ? '' : /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
    const header = 'occurred_at,category,memo,amount_cents,running_cents';
    const body = lines.map((line) => [line.occurredAt, escape(line.category), escape(line.memo), String(line.amountCents), String(line.runningCents)].join(','));
    return [header, ...body].join('\n') + '\n';
  }
}
