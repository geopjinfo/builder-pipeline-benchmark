import type { CliCommand } from '../command.js';
import { accountsCommand } from './accounts.js';
import { entriesCommand } from './entries.js';
import { apiKeysCommand } from './api-keys.js';
import { categoriesCommand } from './categories.js';
import { counterpartiesCommand } from './counterparties.js';
import { tagsCommand } from './tags.js';
import { budgetsCommand } from './budgets.js';
import { invoicesCommand } from './invoices.js';
import { paymentsCommand } from './payments.js';
import { statementsCommand } from './statements.js';
import { exchangeRatesCommand } from './exchange-rates.js';
import { reconciliationsCommand } from './reconciliations.js';
import { transfersCommand } from './transfers.js';
import { recurringRulesCommand } from './recurring-rules.js';
import { webhooksCommand } from './webhooks.js';
import { attachmentsCommand } from './attachments.js';
import { notesCommand } from './notes.js';

export type { CliCommand, CliVerb } from '../command.js';

/** Every resource the CLI knows, in registry order. */
export const commands: CliCommand[] = [
  accountsCommand,
  entriesCommand,
  apiKeysCommand,
  categoriesCommand,
  counterpartiesCommand,
  tagsCommand,
  budgetsCommand,
  invoicesCommand,
  paymentsCommand,
  statementsCommand,
  exchangeRatesCommand,
  reconciliationsCommand,
  transfersCommand,
  recurringRulesCommand,
  webhooksCommand,
  attachmentsCommand,
  notesCommand,
];
