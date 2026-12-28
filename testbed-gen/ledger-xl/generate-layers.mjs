// Generates the layers above the modules: OpenAPI fragments, the typed HTTP client, the CLI commands and the client tests.
// Imported by generate.mjs; not run on its own.
import { camel, pascal, jsonSchema, flagKind, sample } from './lib.mjs';

const E = (m) => m.entity;
const createdFields = (m) => m.fields.filter((f) => !f.readonly);
const updatable = (m) => m.fields.filter((f) => !f.readonly && f.updatable !== false && !f.immutable);
const j = (v) => JSON.stringify(v, null, 2);

/* ---------- src/modules/<key>/openapi.ts ---------- */
export function openapiFile(m, byKey) {
  const entity = { type: 'object', additionalProperties: false, required: ['id', ...m.fields.map((f) => f.name), 'createdAt', 'updatedAt'], properties: { id: { type: 'string', format: 'uuid' } } };
  for (const f of m.fields) entity.properties[f.name] = jsonSchema(f, 'entity');
  entity.properties.createdAt = { type: 'string', format: 'date-time' };
  entity.properties.updatedAt = { type: 'string', format: 'date-time' };
  const create = { type: 'object', additionalProperties: false, required: createdFields(m).filter((f) => !f.nullable && f.default === undefined).map((f) => f.name), properties: {} };
  for (const f of createdFields(m)) create.properties[f.name] = jsonSchema(f, 'create');
  const update = { type: 'object', additionalProperties: false, minProperties: 1, properties: {} };
  for (const f of updatable(m)) update.properties[f.name] = jsonSchema(f, 'update');
  const perm = (op) => (m.missingPermission ?? []).includes(op) ? '' : `\n      'x-permission': '${m.permission}:${['get', 'list'].includes(op) ? 'read' : 'write'}',`;
  const filterParams = (m.filters ?? []).map((name) => { const f = m.fields.find((x) => x.name === name); return `        { name: '${name}', in: 'query', schema: ${JSON.stringify(jsonSchema({ ...f, nullable: false }, 'update'))} },`; }).join('\n');
  const transitions = m.transitions ? Object.entries(m.transitions.edges).map(([name, [from, to]]) => `
  '/${m.key}/{id}/${name}': {
    post: operation({
      operationId: '${name}${E(m)}',
      summary: '${pascal(name)} a ${m.singular}: ${[].concat(from).join(' or ')} -> ${to}',
      tags: ['${m.key}'],${perm(name)}
      parameters: [idParameter],
      responses: {
        '200': jsonResponse('The ${m.singular} after the transition', ref('${E(m)}')),
        '404': errorResponse('No such ${m.singular}'),
        '409': errorResponse('The transition is not allowed from the current ${m.transitions.field}'),
      },
    }),
  },`).join('') : '';
  const ex = m.extraDocs ?? '';
  return `import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the ${m.key} module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: '${m.key}', description: ${JSON.stringify(m.description)} },
  schemas: {
    ${E(m)}: ${j(entity).replace(/\n/g, '\n    ')},
    Create${E(m)}Input: ${j(create).replace(/\n/g, '\n    ')},
    Update${E(m)}Input: ${j(update).replace(/\n/g, '\n    ')},
  },
  paths: {
    '/${m.key}': {
      post: operation({
        operationId: 'create${E(m)}',
        summary: 'Create a ${m.singular}',
        tags: ['${m.key}'],${perm('create')}
        requestBody: { required: true, content: { 'application/json': { schema: ref('Create${E(m)}Input') } } },
        responses: {
          '201': jsonResponse('The created ${m.singular}', ref('${E(m)}')),${m.uniqueName ? `\n          '409': errorResponse('A ${m.singular} with that ${m.uniqueName.field} exists'),` : ''}
        },
      }),
      get: operation({
        operationId: 'list${pascal(m.plural)}',
        summary: 'List ${m.plural}, ordered by ${m.sort ?? 'creation time'}',
        tags: ['${m.key}'],${perm('list')}
        parameters: [
${filterParams}
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of ${m.plural}', listOf('${E(m)}')),
        },
      }),
    },
    '/${m.key}/batch': {
      post: operation({
        operationId: 'batchCreate${pascal(m.plural)}',
        summary: 'Create up to 100 ${m.plural} in one transaction',
        tags: ['${m.key}'],${perm('create')}
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('Create${E(m)}Input'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created ${m.plural}, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('${E(m)}') } } }),
        },
      }),
    },
    '/${m.key}/{id}': {
      get: operation({
        operationId: 'get${E(m)}',
        summary: 'Get one ${m.singular}',
        tags: ['${m.key}'],${perm('get')}
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The ${m.singular}', ref('${E(m)}')),
          '404': errorResponse('No such ${m.singular}'),
        },
      }),
      patch: operation({
        operationId: 'update${E(m)}',
        summary: 'Change a ${m.singular}',
        tags: ['${m.key}'],${perm('update')}
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('Update${E(m)}Input') } } },
        responses: {
          '200': jsonResponse('The ${m.singular} after the change', ref('${E(m)}')),
          '404': errorResponse('No such ${m.singular}'),
        },
      }),
      delete: operation({
        operationId: 'delete${E(m)}',
        summary: 'Delete a ${m.singular}',
        tags: ['${m.key}'],${perm('delete')}
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such ${m.singular}'),${m.deleteGuard ? `\n          '409': errorResponse('The ${m.singular} is still referenced'),` : ''}
        },
      }),
    },${transitions}${ex}
  },
};
`;
}

