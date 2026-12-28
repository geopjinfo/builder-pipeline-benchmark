#!/usr/bin/env node
// Generates the module layer of testbed/ledger-xl from spec.mjs. Run: node testbed-gen/ledger-xl/generate.mjs
// The bed starts as a copy of testbed/ledger-api (core, api, jobs, report, shared, their tests and the package files);
// this generator adds the module layer and the files under static/ on top. Checked 20 Nov 2026: a fresh run
// reproduces every generated and static file of the committed bed byte for byte (the hand edits for the task
// seams were mirrored into the specs and static/).
// The output is committed; the agent under test never sees this generator.
import { mkdirSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { modules, coreMigrations } from './spec.mjs';
import { openapiFile, openapiRegistry, clientFile, clientIndex, cliCommandFile, cliCommandsIndex, clientTestFile, cliTestFile } from './generate-layers.mjs';
import { camel, pascal, quote, column, sqlColumn, tsType, rowType, zodCreate, zodUpdate, fromRow, toParam, sample, badSample, indent } from './lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'testbed', 'ledger-xl');
const out = (rel, text) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text.replace(/\n{3,}/g, '\n\n').trimStart()); };

const byKey = Object.fromEntries(modules.map((m) => [m.key, m]));
const E = (m) => m.entity; // Pascal entity name
const V = (m) => camel(m.entity); // camel variable
const svc = (m) => `${E(m)}Service`;
const repo = (m) => `${E(m)}Repository`;
const createdFields = (m) => m.fields.filter((f) => !f.readonly);
const updatable = (m) => m.fields.filter((f) => !f.readonly && f.updatable !== false && !f.immutable);

/* ---------- schema.ts ---------- */
function schemaFile(m) {
  const used = new Set(['parseWith']);
  const needs = (s) => { for (const k of ['amountCentsSchema', 'positiveCentsSchema', 'isoDateSchema', 'currencySchema', 'pageQuerySchema']) if (s.includes(k)) used.add(k); };
  const createLines = createdFields(m).map((f) => `    ${f.name}: ${zodCreate(f)},`);
  const updateLines = updatable(m).map((f) => `    ${f.name}: ${zodUpdate(f)},`);
  const filterLines = (m.filters ?? []).map((name) => { const f = m.fields.find((x) => x.name === name); return `    ${name}: ${f.type === 'bool' ? "z.enum(['true', 'false']).transform((v) => v === 'true')" : zodUpdate({ ...f, nullable: false }).replace('.optional()', '')}.optional(),`; });
  let text = `import { z } from 'zod';\n`;
  const enums = m.fields.filter((f) => f.type === 'enum' && f.exportEnum);
  const body = `
${enums.map((f) => `export const ${camel(m.singular)}${pascal(f.name)}${f.name.endsWith('s') ? 'es' : 's'} = [${f.values.map(quote).join(', ')}] as const;\n\nexport type ${E(m)}${pascal(f.name)} = (typeof ${camel(m.singular)}${pascal(f.name)}${f.name.endsWith('s') ? 'es' : 's'})[number];\n`).join('\n')}
export const create${E(m)}Schema = z
  .object({
${createLines.join('\n')}
  })
  .strict()${m.createRefine ?? ''};

export const update${E(m)}Schema = z
  .object({
${updateLines.join('\n')}
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' })${m.updateRefine ?? ''};

export const list${pascal(m.plural)}QuerySchema = pageQuerySchema
  .extend({
${filterLines.join('\n')}${m.extraFilters ? '\n' + m.extraFilters : ''}
  })
  .strict();

/** Up to 100 ${m.plural} in one request (POST /${m.key}/batch). */
export const batchCreate${E(m)}Schema = z.array(create${E(m)}Schema).min(1).max(100);

export type Create${E(m)}Input = z.infer<typeof create${E(m)}Schema>;
export type Update${E(m)}Input = z.infer<typeof update${E(m)}Schema>;
export type List${pascal(m.plural)}Query = z.infer<typeof list${pascal(m.plural)}QuerySchema>;
${m.extraSchema ?? ''}`;
  needs(body);
  used.delete('parseWith');
  text += `import { ${[...used].sort().join(', ')} } from '../../core/schemas.js';\n`;
  return text + body;
}

/* ---------- migration.ts ---------- */
function migrationFile(m) {
  const cols = ['id TEXT PRIMARY KEY', ...m.fields.map(sqlColumn), 'created_at TEXT NOT NULL', 'updated_at TEXT NOT NULL'];
  const indexes = (m.indexes ?? []).map((ix) => `CREATE ${ix.unique ? 'UNIQUE ' : ''}INDEX ${m.table}_${ix.name}_idx ON ${m.table} (${ix.columns.join(', ')});`);
  for (const f of m.fields) if (f.unique) indexes.push(`CREATE UNIQUE INDEX ${m.table}_${column(f)}_idx ON ${m.table} (${column(f)});`);
  for (const f of m.fields) if (f.fk && !f.unique) indexes.push(`CREATE INDEX ${m.table}_${column(f)}_idx ON ${m.table} (${column(f)});`);
  return `import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: ${m.version},
  name: 'create_${m.table}',
  up: \`
    CREATE TABLE ${m.table} (
${cols.map((c) => `      ${c}`).join(',\n')}
    );
${indexes.map((i) => `    ${i}`).join('\n')}${m.extraMigrationSql ? '\n' + indent(m.extraMigrationSql, 4) : ''}
  \`,
};
`;
}

