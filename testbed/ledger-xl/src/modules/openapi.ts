import type { ModuleDocs } from '../api/openapi/types.js';
import { docs as accountsDocs } from './accounts/openapi.js';
import { docs as entriesDocs } from './entries/openapi.js';
import { docs as apiKeysDocs } from './api-keys/openapi.js';
import { docs as categoriesDocs } from './categories/openapi.js';
import { docs as counterpartiesDocs } from './counterparties/openapi.js';
import { docs as tagsDocs } from './tags/openapi.js';
import { docs as budgetsDocs } from './budgets/openapi.js';
import { docs as invoicesDocs } from './invoices/openapi.js';
import { docs as paymentsDocs } from './payments/openapi.js';
import { docs as statementsDocs } from './statements/openapi.js';
import { docs as exchangeRatesDocs } from './exchange-rates/openapi.js';
import { docs as reconciliationsDocs } from './reconciliations/openapi.js';
import { docs as transfersDocs } from './transfers/openapi.js';
import { docs as recurringRulesDocs } from './recurring-rules/openapi.js';
import { docs as webhooksDocs } from './webhooks/openapi.js';
import { docs as attachmentsDocs } from './attachments/openapi.js';
import { docs as notesDocs } from './notes/openapi.js';

/** The OpenAPI fragments of every module, in registry order. */
export const moduleDocs: ModuleDocs[] = [
  accountsDocs,
  entriesDocs,
  apiKeysDocs,
  categoriesDocs,
  counterpartiesDocs,
  tagsDocs,
  budgetsDocs,
  invoicesDocs,
  paymentsDocs,
  statementsDocs,
  exchangeRatesDocs,
  reconciliationsDocs,
  transfersDocs,
  recurringRulesDocs,
  webhooksDocs,
  attachmentsDocs,
  notesDocs,
];
