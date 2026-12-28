import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Category {
  id: string;
  name: string;
  kind: 'income' | 'expense' | 'transfer';
  parentId: string | null;
  color: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

interface CategoryRow {
  id: string;
  name: string;
  kind: 'income' | 'expense' | 'transfer';
  parent_id: string | null;
  color: string | null;
  archived: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryFilter {
  kind?: 'income' | 'expense' | 'transfer';
  archived?: boolean;
  parentId?: string;
}

const columns = 'id, name, kind, parent_id, color, archived, created_at, updated_at';

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    parentId: row.parent_id,
    color: row.color,
    archived: row.archived === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: CategoryFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.kind !== undefined) {
    conditions.push('kind = ?');
    params.push(filter.kind);
  }
  if (filter.archived !== undefined) {
    conditions.push('archived = ?');
    params.push(filter.archived ? 1 : 0);
  }
  if (filter.parentId !== undefined) {
    conditions.push('parent_id = ?');
    params.push(filter.parentId);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class CategoryRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateCategoryInput): Category {
    const now = this.clock.now().toISOString();
    const category: Category = {
      id: randomUUID(),
      name: input.name,
      kind: input.kind,
      parentId: input.parentId ?? null,
      color: input.color ?? null,
      archived: input.archived,

      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO categories (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
      category.id,
      category.name,
      category.kind,
      category.parentId,
      category.color,
      category.archived ? 1 : 0,
      category.createdAt,
      category.updatedAt,
    ]);
    return category;
  }

  findById(id: string): Category | undefined {
    const row = queryOne<CategoryRow>(this.db, `SELECT ${columns} FROM categories WHERE id = ?`, [id]);
    return row ? toCategory(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Category[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<CategoryRow>(this.db, `SELECT ${columns} FROM categories WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toCategory(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Category => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM categories WHERE id = ?', [id]) !== undefined;
  }

  findByName(name: string): Category | undefined {
    const row = queryOne<CategoryRow>(this.db, `SELECT ${columns} FROM categories WHERE name = ?`, [name]);
    return row ? toCategory(row) : undefined;
  }

  list(filter: CategoryFilter, page: Page): PageResult<Category> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM categories${clause}`, params);
    const rows = queryAll<CategoryRow>(
      this.db,
      `SELECT ${columns} FROM categories${clause} ORDER BY name LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toCategory), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateCategoryInput): Category | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Category = {
      ...existing,
      name: input.name ?? existing.name,
      kind: input.kind ?? existing.kind,
      parentId: input.parentId === undefined ? existing.parentId : input.parentId,
      color: input.color === undefined ? existing.color : input.color,
      archived: input.archived ?? existing.archived,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE categories SET name = ?, kind = ?, parent_id = ?, color = ?, archived = ?, updated_at = ? WHERE id = ?', [
      next.name,
      next.kind,
      next.parentId,
      next.color,
      next.archived ? 1 : 0,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM categories WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM categories');
    return Number(row?.count ?? 0);
  }

  /** Rows in other tables that point at this category; a non-empty result blocks deletion. */
  dependents(id: string): Record<string, number> {
    const counts: Record<string, number> = {};
    const budgets = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM budgets WHERE category_id = ?', [id]);
    if (Number(budgets?.count ?? 0) > 0) counts.budgets = Number(budgets?.count ?? 0);
    const children = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM categories WHERE parent_id = ?', [id]);
    if (Number(children?.count ?? 0) > 0) counts.children = Number(children?.count ?? 0);
    return counts;
  }

}
