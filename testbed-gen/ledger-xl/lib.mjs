// Shared helpers for the ledger-xl generator: naming, field typing and small code emitters.

export const snake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
export const pascal = (s) => s.replace(/(^|[-_])([a-z])/g, (_, __, c) => c.toUpperCase());
export const camel = (s) => { const p = pascal(s); return p[0].toLowerCase() + p.slice(1); };
export const quote = (s) => `'${s}'`;

export function column(field) {
  return field.column ?? snake(field.name);
}

export function sqlType(field) {
  switch (field.type) {
    case 'int': case 'cents': case 'positiveCents': case 'bool': return 'INTEGER';
    default: return 'TEXT';
  }
}

export function sqlColumn(field) {
  const parts = [column(field), sqlType(field)];
  if (!field.nullable) parts.push('NOT NULL');
  if (field.fk) parts.push(`REFERENCES ${field.fk.table} (id)`);
  if (field.type === 'enum') parts.push(`CHECK (${column(field)} IN (${field.values.map(quote).join(', ')}))`);
  if (field.type === 'bool') parts.push(`CHECK (${column(field)} IN (0, 1))`);
  if (field.type === 'positiveCents') parts.push(`CHECK (${column(field)} > 0)`);
  return parts.join(' ');
}

export function tsType(field) {
  const base = (() => {
    switch (field.type) {
      case 'int': case 'cents': case 'positiveCents': return 'number';
      case 'bool': return 'boolean';
      case 'enum': return field.values.map(quote).join(' | ');
      case 'stringArray': return 'string[]';
      default: return 'string';
    }
  })();
  return field.nullable ? `${base} | null` : base;
}

export function rowType(field) {
  const base = (() => {
    switch (field.type) {
      case 'int': case 'cents': case 'positiveCents': case 'bool': return 'number';
      case 'enum': return field.values.map(quote).join(' | ');
      default: return 'string';
    }
  })();
  return field.nullable ? `${base} | null` : base;
}

/** zod schema expression for the create body (required unless the field has a default or is nullable). */
export function zodCreate(field) {
  let z = zodBase(field);
  if (field.nullable) z += '.nullable().optional()';
  else if (field.default !== undefined) z += `.default(${JSON.stringify(field.default)})`;
  return z;
}

export function zodUpdate(field) {
  let z = zodBase(field);
  if (field.nullable) z += '.nullable()';
  return z + '.optional()';
}

export function zodBase(field) {
  if (field.zod) return field.zod;
  switch (field.type) {
    case 'string': {
      let z = `z.string().trim()`;
      z += field.allowEmpty ? '' : '.min(1)';
      z += `.max(${field.max ?? 100})`;
      if (field.pattern) z += `.regex(${field.pattern}, ${quote(field.patternMessage ?? `invalid ${field.name}`)})`;
      return z;
    }
    case 'int': {
      let z = 'z.number().int()';
      if (field.min !== undefined) z += `.min(${field.min})`;
      if (field.max !== undefined) z += `.max(${field.max})`;
      return z;
    }
    case 'cents': return 'amountCentsSchema';
    case 'positiveCents': return 'positiveCentsSchema';
    case 'bool': return 'z.boolean()';
    case 'date': return 'isoDateSchema';
    case 'enum': return `z.enum([${field.values.map(quote).join(', ')}])`;
    case 'uuid': return 'z.uuid()';
    case 'currency': return 'currencySchema';
    case 'url': return 'z.url().max(500)';
    case 'stringArray': return `z.array(z.string().trim().min(1).max(${field.itemMax ?? 60})).max(${field.max ?? 20})`;
    default: throw new Error(`unknown field type ${field.type}`);
  }
}

/** JS expression reading a DB row value into the entity shape. */
export function fromRow(field, expr) {
  switch (field.type) {
    case 'int': case 'cents': case 'positiveCents': return field.nullable ? `${expr} === null ? null : Number(${expr})` : `Number(${expr})`;
    case 'bool': return `${expr} === 1`;
    case 'stringArray': return `JSON.parse(${expr}) as string[]`;
    default: return expr;
  }
}