/* ---------- repository.ts ---------- */
function repositoryFile(m) {
  const all = m.fields;
  const cols = ['id', ...all.map(column), 'created_at', 'updated_at'];
  const entityLines = ['  id: string;', ...all.map((f) => `  ${f.name}: ${tsType(f)};`), '  createdAt: string;', '  updatedAt: string;'];
  const rowLines = ['  id: string;', ...all.map((f) => `  ${column(f)}: ${rowType(f)};`), '  created_at: string;', '  updated_at: string;'];
  const mapLines = ['    id: row.id,', ...all.map((f) => `    ${f.name}: ${fromRow(f, `row.${column(f)}`)},`), '    createdAt: row.created_at,', '    updatedAt: row.updated_at,'];
  const createAssign = createdFields(m).map((f) => {
    if (f.nullable) return `      ${f.name}: input.${f.name} ?? null,`;
    return `      ${f.name}: input.${f.name},`;
  });
  const readonlyAssign = all.filter((f) => f.readonly).map((f) => `      ${f.name}: ${f.initial},`);
  const insertParams = cols.map((c) => c === 'id' ? `${V(m)}.id` : c === 'created_at' ? `${V(m)}.createdAt` : c === 'updated_at' ? `${V(m)}.updatedAt` : toParam(all.find((f) => column(f) === c), `${V(m)}.${all.find((f) => column(f) === c).name}`));
  const upd = updatable(m);
  const nextAssign = upd.map((f) => f.nullable ? `      ${f.name}: input.${f.name} === undefined ? existing.${f.name} : input.${f.name},` : `      ${f.name}: input.${f.name} ?? existing.${f.name},`);
  const updateSet = upd.map((f) => `${column(f)} = ?`).join(', ');
  const updateParams = upd.map((f) => toParam(f, `next.${f.name}`));
  const filters = (m.filters ?? []).map((name) => all.find((f) => f.name === name));
  const filterType = filters.map((f) => `  ${f.name}?: ${tsType({ ...f, nullable: false })};`);
  const whereLines = filters.map((f) => `  if (filter.${f.name} !== undefined) {\n    conditions.push('${column(f)} = ?');\n    params.push(${toParam(f, `filter.${f.name}`)});\n  }`);
  const uniqueFinders = all.filter((f) => f.unique).map((f) => `
  findBy${pascal(f.name)}(${f.name}: ${tsType({ ...f, nullable: false })}): ${E(m)} | undefined {
    const row = queryOne<${E(m)}Row>(this.db, \`SELECT \${columns} FROM ${m.table} WHERE ${column(f)} = ?\`, [${toParam(f, f.name)}]);
    return row ? to${E(m)}(row) : undefined;
  }`).join('\n');
  const dependents = m.deleteGuard ? `
  /** Rows in other tables that point at this ${m.singular}; a non-empty result blocks deletion. */
  dependents(id: string): Record<string, number> {
    const counts: Record<string, number> = {};
${m.deleteGuard.checks.map((c) => `    const ${camel(c.label)} = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM ${c.table} WHERE ${c.column} = ?', [id]);\n    if (Number(${camel(c.label)}?.count ?? 0) > 0) counts.${camel(c.label)} = Number(${camel(c.label)}?.count ?? 0);`).join('\n')}
    return counts;
  }` : '';
  const transition = m.transitions ? `
  set${pascal(m.transitions.field)}(id: string, ${m.transitions.field}: ${E(m)}['${m.transitions.field}']${m.transitions.stamp ? `, ${m.transitions.stamp}: string | null` : ''}): ${E(m)} | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: ${E(m)} = { ...existing, ${m.transitions.field}${m.transitions.stamp ? `, ${m.transitions.stamp}` : ''}, updatedAt: this.clock.now().toISOString() };
    execute(this.db, 'UPDATE ${m.table} SET ${column(all.find((f) => f.name === m.transitions.field))} = ?${m.transitions.stamp ? `, ${column(all.find((f) => f.name === m.transitions.stamp))} = ?` : ''}, updated_at = ? WHERE id = ?', [next.${m.transitions.field}${m.transitions.stamp ? `, next.${m.transitions.stamp}` : ''}, next.updatedAt, id]);
    return next;
  }` : '';
  return `import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { Create${E(m)}Input, Update${E(m)}Input } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';
${m.extraRepoImports ?? ''}
export interface ${E(m)} {
${entityLines.join('\n')}
}

interface ${E(m)}Row {
${rowLines.join('\n')}
}

export interface ${E(m)}Filter {
${filterType.join('\n')}${m.extraFilterType ? '\n' + m.extraFilterType : ''}
}

const columns = '${cols.join(', ')}';

function to${E(m)}(row: ${E(m)}Row): ${E(m)} {
  return {
${mapLines.join('\n')}
  };
}

