/**
 * The error catalogue. Every refusal the API returns carries one of these codes; docs/ERROR_CODES.md is the
 * human-readable copy of this table and the two must agree. A code that is not here is a bug.
 */
export const errorCatalogue = {
  bad_request: { status: 400, meaning: 'The request could not be read' },
  validation_error: { status: 400, meaning: 'A field failed validation; details lists the fields' },
  unauthorized: { status: 401, meaning: 'No valid API key' },
  forbidden: { status: 403, meaning: 'The key lacks the permission the route declares' },
  not_found: { status: 404, meaning: 'No resource with that id' },
  conflict: { status: 409, meaning: 'A generic uniqueness or state conflict (prefer a specific code)' },
  duplicate_name: { status: 409, meaning: 'A resource with that name already exists' },
  has_dependents: { status: 409, meaning: 'The resource is referenced by other rows and cannot be deleted' },
  invalid_transition: { status: 409, meaning: 'The state machine does not allow this transition' },
  period_overlap: { status: 409, meaning: 'A period-bound resource overlaps an existing one' },
  currency_mismatch: { status: 422, meaning: 'The currencies of the two sides differ' },
  insufficient_funds: { status: 422, meaning: 'The account would go below its allowed balance' },
  amount_exceeds_balance: { status: 422, meaning: 'A payment exceeds what is still owed' },
  idempotency_mismatch: { status: 422, meaning: 'The Idempotency-Key was used with a different body' },
  rate_limited: { status: 429, meaning: 'Too many write requests in the window' },
  internal_error: { status: 500, meaning: 'Unexpected failure' },
} as const;

export type ErrorCode = keyof typeof errorCatalogue;

export const errorCodes = Object.keys(errorCatalogue) as ErrorCode[];

export function isErrorCode(value: string): value is ErrorCode {
  return value in errorCatalogue;
}

export interface ErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown;
  };
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown, statusCode?: number) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode ?? errorCatalogue[code].status;
    this.code = code;
    this.details = details;
  }

  toBody(): ErrorBody {
    const body: ErrorBody = { error: { code: this.code, message: this.message } };
    if (this.details !== undefined) {
      body.error.details = this.details;
    }
    return body;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, details?: unknown) {
    super('bad_request', message, details);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super('validation_error', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super('unauthorized', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Not allowed') {
    super('forbidden', message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    super('not_found', id === undefined ? `${resource} not found` : `${resource} ${id} not found`);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) {
    super('conflict', message, details);
  }
}

export class DuplicateNameError extends AppError {
  constructor(resource: string, name: string) {
    super('duplicate_name', `${resource} named "${name}" already exists`, { name });
  }
}

export class HasDependentsError extends AppError {
  constructor(resource: string, dependents: Record<string, number>) {
    super('has_dependents', `${resource} is referenced and cannot be deleted`, dependents);
  }
}

export class InvalidTransitionError extends AppError {
  constructor(resource: string, from: string, to: string) {
    super('invalid_transition', `${resource} cannot go from ${from} to ${to}`, { from, to });
  }
}

export class PeriodOverlapError extends AppError {
  constructor(resource: string, overlappingId: string) {
    super('period_overlap', `${resource} overlaps ${overlappingId}`, { overlappingId });
  }
}

export class CurrencyMismatchError extends AppError {
  constructor(left: string, right: string) {
    super('currency_mismatch', `currencies differ: ${left} and ${right}`, { left, right });
  }
}

export class InsufficientFundsError extends AppError {
  constructor(accountId: string, balanceCents: number, amountCents: number) {
    super('insufficient_funds', `account ${accountId} cannot cover ${amountCents}`, { accountId, balanceCents, amountCents });
  }
}

export class AmountExceedsBalanceError extends AppError {
  constructor(remainingCents: number, amountCents: number) {
    super('amount_exceeds_balance', `payment of ${amountCents} exceeds the ${remainingCents} still owed`, { remainingCents, amountCents });
  }
}

export class IdempotencyMismatchError extends AppError {
  constructor(key: string) {
    super('idempotency_mismatch', `Idempotency-Key ${key} was already used with a different request`, { key });
  }
}

export class RateLimitedError extends AppError {
  constructor(limit: number, retryAfterSeconds: number) {
    super('rate_limited', `Rate limit of ${limit} write requests per minute exceeded`, { limit, retryAfterSeconds });
  }
}

export class InternalError extends AppError {
  constructor(message = 'Internal server error') {
    super('internal_error', message);
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}

export function errorMessage(value: unknown): string {
  if (value instanceof Error) {
    return value.message;
  }
  if (typeof value === 'string') {
    return value;
  }
  return String(value);
}

export function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(errorMessage(value));
}
