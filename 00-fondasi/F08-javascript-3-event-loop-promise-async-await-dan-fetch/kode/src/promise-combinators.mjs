// File: src/promise-combinators.mjs
export async function loadDashboardWidgets(loaders) {
  const entries = Object.entries(loaders);
  const settled = await Promise.allSettled(entries.map(([, fn]) => fn()));

  const succeeded = {};
  const failed = {};

  entries.forEach(([name], idx) => {
    const outcome = settled[idx];
    if (outcome.status === 'fulfilled') {
      succeeded[name] = outcome.value;
    } else {
      failed[name] = outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
    }
  });

  return { succeeded, failed };
}

export async function fetchFirstAvailableMirror(candidates, fetcher) {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new RangeError('Minimal satu kandidat mirror diperlukan.');
  }
  return Promise.any(candidates.map((target) => fetcher(target)));
}

export function raceWithCleanTimeout(promise, timeoutMs) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('timeoutMs harus angka positif.');
  }
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new DOMException(`Operasi melewati batas waktu ${timeoutMs} ms`, 'TimeoutError'));
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}