function buildWhere(filter: ${E(m)}Filter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
${whereLines.join('\n')}${m.extraWhere ? '\n' + m.extraWhere : ''}
  const clause = conditions.length > 0 ? \` WHERE \${conditions.join(' AND ')}\` : '';
  return { clause, params };
}

export class ${repo(m)} {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: Create${E(m)}Input${m.createExtraParams ?? ''}): ${E(m)} {
    const now = this.clock.now().toISOString();
    const ${V(m)}: ${E(m)} = {
      id: randomUUID(),
${createAssign.join('\n')}
${readonlyAssign.join('\n')}
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, \`INSERT INTO ${m.table} (\${columns}) VALUES (${cols.map(() => '?').join(', ')})\`, [
${insertParams.map((p) => `      ${p},`).join('\n')}
    ]);
    return ${V(m)};
  }

  findById(id: string): ${E(m)} | undefined {
    const row = queryOne<${E(m)}Row>(this.db, \`SELECT \${columns} FROM ${m.table} WHERE id = ?\`, [id]);
    return row ? to${E(m)}(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): ${E(m)}[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<${E(m)}Row>(this.db, \`SELECT \${columns} FROM ${m.table} WHERE id IN (\${ids.map(() => '?').join(', ')})\`, ids);
    const byId = new Map(rows.map((row) => [row.id, to${E(m)}(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is ${E(m)} => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM ${m.table} WHERE id = ?', [id]) !== undefined;
  }
${uniqueFinders}

  list(filter: ${E(m)}Filter, page: Page): PageResult<${E(m)}> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, \`SELECT COUNT(*) AS count FROM ${m.table}\${clause}\`, params);
    const rows = queryAll<${E(m)}Row>(
      this.db,
      \`SELECT \${columns} FROM ${m.table}\${clause} ORDER BY ${m.sort ?? 'created_at DESC, id'} LIMIT ? OFFSET ?\`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(to${E(m)}), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: Update${E(m)}Input): ${E(m)} | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: ${E(m)} = {
      ...existing,
${nextAssign.join('\n')}
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE ${m.table} SET ${updateSet}, updated_at = ? WHERE id = ?', [
${updateParams.map((p) => `      ${p},`).join('\n')}
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM ${m.table} WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM ${m.table}');
    return Number(row?.count ?? 0);
  }
${dependents}
${transition}
${m.extraRepo ? indent(m.extraRepo, 2) : ''}
${m.extraRepo2 ? indent(m.extraRepo2, 2) : ''}
}
`;
}

