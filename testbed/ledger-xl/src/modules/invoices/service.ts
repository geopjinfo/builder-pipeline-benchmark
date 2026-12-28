import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { ConflictError, InvalidTransitionError, NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Invoice, InvoiceFilter } from './repository.js';
import type { CreateInvoiceInput, UpdateInvoiceInput } from './schema.js';
export interface InvoiceBalance {
  invoiceId: string;
  currency: string;
  status: Invoice['status'];
  totalCents: number;
  paidCents: number;
  outstandingCents: number;
}
export interface InvoiceServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Invoices are amounts a counterparty owes. An invoice is a draft until issued; payments settle it.
 * Writes go through `transaction`; every mutation records an audit row and publishes a domain event.
 */
export class InvoiceService {
  constructor(private readonly deps: InvoiceServiceDeps) {}

  get(id: string): Invoice {
    const invoice = this.deps.repos.invoices.findById(id);
    if (!invoice) {
      throw new NotFoundError('Invoice', id);
    }
    return invoice;
  }

  list(filter: InvoiceFilter, page: Page): PageResult<Invoice> {
    return this.deps.repos.invoices.list(filter, page);
  }

  create(input: CreateInvoiceInput, actor: Actor, requestId: string | null): Invoice {
    this.assertCounterpartyIdExists(input.counterpartyId);
    this.assertNumberAvailable(input.number);
    if (input.dueOn < input.issuedOn) {
      throw new ValidationError('Invalid invoice', [{ path: 'dueOn', message: 'dueOn must not be before issuedOn' }]);
    }
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.invoices.create(input);
      this.deps.audit.record({ actor, action: 'invoice.created', entityType: 'invoice', entityId: created.id, after: created, requestId });
      this.deps.events.publish('invoice.created', 'invoice', created.id, created);
      return created;
    });
  }

  /** Creates several invoices in one transaction: either every row is written or none is. */
  createMany(inputs: CreateInvoiceInput[], actor: Actor, requestId: string | null): Invoice[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Invoice[] {
    const found = this.deps.repos.invoices.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Invoice', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateInvoiceInput, actor: Actor, requestId: string | null): Invoice {
    const existing = this.get(id);

    if (existing.status !== 'draft') {
      throw new ConflictError(`Only a draft invoice can be changed (status is ${existing.status})`);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.invoices.update(id, input);
      if (!updated) {
        throw new NotFoundError('Invoice', id);
      }
      this.deps.audit.record({ actor, action: 'invoice.updated', entityType: 'invoice', entityId: id, before: existing, after: updated, requestId });
      this.deps.events.publish('invoice.updated', 'invoice', id, updated);
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);
    const dependents = this.deps.repos.invoices.dependents(id);
    if (Object.keys(dependents).length > 0) {
      throw new ConflictError('Invoice is still referenced and cannot be deleted', dependents);
    }
    transaction(this.deps.db, () => {
      this.deps.repos.invoices.delete(id);
      this.deps.audit.record({ actor, action: 'invoice.deleted', entityType: 'invoice', entityId: id, before: existing, requestId });
      this.deps.events.publish('invoice.deleted', 'invoice', id, { id });
    });
  }

  /** The invoice state machine: issue: draft -> issued, pay: issued -> paid, void: draft|issued -> void. */
  transition(id: string, to: Invoice['status'], actor: Actor, requestId: string | null): Invoice {
    const existing = this.get(id);
    const allowed = {"issued":["draft"],"paid":["issued"],"void":["draft","issued"]} as Record<string, string[]>;
    if (!(allowed[to] ?? []).includes(existing.status)) {
      throw new InvalidTransitionError('Invoice', existing.status, to);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.invoices.setStatus(id, to, to === 'paid' ? this.deps.clock.now().toISOString() : existing.paidAt);
      if (!updated) {
        throw new NotFoundError('Invoice', id);
      }
      this.deps.audit.record({ actor, action: `invoice.${to}`, entityType: 'invoice', entityId: id, before: existing, after: updated, requestId });
      this.deps.events.publish(`invoice.${to}`, 'invoice', id, updated);
      return updated;
    });
  }

  private assertCounterpartyIdExists(counterpartyId: string): void {
    if (!this.deps.repos.counterparties.findById(counterpartyId)) {
      throw new ValidationError('Invalid invoice', [{ path: 'counterpartyId', message: 'counterparty does not exist' }]);
    }
  }

  private assertNumberAvailable(number: string, exceptId?: string): void {
    const existing = this.deps.repos.invoices.findByNumber(number);
    if (existing && existing.id !== exceptId) {
      throw new ConflictError(`A invoice named "${number}" already exists`);
    }
  }

  balance(id: string): InvoiceBalance {
    const invoice = this.get(id);
    const paidCents = this.deps.repos.invoices.paidCents(id);
    return { invoiceId: invoice.id, currency: invoice.currency, status: invoice.status, totalCents: invoice.totalCents, paidCents, outstandingCents: invoice.totalCents - paidCents };
  }

  overdue(asOf: string): Invoice[] {
    return this.deps.repos.invoices.overdue(asOf);
  }
}
