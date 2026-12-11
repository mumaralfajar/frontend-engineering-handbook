// File: src/worker-runner.mjs
import { Worker } from 'node:worker_threads';

export function runSummaryInWorker(
  transactions,
  { timeoutMs = 3000, simulateDelayMs = 0 } = {},
) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return Promise.reject(new RangeError('timeoutMs harus angka positif.'));
  }

  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./cpu-worker.mjs', import.meta.url));
    let settled = false;

    const cleanup = async () => {
      clearTimeout(timer);
      await worker.terminate();
    };

    const timer = setTimeout(async () => {
      if (settled) return;
      settled = true;
      await cleanup();
      reject(new DOMException(`Worker melewati batas ${timeoutMs} ms`, 'TimeoutError'));
    }, timeoutMs);

    worker.once('message', async (result) => {
      if (settled) return;
      settled = true;
      await cleanup();
      if (result?.error) {
        reject(new Error(result.error));
      } else {
        resolve(result);
      }
    });

    worker.once('error', async (err) => {
      if (settled) return;
      settled = true;
      await cleanup();
      reject(err);
    });

    worker.once('exit', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`Worker berhenti tak terduga dengan kode keluar ${code}.`));
    });

    worker.postMessage({ transactions, simulateDelayMs });
  });
}
