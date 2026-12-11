// File: src/combinators.mjs
export async function aggregateWidgets(tasks) {
  const keys = Object.keys(tasks);
  const outcomes = await Promise.allSettled(keys.map((k) => tasks[k]()));
  const data = {};
  const errors = {};

  keys.forEach((key, idx) => {
    const res = outcomes[idx];
    if (res.status === 'fulfilled') data[key] = res.value;
    else errors[key] = res.reason instanceof Error ? res.reason.message : String(res.reason);
  });

  return { data, errors };
}

export function pickFastestSuccess(promises) {
  return Promise.any(promises);
}
