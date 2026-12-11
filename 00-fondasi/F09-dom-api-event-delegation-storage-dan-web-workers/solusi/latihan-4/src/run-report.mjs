// File: src/run-report.mjs
import { Worker } from 'node:worker_threads';

export function computeReportInWorker(values, { timeoutMs = 1500, simulateHangMs = 0 } = {}) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./report-worker.mjs', import.meta.url));
    let done = false;

    const finish = async (cb) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      await worker.terminate();
      cb();
    };

    const timer = setTimeout(() => {
      finish(() => reject(new DOMException(`Timeout worker ${timeoutMs} ms`, 'TimeoutError')));
    }, timeoutMs);

    worker.once('message', (msg) => {
      finish(() => {
        if (msg?.error) reject(new Error(msg.error));
        else resolve(msg);
      });
    });

    worker.once('error', (err) => finish(() => reject(err)));
    worker.once('exit', (code) => {
      finish(() => reject(new Error(`Worker berhenti tak terduga dengan kode ${code}.`)));
    });
    worker.postMessage({ values, simulateHangMs });
  });
}
