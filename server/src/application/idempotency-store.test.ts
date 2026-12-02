import { afterEach, describe, expect, it, vi } from 'vitest';
import { IdempotencyStore } from './idempotency-store.js';

describe('IdempotencyStore', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('evicts the oldest entry at capacity', () => {
    const store = new IdempotencyStore<number>(2);
    for (const key of ['a', 'b', 'c']) store.set(key, key, Promise.resolve(1));

    expect(store.get('a')).toBeUndefined();
    expect(store.get('c')).toBeDefined();
  });

  it('keeps entries below capacity and forgets deleted ones', () => {
    const store = new IdempotencyStore<number>(2);
    store.set('a', 'a', Promise.resolve(1));
    store.set('b', 'b', Promise.resolve(2));
    expect(store.get('a')).toMatchObject({ fingerprint: 'a' });
    store.delete('a');
    expect(store.get('a')).toBeUndefined();
    expect(store.get('b')).toBeDefined();
  });

  it('keeps entries for 24 hours by default', () => {
    vi.useFakeTimers();
    const store = new IdempotencyStore<number>();
    store.set('a', 'a', Promise.resolve(1));
    vi.advanceTimersByTime(24 * 60 * 60 * 1000 - 1);
    expect(store.get('a')).toBeDefined();
    vi.advanceTimersByTime(1);
    expect(store.get('a')).toBeUndefined();
  });

  it('frees the place of an expired entry', () => {
    vi.useFakeTimers();
    const store = new IdempotencyStore<number>(2, 1_000);
    store.set('a', 'a', Promise.resolve(1));
    vi.advanceTimersByTime(500);
    store.set('b', 'b', Promise.resolve(1));
    vi.advanceTimersByTime(500);
    expect(store.get('a')).toBeUndefined();
    store.set('c', 'c', Promise.resolve(1));
    expect(store.get('b')).toBeDefined();
  });

  it('expires entries', () => {
    vi.useFakeTimers();
    const store = new IdempotencyStore<number>(2, 1_000);
    store.set('a', 'a', Promise.resolve(1));
    vi.advanceTimersByTime(1_000);

    expect(store.get('a')).toBeUndefined();
  });
});