export function openapiRegistry(modules) {
  return `import type { ModuleDocs } from '../api/openapi/types.js';
${modules.map((m) => `import { docs as ${camel(m.plural)}Docs } from './${m.key}/openapi.js';`).join('\n')}

/** The OpenAPI fragments of every module, in registry order. */
export const moduleDocs: ModuleDocs[] = [
${modules.map((m) => `  ${camel(m.plural)}Docs,`).join('\n')}
];
`;
}

/* ---------- src/client/<key>.ts ---------- */
export function clientFile(m) {
  const transitions = m.transitions ? Object.entries(m.transitions.edges).map(([name]) => `
  /** POST /${m.key}/:id/${name} */
  ${camel(name)}(id: string): Promise<${E(m)}> {
    return this.http.post<${E(m)}>(\`/${m.key}/\${encodeURIComponent(id)}/${name}\`);
  }`).join('\n') : '';
  return `import type { ListResponse } from '../core/schemas.js';
import type { ${E(m)}, Create${E(m)}Input, Update${E(m)}Input, List${pascal(m.plural)}Query } from '../modules/${m.key}/index.js';
import type { HttpClient } from './http.js';

export type List${pascal(m.plural)}Params = Partial<List${pascal(m.plural)}Query>;

export interface Create${E(m)}Options {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the ${m.key} routes. */
export class ${pascal(m.plural)}Client {
  constructor(private readonly http: HttpClient) {}

  list(params: List${pascal(m.plural)}Params = {}): Promise<ListResponse<${E(m)}>> {
    return this.http.get<ListResponse<${E(m)}>>('/${m.key}', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<${E(m)}> {
    return this.http.get<${E(m)}>(\`/${m.key}/\${encodeURIComponent(id)}\`);
  }

  create(input: Create${E(m)}Input, options: Create${E(m)}Options = {}): Promise<${E(m)}> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<${E(m)}>('/${m.key}', input, headers);
  }

  createMany(inputs: Create${E(m)}Input[]): Promise<${E(m)}[]> {
    return this.http.post<{ data: ${E(m)}[] }>('/${m.key}/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: Update${E(m)}Input): Promise<${E(m)}> {
    return this.http.patch<${E(m)}>(\`/${m.key}/\${encodeURIComponent(id)}\`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(\`/${m.key}/\${encodeURIComponent(id)}\`);
  }
${transitions}
${m.extraClient ? m.extraClient.split('\n').map((l) => (l.length ? '  ' + l : l)).join('\n') : ''}
}
`;
}

export function clientIndex(modules) {
  return `import { HttpClient, type HttpClientOptions } from './http.js';
${modules.map((m) => `import { ${pascal(m.plural)}Client } from './${m.key}.js';`).join('\n')}

export { HttpClient, ClientError } from './http.js';
export type { HttpClientOptions, RequestOptions, ClientResponse } from './http.js';
${modules.map((m) => `export { ${pascal(m.plural)}Client } from './${m.key}.js';`).join('\n')}

/** One client per module, sharing an HTTP connection configuration. */
export class LedgerClient {
  readonly http: HttpClient;
${modules.map((m) => `  readonly ${camel(m.plural)}: ${pascal(m.plural)}Client;`).join('\n')}

  constructor(options: HttpClientOptions) {
    this.http = new HttpClient(options);
${modules.map((m) => `    this.${camel(m.plural)} = new ${pascal(m.plural)}Client(this.http);`).join('\n')}
  }
}
`;
}

