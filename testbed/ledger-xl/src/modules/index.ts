import type { FastifyInstance } from 'fastify';
import type { Database } from '../core/db.js';
import type { Migration } from '../core/migrations.js';
import type { AuditLog } from '../core/audit.js';
import type { EventOutbox } from '../core/events.js';
import type { IdempotencyStore } from '../core/idempotency.js';
import type { Clock } from '../shared/clock.js';
import type { Logger } from '../shared/logger.js';
import type { JobQueue } from '../jobs/queue.js';
import { migration as accountsMigration, AccountRepository, AccountService, registerAccountRoutes } from './accounts/index.js';
import { migration as entriesMigration, EntryRepository, EntryService, registerEntryRoutes } from './entries/index.js';
import { migration as apiKeysMigration, ApiKeyRepository, ApiKeyService, registerApiKeyRoutes } from './api-keys/index.js';
import { migration as categoriesMigration, CategoryRepository, CategoryService, registerCategoryRoutes } from './categories/index.js';
import { migration as counterpartiesMigration, CounterpartyRepository, CounterpartyService, registerCounterpartyRoutes } from './counterparties/index.js';
import { migration as tagsMigration, TagRepository, TagService, registerTagRoutes } from './tags/index.js';
import { migration as budgetsMigration, BudgetRepository, BudgetService, registerBudgetRoutes } from './budgets/index.js';
import { migration as invoicesMigration, InvoiceRepository, InvoiceService, registerInvoiceRoutes } from './invoices/index.js';
import { migration as paymentsMigration, PaymentRepository, PaymentService, registerPaymentRoutes } from './payments/index.js';
import { migration as statementsMigration, StatementRepository, StatementService, registerStatementRoutes } from './statements/index.js';
import { migration as exchangeRatesMigration, ExchangeRateRepository, ExchangeRateService, registerExchangeRateRoutes } from './exchange-rates/index.js';
import { migration as reconciliationsMigration, ReconciliationRepository, ReconciliationService, registerReconciliationRoutes } from './reconciliations/index.js';
import { migration as transfersMigration, TransferRepository, TransferService, registerTransferRoutes } from './transfers/index.js';
import { migration as recurringRulesMigration, RecurringRuleRepository, RecurringRuleService, registerRecurringRuleRoutes } from './recurring-rules/index.js';
import { migration as webhooksMigration, WebhookRepository, WebhookService, registerWebhookRoutes } from './webhooks/index.js';
import { migration as attachmentsMigration, AttachmentRepository, AttachmentService, registerAttachmentRoutes } from './attachments/index.js';
import { migration as notesMigration, NoteRepository, NoteService, registerNoteRoutes } from './notes/index.js';
import { jobsMigration } from './jobs-migration.js';
import { registerRecurringJobs } from './recurring-rules/jobs.js';
import { registerWebhookJobs } from './webhooks/jobs.js';
/**
 * The module registry (CONVENTIONS.md §1). A module is one folder under src/modules with a schema, a repository,
 * a service, routes and one migration. Adding a module means adding it to the four lists below.
 */
export const moduleMigrations: Migration[] = [
  accountsMigration,
  entriesMigration,
  apiKeysMigration,
  categoriesMigration,
  counterpartiesMigration,
  tagsMigration,
  budgetsMigration,
  invoicesMigration,
  paymentsMigration,
  statementsMigration,
  exchangeRatesMigration,
  reconciliationsMigration,
  transfersMigration,
  recurringRulesMigration,
  webhooksMigration,
  attachmentsMigration,
  notesMigration,
  jobsMigration,
];

export interface Repositories {
  accounts: AccountRepository;
  entries: EntryRepository;
  apiKeys: ApiKeyRepository;
  categories: CategoryRepository;
  counterparties: CounterpartyRepository;
  tags: TagRepository;
  budgets: BudgetRepository;
  invoices: InvoiceRepository;
  payments: PaymentRepository;
  statements: StatementRepository;
  exchangeRates: ExchangeRateRepository;
  reconciliations: ReconciliationRepository;
  transfers: TransferRepository;
  recurringRules: RecurringRuleRepository;
  webhooks: WebhookRepository;
  attachments: AttachmentRepository;
  notes: NoteRepository;
}

