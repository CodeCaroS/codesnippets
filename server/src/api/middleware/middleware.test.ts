import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppError } from '../../application/errors.js';
import { createTokenAuthentication, validateApiToken } from './authentication.js';
import { errorHandler } from './error-handler.js';
import { createRateLimiter } from './rate-limit.js';
import { requestContext } from './request-context.js';
import { createRequestGuard } from './request-guard.js';
import { parseOrThrow } from './validation.js';

const failWith = (error: unknown) => {
  const app = express();
  app.use(requestContext);
  app.use(() => {
    throw error;
  });
  app.use(errorHandler);
  return request(app).get('/').set('X-Request-ID', 'test');
};

describe('authentication', () => {
  const token = 'x'.repeat(24);
  const call = (authorization?: string) => {
    const app = express();
    app.use(createTokenAuthentication(token), (_request, response) => response.send('ok'));
    const pending = request(app).get('/');
    return authorization === undefined ? pending : pending.set('Authorization', authorization);
  };

  it('accepts tokens from 24 characters and ignores surrounding blanks', () => {
    expect(validateApiToken(token)).toBe(token);
    expect(validateApiToken(` ${token} `)).toBe(token);
    expect(validateApiToken('   ')).toBeUndefined();
    expect(validateApiToken(undefined)).toBeUndefined();
    expect(() => validateApiToken('x'.repeat(23))).toThrow('CODESNIPPETS_API_TOKEN must contain at least 24 characters');
  });

  it('accepts exactly the bearer token', async () => {
    expect((await call(`Bearer ${token}`)).status).toBe(200);
    expect((await call(`Bearer   ${token}`)).status).toBe(200);
    for (const header of [undefined, '', token, `Basic  ${token}`, `${token.slice(0, 7)}${token}`, 'Bearer', `Bearer ${token}x`]) {
      const response = await call(header);
      expect(response.status, header).toBe(401);
      expect(response.body.error).toMatchObject({ code: 'UNAUTHORIZED', message: 'Valid CodeSnippets credentials are required' });
    }
  });
});

describe('error handler', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('answers application errors with their details', async () => {
    const response = await failWith(new AppError('Bad', 'BAD', 418, { id: 'a' }));
    expect(response.status).toBe(418);
    expect(response.body).toEqual({ error: { code: 'BAD', message: 'Bad', details: { id: 'a' }, requestId: 'test' } });
    expect((await failWith(new AppError('Bad', 'BAD'))).body.error.details).toEqual({});
  });

  it.each([
    [413, 413, 'PAYLOAD_TOO_LARGE', 'Request body is too large'],
    [400, 400, 'BAD_REQUEST', 'Request could not be processed'],
    [499, 499, 'BAD_REQUEST', 'Request could not be processed'],
  ])('answers HTTP error %d', async (status, expected, code, message) => {
    const response = await failWith(Object.assign(new Error('secret'), { status }));
    expect(response.status).toBe(expected);
    expect(response.body).toEqual({ error: { code, message, details: {}, requestId: 'test' } });
  });

  it.each([
    ['a plain error', new Error('secret')],
    ['a text', 'secret'],
    ['an object with a status', { status: 404 }],
    ['a status that is no number', Object.assign(new Error('secret'), { status: '404' })],
    ['a status below 400', Object.assign(new Error('secret'), { status: 302 })],
    ['a server status', Object.assign(new Error('secret'), { status: 500 })],
  ])('hides and logs %s', async (_name, error) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await failWith(error);
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong', details: {}, requestId: 'test' } });
    expect(log).toHaveBeenCalledWith(error);
  });
});

