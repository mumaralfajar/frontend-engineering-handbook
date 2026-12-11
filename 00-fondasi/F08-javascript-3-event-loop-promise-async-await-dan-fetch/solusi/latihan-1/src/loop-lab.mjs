// File: src/loop-lab.mjs
export function runEventLoopLab() {
  return new Promise((resolve) => {
    const log = [];
    log.push('sync:A');

    setTimeout(() => {
      log.push('macro:setTimeout-1');
      resolve(log);
    }, 0);

    Promise.resolve().then(() => {
      log.push('micro:promise-1');
      queueMicrotask(() => {
        log.push('micro:nested-from-promise');
      });
    });

    queueMicrotask(() => {
      log.push('micro:queueMicrotask-2');
    });

    log.push('sync:B');
  });
}
