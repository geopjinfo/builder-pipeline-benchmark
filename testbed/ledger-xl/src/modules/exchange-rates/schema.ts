import { z } from 'zod';
import { currencySchema, isoDateSchema, pageQuerySchema } from '../../core/schemas.js';

export const createExchangeRateSchema = z
  .object({
    base: currencySchema,
    quote: currencySchema,
    asOf: isoDateSchema,
    rateMicros: z.number().int().min(1),
    source: z.string().trim().min(1).max(60).default("manual"),
  })
  .strict();

export const updateExchangeRateSchema = z
  .object({
    rateMicros: z.number().int().min(1).optional(),
    source: z.string().trim().min(1).max(60).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listExchangeRatesQuerySchema = pageQuerySchema
  .extend({
    base: currencySchema.optional(),
    quote: currencySchema.optional(),
  })
  .strict();

/** Up to 100 exchangeRates in one request (POST /exchange-rates/batch). */
export const batchCreateExchangeRateSchema = z.array(createExchangeRateSchema).min(1).max(100);

export type CreateExchangeRateInput = z.infer<typeof createExchangeRateSchema>;
export type UpdateExchangeRateInput = z.infer<typeof updateExchangeRateSchema>;
export type ListExchangeRatesQuery = z.infer<typeof listExchangeRatesQuerySchema>;
