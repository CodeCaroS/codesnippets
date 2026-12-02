import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../../application/errors.js';

const loopbackHostnames = ['localhost', '127.0.0.1', '[::1]'];

export const defaultAllowedOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];

const parseHostname = (host: string | undefined): string | undefined => {
  if (!host) return undefined;
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return undefined;
  }
};

/**
 * Loopback binding alone does not protect a tokenless API: any website the user visits can reach it
 * through DNS rebinding or CORS-simple requests. The Host check defeats rebinding; the Origin and
 * Sec-Fetch-Site checks defeat cross-site requests, including those sent by sandboxed previews
 * (which carry the opaque origin "null"). Non-browser clients send neither header and pass.
 */
export const createRequestGuard = ({
  allowedHosts = [],
  allowedOrigins = defaultAllowedOrigins,
}: { allowedHosts?: string[]; allowedOrigins?: string[] } = {}) => {
  const hostnames = new Set([...loopbackHostnames, ...allowedHosts.map((host) => host.toLowerCase())]);
  const origins = new Set(allowedOrigins);

  return (request: Request, _response: Response, next: NextFunction): void => {
    const host = request.headers.host;
    const hostname = parseHostname(host);
    if (!hostname || !hostnames.has(hostname)) {
      next(new ForbiddenError('Host is not allowed'));
      return;
    }

    const origin = request.headers.origin;
    if (origin !== undefined) {
      const isSameOrigin = origin === `http://${host}` || origin === `https://${host}`;
      if (!isSameOrigin && !origins.has(origin)) {
        next(new ForbiddenError('Origin is not allowed'));
        return;
      }
    } else if (request.headers['sec-fetch-site'] === 'cross-site') {
      next(new ForbiddenError('Cross-site requests are not allowed'));
      return;
    }

    next();
  };
};
