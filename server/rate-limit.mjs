export function createRateLimiter({ now = Date.now } = {}) {
  const buckets = new Map();

  function prune(timestamps, cutoff) {
    let i = 0;
    while (i < timestamps.length && timestamps[i] <= cutoff) i++;
    if (i > 0) timestamps.splice(0, i);
  }

  function evaluate(bucket, key, { limit, windowMs }, ts) {
    const mapKey = `${bucket}:${key || 'unknown'}`;
    const list = buckets.get(mapKey);
    if (list) prune(list, ts - windowMs);
    const used = list ? list.length : 0;
    if (used >= limit) {
      const retryAfterMs = Math.max(1000, list[0] + windowMs - ts);
      return {
        allowed: false,
        used,
        limit,
        remaining: 0,
        retryAfterSec: Math.ceil(retryAfterMs / 1000)
      };
    }
    return {
      allowed: true,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      retryAfterSec: 0
    };
  }

  function record(bucket, key, windowMs, ts) {
    const mapKey = `${bucket}:${key || 'unknown'}`;
    let list = buckets.get(mapKey);
    if (!list) {
      list = [];
      buckets.set(mapKey, list);
    }
    prune(list, ts - windowMs);
    list.push(ts);
    if (buckets.size > 5000) {
      for (const [k, arr] of buckets) {
        prune(arr, ts - windowMs);
        if (arr.length === 0) buckets.delete(k);
      }
    }
    return list.length;
  }

  return {
    peek(bucket, key, { limit, windowMs }) {
      return evaluate(bucket, key, { limit, windowMs }, now());
    },

    check(bucket, key, { limit, windowMs }) {
      const ts = now();
      const status = evaluate(bucket, key, { limit, windowMs }, ts);
      if (!status.allowed) return status;
      const used = record(bucket, key, windowMs, ts);
      return {
        allowed: true,
        used,
        limit,
        remaining: Math.max(0, limit - used),
        retryAfterSec: 0
      };
    },

    checkAll(rules) {
      const ts = now();
      const results = [];
      let failed = null;
      for (const rule of rules) {
        const res = {
          scope: rule.scope || rule.bucket,
          ...evaluate(rule.bucket, rule.key, rule, ts)
        };
        results.push(res);
        if (!res.allowed && !failed) failed = res;
      }
      if (failed) {
        return { allowed: false, failed, results };
      }
      const recorded = [];
      for (const rule of rules) {
        const used = record(rule.bucket, rule.key, rule.windowMs, ts);
        recorded.push({
          scope: rule.scope || rule.bucket,
          allowed: true,
          used,
          limit: rule.limit,
          remaining: Math.max(0, rule.limit - used),
          retryAfterSec: 0
        });
      }
      return { allowed: true, failed: null, results: recorded };
    }
  };
}
