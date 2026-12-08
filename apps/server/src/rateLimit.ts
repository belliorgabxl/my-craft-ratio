import { RATE_LIMIT_BURST, RATE_LIMIT_PER_SEC } from '@retro/shared';

/** token bucket ต่อ connection — อยู่ใน memory พอ (หายตอน hibernate ก็ไม่เป็นไร) */
export class RateLimiter {
  private buckets = new Map<string, { tokens: number; at: number }>();

  take(key: string, cost = 1, now = Date.now()): boolean {
    let b = this.buckets.get(key);
    if (!b) {
      b = { tokens: RATE_LIMIT_BURST, at: now };
      this.buckets.set(key, b);
    }
    b.tokens = Math.min(RATE_LIMIT_BURST, b.tokens + ((now - b.at) / 1000) * RATE_LIMIT_PER_SEC);
    b.at = now;
    if (b.tokens < cost) return false;
    b.tokens -= cost;
    return true;
  }

  forget(key: string): void {
    this.buckets.delete(key);
  }
}
