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

  it('expires entries', () => {
    vi.useFakeTimers();
    const store = new IdempotencyStore<number>(2, 1_000);
    store.set('a', 'a', Promise.resolve(1));
    vi.advanceTimersByTime(1_000);

    expect(store.get('a')).toBeUndefined();
  });
});
