// File: src/demo.ts
import { performance } from 'node:perf_hooks';
import { auditInitialJsBudget, evaluateCoreWebVitals } from './cwv-budget.ts';
import { recommendRenderingStrategy } from './rendering-advisor.ts';
import { createRenderingDemoServer } from './ssr-stream-demo.ts';

async function measureEndpoint(url: string): Promise<{
  readonly firstByteMs: number;
  readonly totalMs: number;
  readonly chunkCount: number;
  readonly totalBytes: number;
}> {
  const start = performance.now();
  const res = await fetch(url);
  const reader = res.body?.getReader();
  if (reader === undefined) {
    throw new Error('Body stream respons tidak tersedia.');
  }

  let firstByteMs = 0;
  let chunkCount = 0;
  let totalBytes = 0;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (chunkCount === 0) {
      firstByteMs = Math.round(performance.now() - start);
    }
    chunkCount += 1;
    totalBytes += value.byteLength;
  }

  return {
    firstByteMs,
    totalMs: Math.round(performance.now() - start),
    chunkCount,
    totalBytes,
  };
}

console.log(
  'Rekomendasi Portal Internal:',
  recommendRenderingStrategy({
    routeName: '/dasbor-kasir',
    needsSeo: false,
    personalizedPerUser: true,
    mutationRate: 'realtime',
    hasSlowDataSection: false,
  }),
);
console.log(
  'Rekomendasi Halaman Produk:',
  recommendRenderingStrategy({
    routeName: '/produk/sepatu-lari',
    needsSeo: true,
    personalizedPerUser: true,
    mutationRate: 'realtime',
    hasSlowDataSection: true,
  }),
);

console.log(
  'Evaluasi CWV:',
  evaluateCoreWebVitals({ lcpMs: 1850, inpMs: 120, cls: 0.04, ttfbMs: 420 }),
);
console.log(
  'Audit Budget JS:',
  auditInitialJsBudget([
    { name: 'framework-core', gzipKb: 52 },
    { name: 'app-shell', gzipKb: 48 },
    { name: 'design-system', gzipKb: 34 },
  ]),
);

const server = createRenderingDemoServer({ shellDelayMs: 10, blockingDataDelayMs: 60 });
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

try {
  const addr = server.address();
  if (typeof addr !== 'object' || addr === null) {
    throw new Error('Alamat server tidak tersedia.');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  console.log('CSR metric:', await measureEndpoint(`${baseUrl}/csr`));
  console.log('Blocking SSR metric:', await measureEndpoint(`${baseUrl}/ssr`));
  console.log('Streaming SSR metric:', await measureEndpoint(`${baseUrl}/stream`));
} finally {
  server.closeAllConnections?.();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}
