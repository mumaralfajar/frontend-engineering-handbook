// File: src/stale-closure-fix.mjs
export function createBatchableCounter(initial = 0) {
  let state = initial;
  const listeners = [];

  function setState(updaterOrValue) {
    state = typeof updaterOrValue === 'function' ? updaterOrValue(state) : updaterOrValue;
    for (const fn of listeners) fn(state);
  }

  function renderBrokenActions() {
    const captured = state;
    return {
      tripleIncrement: () => {
        setState(captured + 1);
        setState(captured + 1);
        setState(captured + 1);
      },
    };
  }

  function renderFixedActions() {
    return {
      tripleIncrement: () => {
        setState((prev) => prev + 1);
        setState((prev) => prev + 1);
        setState((prev) => prev + 1);
      },
    };
  }

  return {
    getState: () => state,
    subscribe: (fn) => {
      listeners.push(fn);
      return () => {
        const idx = listeners.indexOf(fn);
        if (idx !== -1) listeners.splice(idx, 1);
      };
    },
    renderBrokenActions,
    renderFixedActions,
  };
}