/* ---------- src/cli/commands/<key>.ts ---------- */
export function cliCommandFile(m) {
  const flag = (f, required) => `  { name: '${f.name}', kind: '${flagKind(f)}'${required ? ', required: true' : ''}${f.type === 'enum' ? `, description: 'one of ${f.values.join(', ')}'` : f.type === 'date' ? ", description: 'YYYY-MM-DD'" : ''} },`;
  const createFlags = createdFields(m).map((f) => flag(f, !f.nullable && f.default === undefined));
  const updateFlags = updatable(m).map((f) => flag(f, false));
  const listFlags = [...(m.filters ?? []).map((n) => flag(m.fields.find((f) => f.name === n), false)), "  { name: 'limit', kind: 'integer' },", "  { name: 'offset', kind: 'integer' },"];
  const transitions = m.transitions ? Object.entries(m.transitions.edges).map(([name]) => `    ${camel(name)}: (client, args) => client.${camel(m.plural)}.${camel(name)}(requireId(args)),`).join('\n') : '';
  return `import type { Create${E(m)}Input, Update${E(m)}Input } from '../../modules/${m.key}/index.js';
import type { List${pascal(m.plural)}Params } from '../../client/${m.key}.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
${createFlags.join('\n')}
];

const updateFlags: FlagSpec[] = [
${updateFlags.join('\n')}
];

const listFlags: FlagSpec[] = [
${listFlags.join('\n')}
];

export const ${camel(m.plural)}Command: CliCommand = {
  resource: '${m.key}',
  description: ${JSON.stringify(m.description)},
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.${camel(m.plural)}.list(coerceFlags(flags, listFlags) as List${pascal(m.plural)}Params),
    get: (client, args) => client.${camel(m.plural)}.get(requireId(args)),
    create: (client, _args, flags) => client.${camel(m.plural)}.create(coerceFlags(flags, createFlags) as Create${E(m)}Input),
    'create-many': (client, _args, flags) => client.${camel(m.plural)}.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as Create${E(m)}Input[]),
    update: (client, args, flags) => client.${camel(m.plural)}.update(requireId(args), coerceFlags(flags, updateFlags) as Update${E(m)}Input),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.${camel(m.plural)}.delete(id);
      return { deleted: id };
    },
${transitions}
  },
};
`;
}

export function cliCommandsIndex(modules) {
  return `import type { CliCommand } from '../command.js';
${modules.map((m) => `import { ${camel(m.plural)}Command } from './${m.key}.js';`).join('\n')}

export type { CliCommand, CliVerb } from '../command.js';

/** Every resource the CLI knows, in registry order. */
export const commands: CliCommand[] = [
${modules.map((m) => `  ${camel(m.plural)}Command,`).join('\n')}
];
`;
}

/* ---------- test/client/<key>.test.ts ---------- */
export function clientTestFile(m, byKey) {
  const fks = m.fields.filter((f) => f.fk && f.fk.module && !f.nullable);
  const fkFromFirst = fks.map((f) => `${f.name}: first.${f.name}`).join(', ');
  const variantField = createdFields(m).find((f) => f.variant) ?? createdFields(m).find((f) => f.type === 'string' && !f.pattern && !f.nullable && f.updatable !== false && !f.immutable) ?? createdFields(m).find((f) => ['date', 'int', 'cents', 'positiveCents'].includes(f.type) && !f.nullable && !f.unique);
  const listVariant = m.listVariant ?? (variantField ? `${variantField.name}: ${sample(variantField, 2)}` : '');
  const firstString = createdFields(m).find((f) => f.type === 'string' && !f.pattern && !f.nullable && f.updatable !== false && !f.immutable);
  const update = firstString ? `
  it('updates a ${m.singular} through the client', async () => {
    const created = await create${E(m)}(ctx);
    const updated = await client.${camel(m.plural)}.update(created.id, { ${firstString.name}: ${sample(firstString, 4)} });
    assert.equal(updated.${firstString.name}, ${sample(firstString, 4)});
  });` : '';
  const transition = m.transitions ? (() => { const [name, [, to]] = Object.entries(m.transitions.edges)[0]; return `
  it('runs the ${name} transition through the client', async () => {
    const created = await create${E(m)}(ctx);
    const after = await client.${camel(m.plural)}.${camel(name)}(created.id);
    assert.equal(after.${m.transitions.field}, '${to}');
    await assert.rejects(client.${camel(m.plural)}.${camel(name)}(created.id), (error: unknown) => error instanceof ClientError && error.status === 409);
  });`; })() : '';
  const text = `import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { create${E(m)}, createTestApp, sample${E(m)}, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('${m.key} client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a ${m.singular} over HTTP', async () => {
    const created = await create${E(m)}(ctx);
    const fetched = await client.${camel(m.plural)}.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.${camel(m.plural)}.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.${camel(m.plural)}.delete(created.id);
    await assert.rejects(client.${camel(m.plural)}.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await create${E(m)}(ctx);
    const inputs = [sample${E(m)}(${'{ ' + 'LISTVARIANT' + ' }'})].map((input) => ({ ...input, ...(FKFROMFIRST) }));
    const created = await client.${camel(m.plural)}.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.${camel(m.plural)}.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });
${update}
${transition}
});
`;
  return text.replace('LISTVARIANT', listVariant).replace('FKFROMFIRST', fkFromFirst ? `{ ${fkFromFirst} }` : '{}');
}

