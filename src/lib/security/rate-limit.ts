interface Bucket {
  timestamps: number[];
}

const store = new Map<string, Bucket>();
const MAX_LOCAL_BUCKETS = 500;

function pruneExpiredBuckets(cutoff: number) {
  for (const [k, b] of store.entries()) {
    const active = b.timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      store.delete(k);
    } else {
      b.timestamps = active;
    }
  }
}

/**
 * Sliding-window in-memory rate limiter for public API routes.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  if (store.size > MAX_LOCAL_BUCKETS) {
    pruneExpiredBuckets(cutoff);
  }
  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    store.set(key, bucket);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
    retryAfterSec: 0,
  };
}
