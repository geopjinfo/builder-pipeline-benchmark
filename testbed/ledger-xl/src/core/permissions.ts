/**
 * The permission catalogue. Every route declares exactly one key from this list in its route config
 * (`config.permission`); the auth plugin refuses a key whose role does not grant it. docs/PERMISSIONS.md is the
 * human-readable copy and must agree with this file.
 */
export const permissionKeys = [
  'accounts:read', 'accounts:write',
  'entries:read', 'entries:write',
  'api-keys:read', 'api-keys:write',
  'categories:read', 'categories:write',
  'counterparties:read', 'counterparties:write',
  'tags:read', 'tags:write',
  'budgets:read', 'budgets:write',
  'recurring-rules:read', 'recurring-rules:write',
  'invoices:read', 'invoices:write',
  'payments:read', 'payments:write',
  'attachments:read', 'attachments:write',
  'notes:read', 'notes:write',
  'webhooks:read', 'webhooks:write',
  'statements:read', 'statements:write',
  'exchange-rates:read', 'exchange-rates:write',
  'reconciliations:read', 'reconciliations:write',
  'transfers:read', 'transfers:write',
  'audit:read',
  'reports:read',
  'events:read', 'events:write',
  'jobs:read', 'jobs:write',
] as const;

export type PermissionKey = (typeof permissionKeys)[number];

export const roles = ['admin', 'operator', 'viewer'] as const;

export type Role = (typeof roles)[number];

const readOnly = new Set<PermissionKey>(permissionKeys.filter((key) => key.endsWith(':read')));

/** admin: everything · operator: everything except key management · viewer: every `:read` key */
export function grants(role: Role, permission: PermissionKey): boolean {
  if (role === 'admin') {
    return true;
  }
  if (role === 'operator') {
    return permission !== 'api-keys:write';
  }
  return readOnly.has(permission);
}

export function isPermissionKey(value: string): value is PermissionKey {
  return (permissionKeys as readonly string[]).includes(value);
}

export function isRole(value: string): value is Role {
  return (roles as readonly string[]).includes(value);
}
