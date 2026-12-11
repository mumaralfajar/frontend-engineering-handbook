// File: public/app.js
const listEl = document.getElementById('item-list');
const logEl = document.getElementById('delegation-log');
const widthReadout = document.getElementById('width-readout');
const visibleReadout = document.getElementById('visible-readout');
const workerOutput = document.getElementById('worker-output');

document.getElementById('btn-render-batch')?.addEventListener('click', () => {
  const frag = document.createDocumentFragment();
  for (let i = 1; i <= 200; i += 1) {
    const li = document.createElement('li');
    li.dataset.itemId = String(i);
    const label = document.createElement('span');
    label.textContent = `Transaksi #${i}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.action = 'inspect';
    btn.innerHTML = '<span>Periksa</span>';
    li.append(label, btn);
    frag.append(li);
  }
  listEl.replaceChildren(frag);
  logEl.textContent = '200 baris di-render ke DOM dalam satu operasi DocumentFragment.';
});

document.getElementById('btn-clear-list')?.addEventListener('click', () => {
  listEl.replaceChildren();
  logEl.textContent = 'Daftar dikosongkan.';
});

listEl?.addEventListener('click', (event) => {
  const actionBtn = event.target.closest('[data-action]');
  if (!actionBtn || !listEl.contains(actionBtn)) return;
  const row = actionBtn.closest('[data-item-id]');
  logEl.textContent = `Delegasi menangani klik "${actionBtn.dataset.action}" untuk item #${row?.dataset.itemId}.`;
});

const resizeCard = document.getElementById('resizable-card');
if (resizeCard && typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver((entries) => {
    for (const entry of entries) {
      widthReadout.textContent = String(Math.round(entry.contentRect.width));
    }
  });
  ro.observe(resizeCard);
}

const sentinel = document.getElementById('lazy-sentinel');
if (sentinel && typeof IntersectionObserver !== 'undefined') {
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        visibleReadout.textContent = 'sudah terlihat';
        io.unobserve(sentinel);
      }
    }
  });
  io.observe(sentinel);
}

document.getElementById('btn-save-pref')?.addEventListener('click', () => {
  try {
    const payload = JSON.stringify({ v: 1, data: { compactRows: true, savedAt: new Date().toISOString() } });
    localStorage.setItem('f09:ui-pref', payload);
    workerOutput.textContent = `Tersimpan aman ke localStorage: ${localStorage.getItem('f09:ui-pref')}`;
  } catch (err) {
    workerOutput.textContent = `Storage penuh/diblokir: ${err.name}`;
  }
});

let activeWorker = null;

document.getElementById('btn-run-worker')?.addEventListener('click', () => {
  if (activeWorker) {
    activeWorker.terminate();
  }
  const worker = new Worker('/calc-worker.js', { type: 'module' });
  activeWorker = worker;
  workerOutput.textContent = 'Menghitung di Web Worker terpisah...';
  worker.addEventListener('message', (event) => {
    workerOutput.textContent = JSON.stringify(event.data, null, 2);
    worker.terminate();
    if (activeWorker === worker) activeWorker = null;
  });
  worker.addEventListener('error', (err) => {
    workerOutput.textContent = `Worker gagal: ${err.message}`;
    worker.terminate();
    if (activeWorker === worker) activeWorker = null;
  });
});
