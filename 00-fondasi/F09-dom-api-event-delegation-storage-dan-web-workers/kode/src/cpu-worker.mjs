// File: src/cpu-worker.mjs
import { parentPort } from 'node:worker_threads';

if (parentPort) {
  parentPort.on('message', (msg) => {
    const items = msg?.transactions;
    if (!Array.isArray(items)) {
      parentPort.postMessage({ error: 'Payload transactions wajib berupa array.' });
      return;
    }

    let totalIdr = 0;
    let highValueCount = 0;
    const byCategory = Object.create(null);

    for (const tx of items) {
      const amount = Number(tx?.amountIdr ?? 0);
      totalIdr += amount;
      if (amount >= 1000000) highValueCount += 1;
      const cat = String(tx?.category ?? 'umum');
      byCategory[cat] = (byCategory[cat] ?? 0) + amount;
    }

    const result = {
      count: items.length,
      totalIdr,
      highValueCount,
      byCategory,
    };

    if (Number.isFinite(msg?.simulateDelayMs) && msg.simulateDelayMs > 0) {
      setTimeout(() => parentPort.postMessage(result), msg.simulateDelayMs);
      return;
    }

    parentPort.postMessage(result);
  });
}
