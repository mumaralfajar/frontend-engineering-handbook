// File: src/entry.ts
import { activeFormatter } from './dead-module.ts';

const button = document.getElementById('export-btn');
if (button) {
  button.textContent = `Siap (${activeFormatter(15_000)})`;
  button.addEventListener('click', async () => {
    const { buildCsvPreview } = await import('./feature-chunk.ts');
    button.textContent = buildCsvPreview(['A', 'B']);
  });
}