/* ---------- service.ts ---------- */
function serviceFile(m) {
  const fks = m.fields.filter((f) => f.fk && f.fk.module);
  const errorsUsed = new Set(['NotFoundError']);
  const relationChecks = fks.map((f) => {
    const parent = byKey[f.fk.module];
    if (!parent) return '';
    return `
  private assert${pascal(f.name)}Exists(${f.name}: string${f.nullable ? ' | null | undefined' : ''}): void {
    ${f.nullable ? `if (${f.name} === null || ${f.name} === undefined) {\n      return;\n    }\n    ` : ''}if (!this.deps.repos.${camel(parent.plural)}.findById(${f.name})) {
      throw new ValidationError('Invalid ${m.singular}', [{ path: '${f.name}', message: '${f.fk.label ?? parent.singular} does not exist' }]);
    }
  }`;
  }).join('\n');
  if (fks.length) errorsUsed.add('ValidationError');
  const uniq = m.uniqueName;
  let uniqueCheck = '';
  if (uniq) {
    const f = m.fields.find((x) => x.name === uniq.field);
    const err = uniq.code === 'duplicate_name' ? `new DuplicateNameError('${E(m)}', ${uniq.field})` : `new ConflictError(\`A ${m.singular} named "\${${uniq.field}}" already exists\`)`;
    errorsUsed.add(uniq.code === 'duplicate_name' ? 'DuplicateNameError' : 'ConflictError');
    uniqueCheck = `
  private assert${pascal(uniq.field)}Available(${uniq.field}: string, exceptId?: string): void {
    const existing = this.deps.repos.${camel(m.plural)}.findBy${pascal(f.name)}(${uniq.field});
    if (existing && existing.id !== exceptId) {
      throw ${err};
    }
  }`;
  }
  const auditCall = (verb, idExpr, before, after) => m.audit ? `\n      this.deps.audit.record({ actor, action: '${m.singular}.${verb}', entityType: '${m.singular}', entityId: ${idExpr}, ${before ? `before: ${before}, ` : ''}${after ? `after: ${after}, ` : ''}requestId });` : '';
  const eventCall = (verb, idExpr, payload) => m.events ? `\n      this.deps.events.publish('${m.singular}.${verb}', '${m.singular}', ${idExpr}, ${payload});` : '';
  const relCallsCreate = fks.filter((f) => byKey[f.fk.module]).map((f) => `    this.assert${pascal(f.name)}Exists(input.${f.name});`).join('\n');
  const relCallsUpdate = fks.filter((f) => byKey[f.fk.module] && updatable(m).includes(f)).map((f) => `    if (input.${f.name} !== undefined) {\n      this.assert${pascal(f.name)}Exists(input.${f.name});\n    }`).join('\n');
  let deleteGuard = '';
  if (m.deleteGuard) {
    if (m.deleteGuard.code === 'has_dependents') { errorsUsed.add('HasDependentsError'); deleteGuard = `    const dependents = this.deps.repos.${camel(m.plural)}.dependents(id);\n    if (Object.keys(dependents).length > 0) {\n      throw new HasDependentsError('${E(m)}', dependents);\n    }`; }
    else { errorsUsed.add('ConflictError'); deleteGuard = `    const dependents = this.deps.repos.${camel(m.plural)}.dependents(id);\n    if (Object.keys(dependents).length > 0) {\n      throw new ConflictError('${E(m)} is still referenced and cannot be deleted', dependents);\n    }`; }
  }
  let transitions = '';
  if (m.transitions) {
    const t = m.transitions;
    const err = t.code === 'invalid_transition' ? `new InvalidTransitionError('${E(m)}', existing.${t.field}, to)` : `new ConflictError(\`${E(m)} cannot go from \${existing.${t.field}} to \${to}\`)`;
    errorsUsed.add(t.code === 'invalid_transition' ? 'InvalidTransitionError' : 'ConflictError');
    transitions = `
  /** The ${m.singular} state machine: ${Object.entries(t.edges).map(([name, [from, to]]) => `${name}: ${[].concat(from).join('|')} -> ${to}`).join(', ')}. */
  transition(id: string, to: ${E(m)}['${t.field}'], actor: Actor, requestId: string | null): ${E(m)} {
    const existing = this.get(id);
    const allowed = ${JSON.stringify(Object.fromEntries(Object.values(t.edges).map(([from, to]) => [to, [].concat(from)])))} as Record<string, string[]>;
    if (!(allowed[to] ?? []).includes(existing.${t.field})) {
      throw ${err};
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.${camel(m.plural)}.set${pascal(t.field)}(id, to${t.stamp ? `, to === '${t.stampOn}' ? this.deps.clock.now().toISOString() : existing.${t.stamp}` : ''});
      if (!updated) {
        throw new NotFoundError('${E(m)}', id);
      }${auditCall(`\${to}`, 'id', 'existing', 'updated').replace("'${m.singular}.${to}'", '`' + m.singular + '.${to}`').replace(`'${m.singular}.\${to}'`, '`' + m.singular + '.${to}`')}${eventCall('${to}', 'id', 'updated').replace(`'${m.singular}.\${to}'`, '`' + m.singular + '.${to}`')}
      return updated;
    });
  }`;
  }
  const needsActor = true;
  const errImport = [...errorsUsed].sort().join(', ');
  return `import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { ${errImport} } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { ${E(m)}, ${E(m)}Filter } from './repository.js';
import type { Create${E(m)}Input, Update${E(m)}Input } from './schema.js';
${m.extraServiceImports ?? ''}
export interface ${svc(m)}Deps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;${m.extraDeps ? '\n' + indent(m.extraDeps, 2) : ''}
}

/**
 * ${m.description}
 * Writes go through \`transaction\`; ${m.audit ? 'every mutation records an audit row' : 'audit rows are not recorded yet'}${m.events ? ' and publishes a domain event' : ''}.
 */
export class ${svc(m)} {
  constructor(private readonly deps: ${svc(m)}Deps) {}

  get(id: string): ${E(m)} {
    const ${V(m)} = this.deps.repos.${camel(m.plural)}.findById(id);
    if (!${V(m)}) {
      throw new NotFoundError('${E(m)}', id);
    }
    return ${V(m)};
  }

  list(filter: ${E(m)}Filter, page: Page): PageResult<${E(m)}> {
    return this.deps.repos.${camel(m.plural)}.list(filter, page);
  }

  create(input: Create${E(m)}Input, actor: Actor, requestId: string | null): ${E(m)} {
${relCallsCreate}${uniq ? `\n    this.assert${pascal(uniq.field)}Available(input.${uniq.field});` : ''}${m.createChecks ? '\n' + indent(m.createChecks, 4) : ''}
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.${camel(m.plural)}.create(input${m.createExtraArgs ?? ''});${auditCall('created', 'created.id', null, 'created')}${eventCall('created', 'created.id', 'created')}
${m.afterCreate ? indent(m.afterCreate, 6) : '      return created;'}
    });
  }

  /** Creates several ${m.plural} in one transaction: either every row is written or none is. */
  createMany(inputs: Create${E(m)}Input[], actor: Actor, requestId: string | null): ${E(m)}[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): ${E(m)}[] {
    const found = this.deps.repos.${camel(m.plural)}.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('${E(m)}', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: Update${E(m)}Input, actor: Actor, requestId: string | null): ${E(m)} {
    const existing = this.get(id);
${relCallsUpdate}${uniq && updatable(m).some((f) => f.name === uniq.field) ? `\n    if (input.${uniq.field} !== undefined) {\n      this.assert${pascal(uniq.field)}Available(input.${uniq.field}, id);\n    }` : ''}${m.updateChecks ? '\n' + indent(m.updateChecks, 4) : ''}
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.${camel(m.plural)}.update(id, input);
      if (!updated) {
        throw new NotFoundError('${E(m)}', id);
      }${auditCall('updated', 'id', 'existing', 'updated')}${eventCall('updated', 'id', 'updated')}
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);
${deleteGuard}
    transaction(this.deps.db, () => {
      this.deps.repos.${camel(m.plural)}.delete(id);${auditCall('deleted', 'id', 'existing', null)}${eventCall('deleted', 'id', '{ id }')}
    });
  }
${transitions}
${relationChecks}
${uniqueCheck}
${m.extraService ? indent(m.extraService, 2) : ''}
}
`;
}

