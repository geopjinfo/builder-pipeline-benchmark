import type { ReportFormat, ReportKind } from './args.js';
import type { AccountRow, CategoryRow, MonthlyRow } from './queries.js';
import type { AgingReportData, BudgetActualRow, CashflowRow, CounterpartyBalanceRow } from './finance-queries.js';

export interface ReportMeta {
  generatedAt: string;
  database: string;
  from?: string;
  to?: string;
  limit?: number;
  currency?: string;
  asOf?: string;
}

export interface MonthlyReport {
  kind: 'monthly';
  meta: ReportMeta;
  rows: MonthlyRow[];
}

export interface CategoriesReport {
  kind: 'categories';
  meta: ReportMeta;
  rows: CategoryRow[];
}

export interface AccountsReport {
  kind: 'accounts';
  meta: ReportMeta;
  rows: AccountRow[];
}

export interface AgingReport {
  kind: 'aging';
  meta: ReportMeta;
  data: AgingReportData;
}

export interface BudgetsReport {
  kind: 'budgets';
  meta: ReportMeta;
  rows: BudgetActualRow[];
}

export interface CashflowReport {
  kind: 'cashflow';
  meta: ReportMeta;
  rows: CashflowRow[];
}

export interface CounterpartiesReport {
  kind: 'counterparties';
  meta: ReportMeta;
  rows: CounterpartyBalanceRow[];
}

export type Report = MonthlyReport | CategoriesReport | AccountsReport | AgingReport | BudgetsReport | CashflowReport | CounterpartiesReport;

export interface RenderOptions {
  width?: number;
  color?: boolean;
}

type Align = 'left' | 'right';

interface Column {
  header: string;
  align: Align;
}

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatMoney(cents: number, currency?: string): string {
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const units = Math.floor(absolute / 100);
  const fraction = String(absolute % 100).padStart(2, '0');
  const grouped = units.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const amount = `${sign}${grouped}.${fraction}`;
  return currency ? `${amount} ${currency}` : amount;
}

export function formatSignedMoney(cents: number): string {
  if (cents > 0) {
    return `+${formatMoney(cents)}`;
  }
  return formatMoney(cents);
}

export function formatPercent(fraction: number): string {
  return `${(fraction * 100).toFixed(1)}%`;
}

export function formatMonth(month: string): string {
  const [year, monthNumber] = month.split('-');
  const index = Number(monthNumber) - 1;
  const name = monthNames[index];
  if (!year || name === undefined) {
    return month;
  }
  return `${name} ${year}`;
}

export function truncate(value: string, width: number): string {
  if (value.length <= width) {
    return value;
  }
  if (width <= 1) {
    return value.slice(0, width);
  }
  return `${value.slice(0, width - 1)}…`;
}

function pad(value: string, width: number, align: Align): string {
  const text = truncate(value, width);
  return align === 'right' ? text.padStart(width) : text.padEnd(width);
}

export function renderTable(columns: Column[], rows: string[][], maxWidth = 120): string {
  const widths = columns.map((column, index) => {
    const cellWidths = rows.map((row) => (row[index] ?? '').length);
    return Math.max(column.header.length, ...cellWidths, 1);
  });

  const totalWidth = widths.reduce((sum, width) => sum + width, 0) + (columns.length - 1) * 2;
  if (totalWidth > maxWidth) {
    const overflow = totalWidth - maxWidth;
    const widest = widths.indexOf(Math.max(...widths));
    widths[widest] = Math.max(4, (widths[widest] ?? 4) - overflow);
  }

  const header = columns.map((column, index) => pad(column.header, widths[index] ?? 0, column.align)).join('  ');
  const divider = widths.map((width) => '-'.repeat(width)).join('  ');
  const body = rows.map((row) =>
    columns.map((column, index) => pad(row[index] ?? '', widths[index] ?? 0, column.align)).join('  '),
  );
  return [header, divider, ...body].join('\n');
}

function csvEscape(value: string | number): string {
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function renderCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(','));
  }
  return lines.join('\n');
}

