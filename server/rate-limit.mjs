export function createRateLimiter({ now = Date.now } = {}) {
  const buckets = new Map();

  function prune(timestamps, cutoff) {
    let i = 0;
    while (i < timestamps.length && timestamps[i] <= cutoff) i++;
    if (i > 0) timestamps.splice(0, i);
  }

  return {
    check(bucket, key, { limit, windowMs }) {
      const ts = now();
      const mapKey = `${bucket}:${key || 'unknown'}`;
      let list = buckets.get(mapKey);
      if (!list) {
        list = [];
        buckets.set(mapKey, list);
      }
      prune(list, ts - windowMs);
      if (list.length >= limit) {
        const retryAfterMs = Math.max(1000, list[0] + windowMs - ts);
        return { allowed: false, remaining: 0, retryAfterSec: Math.ceil(retryAfterMs / 1000) };
      }
      list.push(ts);
      if (buckets.size > 5000) {
        for (const [k, arr] of buckets) {
          prune(arr, ts - windowMs);
          if (arr.length === 0) buckets.delete(k);
        }
      }
      return { allowed: true, remaining: Math.max(0, limit - list.length), retryAfterSec: 0 };
    }
  };
}
