import type { NextFunction, Request, Response } from 'express';
import { z, ZodError } from 'zod';
import { AppError } from '../../application/errors.js';
import type { ApiErrorResponse } from '@codesnippets/shared';

/** Maps body-parser and other http-errors failures, which would otherwise surface as 500s. */
const toClientHttpError = (error: unknown): { status: number; code: string; message: string } | undefined => {
  if (!(error instanceof Error) || !('status' in error) || typeof error.status !== 'number') return undefined;
  if (error.status === 413) return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' };
  if (error.status >= 400 && error.status < 500) return { status: error.status, code: 'BAD_REQUEST', message: 'Request could not be processed' };
  return undefined;
};

export const errorHandler = (
  error: unknown,
  _request: Request,
  response: Response<ApiErrorResponse>,
  _next: NextFunction,
): void => {
  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details ?? {},
        requestId: response.locals.requestId,
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: z.flattenError(error),
        requestId: response.locals.requestId,
      },
    });
    return;
  }

  const httpError = toClientHttpError(error);
  if (httpError) {
    response.status(httpError.status).json({
      error: { code: httpError.code, message: httpError.message, details: {}, requestId: response.locals.requestId },
    });
    return;
  }

  console.error(error);
  response.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Something went wrong',
      details: {},
      requestId: response.locals.requestId,
    },
  });
};
