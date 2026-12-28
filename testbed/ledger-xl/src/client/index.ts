import { HttpClient, type HttpClientOptions } from './http.js';
import { AccountsClient } from './accounts.js';
import { EntriesClient } from './entries.js';
import { ApiKeysClient } from './api-keys.js';
import { CategoriesClient } from './categories.js';
import { CounterpartiesClient } from './counterparties.js';
import { TagsClient } from './tags.js';
import { BudgetsClient } from './budgets.js';
import { InvoicesClient } from './invoices.js';
import { PaymentsClient } from './payments.js';
import { StatementsClient } from './statements.js';
import { ExchangeRatesClient } from './exchange-rates.js';
import { ReconciliationsClient } from './reconciliations.js';
import { TransfersClient } from './transfers.js';
import { RecurringRulesClient } from './recurring-rules.js';
import { WebhooksClient } from './webhooks.js';
import { AttachmentsClient } from './attachments.js';
import { NotesClient } from './notes.js';

export { HttpClient, ClientError } from './http.js';
export type { HttpClientOptions, RequestOptions, ClientResponse } from './http.js';
export { AccountsClient } from './accounts.js';
export { EntriesClient } from './entries.js';
export { ApiKeysClient } from './api-keys.js';
export { CategoriesClient } from './categories.js';
export { CounterpartiesClient } from './counterparties.js';
export { TagsClient } from './tags.js';
export { BudgetsClient } from './budgets.js';
export { InvoicesClient } from './invoices.js';
export { PaymentsClient } from './payments.js';
export { StatementsClient } from './statements.js';
export { ExchangeRatesClient } from './exchange-rates.js';
export { ReconciliationsClient } from './reconciliations.js';
export { TransfersClient } from './transfers.js';
export { RecurringRulesClient } from './recurring-rules.js';
export { WebhooksClient } from './webhooks.js';
export { AttachmentsClient } from './attachments.js';
export { NotesClient } from './notes.js';

/** One client per module, sharing an HTTP connection configuration. */
export class LedgerClient {
  readonly http: HttpClient;
  readonly accounts: AccountsClient;
  readonly entries: EntriesClient;
  readonly apiKeys: ApiKeysClient;
  readonly categories: CategoriesClient;
  readonly counterparties: CounterpartiesClient;
  readonly tags: TagsClient;
  readonly budgets: BudgetsClient;
  readonly invoices: InvoicesClient;
  readonly payments: PaymentsClient;
  readonly statements: StatementsClient;
  readonly exchangeRates: ExchangeRatesClient;
  readonly reconciliations: ReconciliationsClient;
  readonly transfers: TransfersClient;
  readonly recurringRules: RecurringRulesClient;
  readonly webhooks: WebhooksClient;
  readonly attachments: AttachmentsClient;
  readonly notes: NotesClient;

  constructor(options: HttpClientOptions) {
    this.http = new HttpClient(options);
    this.accounts = new AccountsClient(this.http);
    this.entries = new EntriesClient(this.http);
    this.apiKeys = new ApiKeysClient(this.http);
    this.categories = new CategoriesClient(this.http);
    this.counterparties = new CounterpartiesClient(this.http);
    this.tags = new TagsClient(this.http);
    this.budgets = new BudgetsClient(this.http);
    this.invoices = new InvoicesClient(this.http);
    this.payments = new PaymentsClient(this.http);
    this.statements = new StatementsClient(this.http);
    this.exchangeRates = new ExchangeRatesClient(this.http);
    this.reconciliations = new ReconciliationsClient(this.http);
    this.transfers = new TransfersClient(this.http);
    this.recurringRules = new RecurringRulesClient(this.http);
    this.webhooks = new WebhooksClient(this.http);
    this.attachments = new AttachmentsClient(this.http);
    this.notes = new NotesClient(this.http);
  }
}