describe('rate limiter', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const start = (options: Parameters<typeof createRateLimiter>[0]) => {
    vi.useFakeTimers({ now: 1_000_000 });
    const limiter = createRateLimiter(options);
    return (client: { ip?: string; remoteAddress?: string }) => {
      const headers: Record<string, string> = {};
      let status = 200;
      let body: unknown;
      const response = {
        locals: { requestId: 'test' },
        setHeader: (name: string, value: string) => { headers[name] = value; },
        status: (code: number) => { status = code; return response; },
        json: (value: unknown) => { body = value; },
      };
      limiter({ ip: client.ip, socket: { remoteAddress: client.remoteAddress } } as never, response as never, () => {});
      return { status, headers, body };
    };
  };

  it('counts down and blocks until the window ends', () => {
    const call = start({ max: 2, windowMs: 10_000 });
    expect(call({ ip: 'a' })).toMatchObject({ status: 200, headers: { 'RateLimit-Limit': '2', 'RateLimit-Remaining': '1', 'RateLimit-Reset': '10' } });
    expect(call({ ip: 'a' })).toMatchObject({ status: 200, headers: { 'RateLimit-Remaining': '0' } });
    vi.advanceTimersByTime(4_000);
    expect(call({ ip: 'a' })).toEqual({
      status: 429,
      headers: { 'RateLimit-Limit': '2', 'RateLimit-Remaining': '0', 'RateLimit-Reset': '6', 'Retry-After': '6' },
      body: { error: { code: 'RATE_LIMITED', message: 'Too many requests', details: {}, requestId: 'test' } },
    });
    vi.advanceTimersByTime(5_999);
    expect(call({ ip: 'a' })).toMatchObject({ status: 429, headers: { 'Retry-After': '1' } });
    vi.advanceTimersByTime(1);
    expect(call({ ip: 'a' })).toMatchObject({ status: 200, headers: { 'RateLimit-Remaining': '1' } });
  });

  it('separates clients by address', () => {
    const call = start({ max: 1 });
    expect(call({ ip: 'a' }).status).toBe(200);
    expect(call({ ip: 'b' }).status).toBe(200);
    expect(call({ ip: 'a', remoteAddress: 'b' }).status).toBe(429);
    expect(call({ remoteAddress: 'c' }).status).toBe(200);
    expect(call({ remoteAddress: 'd' }).status).toBe(200);
    expect(call({}).status).toBe(200);
    expect(call({}).status).toBe(429);
    expect(call({ ip: 'unknown' }).status).toBe(429);
  });

  it('removes ended windows and keeps running ones', () => {
    const buckets = new Map();
    const call = start({ max: 5, windowMs: 1_000, buckets });
    call({ ip: 'a' });
    vi.advanceTimersByTime(600);
    call({ ip: 'b' });
    vi.advanceTimersByTime(400);
    call({ ip: 'c' });
    expect([...buckets.keys()]).toEqual(['b', 'c']);
    vi.advanceTimersByTime(999);
    call({ ip: 'd' });
    expect([...buckets.keys()]).toEqual(['b', 'c', 'd']);
    vi.advanceTimersByTime(1);
    call({ ip: 'e' });
    expect([...buckets.keys()]).toEqual(['d', 'e']);
  });
});

describe('request context', () => {
  const call = (id: string) => {
    const app = express();
    app.use(requestContext, (_request, response) => response.send('ok'));
    return request(app).get('/').set('X-Request-ID', id).then((response) => response.headers['x-request-id']);
  };

  it('accepts 1 to 128 safe characters', async () => {
    expect(await call('a')).toBe('a');
    expect(await call('A.b_c:d-1')).toBe('A.b_c:d-1');
    expect(await call('x'.repeat(128))).toBe('x'.repeat(128));
    for (const id of ['x'.repeat(129), ' bad id', 'bad!', '!bad']) expect(await call(id)).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('request guard', () => {
  const check = (headers: Record<string, string | undefined>, options?: Parameters<typeof createRequestGuard>[0]): string | undefined => {
    let failure: Error | undefined;
    createRequestGuard(options)({ headers } as never, {} as never, (error?: unknown) => { failure = error as Error | undefined; });
    return failure?.message;
  };

  it.each(['localhost', 'localhost:1', '127.0.0.1:1', '[::1]', '[::1]:1', 'LOCALHOST'])('accepts the host %s', (host) => {
    expect(check({ host })).toBeUndefined();
  });

  it.each([undefined, '', 'evil.example', 'not a host', 'localhost.evil.example', 'Stryker was here'])('rejects the host %s', (host) => {
    expect(check({ host })).toBe('Host is not allowed');
  });

  it('accepts configured hosts in any case', () => {
    expect(check({ host: 'service:1' }, { allowedHosts: ['SERVICE'] })).toBeUndefined();
  });

  it.each(['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:1', 'https://localhost:1'])('accepts the origin %s', (origin) => {
    expect(check({ host: 'localhost:1', origin })).toBeUndefined();
  });

  it.each(['', 'null', 'http://localhost:2', 'https://evil.example'])('rejects the origin %j', (origin) => {
    expect(check({ host: 'localhost:1', origin })).toBe('Origin is not allowed');
  });

  it('rejects cross-site requests without an origin', () => {
    expect(check({ host: 'localhost', 'sec-fetch-site': 'cross-site' })).toBe('Cross-site requests are not allowed');
    expect(check({ host: 'localhost', 'sec-fetch-site': 'same-site' })).toBeUndefined();
  });
});

describe('validation', () => {
  it('reports the problem of each field', () => {
    expect(() => parseOrThrow(z.object({ title: z.string() }), {})).toThrow(expect.objectContaining({
      message: 'Request validation failed',
      statusCode: 400,
      details: { issues: { formErrors: [], fieldErrors: { title: [expect.any(String)] } } },
    }));
    expect(parseOrThrow(z.object({ title: z.string() }), { title: 'a' })).toEqual({ title: 'a' });
  });
});