export interface Services {
  clock: Clock;
  accounts: AccountService;
  entries: EntryService;
  apiKeys: ApiKeyService;
  categories: CategoryService;
  counterparties: CounterpartyService;
  tags: TagService;
  budgets: BudgetService;
  invoices: InvoiceService;
  payments: PaymentService;
  statements: StatementService;
  exchangeRates: ExchangeRateService;
  reconciliations: ReconciliationService;
  transfers: TransferService;
  recurringRules: RecurringRuleService;
  webhooks: WebhookService;
  attachments: AttachmentService;
  notes: NoteService;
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
    accounts: new AccountRepository(db, clock),
    entries: new EntryRepository(db, clock),
    apiKeys: new ApiKeyRepository(db, clock),
    categories: new CategoryRepository(db, clock),
    counterparties: new CounterpartyRepository(db, clock),
    tags: new TagRepository(db, clock),
    budgets: new BudgetRepository(db, clock),
    invoices: new InvoiceRepository(db, clock),
    payments: new PaymentRepository(db, clock),
    statements: new StatementRepository(db, clock),
    exchangeRates: new ExchangeRateRepository(db, clock),
    reconciliations: new ReconciliationRepository(db, clock),
    transfers: new TransferRepository(db, clock),
    recurringRules: new RecurringRuleRepository(db, clock),
    webhooks: new WebhookRepository(db, clock),
    attachments: new AttachmentRepository(db, clock),
    notes: new NoteRepository(db, clock),
  };
}

export function createServices(context: ModuleContext): Services {
  const deps = { db: context.db, clock: context.clock, repos: context.repos, audit: context.audit, events: context.events, idempotency: context.idempotency, logger: context.logger };
  return {
    clock: context.clock,
    accounts: new AccountService(deps),
    entries: new EntryService(deps),
    apiKeys: new ApiKeyService(deps),
    categories: new CategoryService(deps),
    counterparties: new CounterpartyService(deps),
    tags: new TagService(deps),
    budgets: new BudgetService(deps),
    invoices: new InvoiceService(deps),
    payments: new PaymentService(deps),
    statements: new StatementService(deps),
    exchangeRates: new ExchangeRateService(deps),
    reconciliations: new ReconciliationService(deps),
    transfers: new TransferService(deps),
    recurringRules: new RecurringRuleService(deps),
    webhooks: new WebhookService(deps),
    attachments: new AttachmentService(deps),
    notes: new NoteService(deps),
  };
}

export function registerModuleRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  registerAccountRoutes(app, context);
  registerEntryRoutes(app, context);
  registerApiKeyRoutes(app, context);
  registerCategoryRoutes(app, context);
  registerCounterpartyRoutes(app, context);
  registerTagRoutes(app, context);
  registerBudgetRoutes(app, context);
  registerInvoiceRoutes(app, context);
  registerPaymentRoutes(app, context);
  registerStatementRoutes(app, context);
  registerExchangeRateRoutes(app, context);
  registerReconciliationRoutes(app, context);
  registerTransferRoutes(app, context);
  registerRecurringRuleRoutes(app, context);
  registerWebhookRoutes(app, context);
  registerAttachmentRoutes(app, context);
  registerNoteRoutes(app, context);
}

export interface JobContext extends ModuleContext {
  services: Services;
}

/** Job handlers each module contributes; the server registers them on its queue at start. */
export function registerJobHandlers(queue: JobQueue, context: JobContext): void {
  registerRecurringJobs(queue, context);
  registerWebhookJobs(queue, context);
}
export type { Account } from './accounts/repository.js';
export type { Entry } from './entries/repository.js';
export type { ApiKey } from './api-keys/repository.js';
export type { Category } from './categories/repository.js';
export type { Counterparty } from './counterparties/repository.js';
export type { Tag } from './tags/repository.js';
export type { Budget } from './budgets/repository.js';
export type { Invoice } from './invoices/repository.js';
export type { Payment } from './payments/repository.js';
export type { Statement } from './statements/repository.js';
export type { ExchangeRate } from './exchange-rates/repository.js';
export type { Reconciliation } from './reconciliations/repository.js';
export type { Transfer } from './transfers/repository.js';
export type { RecurringRule } from './recurring-rules/repository.js';
export type { Webhook } from './webhooks/repository.js';
export type { Attachment } from './attachments/repository.js';
export type { Note } from './notes/repository.js';
