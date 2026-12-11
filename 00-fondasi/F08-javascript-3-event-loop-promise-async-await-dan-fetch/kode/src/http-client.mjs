// File: src/http-client.mjs
export class HttpError extends Error {
  constructor(status, url, payload = null) {
    super(`HTTP ${status} saat mengakses ${url}`);
    this.name = 'HttpError';
    this.status = status;
    this.url = url;
    this.payload = payload;
  }
}

export async function fetchJson(
  url,
  { method = 'GET', headers = {}, body, timeoutMs = 5000, signal, fetchImpl = fetch } = {},
) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('timeoutMs harus angka positif.');
  }

  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  const res = await fetchImpl(url, {
    method,
    headers: { Accept: 'application/json', ...headers },
    body,
    signal: combinedSignal,
  });

  const text = await res.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    throw new HttpError(res.status, url, parsed);
  }

  return parsed;
}

function defaultRetryPredicate(err) {
  if (err?.name === 'AbortError') return false;
  if (err instanceof HttpError) {
    return err.status === 429 || err.status >= 500;
  }
  return true;
}

function sleepWithAbort(ms, signal) {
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

export async function fetchWithRetry(
  url,
  {
    maxAttempts = 3,
    baseDelayMs = 20,
    shouldRetry = defaultRetryPredicate,
    sleepFn = (ms, signal) => sleepWithAbort(ms, signal),
    ...fetchOptions
  } = {},
) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError('maxAttempts harus bilangan bulat minimal 1.');
  }

  let attempt = 0;
  while (attempt < maxAttempts) {
    attempt += 1;
    try {
      return await fetchJson(url, fetchOptions);
    } catch (err) {
      if (fetchOptions.signal?.aborted || attempt >= maxAttempts || !shouldRetry(err)) {
        throw err;
      }
      const backoff = baseDelayMs * 2 ** (attempt - 1);
      await sleepFn(backoff, fetchOptions.signal);
    }
  }
}

export function createLatestSearchController(requestFn = fetchJson) {
  let currentController = null;

  return {
    async search(url, options = {}) {
      if (currentController) {
        currentController.abort(new DOMException('Dibatalkan oleh pencarian terbaru', 'AbortError'));
      }
      const controller = new AbortController();
      currentController = controller;

      try {
        const data = await requestFn(url, { ...options, signal: controller.signal });
        return { aborted: false, data };
      } catch (err) {
        if (err?.name === 'AbortError' && controller.signal.aborted) {
          return { aborted: true, data: null };
        }
        throw err;
      } finally {
        if (currentController === controller) {
          currentController = null;
        }
      }
    },
    cancelPending() {
      if (currentController) {
        currentController.abort(new DOMException('Pencarian dibatalkan manual', 'AbortError'));
        currentController = null;
      }
    },
  };
}
