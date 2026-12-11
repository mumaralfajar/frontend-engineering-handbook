// File: src/main.ts
import './styles.css';
import { readPublicConfig } from './env-config.ts';
import { type CartLineItem, calculateSubtotalIdr, formatIdr } from './math-utils.ts';

const sampleCart: readonly CartLineItem[] = [
  { name: 'Kopi Gayo', unitPriceIdr: 85_000, qty: 2 },
  { name: 'Matcha Latte', unitPriceIdr: 45_000, qty: 1 },
];

const config = readPublicConfig(import.meta.env);
const metaEl = document.getElementById('app-meta');
const subtotalEl = document.getElementById('subtotal-output');
const reportBtn = document.getElementById('btn-load-report');
const reportOutputEl = document.getElementById('report-output');

if (metaEl) {
  metaEl.textContent = `${config.appName} (${config.apiBaseUrl})`;
}
if (subtotalEl) {
  subtotalEl.textContent = `Subtotal: ${formatIdr(calculateSubtotalIdr(sampleCart))}`;
}

reportBtn?.addEventListener('click', async () => {
  const { generateQuarterlySummary } = await import('./heavy-report.ts');
  if (reportOutputEl) {
    reportOutputEl.textContent = generateQuarterlySummary(sampleCart);
  }
});
