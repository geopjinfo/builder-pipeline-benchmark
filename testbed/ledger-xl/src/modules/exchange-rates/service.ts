import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { NotFoundError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { ExchangeRate, ExchangeRateFilter } from './repository.js';
import type { CreateExchangeRateInput, UpdateExchangeRateInput } from './schema.js';
import { ConflictError, ValidationError } from '../../shared/errors.js';

export interface Conversion {
  from: string;
  to: string;
  asOf: string;
  rateAsOf: string;
  rateMicros: number;
  amountCents: number;
  convertedCents: number;
}
export interface ExchangeRateServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Exchange rates are one quote per currency pair per day, stored as micro-units (rateMicros = rate x 1,000,000).
 * Writes go through `transaction`; every mutation records an audit row.
 */
export class ExchangeRateService {
  constructor(private readonly deps: ExchangeRateServiceDeps) {}

  get(id: string): ExchangeRate {
    const exchangeRate = this.deps.repos.exchangeRates.findById(id);
    if (!exchangeRate) {
      throw new NotFoundError('ExchangeRate', id);
    }
    return exchangeRate;
  }

  list(filter: ExchangeRateFilter, page: Page): PageResult<ExchangeRate> {
    return this.deps.repos.exchangeRates.list(filter, page);
  }

  create(input: CreateExchangeRateInput, actor: Actor, requestId: string | null): ExchangeRate {

    if (input.base === input.quote) {
      throw new ValidationError('Invalid exchange rate', [{ path: 'quote', message: 'quote must differ from base' }]);
    }
    if (this.deps.repos.exchangeRates.findForDay(input.base, input.quote, input.asOf)) {
      throw new ConflictError(`A rate for ${input.base}/${input.quote} on ${input.asOf} already exists`);
    }
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.exchangeRates.create(input);
      this.deps.audit.record({ actor, action: 'exchange-rate.created', entityType: 'exchange-rate', entityId: created.id, after: created, requestId });
      return created;
    });
  }

  /** Creates several exchangeRates in one transaction: either every row is written or none is. */
  createMany(inputs: CreateExchangeRateInput[], actor: Actor, requestId: string | null): ExchangeRate[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): ExchangeRate[] {
    const found = this.deps.repos.exchangeRates.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('ExchangeRate', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateExchangeRateInput, actor: Actor, requestId: string | null): ExchangeRate {
    const existing = this.get(id);

    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.exchangeRates.update(id, input);
      if (!updated) {
        throw new NotFoundError('ExchangeRate', id);
      }
      this.deps.audit.record({ actor, action: 'exchange-rate.updated', entityType: 'exchange-rate', entityId: id, before: existing, after: updated, requestId });
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.exchangeRates.delete(id);
      this.deps.audit.record({ actor, action: 'exchange-rate.deleted', entityType: 'exchange-rate', entityId: id, before: existing, requestId });
    });
  }

  convert(from: string, to: string, amountCents: number, asOf: string): Conversion {
    if (from === to) {
      return { from, to, asOf, rateAsOf: asOf, rateMicros: 1_000_000, amountCents, convertedCents: amountCents };
    }
    const rate = this.deps.repos.exchangeRates.latest(from, to, asOf);
    if (!rate) {
      throw new NotFoundError('ExchangeRate', `${from}/${to}@${asOf}`);
    }
    const convertedCents = Math.round((amountCents * rate.rateMicros) / 1_000_000);
    return { from, to, asOf, rateAsOf: rate.asOf, rateMicros: rate.rateMicros, amountCents, convertedCents };
  }
}
