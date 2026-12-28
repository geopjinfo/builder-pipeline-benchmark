import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from './db.js';
import type { Clock } from '../shared/clock.js';
import { systemClock } from '../shared/clock.js';

/**
 * The domain event outbox (CONVENTIONS.md §5). A service publishes an event in the same transaction as the change
 * it describes; the webhook dispatcher job reads unpublished rows and marks them published. Event names are
 * `<entity>.<past-tense verb>`: `invoice.issued`, `payment.recorded`.
 */
export interface DomainEvent {
  id: string;
  name: string;
  entityType: string;
  entityId: string;
  payload: unknown;
  occurredAt: string;
  publishedAt: string | null;
}

interface EventRow {
  id: string;
  name: string;
  entity_type: string;
  entity_id: string;
  payload_json: string;
  occurred_at: string;
  published_at: string | null;
}

const columns = 'id, name, entity_type, entity_id, payload_json, occurred_at, published_at';

function toEvent(row: EventRow): DomainEvent {
  return {
    id: row.id,
    name: row.name,
    entityType: row.entity_type,
    entityId: row.entity_id,
    payload: JSON.parse(row.payload_json),
    occurredAt: row.occurred_at,
    publishedAt: row.published_at,
  };
}

export class EventOutbox {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  publish(name: string, entityType: string, entityId: string, payload: unknown): DomainEvent {
    const event: DomainEvent = {
      id: randomUUID(),
      name,
      entityType,
      entityId,
      payload,
      occurredAt: this.clock.now().toISOString(),
      publishedAt: null,
    };
    execute(this.db, `INSERT INTO domain_events (${columns}) VALUES (?, ?, ?, ?, ?, ?, NULL)`, [
      event.id,
      event.name,
      event.entityType,
      event.entityId,
      JSON.stringify(event.payload),
      event.occurredAt,
    ]);
    return event;
  }

  unpublished(limit = 100): DomainEvent[] {
    return queryAll<EventRow>(
      this.db,
      `SELECT ${columns} FROM domain_events WHERE published_at IS NULL ORDER BY occurred_at, rowid LIMIT ?`,
      [limit],
    ).map(toEvent);
  }

  markPublished(id: string): void {
    execute(this.db, 'UPDATE domain_events SET published_at = ? WHERE id = ? AND published_at IS NULL', [
      this.clock.now().toISOString(),
      id,
    ]);
  }

  forEntity(entityType: string, entityId: string): DomainEvent[] {
    return queryAll<EventRow>(
      this.db,
      `SELECT ${columns} FROM domain_events WHERE entity_type = ? AND entity_id = ? ORDER BY occurred_at, rowid`,
      [entityType, entityId],
    ).map(toEvent);
  }

  byName(name: string): DomainEvent[] {
    return queryAll<EventRow>(this.db, `SELECT ${columns} FROM domain_events WHERE name = ? ORDER BY occurred_at, rowid`, [
      name,
    ]).map(toEvent);
  }

  /** Newest events first, for the operator views. */
  recent(limit = 100): DomainEvent[] {
    const rows = queryAll<EventRow>(this.db, `SELECT ${columns} FROM domain_events ORDER BY occurred_at DESC, id LIMIT ?`, [limit]);
    return rows.map(toEvent);
  }

  /** Clears the published mark so the dispatcher sends the event again. Returns undefined for an unknown id. */
  republish(id: string): DomainEvent | undefined {
    const result = execute(this.db, 'UPDATE domain_events SET published_at = NULL WHERE id = ?', [id]);
    if (result.changes === 0) {
      return undefined;
    }
    const row = queryOne<EventRow>(this.db, `SELECT ${columns} FROM domain_events WHERE id = ?`, [id]);
    return row ? toEvent(row) : undefined;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM domain_events');
    return Number(row?.count ?? 0);
  }
}

export const eventsMigration = {
  version: 101,
  name: 'create_domain_events',
  up: `
    CREATE TABLE domain_events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      occurred_at TEXT NOT NULL,
      published_at TEXT
    );
    CREATE INDEX domain_events_unpublished_idx ON domain_events (published_at, occurred_at);
    CREATE INDEX domain_events_entity_idx ON domain_events (entity_type, entity_id);
  `,
};
