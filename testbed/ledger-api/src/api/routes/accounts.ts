import type { FastifyInstance } from 'fastify';
import { ConflictError, NotFoundError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../repositories/index.js';
import type { Account } from '../repositories/accounts.js';
import {
  createAccountSchema,
  listAccountsQuerySchema,
  updateAccountSchema,
} from '../schemas/accounts.js';
import { idParamSchema, parseWith } from '../schemas/common.js';

export interface AccountRouteOptions {
  repos: Repositories;
  clock: Clock;
}

export interface BalanceResponse {
  accountId: string;
  currency: string;
  balanceCents: number;
  entryCount: number;
  asOf: string;
}

function requireAccount(repos: Repositories, id: string): Account {
  const account = repos.accounts.findById(id);
  if (!account) {
    throw new NotFoundError('Account', id);
  }
  return account;
}

function assertNameAvailable(repos: Repositories, name: string, exceptId?: string): void {
  const existing = repos.accounts.findByName(name);
  if (existing && existing.id !== exceptId) {
    throw new ConflictError(`An account named "${name}" already exists`);
  }
}

export function registerAccountRoutes(app: FastifyInstance, options: AccountRouteOptions): void {
  const { repos, clock } = options;

  app.post('/accounts', async (request, reply) => {
    const input = parseWith(createAccountSchema, request.body, 'account');
    assertNameAvailable(repos, input.name);
    const account = repos.accounts.create(input);
    return reply.status(201).send(account);
  });

  app.get('/accounts', async (request) => {
    const query = parseWith(listAccountsQuerySchema, request.query, 'query');
    const filter = query.type ? { type: query.type } : {};
    const accounts = repos.accounts.list(filter);
    return { data: accounts, total: accounts.length };
  });

  app.get('/accounts/:id', async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'account id');
    return requireAccount(repos, id);
  });

  app.patch('/accounts/:id', async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'account id');
    const input = parseWith(updateAccountSchema, request.body, 'account');
    requireAccount(repos, id);
    if (input.name !== undefined) {
      assertNameAvailable(repos, input.name, id);
    }
    const updated = repos.accounts.update(id, input);
    if (!updated) {
      throw new NotFoundError('Account', id);
    }
    return updated;
  });

  app.delete('/accounts/:id', async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'account id');
    requireAccount(repos, id);
    const entryCount = repos.entries.countByAccount(id);
    if (entryCount > 0) {
      throw new ConflictError(`Account has ${entryCount} entries and cannot be deleted`, { entryCount });
    }
    repos.accounts.delete(id);
    return reply.status(204).send();
  });

  app.get('/accounts/:id/balance', async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'account id');
    const account = requireAccount(repos, id);
    const totals = repos.accounts.balance(id);
    const body: BalanceResponse = {
      accountId: account.id,
      currency: account.currency,
      balanceCents: totals.balanceCents,
      entryCount: totals.entryCount,
      asOf: clock.now().toISOString(),
    };
    return body;
  });
}
