import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { ApiErrorResponse } from '@codesnippets/shared';

const matchesToken = (left: string, right: string): boolean => {
  // Hashing first gives equal-length inputs, so neither content nor length leaks through timing.
  const digest = (value: string): Buffer => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
};

export const validateApiToken = (value: string | undefined): string | undefined => {
  const token = value?.trim();
  if (!token) return undefined;
  if (token.length < 24) throw new Error('CODESNIPPETS_API_TOKEN must contain at least 24 characters');
  return token;
};

export const createTokenAuthentication = (configuredToken?: string) => {
  const token = validateApiToken(configuredToken);

  return (request: Request, response: Response<ApiErrorResponse>, next: NextFunction): void => {
    if (!token) {
      next();
      return;
    }

    const authorization = request.header('authorization') || '';
    const suppliedToken = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length).trim() : '';
    if (!suppliedToken || !matchesToken(suppliedToken, token)) {
      response.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Valid CodeSnippets credentials are required',
          requestId: response.locals.requestId,
        },
      });
      return;
    }

    next();
  };
};
