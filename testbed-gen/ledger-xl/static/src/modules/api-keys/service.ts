import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { ApiKey, ApiKeyFilter, IssuedApiKey } from './repository.js';
import type { CreateApiKeyInput } from './schema.js';

export interface ApiKeyServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Key management. The secret leaves the service once, in the reply to `issue`; the audit row and the list never
 * carry it. A key cannot revoke itself.
 */
export class ApiKeyService {
  constructor(private readonly deps: ApiKeyServiceDeps) {}

  get(id: string): ApiKey {
    const key = this.deps.repos.apiKeys.findById(id);
    if (!key) {
      throw new NotFoundError('API key', id);
    }
    return key;
  }

  list(filter: ApiKeyFilter, page: Page): PageResult<ApiKey> {
    return this.deps.repos.apiKeys.list(filter, page);
  }

  issue(input: CreateApiKeyInput, actor: Actor, requestId: string | null): IssuedApiKey {
    return transaction(this.deps.db, () => {
      const issued = this.deps.repos.apiKeys.issue(input.name, input.role);
      this.deps.audit.record({ actor, action: 'api-key.issued', entityType: 'api-key', entityId: issued.key.id, after: issued.key, requestId });
      return issued;
    });
  }

  revoke(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);
    if (actor.kind === 'api-key' && actor.id === id) {
      throw new ConflictError('An API key cannot revoke itself');
    }
    if (existing.revokedAt !== null) {
      throw new ConflictError(`API key ${id} is already revoked`);
    }
    transaction(this.deps.db, () => {
      this.deps.repos.apiKeys.revoke(id);
      this.deps.audit.record({ actor, action: 'api-key.revoked', entityType: 'api-key', entityId: id, before: existing, requestId });
    });
  }
}
