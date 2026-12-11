// File: src/event-loop-order.mjs
export function traceExecutionOrder() {
  return new Promise((resolve) => {
    const timeline = [];
    timeline.push('1:sync-start');

    setTimeout(() => {
      timeline.push('6:macrotask-setTimeout-0');
      resolve(timeline);
    }, 0);

    queueMicrotask(() => {
      timeline.push('3:queueMicrotask');
    });

    Promise.resolve().then(() => {
      timeline.push('4:promise-then-1');
      Promise.resolve().then(() => {
        timeline.push('5:promise-then-nested');
      });
    });

    timeline.push('2:sync-end');
  });
}

export function yieldToMacrotask() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