/* ---------- routes.ts ---------- */
function routesFile(m) {
  const perm = (op) => (m.missingPermission ?? []).includes(op) ? '' : `{ config: { permission: '${m.permission}:${['get', 'list'].includes(op) ? 'read' : 'write'}' } }, `;
  const filters = (m.filters ?? []);
  const filterAssign = filters.map((f) => `    if (query.${f} !== undefined) filter.${f} = query.${f};`).join('\n');
  const transitions = m.transitions ? Object.entries(m.transitions.edges).map(([name, [, to]]) => `
  app.post('/${m.key}/:id/${name}', ${perm(name)}async (request) => {
    const { id } = parseWith(idParamSchema, request.params, '${m.singular} id');
    return service.transition(id, '${to}', request.actor, request.id);
  });`).join('\n') : '';
  return `import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { ${E(m)}Filter } from './repository.js';
import { batchCreate${E(m)}Schema, create${E(m)}Schema, list${pascal(m.plural)}QuerySchema, update${E(m)}Schema } from './schema.js';
${m.extraRouteImports ?? ''}
export function register${E(m)}Routes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.${camel(m.plural)};

${m.replaceCreateRoute ? indent(m.replaceCreateRoute.trim(), 2) : `  app.post('/${m.key}', ${perm('create')}async (request, reply) => {
    const input = parseWith(create${E(m)}Schema, request.body, '${m.singular}');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });`}

  app.post('/${m.key}/batch', ${perm('create')}async (request, reply) => {
    const inputs = parseWith(batchCreate${E(m)}Schema, request.body, '${m.singular} batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/${m.key}', ${perm('list')}async (request) => {
    const query = parseWith(list${pascal(m.plural)}QuerySchema, request.query, 'query');
    const filter: ${E(m)}Filter = {};
${filterAssign}${m.extraFilterAssign ? '\n' + m.extraFilterAssign : ''}
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/${m.key}/:id', ${perm('get')}async (request) => {
    const { id } = parseWith(idParamSchema, request.params, '${m.singular} id');
    return service.get(id);
  });

  app.patch('/${m.key}/:id', ${perm('update')}async (request) => {
    const { id } = parseWith(idParamSchema, request.params, '${m.singular} id');
    const input = parseWith(update${E(m)}Schema, request.body, '${m.singular}');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/${m.key}/:id', ${perm('delete')}async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, '${m.singular} id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });
${transitions}
${m.extraRoutes ? indent(m.extraRoutes, 2) : ''}
}
`;
}

/* ---------- index.ts per module ---------- */
function moduleIndex(m) {
  return `export { migration } from './migration.js';
export { ${repo(m)} } from './repository.js';
export type { ${E(m)}, ${E(m)}Filter } from './repository.js';
export { ${svc(m)} } from './service.js';
export { register${E(m)}Routes } from './routes.js';
export * from './schema.js';
${m.extraIndexExports ?? ''}`;
}

/* ---------- src/modules/index.ts ---------- */
function modulesIndex() {
  const ms = modules;
  return `import type { FastifyInstance } from 'fastify';
import type { Database } from '../core/db.js';
import type { Migration } from '../core/migrations.js';
import type { AuditLog } from '../core/audit.js';
import type { EventOutbox } from '../core/events.js';
import type { IdempotencyStore } from '../core/idempotency.js';
import type { Clock } from '../shared/clock.js';
import type { Logger } from '../shared/logger.js';
import type { JobQueue } from '../jobs/queue.js';
${ms.map((m) => `import { migration as ${camel(m.plural)}Migration, ${repo(m)}, ${svc(m)}, register${E(m)}Routes } from './${m.key}/index.js';`).join('\n')}
${coreMigrations.imports ?? ''}
/**
 * The module registry (CONVENTIONS.md §1). A module is one folder under src/modules with a schema, a repository,
 * a service, routes and one migration. Adding a module means adding it to the four lists below.
 */
export const moduleMigrations: Migration[] = [
${ms.map((m) => `  ${camel(m.plural)}Migration,`).join('\n')}
${coreMigrations.entries ?? ''}
];

export interface Repositories {
${ms.map((m) => `  ${camel(m.plural)}: ${repo(m)};`).join('\n')}
}

export interface Services {
  clock: Clock;
${ms.map((m) => `  ${camel(m.plural)}: ${svc(m)};`).join('\n')}
}

export interface ModuleContext {
  db: Database;
  clock: Clock;
  logger: Logger;
  audit: AuditLog;
  events: EventOutbox;
  idempotency: IdempotencyStore;
  repos: Repositories;
}

export function createRepositories(db: Database, clock: Clock): Repositories {
  return {
${ms.map((m) => `    ${camel(m.plural)}: new ${repo(m)}(db, clock),`).join('\n')}
  };
}

export function createServices(context: ModuleContext): Services {
  const deps = { db: context.db, clock: context.clock, repos: context.repos, audit: context.audit, events: context.events, idempotency: context.idempotency, logger: context.logger };
  return {
    clock: context.clock,
${ms.map((m) => `    ${camel(m.plural)}: new ${svc(m)}(deps),`).join('\n')}
  };
}

export function registerModuleRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
${ms.map((m) => `  register${E(m)}Routes(app, context);`).join('\n')}
}

export interface JobContext extends ModuleContext {
  services: Services;
}

/** Job handlers each module contributes; the server registers them on its queue at start. */
export function registerJobHandlers(queue: JobQueue, context: JobContext): void {
${coreMigrations.jobHandlers ?? ''}
}
${ms.map((m) => `export type { ${E(m)} } from './${m.key}/repository.js';`).join('\n')}
`;
}

