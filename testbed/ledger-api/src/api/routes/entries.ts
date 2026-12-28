import type { FastifyInstance } from 'fastify';
import { NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Repositories } from '../repositories/index.js';
import type { Entry, EntryFilter } from '../repositories/entries.js';
import { idParamSchema, parseWith } from '../schemas/common.js';
import { createEntrySchema, listEntriesQuerySchema, updateEntrySchema } from '../schemas/entries.js';

export interface EntryRouteOptions {
  repos: Repositories;
}

export interface EntryListResponse {
  data: Entry[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
    hasMore: boolean;
  };
}

function requireEntry(repos: Repositories, id: string): Entry {
  const entry = repos.entries.findById(id);
  if (!entry) {
    throw new NotFoundError('Entry', id);
  }
  return entry;
}

function assertAccountExists(repos: Repositories, accountId: string): void {
  if (!repos.accounts.findById(accountId)) {
    throw new ValidationError('Invalid entry', [{ path: 'accountId', message: 'account does not exist' }]);
  }
}

export function registerEntryRoutes(app: FastifyInstance, options: EntryRouteOptions): void {
  const { repos } = options;

  app.post('/entries', async (request, reply) => {
    const input = parseWith(createEntrySchema, request.body, 'entry');
    assertAccountExists(repos, input.accountId);
    const entry = repos.entries.create(input);
    return reply.status(201).send(entry);
  });

  app.get('/entries', async (request) => {
    const query = parseWith(listEntriesQuerySchema, request.query, 'query');
    const filter: EntryFilter = {};
    if (query.accountId) filter.accountId = query.accountId;
    if (query.category) filter.category = query.category;
    if (query.from) filter.from = query.from;
    if (query.to) filter.to = query.to;
    const page = repos.entries.list(filter, { limit: query.limit, offset: query.offset });
    const body: EntryListResponse = {
      data: page.items,
      pagination: {
        limit: query.limit,
        offset: query.offset,
        total: page.total,
        hasMore: query.offset + page.items.length < page.total,
      },
    };
    return body;
  });

  app.get('/entries/:id', async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'entry id');
    return requireEntry(repos, id);
  });

  app.patch('/entries/:id', async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'entry id');
    const input = parseWith(updateEntrySchema, request.body, 'entry');
    requireEntry(repos, id);
    if (input.accountId !== undefined) {
      assertAccountExists(repos, input.accountId);
    }
    const updated = repos.entries.update(id, input);
    if (!updated) {
      throw new NotFoundError('Entry', id);
    }
    return updated;
  });

  app.delete('/entries/:id', async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'entry id');
    requireEntry(repos, id);
    repos.entries.delete(id);
    return reply.status(204).send();
  });
}
