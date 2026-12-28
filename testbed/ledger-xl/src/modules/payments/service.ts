import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { InvalidTransitionError, NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Payment, PaymentFilter } from './repository.js';
import type { CreatePaymentInput, UpdatePaymentInput } from './schema.js';
import type { IdempotencyStore } from '../../core/idempotency.js';
import { hashRequest } from '../../core/idempotency.js';
import { AmountExceedsBalanceError, ConflictError, CurrencyMismatchError, IdempotencyMismatchError } from '../../shared/errors.js';

export const paymentsRoute = 'POST /payments';
export interface PaymentServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
  idempotency: IdempotencyStore;
}

/**
 * Payments settle invoices into an account. Create accepts an Idempotency-Key header; settling writes the entry and may mark the invoice paid.
 * Writes go through `transaction`; every mutation records an audit row and publishes a domain event.
 */
export class PaymentService {
  constructor(private readonly deps: PaymentServiceDeps) {}

  get(id: string): Payment {
    const payment = this.deps.repos.payments.findById(id);
    if (!payment) {
      throw new NotFoundError('Payment', id);
    }
    return payment;
  }

  list(filter: PaymentFilter, page: Page): PageResult<Payment> {
    return this.deps.repos.payments.list(filter, page);
  }

  create(input: CreatePaymentInput, actor: Actor, requestId: string | null): Payment {
    this.assertInvoiceIdExists(input.invoiceId);
    this.assertAccountIdExists(input.accountId);
    const invoice = this.deps.repos.invoices.findById(input.invoiceId);
    const account = this.deps.repos.accounts.findById(input.accountId);
    if (!invoice || !account) {
      throw new NotFoundError('Invoice', input.invoiceId);
    }
    if (invoice.status !== 'issued') {
      throw new ConflictError(`Only an issued invoice can take payments (status is ${invoice.status})`);
    }
    if (invoice.currency !== account.currency) {
      throw new CurrencyMismatchError(invoice.currency, account.currency);
    }
    const outstanding = invoice.totalCents - this.deps.repos.invoices.paidCents(invoice.id);
    if (input.amountCents > outstanding) {
      throw new AmountExceedsBalanceError(outstanding, input.amountCents);
    }
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.payments.create(input);
      this.deps.audit.record({ actor, action: 'payment.created', entityType: 'payment', entityId: created.id, after: created, requestId });
      this.deps.events.publish('payment.created', 'payment', created.id, created);
      return created;
    });
  }

  /** Creates several payments in one transaction: either every row is written or none is. */
  createMany(inputs: CreatePaymentInput[], actor: Actor, requestId: string | null): Payment[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Payment[] {
    const found = this.deps.repos.payments.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Payment', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdatePaymentInput, actor: Actor, requestId: string | null): Payment {
    const existing = this.get(id);

    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.payments.update(id, input);
      if (!updated) {
        throw new NotFoundError('Payment', id);
      }
      this.deps.audit.record({ actor, action: 'payment.updated', entityType: 'payment', entityId: id, before: existing, after: updated, requestId });
      this.deps.events.publish('payment.updated', 'payment', id, updated);
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.payments.delete(id);
      this.deps.audit.record({ actor, action: 'payment.deleted', entityType: 'payment', entityId: id, before: existing, requestId });
      this.deps.events.publish('payment.deleted', 'payment', id, { id });
    });
  }

  /** The payment state machine: fail: pending -> failed. */
  transition(id: string, to: Payment['status'], actor: Actor, requestId: string | null): Payment {
    const existing = this.get(id);
    const allowed = {"failed":["pending"]} as Record<string, string[]>;
    if (!(allowed[to] ?? []).includes(existing.status)) {
      throw new InvalidTransitionError('Payment', existing.status, to);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.payments.setStatus(id, to, to === 'settled' ? this.deps.clock.now().toISOString() : existing.settledAt);
      if (!updated) {
        throw new NotFoundError('Payment', id);
      }
      this.deps.audit.record({ actor, action: `payment.${to}`, entityType: 'payment', entityId: id, before: existing, after: updated, requestId });
      this.deps.events.publish(`payment.${to}`, 'payment', id, updated);
      return updated;
    });
  }

  private assertInvoiceIdExists(invoiceId: string): void {
    if (!this.deps.repos.invoices.findById(invoiceId)) {
      throw new ValidationError('Invalid payment', [{ path: 'invoiceId', message: 'invoice does not exist' }]);
    }
  }

  private assertAccountIdExists(accountId: string): void {
    if (!this.deps.repos.accounts.findById(accountId)) {
      throw new ValidationError('Invalid payment', [{ path: 'accountId', message: 'account does not exist' }]);
    }
  }

  /**
   * Creates a payment once per Idempotency-Key. A repeat with the same body replays the stored reply; a repeat with
   * another body is `idempotency_mismatch`.
   */
  createIdempotent(key: string, input: CreatePaymentInput, actor: Actor, requestId: string | null): { statusCode: number; body: Payment; replayed: boolean } {
    const requestHash = hashRequest(input);
    const stored = this.deps.idempotency.find(paymentsRoute, key);
    if (stored) {
      if (stored.requestHash !== requestHash) {
        throw new IdempotencyMismatchError(key);
      }
      return { statusCode: stored.statusCode, body: stored.body as Payment, replayed: true };
    }
    const created = this.create(input, actor, requestId);
    this.deps.idempotency.save(paymentsRoute, key, requestHash, 201, created);
    return { statusCode: 201, body: created, replayed: false };
  }

  /**
   * Settles a pending payment: writes the ledger entry on the account, marks the payment settled and, when the
   * invoice is fully paid, marks the invoice paid. One transaction.
   */
  settle(id: string, actor: Actor, requestId: string | null): Payment {
    const payment = this.get(id);
    if (payment.status !== 'pending') {
      throw new InvalidTransitionError('Payment', payment.status, 'settled');
    }
    const invoice = this.deps.repos.invoices.findById(payment.invoiceId);
    if (!invoice) {
      throw new NotFoundError('Invoice', payment.invoiceId);
    }
    return transaction(this.deps.db, () => {
      const now = this.deps.clock.now().toISOString();
      const entry = this.deps.repos.entries.create({
        accountId: payment.accountId,
        amountCents: payment.amountCents,
        category: 'invoice',
        memo: `Payment for ${invoice.number}`,
        occurredAt: payment.paidOn,
        counterpartyId: invoice.counterpartyId,
      });
      const settled = this.deps.repos.payments.settle(id, entry.id, now);
      if (!settled) {
        throw new NotFoundError('Payment', id);
      }
      this.deps.audit.record({ actor, action: 'payment.settled', entityType: 'payment', entityId: id, before: payment, after: settled, requestId });
      this.deps.events.publish('payment.settled', 'payment', id, settled);
      const paid = this.deps.repos.payments.sumForInvoice(invoice.id, 'settled');
      if (paid >= invoice.totalCents) {
        this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);
      }
      return settled;
    });
  }
}
