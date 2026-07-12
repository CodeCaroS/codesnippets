import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export const API_VERSION = '1';

export const requestContext = (request: Request, response: Response, next: NextFunction): void => {
  const supplied = request.header('x-request-id')?.trim();
  const requestId = supplied && REQUEST_ID_PATTERN.test(supplied) ? supplied : randomUUID();
  response.locals.requestId = requestId;
  response.setHeader('X-Request-ID', requestId);
  response.setHeader('X-CodeSnippets-API-Version', API_VERSION);
  next();
};