/* ---------- tests ---------- */
function testFile(m) {
  const fks = m.fields.filter((f) => f.fk && f.fk.module && !f.nullable);
  const setup = [...fks.map((f) => `    const ${f.name.replace(/Id$/, '')} = await create${byKey[f.fk.module].entity}(ctx);`), ...(m.testSetupExtra ? [indent(m.testSetupExtra, 4)] : [])].join('\n');
  const fkArgs = fks.map((f) => `${f.name}: ${f.name.replace(/Id$/, '')}.id`).join(', ');
  const create = `create${E(m)}(ctx${fks.length ? `, { ${fkArgs} }` : ''})`;
  const firstString = createdFields(m).find((f) => f.type === 'string' && !f.pattern && !f.nullable && f.updatable !== false && !f.immutable);
  const variant = createdFields(m).find((f) => f.variant) ?? firstString ?? createdFields(m).find((f) => ['date', 'int', 'cents', 'positiveCents'].includes(f.type) && !f.nullable && !f.unique);
  const firstRequired = createdFields(m).find((f) => !f.nullable && f.default === undefined && !f.fk);
  const filterField = (m.filters ?? []).map((n) => m.fields.find((f) => f.name === n)).find((f) => f.type === 'enum' && f.values.length > 1 && !f.readonly);
  const tr = m.transitions;
  const firstEdge = tr ? Object.entries(tr.edges)[0] : null;
  const unique = m.uniqueName ? m.fields.find((f) => f.name === m.uniqueName.field) : null;
  return `import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ${['createTestApp', `create${E(m)}`, `sample${E(m)}`, ...fks.map((f) => `create${byKey[f.fk.module].entity}`), ...(m.testHelpers ?? [])].filter((v, i, a) => a.indexOf(v) === i).sort().join(', ')}, type TestContext } from '../helpers.js';
${m.extraTestImports ?? ''}
describe('${m.key} routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a ${m.singular}', async () => {
${setup}
    const created = await ${create};
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);${fks.map((f) => `\n    assert.equal(created.${f.name}, ${f.name.replace(/Id$/, '')}.id);`).join('')}
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/${m.key}', headers: ctx.headers, payload: { ${firstRequired ? `${firstRequired.name}: ${badSample(firstRequired)}` : ''} } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {
${setup}
    const response = await ctx.app.inject({ method: 'POST', url: '/${m.key}', headers: ctx.headers, payload: { ...${m.key.includes('-') ? `sample${E(m)}` : `sample${E(m)}`}(${fks.length ? `{ ${fkArgs} }` : ''}), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a ${m.singular} by id and answers 404 for a missing one', async () => {
${setup}
    const created = await ${create};
    const found = await ctx.app.inject({ method: 'GET', url: \`/${m.key}/\${created.id}\`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/${m.key}/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/${m.key}/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists ${m.plural} with pagination', async () => {
${setup}
    await ${create};
    await ${fks.length ? `create${E(m)}(ctx, { ${fkArgs}, ${m.listVariant ?? (variant ? `${variant.name}: ${sample(variant, 2)}` : '')} })` : `create${E(m)}(ctx, { ${m.listVariant ?? (variant ? `${variant.name}: ${sample(variant, 2)}` : '')} })`};
    const response = await ctx.app.inject({ method: 'GET', url: '/${m.key}?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });
${filterField ? `
  it('filters ${m.plural} by ${filterField.name}', async () => {
${setup}
    await ${fks.length ? `create${E(m)}(ctx, { ${fkArgs}, ${filterField.name}: ${JSON.stringify(filterField.values[0])} })` : `create${E(m)}(ctx, { ${filterField.name}: ${JSON.stringify(filterField.values[0])} })`};
    await ${fks.length ? `create${E(m)}(ctx, { ${fkArgs}, ${filterField.name}: ${JSON.stringify(filterField.values[1])}${m.listVariant ? `, ${m.listVariant}` : variant ? `, ${variant.name}: ${sample(variant, 2)}` : ''} })` : `create${E(m)}(ctx, { ${filterField.name}: ${JSON.stringify(filterField.values[1])}${m.listVariant ? `, ${m.listVariant}` : variant ? `, ${variant.name}: ${sample(variant, 2)}` : ''} })`};
    const response = await ctx.app.inject({ method: 'GET', url: '/${m.key}?${filterField.name}=${filterField.values[1]}', headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].${filterField.name}, ${JSON.stringify(filterField.values[1])});
    const bad = await ctx.app.inject({ method: 'GET', url: '/${m.key}?${filterField.name}=bogus', headers: ctx.headers });
    assert.equal(bad.statusCode, 400);
  });` : ''}
${firstString ? `
  it('updates a ${m.singular} and bumps updatedAt', async () => {
${setup}
    const created = await ${create};
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: \`/${m.key}/\${created.id}\`, headers: ctx.headers, payload: { ${firstString.name}: ${sample(firstString, 3)} } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().${firstString.name}, ${sample(firstString, 3)});
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });` : ''}

  it('rejects an empty update', async () => {
${setup}
    const created = await ${create};
    const response = await ctx.app.inject({ method: 'PATCH', url: \`/${m.key}/\${created.id}\`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });
${unique ? `
  it('refuses a duplicate ${unique.name}', async () => {
${setup}
    const created = await ${create};
    const response = await ctx.app.inject({ method: 'POST', url: '/${m.key}', headers: ctx.headers, payload: { ...sample${E(m)}(${fks.length ? `{ ${fkArgs} }` : ''}), ${unique.name}: created.${unique.name} } });
    assert.equal(response.statusCode, 409);
  });` : ''}

  it('deletes a ${m.singular}', async () => {
${setup}
    const created = await ${create};
    const response = await ctx.app.inject({ method: 'DELETE', url: \`/${m.key}/\${created.id}\`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: \`/${m.key}/\${created.id}\`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });
${firstEdge ? `
  it('${firstEdge[0]}s a ${m.singular} and refuses the transition twice', async () => {
${setup}
    const created = await ${create};
    const first = await ctx.app.inject({ method: 'POST', url: \`/${m.key}/\${created.id}/${firstEdge[0]}\`, headers: ctx.headers });
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().${tr.field}, '${firstEdge[1][1]}');
    const second = await ctx.app.inject({ method: 'POST', url: \`/${m.key}/\${created.id}/${firstEdge[0]}\`, headers: ctx.headers });
    assert.equal(second.statusCode, 409);
  });` : ''}

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {
${setup}
    const ok = await ctx.app.inject({ method: 'POST', url: '/${m.key}/batch', headers: ctx.headers, payload: [sample${E(m)}(${fks.length ? `{ ${fkArgs} }` : ''}), sample${E(m)}(${fks.length ? `{ ${fkArgs}, ${m.listVariant ?? (variant ? `${variant.name}: ${sample(variant, 2)}` : '')} }` : `{ ${m.listVariant ?? (variant ? `${variant.name}: ${sample(variant, 2)}` : '')} }`})] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/${m.key}/batch', headers: ctx.headers, payload: [sample${E(m)}(${fks.length ? `{ ${fkArgs} }` : ''}), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/${m.key}/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/${m.key}', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/${m.key}' });
    assert.equal(response.statusCode, 401);
  });
${m.extraTests ? indent(m.extraTests, 2) : ''}
});
`;
}

/* ---------- test/helpers.ts ---------- */
function helpersFile() {
  const creators = modules.filter((m) => !m.custom).map((m) => {
    const fks = m.fields.filter((f) => f.fk && f.fk.module && !f.nullable);
    const defaults = createdFields(m).filter((f) => !f.nullable && !fks.includes(f)).map((f) => `    ${f.name}: ${f.unique ? (f.uniqueSample ?? `\`${pascal(f.name)} seq-\${nextSeq()}\``) : sample(f, 1)},`);
    return `
export function sample${E(m)}(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
${defaults.join('\n')}
    ...overrides,
  };
}

export async function create${E(m)}(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<${E(m)}> {
${fks.map((f) => `  if (overrides.${f.name} === undefined) {\n    overrides = { ...overrides, ${f.name}: (await create${byKey[f.fk.module].entity}(ctx)).id };\n  }`).join('\n')}${m.helperBeforeCreate ? '\n' + indent(m.helperBeforeCreate, 2) : ''}
  const response = await ctx.app.inject({ method: 'POST', url: '/${m.key}', headers: ctx.headers, payload: sample${E(m)}(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(\`create${E(m)} failed: \${response.body}\`);
  }
  return response.json<${E(m)}>();
}`;
  }).join('\n');
  return `import { buildApp, type LedgerApp } from '../src/api/app.js';
import { openMemoryDatabase, type Database } from '../src/core/db.js';
import type { Role } from '../src/core/permissions.js';
import type { ${modules.map(E).join(', ')} } from '../src/modules/index.js';
import { createManualClock, type ManualClock } from '../src/shared/clock.js';
import { silentLogger } from '../src/shared/logger.js';

export interface TestContext {
  app: LedgerApp;
  db: Database;
  clock: ManualClock;
  headers: Record<string, string>;
  secret: string;
  /** Headers of a second key with the given role (admin by default: the same key as \`headers\`). */
  as(role: Role): Record<string, string>;
  close(): Promise<void>;
}

let seq = 0;

/** A process-wide counter so that unique names never collide between helper calls. */
export function nextSeq(): number {
  return ++seq;
}

export async function createTestApp(): Promise<TestContext> {
  const db = openMemoryDatabase();
  const clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
  const app = buildApp({ db, clock, logger: silentLogger });
  await app.ready();
  const issued = app.repos.apiKeys.issue('test', 'admin');
  const extra = new Map<Role, Record<string, string>>();
  return {
    app,
    db,
    clock,
    secret: issued.secret,
    headers: { 'x-api-key': issued.secret },
    as(role) {
      let headers = extra.get(role);
      if (!headers) {
        headers = { 'x-api-key': app.repos.apiKeys.issue(\`test-\${role}\`, role).secret };
        extra.set(role, headers);
      }
      return headers;
    },
    async close() {
      await app.close();
      db.close();
    },
  };
}
${creators}

export function seedLedger(db: Database): { checking: string; card: string } {
  const now = '2024-06-01T00:00:00.000Z';
  const checking = '11111111-1111-4111-8111-111111111111';
  const card = '22222222-2222-4222-8222-222222222222';
  const insertAccount = db.prepare(
    'INSERT INTO accounts (id, name, type, currency, allow_negative, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  insertAccount.run(checking, 'Checking', 'asset', 'USD', 1, now, now);
  insertAccount.run(card, 'Credit Card', 'liability', 'USD', 1, now, now);

  const insertEntry = db.prepare(
    'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, counterparty_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)',
  );
  const rows: Array<[string, number, string, string]> = [
    [checking, 300000, 'salary', '2024-04-01'],
    [checking, -120000, 'rent', '2024-04-02'],
    [checking, -4550, 'groceries', '2024-04-10'],
    [checking, 300000, 'salary', '2024-05-01'],
    [checking, -120000, 'rent', '2024-05-02'],
    [card, -8999, 'groceries', '2024-05-12'],
    [card, -2500, 'dining', '2024-05-20'],
    [checking, 300000, 'salary', '2024-06-01'],
    [card, -15000, 'dining', '2024-06-03'],
  ];
  rows.forEach(([accountId, amount, category, date], index) => {
    insertEntry.run(\`00000000-0000-4000-8000-\${String(index + 1).padStart(12, '0')}\`, accountId, amount, category, null, date, now, now);
  });
  return { checking, card };
}
`;
}

/* ---------- write everything ---------- */
// Generated module folders are replaced; the hand-written set under static/ (custom modules, job stubs) is copied over.
for (const m of modules) if (!m.custom) rmSync(join(root, 'src', 'modules', m.key), { recursive: true, force: true });
rmSync(join(root, 'test', 'modules'), { recursive: true, force: true });
cpSync(join(dirname(fileURLToPath(import.meta.url)), 'static'), root, { recursive: true });
for (const m of modules) {
  if (m.custom) continue;
  out(`src/modules/${m.key}/schema.ts`, schemaFile(m));
  out(`src/modules/${m.key}/migration.ts`, migrationFile(m));
  out(`src/modules/${m.key}/repository.ts`, repositoryFile(m));
  out(`src/modules/${m.key}/service.ts`, serviceFile(m));
  out(`src/modules/${m.key}/routes.ts`, routesFile(m));
  out(`src/modules/${m.key}/index.ts`, moduleIndex(m));
  for (const [rel, text] of Object.entries(m.extraFiles ?? {})) out(`src/modules/${m.key}/${rel}`, text);
  out(`test/modules/${m.key}.test.ts`, testFile(m));
}
rmSync(join(root, 'test', 'client'), { recursive: true, force: true });
for (const m of modules) if (!m.custom) rmSync(join(root, 'test', 'cli', `${m.key}.test.ts`), { force: true });
rmSync(join(root, 'src', 'client'), { recursive: true, force: true });
rmSync(join(root, 'src', 'cli', 'commands'), { recursive: true, force: true });
cpSync(join(dirname(fileURLToPath(import.meta.url)), 'static'), root, { recursive: true });
for (const m of modules) {
  if (m.custom) continue;
  out(`src/modules/${m.key}/openapi.ts`, openapiFile(m, byKey));
  out(`src/client/${m.key}.ts`, clientFile(m));
  out(`src/cli/commands/${m.key}.ts`, cliCommandFile(m));
  out(`test/client/${m.key}.test.ts`, clientTestFile(m, byKey));
  out(`test/cli/${m.key}.test.ts`, cliTestFile(m, byKey));
}
out('src/modules/openapi.ts', openapiRegistry(modules));
out('src/client/index.ts', clientIndex(modules));
out('src/cli/commands/index.ts', cliCommandsIndex(modules));
out('src/modules/index.ts', modulesIndex());
out('test/helpers.ts', helpersFile());
console.log(`generated ${modules.length} modules into ${root}`);
