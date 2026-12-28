import type { LedgerApp } from '../api/app.js';
import type { Actor } from '../core/audit.js';

/**
 * Demo data for a fresh ledger: two accounts, a handful of categories and counterparties, entries over three months,
 * a budget, a recurring rule, an issued invoice with one settled payment, a webhook and an exchange rate.
 * Everything goes through the services, so the audit log and the outbox fill as they would in production.
 */
export interface SeedResult {
  accounts: { checking: string; card: string };
  counterparties: { acme: string; landlord: string };
  invoiceId: string;
  entries: number;
}

const seedActor: Actor = { kind: 'system', id: 'seed' };

export function seedDemo(app: LedgerApp, today = new Date()): SeedResult {
  const services = app.services;
  const month = (offset: number, day: number): string => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, day));
    return d.toISOString().slice(0, 10);
  };
  const checking = services.accounts.create({ name: 'Checking', type: 'asset', currency: 'USD', allowNegative: false }, seedActor, null);
  const card = services.accounts.create({ name: 'Credit Card', type: 'liability', currency: 'USD', allowNegative: true }, seedActor, null);

  const groceries = services.categories.create({ name: 'Groceries', kind: 'expense', color: '#2e8b57', archived: false }, seedActor, null);
  services.categories.create({ name: 'Rent', kind: 'expense', color: '#8b0000', archived: false }, seedActor, null);
  services.categories.create({ name: 'Salary', kind: 'income', color: '#1e90ff', archived: false }, seedActor, null);

  const acme = services.counterparties.create({ name: 'Acme Ltd', kind: 'company', email: 'billing@acme.example', defaultCategory: 'consulting' }, seedActor, null);
  const landlord = services.counterparties.create({ name: 'R. Landlord', kind: 'person', defaultCategory: 'Rent' }, seedActor, null);

  let entries = 0;
  for (const offset of [-2, -1, 0]) {
    services.entries.create({ accountId: checking.id, amountCents: 420000, category: 'Salary', occurredAt: month(offset, 1) }, seedActor, null);
    services.entries.create({ accountId: checking.id, amountCents: -150000, category: 'Rent', occurredAt: month(offset, 2), counterpartyId: landlord.id }, seedActor, null);
    services.entries.create({ accountId: card.id, amountCents: -12345, category: 'Groceries', occurredAt: month(offset, 9) }, seedActor, null);
    services.entries.create({ accountId: card.id, amountCents: -8760, category: 'Groceries', occurredAt: month(offset, 21) }, seedActor, null);
    entries += 4;
  }
  services.transfers.create({ fromAccountId: checking.id, toAccountId: card.id, amountCents: 20000, occurredAt: month(0, 3), memo: 'card payment' }, seedActor, null);
  entries += 2;

  services.budgets.create({ categoryId: groceries.id, period: 'monthly', amountCents: 40000, currency: 'USD', startsOn: month(-2, 1) }, seedActor, null);
  services.recurringRules.create({ accountId: checking.id, amountCents: -150000, category: 'Rent', cadence: 'monthly', nextRunOn: month(1, 2), counterpartyId: landlord.id, active: true }, seedActor, null);

  const invoice = services.invoices.create({ counterpartyId: acme.id, number: 'INV-1001', currency: 'USD', totalCents: 250000, issuedOn: month(0, 1), dueOn: month(1, 1) }, seedActor, null);
  services.invoices.transition(invoice.id, 'issued', seedActor, null);
  const payment = services.payments.create({ invoiceId: invoice.id, accountId: checking.id, amountCents: 100000, paidOn: month(0, 5), method: 'transfer', reference: 'ACME-1' }, seedActor, null);
  services.payments.settle(payment.id, seedActor, null);
  entries += 1;

  services.webhooks.create({ url: 'https://hooks.example.com/ledger', events: ['invoice.issued', 'payment.settled'], active: true }, seedActor, null);
  services.exchangeRates.create({ base: 'USD', quote: 'EUR', rateMicros: 920000, asOf: month(0, 1), source: 'manual' }, seedActor, null);
  services.notes.create({ entityType: 'counterparty', entityId: acme.id, body: 'Net 30 terms agreed.', pinned: true }, seedActor, null);

  return { accounts: { checking: checking.id, card: card.id }, counterparties: { acme: acme.id, landlord: landlord.id }, invoiceId: invoice.id, entries };
}
