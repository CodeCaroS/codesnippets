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

  it.each([['1', 1], ['65535', 65_535]])('accepts port %s', (PORT, port) => {
    expect(loadConfig({ PORT }).port).toBe(port);
  });

  it.each(['0', '65536', '1.5', 'abc', '-1'])('rejects port %s', (PORT) => {
    expect(() => loadConfig({ PORT })).toThrow(`PORT must be an integer between 1 and 65535. Received "${PORT}".`);
  });

  it('reads path and version', () => {
    expect(loadConfig({ DATABASE_PATH: '/data/a.db', npm_package_version: '9.9.9' })).toMatchObject({ databasePath: '/data/a.db', version: '9.9.9' });
    expect(loadConfig({ DATABASE_PATH: '' })).toMatchObject({ databasePath: undefined, version: '0.1.0' });
  });

  it('rejects invalid ports, short tokens and unapproved non-loopback hosts', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow('PORT');
    expect(() => loadConfig({ CODESNIPPETS_API_TOKEN: 'short' })).toThrow('24 characters');
    expect(() => loadConfig({ HOST: '0.0.0.0' })).toThrow('loopback');
    expect(loadConfig({ HOST: '0.0.0.0', ALLOW_NON_LOOPBACK_HOST: 'true' }).host).toBe('0.0.0.0');
  });
});
