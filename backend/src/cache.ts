interface CacheEntry<T> {
  value: T
  expiresAt: number
}

export class TtlCache {
  private store = new Map<string, CacheEntry<unknown>>()

  get<T>(key: string): T | null {
    const entry = this.store.get(key)
    if (!entry) return null
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return null
    }
    return entry.value as T
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    if (this.store.size > 500) {
      const now = Date.now()
      for (const [k, v] of this.store.entries()) {
        if (v.expiresAt <= now) {
          this.store.delete(k)
        }
      }
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    })
  }

  size(): number {
    return this.store.size
  }

  clear(): void {
    this.store.clear()
  }
}

export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>()

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
  ) {}

  allow(key: string): { allowed: boolean; remaining: number; retryAfterSec: number } {
    const now = Date.now()
    const cutoff = now - this.windowMs
    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff)
    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000)),
      }
    }
    recent.push(now)
    this.hits.set(key, recent)
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSec: 0,
    }
  }
}
