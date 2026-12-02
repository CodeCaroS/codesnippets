type Entry<T> = { fingerprint: string; result: Promise<T>; expiresAt: number };

/** Bounded in-memory store: entries expire, and the oldest entry is evicted at capacity. */
export class IdempotencyStore<T> {
  private readonly entries = new Map<string, Entry<T>>();

  constructor(
    private readonly maxEntries = 1_000,
    private readonly ttlMs = 24 * 60 * 60 * 1000,
  ) {}

  get(key: string): { fingerprint: string; result: Promise<T> } | undefined {
    const entry = this.entries.get(key);
    if (entry && entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  set(key: string, fingerprint: string, result: Promise<T>): void {
    if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
    this.entries.set(key, { fingerprint, result, expiresAt: Date.now() + this.ttlMs });
  }

  delete(key: string): void {
    this.entries.delete(key);
  }
}
