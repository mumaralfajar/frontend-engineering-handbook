// File: public/calc-worker.js
self.addEventListener('message', (event) => {
  const count = Number(event.data?.count ?? 200000);
  let totalIdr = 0;
  let highValueCount = 0;

  for (let i = 1; i <= count; i += 1) {
    const amount = (i % 250) * 5000 + 10000;
    totalIdr += amount;
    if (amount >= 1000000) highValueCount += 1;
  }

  self.postMessage({ count, totalIdr, highValueCount });
});
