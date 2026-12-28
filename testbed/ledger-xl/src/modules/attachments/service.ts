import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { NotFoundError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Attachment, AttachmentFilter } from './repository.js';
import type { CreateAttachmentInput, UpdateAttachmentInput } from './schema.js';

export interface AttachmentServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Attachments record a stored file against an entity. The bytes live in object storage under storageKey; only metadata is kept here.
 * Writes go through `transaction`; audit rows are not recorded yet.
 */
export class AttachmentService {
  constructor(private readonly deps: AttachmentServiceDeps) {}

  get(id: string): Attachment {
    const attachment = this.deps.repos.attachments.findById(id);
    if (!attachment) {
      throw new NotFoundError('Attachment', id);
    }
    return attachment;
  }

  list(filter: AttachmentFilter, page: Page): PageResult<Attachment> {
    return this.deps.repos.attachments.list(filter, page);
  }

  create(input: CreateAttachmentInput, actor: Actor, requestId: string | null): Attachment {

    return transaction(this.deps.db, () => {
      const created = this.deps.repos.attachments.create(input);
      return created;
    });
  }

  /** Creates several attachments in one transaction: either every row is written or none is. */
  createMany(inputs: CreateAttachmentInput[], actor: Actor, requestId: string | null): Attachment[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Attachment[] {
    const found = this.deps.repos.attachments.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Attachment', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateAttachmentInput, actor: Actor, requestId: string | null): Attachment {
    const existing = this.get(id);

    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.attachments.update(id, input);
      if (!updated) {
        throw new NotFoundError('Attachment', id);
      }
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.attachments.delete(id);
    });
  }

}
