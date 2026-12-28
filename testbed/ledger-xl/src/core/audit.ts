import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from './db.js';
import type { Clock } from '../shared/clock.js';
import { systemClock } from '../shared/clock.js';

/** Who did it. Routes build it from the request; jobs use `{ kind: 'job', id: '<job type>' }`. */
export interface Actor {
  kind: 'api-key' | 'job' | 'system';
  id: string;
}

export interface AuditInput {
  actor: Actor;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  requestId?: string | null;
}

export interface AuditRow {
  id: string;
  actorKind: Actor['kind'];
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  before: unknown;
  after: unknown;
  requestId: string | null;
  recordedAt: string;
}

interface DbRow {
  id: string;
  actor_kind: Actor['kind'];
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  before_json: string | null;
  after_json: string | null;
  request_id: string | null;
  recorded_at: string;
}

const columns = 'id, actor_kind, actor_id, action, entity_type, entity_id, before_json, after_json, request_id, recorded_at';

function toRow(row: DbRow): AuditRow {
  return {
    id: row.id,
    actorKind: row.actor_kind,
    actorId: row.actor_id,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    before: row.before_json === null ? null : JSON.parse(row.before_json),
    after: row.after_json === null ? null : JSON.parse(row.after_json),
    requestId: row.request_id,
    recordedAt: row.recorded_at,
  };
}

/**
 * The audit log (CONVENTIONS.md §4). `record` is called inside the transaction of the mutation it describes, so a
 * rolled-back change leaves no audit row and a committed change never lacks one. The action is `<entity>.<verb>`.
 */
export class AuditLog {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  record(input: AuditInput): AuditRow {
    const row: AuditRow = {
      id: randomUUID(),
      actorKind: input.actor.kind,
      actorId: input.actor.id,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      before: input.before ?? null,
      after: input.after ?? null,
      requestId: input.requestId ?? null,
      recordedAt: this.clock.now().toISOString(),
    };
    execute(this.db, `INSERT INTO audit_log (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      row.id,
      row.actorKind,
      row.actorId,
      row.action,
      row.entityType,
      row.entityId,
      row.before === null ? null : JSON.stringify(row.before),
      row.after === null ? null : JSON.stringify(row.after),
      row.requestId,
      row.recordedAt,
    ]);
    return row;
  }

  forEntity(entityType: string, entityId: string): AuditRow[] {
    return queryAll<DbRow>(
      this.db,
      `SELECT ${columns} FROM audit_log WHERE entity_type = ? AND entity_id = ? ORDER BY recorded_at, rowid`,
      [entityType, entityId],
    ).map(toRow);
  }

  list(filter: { action?: string; actorId?: string; limit: number; offset: number }): { items: AuditRow[]; total: number } {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.action) {
      where.push('action = ?');
      params.push(filter.action);
    }
    if (filter.actorId) {
      where.push('actor_id = ?');
      params.push(filter.actorId);
    }
    const clause = where.length > 0 ? ` WHERE ${where.join(' AND ')}` : '';
    const total = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM audit_log${clause}`, params);
    const items = queryAll<DbRow>(
      this.db,
      `SELECT ${columns} FROM audit_log${clause} ORDER BY recorded_at DESC, rowid DESC LIMIT ? OFFSET ?`,
      [...params, filter.limit, filter.offset],
    ).map(toRow);
    return { items, total: Number(total?.count ?? 0) };
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM audit_log');
    return Number(row?.count ?? 0);
  }
}

export const auditMigration = {
  version: 100,
  name: 'create_audit_log',
  up: `
    CREATE TABLE audit_log (
      id TEXT PRIMARY KEY,
      actor_kind TEXT NOT NULL CHECK (actor_kind IN ('api-key', 'job', 'system')),
      actor_id TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      before_json TEXT,
      after_json TEXT,
      request_id TEXT,
      recorded_at TEXT NOT NULL
    );
    CREATE INDEX audit_log_entity_idx ON audit_log (entity_type, entity_id);
    CREATE INDEX audit_log_action_idx ON audit_log (action, recorded_at);
  `,
};
