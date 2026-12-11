// File: src/latest-only.mjs
export function createLatestRequestRunner(executorFn) {
  let controller = null;

  return async function run(query) {
    if (controller) {
      controller.abort(new DOMException('Digantikan query lebih baru', 'AbortError'));
    }
    const nextController = new AbortController();
    controller = nextController;

    try {
      const value = await executorFn(query, nextController.signal);
      return { canceled: false, value };
    } catch (err) {
      if (err?.name === 'AbortError' && nextController.signal.aborted) {
        return { canceled: true, value: null };
      }
      throw err;
    } finally {
      if (controller === nextController) {
        controller = null;
      }
    }
  };
}
