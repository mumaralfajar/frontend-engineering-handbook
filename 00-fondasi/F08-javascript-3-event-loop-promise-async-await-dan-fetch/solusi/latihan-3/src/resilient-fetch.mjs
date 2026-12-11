// File: src/resilient-fetch.mjs
export class ApiHttpError extends Error {
  constructor(status, message) {
    super(message || `HTTP ${status}`);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

function sleepAbortable(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('Dibatalkan', 'AbortError'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException('Dibatalkan', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function resilientFetchJson(
  url,
  { fetchImpl = fetch, maxAttempts = 3, baseDelayMs = 5, signal } = {},
) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError('maxAttempts harus bilangan bulat minimal 1.');
  }

  let attempt = 0;
  while (attempt < maxAttempts) {
    attempt += 1;
    if (signal?.aborted) {
      throw signal.reason ?? new DOMException('Dibatalkan', 'AbortError');
    }
    try {
      const res = await fetchImpl(url, { signal });
      const rawText = await res.text();
      let data = null;
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = rawText;
        }
      }
      if (!res.ok) {
        const msg = typeof data === 'object' && data !== null ? data.error : undefined;
        throw new ApiHttpError(res.status, msg);
      }
      return data;
    } catch (err) {
      const transient =
        !(err instanceof ApiHttpError) || err.status === 429 || err.status >= 500;
      const aborted = err?.name === 'AbortError' || signal?.aborted;
      if (aborted || !transient || attempt >= maxAttempts) {
        throw err;
      }
      await sleepAbortable(baseDelayMs * 2 ** (attempt - 1), signal);
    }
  }
}
