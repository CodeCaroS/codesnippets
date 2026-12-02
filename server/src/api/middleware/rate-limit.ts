import type { NextFunction, Request, Response } from 'express';

type RateLimitBucket = { count: number; resetAt: number };

export const createRateLimiter = ({
  max = 120,
  windowMs = 60_000,
  buckets = new Map<string, RateLimitBucket>(),
}: { max?: number; windowMs?: number; buckets?: Map<string, RateLimitBucket> } = {}) => {
  let nextSweepAt = 0;
  return (request: Request, response: Response, next: NextFunction): void => {
    const now = Date.now();
    if (now >= nextSweepAt) {
      for (const [bucketKey, entry] of buckets) if (entry.resetAt <= now) buckets.delete(bucketKey);
      nextSweepAt = now + windowMs;
    }
    const key = request.ip || request.socket.remoteAddress || 'unknown';
    const current = buckets.get(key);
    const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current;
    bucket.count += 1;
    buckets.set(key, bucket);

    const remaining = Math.max(0, max - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    response.setHeader('RateLimit-Limit', String(max));
    response.setHeader('RateLimit-Remaining', String(remaining));
    response.setHeader('RateLimit-Reset', String(resetSeconds));
    if (bucket.count > max) {
      response.setHeader('Retry-After', String(resetSeconds));
      response.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests',
          details: {},
          requestId: response.locals.requestId,
        },
      });
      return;
    }
    next();
  };
};
