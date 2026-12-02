import { resolveLoopbackHost } from './host-policy.js';
import { validateApiToken } from '../api/middleware/authentication.js';

export type ServerConfig = {
  port: number;
  host: string;
  databasePath: string | undefined;
  version: string;
  apiToken: string | undefined;
  allowedHosts: string[];
  allowedOrigins: string[] | undefined;
};

const parseList = (value: string | undefined): string[] =>
  (value ?? '').split(',').map((item) => item.trim()).filter(Boolean);

const parsePort = (value: string | undefined): number => {
  const port = Number(value ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`PORT must be an integer between 1 and 65535. Received "${value}".`);
  }
  return port;
};

export const loadConfig = (env: NodeJS.ProcessEnv = process.env): ServerConfig => ({
  port: parsePort(env.PORT),
  host: resolveLoopbackHost(env.HOST, env.ALLOW_NON_LOOPBACK_HOST === 'true'),
  databasePath: env.DATABASE_PATH || undefined,
  version: env.npm_package_version ?? '0.1.0',
  apiToken: validateApiToken(env.CODESNIPPETS_API_TOKEN),
  allowedHosts: parseList(env.ALLOWED_HOSTS),
  allowedOrigins: env.ALLOWED_ORIGINS ? parseList(env.ALLOWED_ORIGINS) : undefined,
});
