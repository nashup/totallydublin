/**
 * Lightweight in-memory TTL cache.
 * Prevents hammering external APIs (NTA rate-limits to ~1 req/min on GTFS-RT feeds).
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class TtlCache {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | undefined {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  /** Returns true if the entry is present and still fresh. */
  isFresh(key: string): boolean {
    return this.has(key);
  }
}

export const cache = new TtlCache();

export const NTA_VEHICLES_KEY = "nta:vehicles";
export const NTA_ALERTS_KEY = "nta:alerts";
export const NTA_TTL_MS = 60_000; // 1 minute — matches NTA free-tier rate limit
