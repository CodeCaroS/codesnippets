import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { ValidationError } from '../../application/errors.js';

export const parseOrThrow = <T extends z.ZodType>(schema: T, value: unknown): z.output<T> => {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ValidationError('Request validation failed', { issues: z.flattenError(result.error) });
  }
  return result.data;
};

/** Validates and replaces the body. Query is read-only in Express 5: use parseOrThrow in the route. */
export const validateBody = (schema: z.ZodType) => (request: Request, _response: Response, next: NextFunction): void => {
  request.body = parseOrThrow(schema, request.body);
  next();
};
