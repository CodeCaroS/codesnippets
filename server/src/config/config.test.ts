import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('uses safe defaults', () => {
    expect(loadConfig({})).toMatchObject({ port: 3001, host: '127.0.0.1', allowedHosts: [], allowedOrigins: undefined });
  });

  it('parses comma-separated allow lists', () => {
    const config = loadConfig({ ALLOWED_HOSTS: 'codesnippets-server, other', ALLOWED_ORIGINS: 'http://localhost:8080' });

    expect(config.allowedHosts).toEqual(['codesnippets-server', 'other']);
    expect(config.allowedOrigins).toEqual(['http://localhost:8080']);
  });

  it('rejects invalid ports, short tokens and unapproved non-loopback hosts', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow('PORT');
    expect(() => loadConfig({ CODESNIPPETS_API_TOKEN: 'short' })).toThrow('24 characters');
    expect(() => loadConfig({ HOST: '0.0.0.0' })).toThrow('loopback');
    expect(loadConfig({ HOST: '0.0.0.0', ALLOW_NON_LOOPBACK_HOST: 'true' }).host).toBe('0.0.0.0');
  });
});
