import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Budget, BudgetFilter } from './repository.js';
import type { CreateBudgetInput, UpdateBudgetInput } from './schema.js';
import { periodWindow } from './period.js';

export interface BudgetUsage {
  budgetId: string;
  period: { from: string; to: string };
  currency: string;
  amountCents: number;
  spentCents: number;
  remainingCents: number;
  ratio: number;
}
export interface BudgetServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Budgets cap the spend of a category over a repeating period. Usage is read from entries whose category name matches.
 * Writes go through `transaction`; every mutation records an audit row.
 */
export class BudgetService {
  constructor(private readonly deps: BudgetServiceDeps) {}

  get(id: string): Budget {
    const budget = this.deps.repos.budgets.findById(id);
    if (!budget) {
      throw new NotFoundError('Budget', id);
    }
    return budget;
  }

  list(filter: BudgetFilter, page: Page): PageResult<Budget> {
    return this.deps.repos.budgets.list(filter, page);
  }

  create(input: CreateBudgetInput, actor: Actor, requestId: string | null): Budget {
    this.assertCategoryIdExists(input.categoryId);
    if (input.endsOn !== undefined && input.endsOn !== null && input.endsOn < input.startsOn) {
      throw new ValidationError('Invalid budget', [{ path: 'endsOn', message: 'endsOn must not be before startsOn' }]);
    }
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.budgets.create(input);
      this.deps.audit.record({ actor, action: 'budget.created', entityType: 'budget', entityId: created.id, after: created, requestId });
      return created;
    });
  }

  /** Creates several budgets in one transaction: either every row is written or none is. */
  createMany(inputs: CreateBudgetInput[], actor: Actor, requestId: string | null): Budget[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Budget[] {
    const found = this.deps.repos.budgets.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Budget', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateBudgetInput, actor: Actor, requestId: string | null): Budget {
    const existing = this.get(id);
    if (input.categoryId !== undefined) {
      this.assertCategoryIdExists(input.categoryId);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.budgets.update(id, input);
      if (!updated) {
        throw new NotFoundError('Budget', id);
      }
      this.deps.audit.record({ actor, action: 'budget.updated', entityType: 'budget', entityId: id, before: existing, after: updated, requestId });
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.budgets.delete(id);
      this.deps.audit.record({ actor, action: 'budget.deleted', entityType: 'budget', entityId: id, before: existing, requestId });
    });
  }

  private assertCategoryIdExists(categoryId: string): void {
    if (!this.deps.repos.categories.findById(categoryId)) {
      throw new ValidationError('Invalid budget', [{ path: 'categoryId', message: 'category does not exist' }]);
    }
  }

  usage(id: string, asOf: string): BudgetUsage {
    const budget = this.get(id);
    const category = this.deps.repos.categories.findById(budget.categoryId);
    if (!category) {
      throw new NotFoundError('Category', budget.categoryId);
    }
    const window = periodWindow(budget.startsOn, budget.period, asOf);
    const spentCents = this.deps.repos.budgets.spent(category.name, window);
    return {
      budgetId: budget.id,
      period: window,
      currency: budget.currency,
      amountCents: budget.amountCents,
      spentCents,
      remainingCents: budget.amountCents - spentCents,
      ratio: Math.round((spentCents / budget.amountCents) * 10000) / 10000,
    };
  }
}
