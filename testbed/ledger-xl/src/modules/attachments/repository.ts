import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateAttachmentInput, UpdateAttachmentInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Attachment {
  id: string;
  entityType: 'entry' | 'invoice' | 'payment' | 'counterparty';
  entityId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  storageKey: string;
  createdAt: string;
  updatedAt: string;
}

interface AttachmentRow {
  id: string;
  entity_type: 'entry' | 'invoice' | 'payment' | 'counterparty';
  entity_id: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  sha256: string;
  storage_key: string;
  created_at: string;
  updated_at: string;
}

export interface AttachmentFilter {
  entityType?: 'entry' | 'invoice' | 'payment' | 'counterparty';
  entityId?: string;
}

const columns = 'id, entity_type, entity_id, file_name, content_type, size_bytes, sha256, storage_key, created_at, updated_at';

function toAttachment(row: AttachmentRow): Attachment {
  return {
    id: row.id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    fileName: row.file_name,
    contentType: row.content_type,
    sizeBytes: Number(row.size_bytes),
    sha256: row.sha256,
    storageKey: row.storage_key,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: AttachmentFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.entityType !== undefined) {
    conditions.push('entity_type = ?');
    params.push(filter.entityType);
  }
  if (filter.entityId !== undefined) {
    conditions.push('entity_id = ?');
    params.push(filter.entityId);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class AttachmentRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateAttachmentInput): Attachment {
    const now = this.clock.now().toISOString();
    const attachment: Attachment = {
      id: randomUUID(),
      entityType: input.entityType,
      entityId: input.entityId,
      fileName: input.fileName,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
      sha256: input.sha256,
      storageKey: `attachments/${randomUUID()}`,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO attachments (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      attachment.id,
      attachment.entityType,
      attachment.entityId,
      attachment.fileName,
      attachment.contentType,
      attachment.sizeBytes,
      attachment.sha256,
      attachment.storageKey,
      attachment.createdAt,
      attachment.updatedAt,
    ]);
    return attachment;
  }

  findById(id: string): Attachment | undefined {
    const row = queryOne<AttachmentRow>(this.db, `SELECT ${columns} FROM attachments WHERE id = ?`, [id]);
    return row ? toAttachment(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Attachment[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<AttachmentRow>(this.db, `SELECT ${columns} FROM attachments WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toAttachment(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Attachment => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM attachments WHERE id = ?', [id]) !== undefined;
  }

  list(filter: AttachmentFilter, page: Page): PageResult<Attachment> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM attachments${clause}`, params);
    const rows = queryAll<AttachmentRow>(
      this.db,
      `SELECT ${columns} FROM attachments${clause} ORDER BY created_at DESC, id LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toAttachment), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateAttachmentInput): Attachment | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Attachment = {
      ...existing,
      fileName: input.fileName ?? existing.fileName,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE attachments SET file_name = ?, updated_at = ? WHERE id = ?', [
      next.fileName,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM attachments WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM attachments');
    return Number(row?.count ?? 0);
  }

}
