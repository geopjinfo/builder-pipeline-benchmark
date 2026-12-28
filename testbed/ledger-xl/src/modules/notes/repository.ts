import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateNoteInput, UpdateNoteInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Note {
  id: string;
  entityType: 'account' | 'entry' | 'invoice' | 'counterparty';
  entityId: string;
  body: string;
  pinned: boolean;
  authorKeyId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface NoteRow {
  id: string;
  entity_type: 'account' | 'entry' | 'invoice' | 'counterparty';
  entity_id: string;
  body: string;
  pinned: number;
  author_key_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface NoteFilter {
  entityType?: 'account' | 'entry' | 'invoice' | 'counterparty';
  entityId?: string;
  pinned?: boolean;
}

const columns = 'id, entity_type, entity_id, body, pinned, author_key_id, created_at, updated_at';

function toNote(row: NoteRow): Note {
  return {
    id: row.id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    body: row.body,
    pinned: row.pinned === 1,
    authorKeyId: row.author_key_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: NoteFilter): { clause: string; params: unknown[] } {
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
  if (filter.pinned !== undefined) {
    conditions.push('pinned = ?');
    params.push(filter.pinned ? 1 : 0);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class NoteRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateNoteInput, authorKeyId: string | null): Note {
    const now = this.clock.now().toISOString();
    const note: Note = {
      id: randomUUID(),
      entityType: input.entityType,
      entityId: input.entityId,
      body: input.body,
      pinned: input.pinned,
      authorKeyId: authorKeyId,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO notes (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
      note.id,
      note.entityType,
      note.entityId,
      note.body,
      note.pinned ? 1 : 0,
      note.authorKeyId,
      note.createdAt,
      note.updatedAt,
    ]);
    return note;
  }

  findById(id: string): Note | undefined {
    const row = queryOne<NoteRow>(this.db, `SELECT ${columns} FROM notes WHERE id = ?`, [id]);
    return row ? toNote(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Note[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<NoteRow>(this.db, `SELECT ${columns} FROM notes WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toNote(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Note => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM notes WHERE id = ?', [id]) !== undefined;
  }

  list(filter: NoteFilter, page: Page): PageResult<Note> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM notes${clause}`, params);
    const rows = queryAll<NoteRow>(
      this.db,
      `SELECT ${columns} FROM notes${clause} ORDER BY pinned DESC, created_at DESC, id LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toNote), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateNoteInput): Note | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Note = {
      ...existing,
      body: input.body ?? existing.body,
      pinned: input.pinned ?? existing.pinned,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE notes SET body = ?, pinned = ?, updated_at = ? WHERE id = ?', [
      next.body,
      next.pinned ? 1 : 0,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM notes WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM notes');
    return Number(row?.count ?? 0);
  }

}
