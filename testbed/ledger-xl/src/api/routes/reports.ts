import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Database } from '../../core/db.js';
import { isoDateSchema, parseWith } from '../../core/schemas.js';
import { buildReport, contentTypeFor, renderReport, reportFormats, reportKinds } from '../../report/index.js';
import type { Clock } from '../../shared/clock.js';

export interface ReportRouteOptions {
  db: Database;
  clock: Clock;
}

const reportParamsSchema = z.object({ kind: z.enum(reportKinds) });

const reportQuerySchema = z
  .object({
    format: z.enum(reportFormats).default('json'),
    from: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'expected YYYY-MM').optional(),
    to: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'expected YYYY-MM').optional(),
    limit: z.coerce.number().int().min(1).max(1000).default(10),
    currency: z.string().length(3).toUpperCase().optional(),
    asOf: isoDateSchema.optional(),
  })
  .strict();

/**
 * The reporting CLI over HTTP: `GET /reports/:kind?format=json|csv|text`. The same builder and renderers as the CLI,
 * so the two never disagree. Reads need `reports:read`.
 */
export function registerReportRoutes(app: FastifyInstance, options: ReportRouteOptions): void {
  app.get('/reports', { config: { permission: 'reports:read' } }, async () => ({ data: reportKinds.map((kind) => ({ kind, formats: reportFormats })) }));

  app.get('/reports/:kind', { config: { permission: 'reports:read' } }, async (request, reply) => {
    const { kind } = parseWith(reportParamsSchema, request.params, 'report kind');
    const query = parseWith(reportQuerySchema, request.query, 'query');
    const reportOptions = { kind, format: query.format, db: 'api', limit: query.limit, help: false } as Parameters<typeof buildReport>[1];
    if (query.from) reportOptions.from = query.from;
    if (query.to) reportOptions.to = query.to;
    if (query.currency) reportOptions.currency = query.currency;
    if (query.asOf) reportOptions.asOf = query.asOf;
    const report = buildReport(options.db, reportOptions, options.clock);
    return reply.type(`${contentTypeFor(query.format)}; charset=utf-8`).send(renderReport(report, query.format));
  });
}
