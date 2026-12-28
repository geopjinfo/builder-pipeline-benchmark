import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Category, CategoryFilter } from './repository.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './schema.js';

export interface CategoryServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Categories name what an entry is for. Entries carry the category name; budgets reference the category row.
 * Writes go through `transaction`; audit rows are not recorded yet.
 */
export class CategoryService {
  constructor(private readonly deps: CategoryServiceDeps) {}

  get(id: string): Category {
    const category = this.deps.repos.categories.findById(id);
    if (!category) {
      throw new NotFoundError('Category', id);
    }
    return category;
  }

  list(filter: CategoryFilter, page: Page): PageResult<Category> {
    return this.deps.repos.categories.list(filter, page);
  }

  create(input: CreateCategoryInput, actor: Actor, requestId: string | null): Category {
    this.assertParentIdExists(input.parentId);
    this.assertNameAvailable(input.name);
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.categories.create(input);
      return created;
    });
  }

  /** Creates several categories in one transaction: either every row is written or none is. */
  createMany(inputs: CreateCategoryInput[], actor: Actor, requestId: string | null): Category[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Category[] {
    const found = this.deps.repos.categories.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Category', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateCategoryInput, actor: Actor, requestId: string | null): Category {
    const existing = this.get(id);
    if (input.parentId !== undefined) {
      this.assertParentIdExists(input.parentId);
    }
    if (input.name !== undefined) {
      this.assertNameAvailable(input.name, id);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.categories.update(id, input);
      if (!updated) {
        throw new NotFoundError('Category', id);
      }
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);
    const dependents = this.deps.repos.categories.dependents(id);
    if (Object.keys(dependents).length > 0) {
      throw new ConflictError('Category is still referenced and cannot be deleted', dependents);
    }
    transaction(this.deps.db, () => {
      this.deps.repos.categories.delete(id);
    });
  }

  private assertParentIdExists(parentId: string | null | undefined): void {
    if (parentId === null || parentId === undefined) {
      return;
    }
    if (!this.deps.repos.categories.findById(parentId)) {
      throw new ValidationError('Invalid category', [{ path: 'parentId', message: 'parent category does not exist' }]);
    }
  }

  private assertNameAvailable(name: string, exceptId?: string): void {
    const existing = this.deps.repos.categories.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new ConflictError(`A category named "${name}" already exists`);
    }
  }

}
