import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AppError, type ErrorBody } from '../../shared/errors.js';
import type { Logger } from '../../shared/logger.js';

function isFastifyError(error: unknown): error is FastifyError {
  return typeof error === 'object' && error !== null && 'code' in error && 'statusCode' in error;
}

function fromFastifyError(error: FastifyError): AppError | undefined {
  const status = error.statusCode ?? 500;
  if (status === 400) {
    return new AppError(400, 'bad_request', error.message);
  }
  if (status === 404) {
    return new AppError(404, 'not_found', error.message);
  }
  if (status === 413) {
    return new AppError(413 as 400, 'bad_request', 'Request body too large');
  }
  if (status === 415) {
    return new AppError(415 as 400, 'bad_request', 'Unsupported media type');
  }
  return undefined;
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  if (isFastifyError(error)) {
    const mapped = fromFastifyError(error);
    if (mapped) {
      return mapped;
    }
  }
  return new AppError(500, 'internal_error', 'Internal server error');
}

export function registerErrorHandler(app: FastifyInstance, logger: Logger): void {
  app.setErrorHandler((error: unknown, request: FastifyRequest, reply: FastifyReply) => {
    const appError = toAppError(error);
    if (appError.statusCode >= 500) {
      logger.error('request failed', {
        requestId: request.id,
        method: request.method,
        url: request.url,
        error: error instanceof Error ? error.message : String(error),
      });
    }
    const body: ErrorBody = appError.toBody();
    return reply.status(appError.statusCode).send(body);
  });

  app.setNotFoundHandler((request, reply) => {
    const body: ErrorBody = {
      error: { code: 'not_found', message: `Route ${request.method} ${request.url} not found` },
    };
    return reply.status(404).send(body);
  });
}