/* ---------- test/cli/<key>.test.ts ---------- */
export function cliTestFile(m, byKey) {
  const fks = m.fields.filter((f) => f.fk && f.fk.module && !f.nullable);
  const flagsFor = (f) => {
    const value = f.type === 'stringArray' ? sample(f, 1).replace(/^\[|\]$/g, '').replace(/"/g, '') : f.type === 'bool' ? 'true' : String(sample(f, 1)).replace(/^"|"$/g, '');
    return `'--${f.name}', ${JSON.stringify(value)}`;
  };
  const createArgs = createdFields(m).filter((f) => !f.nullable && f.default === undefined && !fks.includes(f) && !f.unique).map(flagsFor);
  const uniqueArgs = createdFields(m).filter((f) => f.unique).map((f) => `'--${f.name}', ${f.uniqueSample ?? `\`${pascal(f.name)} cli-\${nextSeq()}\``}`);
  const fkArgs = fks.map((f) => `'--${f.name}', ${f.name.replace(/Id$/, '')}.id`);
  const setup = fks.map((f) => `    const ${f.name.replace(/Id$/, '')} = await create${byKey[f.fk.module].entity}(ctx);`).join('\n');
  const extra = m.testSetupExtra ? '\n' + m.testSetupExtra.split('\n').map((l) => '    ' + l).join('\n') : '';
  return `import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import { runLedgerCli } from '../../src/cli/main.js';
import { ${['createTestApp', 'nextSeq', ...fks.map((f) => `create${byKey[f.fk.module].entity}`)].filter((v, i, a) => a.indexOf(v) === i).sort().join(', ')}, type TestContext } from '../helpers.js';

describe('ledger ${m.key} command', () => {
  let ctx: TestContext;
  let out: string[];
  let io: { stdout: (t: string) => void; stderr: (t: string) => void; env: Record<string, string> };

  beforeEach(async () => {
    ctx = await createTestApp();
    await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    const address = ctx.app.server.address() as AddressInfo;
    out = [];
    io = { stdout: (t) => out.push(t), stderr: (t) => out.push(t), env: { LEDGER_URL: \`http://127.0.0.1:\${address.port}\`, LEDGER_API_KEY: ctx.secret } };
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates, lists, gets and deletes a ${m.singular}', async () => {
${setup}${extra}
    void nextSeq;
    assert.equal(await runLedgerCli(['${m.key}', 'create', ${[...fkArgs, ...uniqueArgs, ...createArgs].join(', ')}], io), 0, out.at(-1));
    const created = JSON.parse(out.at(-1)!);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(await runLedgerCli(['${m.key}', 'list', '--limit', '5'], io), 0, out.at(-1));
    assert.equal(JSON.parse(out.at(-1)!).pagination.total, 1);
    assert.equal(await runLedgerCli(['${m.key}', 'get', created.id], io), 0, out.at(-1));
    assert.equal(JSON.parse(out.at(-1)!).id, created.id);
    assert.equal(await runLedgerCli(['${m.key}', 'delete', created.id], io), 0, out.at(-1));
    assert.equal(await runLedgerCli(['${m.key}', 'get', created.id], io), 1);
    assert.equal(JSON.parse(out.at(-1)!).error.status, 404);
  });

  it('rejects an unknown flag before calling the server', async () => {
    assert.equal(await runLedgerCli(['${m.key}', 'create', '--bogus', '1'], io), 2);
    assert.match(out.at(-1)!, /Unknown flag --bogus/);
  });
});
`;
}
