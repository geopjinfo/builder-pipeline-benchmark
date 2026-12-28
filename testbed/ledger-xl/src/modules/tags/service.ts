import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Tag, TagFilter } from './repository.js';
import type { CreateTagInput, UpdateTagInput } from './schema.js';

export interface TagServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Tags are free labels on entries. An entry can carry many tags and a tag many entries (entry_tags).
 * Writes go through `transaction`; audit rows are not recorded yet.
 */
export class TagService {
  constructor(private readonly deps: TagServiceDeps) {}

  get(id: string): Tag {
    const tag = this.deps.repos.tags.findById(id);
    if (!tag) {
      throw new NotFoundError('Tag', id);
    }
    return tag;
  }

  list(filter: TagFilter, page: Page): PageResult<Tag> {
    return this.deps.repos.tags.list(filter, page);
  }

  create(input: CreateTagInput, actor: Actor, requestId: string | null): Tag {

    this.assertNameAvailable(input.name);
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.tags.create(input);
      return created;
    });
  }

  /** Creates several tags in one transaction: either every row is written or none is. */
  createMany(inputs: CreateTagInput[], actor: Actor, requestId: string | null): Tag[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Tag[] {
    const found = this.deps.repos.tags.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Tag', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateTagInput, actor: Actor, requestId: string | null): Tag {
    const existing = this.get(id);

    if (input.name !== undefined) {
      this.assertNameAvailable(input.name, id);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.tags.update(id, input);
      if (!updated) {
        throw new NotFoundError('Tag', id);
      }
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);
    const dependents = this.deps.repos.tags.dependents(id);
    if (Object.keys(dependents).length > 0) {
      throw new ConflictError('Tag is still referenced and cannot be deleted', dependents);
    }
    transaction(this.deps.db, () => {
      this.deps.repos.tags.delete(id);
    });
  }

  private assertNameAvailable(name: string, exceptId?: string): void {
    const existing = this.deps.repos.tags.findByName(name);
    if (existing && existing.id !== exceptId) {
      throw new ConflictError(`A tag named "${name}" already exists`);
    }
  }

  attach(tagId: string, entryId: string, actor: Actor, requestId: string | null): { tagId: string; entryId: string } {
    this.get(tagId);
    if (!this.deps.repos.entries.findById(entryId)) {
      throw new NotFoundError('Entry', entryId);
    }
    transaction(this.deps.db, () => {
      this.deps.repos.tags.attach(tagId, entryId);
    });
    return { tagId, entryId };
  }

  detach(tagId: string, entryId: string, actor: Actor, requestId: string | null): void {
    this.get(tagId);
    const removed = transaction(this.deps.db, () => this.deps.repos.tags.detach(tagId, entryId));
    if (!removed) {
      throw new NotFoundError('Entry', entryId);
    }
  }
}
