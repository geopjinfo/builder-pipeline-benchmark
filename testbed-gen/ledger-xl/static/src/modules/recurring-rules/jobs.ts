import type { JobQueue } from '../../jobs/queue.js';
import type { JobContext } from '../index.js';

export const materializeJobType = 'recurring.materialize';

/**
 * The materialize job runs every due recurring rule as of the day it runs. The scheduler enqueues it once per day
 * with the date as the idempotency key.
 */
export function registerRecurringJobs(queue: JobQueue, context: JobContext): void {
  queue.register(materializeJobType, async (payload: { asOf?: string }) => {
    const asOf = payload.asOf ?? context.clock.now().toISOString().slice(0, 10);
    const result = context.services.recurringRules.runDue(asOf, { kind: 'job', id: materializeJobType }, null);
    context.logger.info('recurring rules materialized', { asOf, rules: result.rules, entriesCreated: result.entriesCreated });
    return result;
  });
}