function rangeLabel(meta: ReportMeta): string {
  if (meta.from && meta.to) {
    return `${formatMonth(meta.from)} to ${formatMonth(meta.to)}`;
  }
  if (meta.from) {
    return `from ${formatMonth(meta.from)}`;
  }
  if (meta.to) {
    return `through ${formatMonth(meta.to)}`;
  }
  return 'all time';
}

function titleBlock(title: string, meta: ReportMeta): string[] {
  return [title, `Period: ${rangeLabel(meta)}`, `Generated: ${meta.generatedAt}`, ''];
}

function sumBy<T>(rows: T[], pick: (row: T) => number): number {
  return rows.reduce((total, row) => total + pick(row), 0);
}

function emptyNotice(kind: ReportKind): string {
  switch (kind) {
    case 'monthly':
      return 'No entries found for the selected period.';
    case 'categories':
      return 'No categorised entries found for the selected period.';
    case 'accounts':
      return 'No accounts found.';
    case 'aging':
      return 'No issued invoices.';
    case 'budgets':
      return 'No budgets in force.';
    case 'cashflow':
      return 'No entries found for the selected period.';
    case 'counterparties':
      return 'No counterparties found.';
    default:
      return 'No data.';
  }
}

function monthlyText(report: MonthlyReport, options: RenderOptions): string {
  const lines = titleBlock('Monthly summary', report.meta);
  if (report.rows.length === 0) {
    lines.push(emptyNotice('monthly'));
    return lines.join('\n');
  }

  const table = renderTable(
    [
      { header: 'Month', align: 'left' },
      { header: 'Income', align: 'right' },
      { header: 'Expenses', align: 'right' },
      { header: 'Net', align: 'right' },
      { header: 'Entries', align: 'right' },
    ],
    report.rows.map((row) => [
      formatMonth(row.month),
      formatMoney(row.incomeCents),
      formatMoney(row.expenseCents),
      formatSignedMoney(row.netCents),
      String(row.entryCount),
    ]),
    options.width,
  );
  lines.push(table, '');

  const income = sumBy(report.rows, (row) => row.incomeCents);
  const expenses = sumBy(report.rows, (row) => row.expenseCents);
  const net = sumBy(report.rows, (row) => row.netCents);
  const entries = sumBy(report.rows, (row) => row.entryCount);
  lines.push(`Total income:   ${formatMoney(income)}`);
  lines.push(`Total expenses: ${formatMoney(expenses)}`);
  lines.push(`Net:            ${formatSignedMoney(net)}`);
  lines.push(`Entries:        ${entries}`);
  lines.push(`Months:         ${report.rows.length}`);
  if (report.rows.length > 1) {
    lines.push(`Average net:    ${formatSignedMoney(Math.round(net / report.rows.length))}`);
  }
  return lines.join('\n');
}

function monthlyJson(report: MonthlyReport): string {
  const payload = {
    kind: report.kind,
    meta: report.meta,
    totals: {
      incomeCents: sumBy(report.rows, (row) => row.incomeCents),
      expenseCents: sumBy(report.rows, (row) => row.expenseCents),
      netCents: sumBy(report.rows, (row) => row.netCents),
      entryCount: sumBy(report.rows, (row) => row.entryCount),
      months: report.rows.length,
    },
    rows: report.rows,
  };
  return JSON.stringify(payload, null, 2);
}

function monthlyCsv(report: MonthlyReport): string {
  return renderCsv(
    ['month', 'income_cents', 'expense_cents', 'net_cents', 'entry_count'],
    report.rows.map((row) => [row.month, row.incomeCents, row.expenseCents, row.netCents, row.entryCount]),
  );
}

function categoriesText(report: CategoriesReport, options: RenderOptions): string {
  const lines = titleBlock('Totals by category', report.meta);
  if (report.rows.length === 0) {
    lines.push(emptyNotice('categories'));
    return lines.join('\n');
  }

  const table = renderTable(
    [
      { header: 'Category', align: 'left' },
      { header: 'Total', align: 'right' },
      { header: 'Entries', align: 'right' },
      { header: 'Share', align: 'right' },
    ],
    report.rows.map((row) => [
      row.category,
      formatSignedMoney(row.totalCents),
      String(row.entryCount),
      formatPercent(row.shareOfTotal),
    ]),
    options.width,
  );
  lines.push(table, '');

  const inflows = report.rows.filter((row) => row.totalCents > 0);
  const outflows = report.rows.filter((row) => row.totalCents < 0);
  lines.push(`Categories:       ${report.rows.length}`);
  lines.push(`Inflow total:     ${formatMoney(sumBy(inflows, (row) => row.totalCents))}`);
  lines.push(`Outflow total:    ${formatMoney(sumBy(outflows, (row) => row.totalCents))}`);
  const largest = report.rows[0];
  if (largest) {
    lines.push(`Largest category: ${largest.category} (${formatSignedMoney(largest.totalCents)})`);
  }
  return lines.join('\n');
}

