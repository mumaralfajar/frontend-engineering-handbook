// File: src/report-worker.mjs
import { parentPort } from 'node:worker_threads';

if (parentPort) {
  parentPort.on('message', (payload) => {
    const numbers = payload?.values;
    if (!Array.isArray(numbers)) {
      parentPort.postMessage({ error: 'values harus berupa array angka.' });
      return;
    }

    let sum = 0;
    let max = numbers.length > 0 ? -Infinity : null;
    for (const n of numbers) {
      sum += n;
      if (n > max) max = n;
    }

    if (payload?.simulateHangMs > 0) {
      setTimeout(() => parentPort.postMessage({ count: numbers.length, sum, max }), payload.simulateHangMs);
      return;
    }

    parentPort.postMessage({ count: numbers.length, sum, max });
  });
}
