import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateTagInput, UpdateTagInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

interface TagRow {
  id: string;
  name: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface TagFilter {

}

const columns = 'id, name, color, created_at, updated_at';

function toTag(row: TagRow): Tag {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: TagFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];

  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class TagRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateTagInput): Tag {
    const now = this.clock.now().toISOString();
    const tag: Tag = {
      id: randomUUID(),
      name: input.name,
      color: input.color,

      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO tags (${columns}) VALUES (?, ?, ?, ?, ?)`, [
      tag.id,
      tag.name,
      tag.color,
      tag.createdAt,
      tag.updatedAt,
    ]);
    return tag;
  }

  findById(id: string): Tag | undefined {
    const row = queryOne<TagRow>(this.db, `SELECT ${columns} FROM tags WHERE id = ?`, [id]);
    return row ? toTag(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Tag[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<TagRow>(this.db, `SELECT ${columns} FROM tags WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toTag(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Tag => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM tags WHERE id = ?', [id]) !== undefined;
  }

  findByName(name: string): Tag | undefined {
    const row = queryOne<TagRow>(this.db, `SELECT ${columns} FROM tags WHERE name = ?`, [name]);
    return row ? toTag(row) : undefined;
  }

  list(filter: TagFilter, page: Page): PageResult<Tag> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM tags${clause}`, params);
    const rows = queryAll<TagRow>(
      this.db,
      `SELECT ${columns} FROM tags${clause} ORDER BY name LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toTag), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateTagInput): Tag | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Tag = {
      ...existing,
      name: input.name ?? existing.name,
      color: input.color ?? existing.color,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE tags SET name = ?, color = ?, updated_at = ? WHERE id = ?', [
      next.name,
      next.color,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM tags WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM tags');
    return Number(row?.count ?? 0);
  }

  /** Rows in other tables that point at this tag; a non-empty result blocks deletion. */
  dependents(id: string): Record<string, number> {
    const counts: Record<string, number> = {};
    const entries = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM entry_tags WHERE tag_id = ?', [id]);
    if (Number(entries?.count ?? 0) > 0) counts.entries = Number(entries?.count ?? 0);
    return counts;
  }

  attach(tagId: string, entryId: string): boolean {
    const result = execute(this.db, 'INSERT OR IGNORE INTO entry_tags (entry_id, tag_id, tagged_at) VALUES (?, ?, ?)', [entryId, tagId, this.clock.now().toISOString()]);
    return result.changes > 0;
  }

  detach(tagId: string, entryId: string): boolean {
    return execute(this.db, 'DELETE FROM entry_tags WHERE entry_id = ? AND tag_id = ?', [entryId, tagId]).changes > 0;
  }

  entryIds(tagId: string): string[] {
    return queryAll<{ entry_id: string }>(this.db, 'SELECT entry_id FROM entry_tags WHERE tag_id = ? ORDER BY tagged_at, entry_id', [tagId]).map((row) => row.entry_id);
  }

  tagsForEntry(entryId: string): Tag[] {
    return queryAll<TagRow>(this.db, `SELECT ${columns} FROM tags WHERE id IN (SELECT tag_id FROM entry_tags WHERE entry_id = ?) ORDER BY name`, [entryId]).map(toTag);
  }

}