function categoriesJson(report: CategoriesReport): string {
  const payload = {
    kind: report.kind,
    meta: report.meta,
    totals: {
      categories: report.rows.length,
      inflowCents: sumBy(
        report.rows.filter((row) => row.totalCents > 0),
        (row) => row.totalCents,
      ),
      outflowCents: sumBy(
        report.rows.filter((row) => row.totalCents < 0),
        (row) => row.totalCents,
      ),
      entryCount: sumBy(report.rows, (row) => row.entryCount),
    },
    rows: report.rows.map((row) => ({
      ...row,
      shareOfTotal: Number(row.shareOfTotal.toFixed(4)),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

function categoriesCsv(report: CategoriesReport): string {
  return renderCsv(
    ['category', 'total_cents', 'entry_count', 'share_of_total'],
    report.rows.map((row) => [row.category, row.totalCents, row.entryCount, row.shareOfTotal.toFixed(4)]),
  );
}

function accountsText(report: AccountsReport, options: RenderOptions): string {
  const lines = titleBlock('Top accounts', report.meta);
  if (report.meta.currency) {
    lines.splice(1, 0, `Currency: ${report.meta.currency}`);
  }
  if (report.rows.length === 0) {
    lines.push(emptyNotice('accounts'));
    return lines.join('\n');
  }

  const table = renderTable(
    [
      { header: '#', align: 'right' },
      { header: 'Account', align: 'left' },
      { header: 'Type', align: 'left' },
      { header: 'Balance', align: 'right' },
      { header: 'Entries', align: 'right' },
    ],
    report.rows.map((row, index) => [
      String(index + 1),
      row.name,
      row.type,
      formatMoney(row.balanceCents, row.currency),
      String(row.entryCount),
    ]),
    options.width,
  );
  lines.push(table, '');

  const byType = new Map<string, number>();
  for (const row of report.rows) {
    byType.set(row.type, (byType.get(row.type) ?? 0) + row.balanceCents);
  }
  lines.push(`Accounts shown: ${report.rows.length}${report.meta.limit ? ` (limit ${report.meta.limit})` : ''}`);
  for (const [type, total] of [...byType.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`${capitalize(type)} total: ${formatSignedMoney(total)}`);
  }
  return lines.join('\n');
}

function accountsJson(report: AccountsReport): string {
  const payload = {
    kind: report.kind,
    meta: report.meta,
    totals: {
      accounts: report.rows.length,
      balanceCents: sumBy(report.rows, (row) => row.balanceCents),
      entryCount: sumBy(report.rows, (row) => row.entryCount),
    },
    rows: report.rows,
  };
  return JSON.stringify(payload, null, 2);
}

function accountsCsv(report: AccountsReport): string {
  return renderCsv(
    ['rank', 'account_id', 'name', 'type', 'currency', 'balance_cents', 'entry_count'],
    report.rows.map((row, index) => [
      index + 1,
      row.accountId,
      row.name,
      row.type,
      row.currency,
      row.balanceCents,
      row.entryCount,
    ]),
  );
}

function capitalize(value: string): string {
  return value.length === 0 ? value : value[0]!.toUpperCase() + value.slice(1);
}

function agingText(report: AgingReport, options: RenderOptions): string {
  const lines = titleBlock(`Invoice aging as of ${report.data.asOf}`, report.meta);
  if (report.data.rows.length === 0) {
    lines.push(emptyNotice('aging'));
    return lines.join('\n');
  }
  lines.push(
    renderTable(
      [
        { header: 'Invoice', align: 'left' },
        { header: 'Counterparty', align: 'left' },
        { header: 'Due', align: 'left' },
        { header: 'Days', align: 'right' },
        { header: 'Bucket', align: 'left' },
        { header: 'Outstanding', align: 'right' },
      ],
      report.data.rows.map((row) => [row.number, truncate(row.counterparty, 24), row.dueOn, String(row.daysOverdue), row.bucket, formatMoney(row.outstandingCents, row.currency)]),
      options.width,
    ),
  );
  lines.push('');
  lines.push(
    renderTable(
      [
        { header: 'Bucket', align: 'left' },
        { header: 'Invoices', align: 'right' },
        { header: 'Outstanding', align: 'right' },
      ],
      report.data.buckets.map((bucket) => [bucket.bucket, String(bucket.invoiceCount), formatMoney(bucket.outstandingCents)]),
      options.width,
    ),
  );
  return lines.join('\n');
}

function budgetsText(report: BudgetsReport, options: RenderOptions): string {
  const lines = titleBlock('Budgets against actual', report.meta);
  if (report.rows.length === 0) {
    lines.push(emptyNotice('budgets'));
    return lines.join('\n');
  }
  lines.push(
    renderTable(
      [
        { header: 'Category', align: 'left' },
        { header: 'Period', align: 'left' },
        { header: 'Window', align: 'left' },
        { header: 'Budget', align: 'right' },
        { header: 'Spent', align: 'right' },
        { header: 'Remaining', align: 'right' },
        { header: 'Used', align: 'right' },
      ],
      report.rows.map((row) => [
        truncate(row.category, 20),
        row.period,
        `${row.windowFrom} to ${row.windowTo}`,
        formatMoney(row.amountCents, row.currency),
        formatMoney(row.spentCents, row.currency),
        formatSignedMoney(row.remainingCents),
        formatPercent(row.ratio),
      ]),
      options.width,
    ),
  );
  return lines.join('\n');
}

function cashflowText(report: CashflowReport, options: RenderOptions): string {
  const lines = titleBlock('Cash flow', report.meta);
  if (report.rows.length === 0) {
    lines.push(emptyNotice('cashflow'));
    return lines.join('\n');
  }
  lines.push(
    renderTable(
      [
        { header: 'Month', align: 'left' },
        { header: 'Inflow', align: 'right' },
        { header: 'Outflow', align: 'right' },
        { header: 'Transfers', align: 'right' },
        { header: 'Net', align: 'right' },
        { header: 'Closing', align: 'right' },
      ],
      report.rows.map((row) => [formatMonth(row.month), formatMoney(row.inflowCents), formatMoney(row.outflowCents), formatMoney(row.transfersCents), formatSignedMoney(row.netCents), formatSignedMoney(row.closingCents)]),
      options.width,
    ),
  );
  const net = sumBy(report.rows, (row) => row.netCents);
  lines.push('', `Net over the period: ${formatSignedMoney(net)}`);
  return lines.join('\n');
}

function counterpartiesText(report: CounterpartiesReport, options: RenderOptions): string {
  const lines = titleBlock('Counterparty balances', report.meta);
  if (report.rows.length === 0) {
    lines.push(emptyNotice('counterparties'));
    return lines.join('\n');
  }
  lines.push(
    renderTable(
      [
        { header: 'Counterparty', align: 'left' },
        { header: 'Kind', align: 'left' },
        { header: 'Invoiced', align: 'right' },
        { header: 'Paid', align: 'right' },
        { header: 'Outstanding', align: 'right' },
        { header: 'Open', align: 'right' },
        { header: 'Entries', align: 'right' },
      ],
      report.rows.map((row) => [truncate(row.name, 28), row.kind, formatMoney(row.invoicedCents), formatMoney(row.paidCents), formatMoney(row.outstandingCents), String(row.openInvoices), String(row.entryCount)]),
      options.width,
    ),
  );
  return lines.join('\n');
}

export function renderReport(report: Report, format: ReportFormat, options: RenderOptions = {}): string {
  const key = `${report.kind}:${format}` as `${ReportKind}:${ReportFormat}`;
  switch (key) {
    case 'monthly:text':
      return monthlyText(report as MonthlyReport, options);
    case 'monthly:json':
      return monthlyJson(report as MonthlyReport);
    case 'monthly:csv':
      return monthlyCsv(report as MonthlyReport);
    case 'categories:text':
      return categoriesText(report as CategoriesReport, options);
    case 'categories:json':
      return categoriesJson(report as CategoriesReport);
    case 'categories:csv':
      return categoriesCsv(report as CategoriesReport);
    case 'accounts:text':
      return accountsText(report as AccountsReport, options);
    case 'accounts:json':
      return accountsJson(report as AccountsReport);
    case 'accounts:csv':
      return accountsCsv(report as AccountsReport);
    case 'aging:text':
      return agingText(report as AgingReport, options);
    case 'aging:json':
      return JSON.stringify({ meta: report.meta, ...(report as AgingReport).data }, null, 2);
    case 'aging:csv':
      return renderCsv(
        ['invoice', 'counterparty', 'currency', 'due_on', 'days_overdue', 'bucket', 'total_cents', 'paid_cents', 'outstanding_cents'],
        (report as AgingReport).data.rows.map((row) => [row.number, row.counterparty, row.currency, row.dueOn, row.daysOverdue, row.bucket, row.totalCents, row.paidCents, row.outstandingCents]),
      );
    case 'budgets:text':
      return budgetsText(report as BudgetsReport, options);
    case 'budgets:json':
      return JSON.stringify({ meta: report.meta, rows: (report as BudgetsReport).rows }, null, 2);
    case 'budgets:csv':
      return renderCsv(
        ['category', 'period', 'currency', 'window_from', 'window_to', 'amount_cents', 'spent_cents', 'remaining_cents', 'ratio'],
        (report as BudgetsReport).rows.map((row) => [row.category, row.period, row.currency, row.windowFrom, row.windowTo, row.amountCents, row.spentCents, row.remainingCents, row.ratio]),
      );
    case 'cashflow:text':
      return cashflowText(report as CashflowReport, options);
    case 'cashflow:json':
      return JSON.stringify({ meta: report.meta, rows: (report as CashflowReport).rows }, null, 2);
    case 'cashflow:csv':
      return renderCsv(
        ['month', 'inflow_cents', 'outflow_cents', 'transfers_cents', 'net_cents', 'closing_cents'],
        (report as CashflowReport).rows.map((row) => [row.month, row.inflowCents, row.outflowCents, row.transfersCents, row.netCents, row.closingCents]),
      );
    case 'counterparties:text':
      return counterpartiesText(report as CounterpartiesReport, options);
    case 'counterparties:json':
      return JSON.stringify({ meta: report.meta, rows: (report as CounterpartiesReport).rows }, null, 2);
    case 'counterparties:csv':
      return renderCsv(
        ['counterparty', 'kind', 'invoiced_cents', 'paid_cents', 'outstanding_cents', 'open_invoices', 'entry_count'],
        (report as CounterpartiesReport).rows.map((row) => [row.name, row.kind, row.invoicedCents, row.paidCents, row.outstandingCents, row.openInvoices, row.entryCount]),
      );
    default: {
      const unreachable: never = key;
      throw new Error(`Unsupported report: ${String(unreachable)}`);
    }
  }
}

export function reportTitle(kind: ReportKind): string {
  switch (kind) {
    case 'monthly':
      return 'Monthly summary';
    case 'categories':
      return 'Totals by category';
    case 'accounts':
      return 'Top accounts';
    case 'aging':
      return 'Invoice aging';
    case 'budgets':
      return 'Budgets against actual';
    case 'cashflow':
      return 'Cash flow';
    case 'counterparties':
      return 'Counterparty balances';
    default: {
      const unreachable: never = kind;
      throw new Error(`Unknown report kind: ${String(unreachable)}`);
    }
  }
}

export function contentTypeFor(format: ReportFormat): string {
  switch (format) {
    case 'json':
      return 'application/json';
    case 'csv':
      return 'text/csv';
    case 'text':
      return 'text/plain';
    default: {
      const unreachable: never = format;
      throw new Error(`Unknown format: ${String(unreachable)}`);
    }
  }
}
