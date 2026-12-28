import type { JobQueue } from '../../jobs/queue.js';
import type { JobContext } from '../index.js';

export const dispatchJobType = 'webhooks.dispatch';

/** The dispatch job drains the outbox to the subscribed webhooks, up to `limit` events per run. */
export function registerWebhookJobs(queue: JobQueue, context: JobContext): void {
  queue.register(dispatchJobType, async (payload: { limit?: number }) => {
    const result = await context.services.webhooks.dispatchPending(payload.limit ?? 100, { kind: 'job', id: dispatchJobType }, null);
    if (result.deliveries > 0) {
      context.logger.info('webhooks dispatched', { ...result });
    }
    return result;
  });
}
