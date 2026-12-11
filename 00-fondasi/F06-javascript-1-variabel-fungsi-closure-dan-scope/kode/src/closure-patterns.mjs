// File: src/closure-patterns.mjs
export function createRateLimiter({ maxCalls, windowMs, nowFn = Date.now }) {
  if (!Number.isInteger(maxCalls) || maxCalls <= 0) {
    throw new RangeError('maxCalls harus bilangan bulat positif.');
  }
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new RangeError('windowMs harus angka positif.');
  }

  const timestamps = [];

  return function allowCall() {
    const now = nowFn();
    while (timestamps.length > 0 && now - timestamps[0] >= windowMs) {
      timestamps.shift();
    }
    if (timestamps.length >= maxCalls) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: windowMs - (now - timestamps[0]),
      };
    }
    timestamps.push(now);
    return {
      allowed: true,
      remaining: maxCalls - timestamps.length,
      retryAfterMs: 0,
    };
  };
}

export function createMemoizer(
  fn,
  { maxEntries = 50, keyFn = (...args) => JSON.stringify(args) } = {},
) {
  if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
    throw new RangeError('maxEntries harus bilangan bulat positif.');
  }
  const cache = new Map();
  let hits = 0;
  let misses = 0;

  function memoized(...args) {
    const key = keyFn(...args);
    if (cache.has(key)) {
      hits += 1;
      const cached = cache.get(key);
      // Segarkan posisi entri ke urutan terbaru agar eviksi bekerja secara LRU nyata.
      cache.delete(key);
      cache.set(key, cached);
      return cached;
    }
    misses += 1;
    const value = fn(...args);
    if (cache.size >= maxEntries) {
      const lruKey = cache.keys().next().value;
      cache.delete(lruKey);
    }
    cache.set(key, value);
    return value;
  }

  memoized.stats = () => ({ hits, misses, size: cache.size });
  return memoized;
}

export function createOnce(fn) {
  let executed = false;
  let cachedResult;

  return function runOnce(...args) {
    if (!executed) {
      cachedResult = fn(...args);
      executed = true;
    }
    return cachedResult;
  };
}
