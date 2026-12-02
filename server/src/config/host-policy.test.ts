import { describe, expect, it, vi } from 'vitest';
import { resolveLoopbackHost } from './host-policy.js';

describe('resolveLoopbackHost', () => {
  it('accepts loopback hosts', () => {
    expect(resolveLoopbackHost('127.0.0.1')).toBe('127.0.0.1');
    expect(resolveLoopbackHost('localhost')).toBe('localhost');
  });

  it('accepts IPv6 loopback and nothing empty', () => {
    expect(resolveLoopbackHost('::1')).toBe('::1');
    expect(() => resolveLoopbackHost('')).toThrow('HOST must stay on loopback');
  });

  it('reads the environment by default', () => {
    vi.stubEnv('HOST', '0.0.0.0');
    vi.stubEnv('ALLOW_NON_LOOPBACK_HOST', '');
    expect(() => resolveLoopbackHost()).toThrow('Received "0.0.0.0"');
    vi.stubEnv('ALLOW_NON_LOOPBACK_HOST', 'true');
    expect(resolveLoopbackHost()).toBe('0.0.0.0');
    vi.unstubAllEnvs();
  });

  it('permits only the container address beyond loopback', () => {
    expect(resolveLoopbackHost('0.0.0.0', true)).toBe('0.0.0.0');
    expect(() => resolveLoopbackHost('192.168.1.1', true)).toThrow('HOST must stay on loopback');
  });

  it('rejects externally reachable hosts', () => {
    expect(() => resolveLoopbackHost('0.0.0.0')).toThrow('HOST must stay on loopback');
  });
});