/** JS expression writing an entity value as a bind parameter. */
export function toParam(field, expr) {
  switch (field.type) {
    case 'bool': return `${expr} ? 1 : 0`;
    case 'stringArray': return `JSON.stringify(${expr})`;
    default: return expr;
  }
}

/** A sample value for tests. `n` varies the value. */
export function sample(field, n = 1) {
  if (field.sample !== undefined) return typeof field.sample === 'function' ? field.sample(n) : JSON.stringify(field.sample);
  switch (field.type) {
    case 'string': return JSON.stringify(field.pattern ? field.sampleText ?? 'sample' : `${pascal(field.name)} ${n}`);
    case 'int': return String(field.min !== undefined ? field.min + n : n);
    case 'cents': return String(1000 * n);
    case 'positiveCents': return String(2500 * n);
    case 'bool': return 'true';
    case 'date': return JSON.stringify(`2024-06-${String(n).padStart(2, '0')}`);
    case 'enum': return JSON.stringify(field.values[(n - 1) % field.values.length]);
    case 'currency': return JSON.stringify('USD');
    case 'uuid': return JSON.stringify(`00000000-0000-4000-8000-00000000000${n}`);
    case 'url': return JSON.stringify(`https://hooks.example.com/${n}`);
    case 'stringArray': return JSON.stringify([`item-${n}`]);
    default: throw new Error(`no sample for ${field.type}`);
  }
}

export function badSample(field) {
  switch (field.type) {
    case 'string': return JSON.stringify('');
    case 'int': case 'cents': case 'positiveCents': return JSON.stringify('ten');
    case 'bool': return JSON.stringify('yes');
    case 'date': return JSON.stringify('June 2024');
    case 'enum': return JSON.stringify('bogus');
    case 'uuid': return JSON.stringify('not-a-uuid');
    case 'currency': return JSON.stringify('us');
    case 'url': return JSON.stringify('nope');
    case 'stringArray': return JSON.stringify('item');
    default: return JSON.stringify(null);
  }
}

export function indent(text, spaces = 2) {
  const pad = ' '.repeat(spaces);
  return text.split('\n').map((l) => (l.length ? pad + l : l)).join('\n');
}

/** JSON schema (OpenAPI 3.1 subset) for one field; `mode` is 'entity', 'create' or 'update'. */
export function jsonSchema(field, mode = 'entity') {
  const s = (() => {
    switch (field.type) {
      case 'string': { const o = { type: 'string', maxLength: field.max ?? 100 }; if (!field.allowEmpty) o.minLength = 1; if (field.pattern) o.pattern = field.pattern.slice(1, field.pattern.lastIndexOf('/')); return o; }
      case 'int': { const o = { type: 'integer' }; if (field.min !== undefined) o.minimum = field.min; if (field.max !== undefined) o.maximum = field.max; return o; }
      case 'cents': return { type: 'integer', description: 'Signed amount in integer cents; never zero' };
      case 'positiveCents': return { type: 'integer', minimum: 1, description: 'Amount in integer cents' };
      case 'bool': return { type: 'boolean' };
      case 'date': return { type: 'string', format: 'date' };
      case 'enum': return { type: 'string', enum: [...field.values] };
      case 'uuid': return { type: 'string', format: 'uuid' };
      case 'currency': return { type: 'string', pattern: '^[A-Z]{3}$', minLength: 3, maxLength: 3 };
      case 'url': return { type: 'string', format: 'uri', maxLength: 500 };
      case 'stringArray': return { type: 'array', items: { type: 'string', minLength: 1, maxLength: field.itemMax ?? 60 }, maxItems: field.max ?? 20 };
      default: throw new Error(`no json schema for ${field.type}`);
    }
  })();
  if (field.nullable && mode !== 'entity') s.type = [s.type, 'null'];
  if (field.nullable && mode === 'entity') s.type = [s.type, 'null'];
  if (mode === 'create' && field.default !== undefined) s.default = field.default;
  if (field.description) s.description = field.description;
  return s;
}

export function flagKind(field) {
  switch (field.type) {
    case 'int': case 'cents': case 'positiveCents': return 'integer';
    case 'bool': return 'boolean';
    case 'stringArray': return 'list';
    default: return 'string';
  }
}
