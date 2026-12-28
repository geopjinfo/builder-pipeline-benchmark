import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { NotFoundError, ValidationError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { RecurringRule, RecurringRuleFilter } from './repository.js';
import type { CreateRecurringRuleInput, UpdateRecurringRuleInput } from './schema.js';
import { nextOccurrence } from './cadence.js';

export interface MaterializeResult {
  ruleId: string;
  created: number;
  nextRunOn: string;
}

export interface RunDueResult {
  asOf: string;
  rules: number;
  entriesCreated: number;
}
export interface RecurringRuleServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Recurring rules create an entry on a cadence. The materialize job runs the rules whose next run date has passed.
 * Writes go through `transaction`; every mutation records an audit row and publishes a domain event.
 */
export class RecurringRuleService {
  constructor(private readonly deps: RecurringRuleServiceDeps) {}

  get(id: string): RecurringRule {
    const recurringRule = this.deps.repos.recurringRules.findById(id);
    if (!recurringRule) {
      throw new NotFoundError('RecurringRule', id);
    }
    return recurringRule;
  }

  list(filter: RecurringRuleFilter, page: Page): PageResult<RecurringRule> {
    return this.deps.repos.recurringRules.list(filter, page);
  }

  create(input: CreateRecurringRuleInput, actor: Actor, requestId: string | null): RecurringRule {
    this.assertAccountIdExists(input.accountId);
    this.assertCounterpartyIdExists(input.counterpartyId);
    return transaction(this.deps.db, () => {
      const created = this.deps.repos.recurringRules.create(input);
      this.deps.audit.record({ actor, action: 'recurring-rule.created', entityType: 'recurring-rule', entityId: created.id, after: created, requestId });
      this.deps.events.publish('recurring-rule.created', 'recurring-rule', created.id, created);
      return created;
    });
  }

  /** Creates several recurringRules in one transaction: either every row is written or none is. */
  createMany(inputs: CreateRecurringRuleInput[], actor: Actor, requestId: string | null): RecurringRule[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): RecurringRule[] {
    const found = this.deps.repos.recurringRules.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('RecurringRule', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateRecurringRuleInput, actor: Actor, requestId: string | null): RecurringRule {
    const existing = this.get(id);
    if (input.accountId !== undefined) {
      this.assertAccountIdExists(input.accountId);
    }
    if (input.counterpartyId !== undefined) {
      this.assertCounterpartyIdExists(input.counterpartyId);
    }
    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.recurringRules.update(id, input);
      if (!updated) {
        throw new NotFoundError('RecurringRule', id);
      }
      this.deps.audit.record({ actor, action: 'recurring-rule.updated', entityType: 'recurring-rule', entityId: id, before: existing, after: updated, requestId });
      this.deps.events.publish('recurring-rule.updated', 'recurring-rule', id, updated);
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.recurringRules.delete(id);
      this.deps.audit.record({ actor, action: 'recurring-rule.deleted', entityType: 'recurring-rule', entityId: id, before: existing, requestId });
      this.deps.events.publish('recurring-rule.deleted', 'recurring-rule', id, { id });
    });
  }

  private assertAccountIdExists(accountId: string): void {
    if (!this.deps.repos.accounts.findById(accountId)) {
      throw new ValidationError('Invalid recurring-rule', [{ path: 'accountId', message: 'account does not exist' }]);
    }
  }

  private assertCounterpartyIdExists(counterpartyId: string | null | undefined): void {
    if (counterpartyId === null || counterpartyId === undefined) {
      return;
    }
    if (!this.deps.repos.counterparties.findById(counterpartyId)) {
      throw new ValidationError('Invalid recurring-rule', [{ path: 'counterpartyId', message: 'counterparty does not exist' }]);
    }
  }

  /**
   * Creates one entry per occurrence from nextRunOn up to and including asOf, then moves nextRunOn past asOf.
   */
  materialize(id: string, asOf: string, actor: Actor, requestId: string | null): MaterializeResult {
    let rule = this.get(id);
    let created = 0;
    while (rule.active && rule.nextRunOn <= asOf) {
      const current = rule;
      rule = transaction(this.deps.db, () => {
        const entry = this.deps.repos.entries.create({
          accountId: current.accountId,
          amountCents: current.amountCents,
          category: current.category,
          memo: current.memo,
          occurredAt: current.nextRunOn,
          counterpartyId: current.counterpartyId,
        });
        const advanced = this.deps.repos.recurringRules.advance(current.id, nextOccurrence(current.nextRunOn, current.cadence), current.nextRunOn);
        if (!advanced) {
          throw new NotFoundError('RecurringRule', current.id);
        }
        this.deps.audit.record({ actor, action: 'recurring-rule.materialized', entityType: 'recurring-rule', entityId: current.id, after: { entryId: entry.id, occurredAt: current.nextRunOn }, requestId });
        return advanced;
      });
      created += 1;
    }
    return { ruleId: id, created, nextRunOn: rule.nextRunOn };
  }

  /** Runs every due rule. The job and the run-due route both call this. */
  runDue(asOf: string, actor: Actor, requestId: string | null): RunDueResult {
    const due = this.deps.repos.recurringRules.due(asOf);
    let entriesCreated = 0;
    for (const rule of due) {
      entriesCreated += this.materialize(rule.id, asOf, actor, requestId).created;
    }
    return { asOf, rules: due.length, entriesCreated };
  }
}
