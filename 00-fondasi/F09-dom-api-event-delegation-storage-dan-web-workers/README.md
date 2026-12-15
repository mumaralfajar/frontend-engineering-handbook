# F09 · DOM API, Event Delegation, Storage & Web Workers

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F08 · JavaScript 3: Event Loop, Promise, async/await & fetch](../F08-javascript-3-event-loop-promise-async-await-dan-fetch/README.md)

Di atas lapisan HTML, CSS, serta JavaScript asinkron, browser modern menyediakan seperangkat API platform yang sering kali menjadi mesin sesungguhnya di balik library frontend: manipulasi pohon DOM menggunakan [`DocumentFragment`](../../05-lampiran/glosarium.md#document-fragment), [event delegation](../../05-lampiran/glosarium.md#event-delegation) yang memanfaatkan [event bubbling](../../05-lampiran/glosarium.md#event-bubbling), trio Observer modern ([`IntersectionObserver`](../../05-lampiran/glosarium.md#intersection-observer), [`ResizeObserver`](../../05-lampiran/glosarium.md#resize-observer), [`MutationObserver`](../../05-lampiran/glosarium.md#mutation-observer)), penyimpanan lokal [Web Storage](../../05-lampiran/glosarium.md#web-storage) dan [IndexedDB](../../05-lampiran/glosarium.md#indexeddb), serta pemindahan beban CPU ke thread terpisah melalui [Web Worker](../../05-lampiran/glosarium.md#web-worker). Walaupun React, Next.js, dan Angular menyederhanakan penulisan template UI, memahami cara kerja fondasi ini mencegah bug performa dan celah keamanan nyata di production.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Memilih selector DOM dengan tepat (`querySelector`/`closest`/`dataset`), menyisipkan ratusan node sekaligus dalam satu [`DocumentFragment`](../../05-lampiran/glosarium.md#document-fragment), serta mencegah layout thrashing berulang pada loop baca-tulis DOM.
2. Menerapkan pola [event delegation](../../05-lampiran/glosarium.md#event-delegation) melewati fase Capture → Target → [Bubble](../../05-lampiran/glosarium.md#event-bubbling) dengan `.closest()` untuk menangkap elemen dinamis beserta kontrol `stopPropagation()`.
3. Memilih Observer browser ([`IntersectionObserver`](../../05-lampiran/glosarium.md#intersection-observer), [`ResizeObserver`](../../05-lampiran/glosarium.md#resize-observer), [`MutationObserver`](../../05-lampiran/glosarium.md#mutation-observer)) yang tepat guna tanpa memicu loop polling maupun membebani scroll listener.
4. Membandingkan `localStorage`, `sessionStorage`, dan [IndexedDB](../../05-lampiran/glosarium.md#indexeddb) dengan pembungkus schema berversi tahan JSON rusak maupun `QuotaExceededError`, serta melepaskan komputasi berat dari main thread ke [Web Worker](../../05-lampiran/glosarium.md#web-worker) terpisah.

## Konsep

### Masalah yang diselesaikan

Tanpa penguasaan API platform browser di bawah framework, aplikasi bisnis kerap mengalami empat penurunan kualitas pengalaman pengguna berikut:

- **Tab terasa patah-patah saat menyisipkan atau mengukur daftar panjang (layout thrashing):** Di dalam loop `for` 500 kali, developer mengubah gaya elemen (`el.style.width = ...`) lalu segera membaca lebar terbaru elemen sebelah (`box.offsetWidth`) di tiap iterasi. Tindakan baca-tulis berselang-seling memaksa browser melakukan kalkulasi layout sinkron ratusan kali dalam satu frame, merusak skor responsivitas [Interaction to Next Paint (INP)](../../05-lampiran/glosarium.md#inp).
- **Memasang ribuan listener klik atau tombol ikon anak gagal merespons:** Ketika tabel transaksi punya 200 baris berisi tombol "Hapus" dengan ikon `<svg>` dan `<span>` di dalamnya, memasang listener satu per satu menguras memori sementara memeriksa `event.target.tagName === 'BUTTON'` gagal bila klik mengenai `<span>` anak.
- **Layar putih (white-screen crash) akibat `localStorage` rusak atau penuh:** Saat skema draft form berubah bentuk di rilis baru atau kuota penyimpanan ~5 MB di browser penuh (`QuotaExceededError`), panggilan `JSON.parse(localStorage.getItem(...))` atau `localStorage.setItem(...)` tanpa `try/catch` langsung merobohkan eksekusi aplikasi — dan lebih berbahaya lagi, menyimpan JWT sesi di sana membuka pencurian sesi via XSS.
- **Animasi dan ketikan membeku selama 3 detik saat ekspor atau statistik data besar:** Menghitung agregasi 200.000 transaksi langsung di main thread menahan Event Loop dan Render Frame hingga browser memunculkan peringatan "Page Unresponsive".

Setiap masalah di atas memiliki jawaban standar langsung di platform Web modern.

### DOM selection, `DocumentFragment`, dan pencegahan layout thrashing

Saat memanipulasi DOM secara langsung (misalnya lewat `useRef` di React, directive/ViewChild di Angular, atau integrasi widget peta/grafik pihak ketiga), perhatikan dua pola efisiensi:

1. **Kumpulkan penyisipan dalam `DocumentFragment` atau `.replaceChildren(fragment)`:** Menyisipkan `<li>` langsung ke `<ul>` di setiap iterasi dapat mendorong mutasi pohon DOM berkali-kali. Menyusun seluruh node baru terlebih dulu ke dalam [`DocumentFragment`](../../05-lampiran/glosarium.md#document-fragment) (wadah virtual ringan di memori yang belum menempel ke dokumen utama) lalu menempelkannya satu kali lewat `listEl.replaceChildren(frag)` memicu perubahan pohon DOM hanya sekali.
2. **Pisahkan fase Baca dari fase Tulis untuk mencegah layout thrashing:** Setiap kali Anda memodifikasi geometri DOM lalu langsung membaca properti pengukur seperti `offsetWidth`, `offsetHeight`, `scrollHeight`, atau `getBoundingClientRect()`, browser terpaksa menghentikan eksekusi dan langsung mengalkulasi ulang [Layout (Reflow)](../../05-lampiran/glosarium.md#layout-reflow) secara sinkron (forced synchronous layout). Jika pola Tulis → Baca → Tulis → Baca itu terjadi di dalam loop, lahirlah **layout thrashing**. Obatnya sederhana: kumpulkan dan jalankan seluruh operasi **baca** lebih dulu, simpan hasilnya ke variabel lokal, baru terapkan seluruh operasi **tulis** secara berkelompok (atau jadwalkan penulisan via `requestAnimationFrame`).

Fungsi pemeriksa pada `kode/src/dom-patterns.mjs` melacak titik terjadinya baca setelah tulis tersebut secara otomatis:

```javascript
// File: src/dom-patterns.mjs
export function detectLayoutThrashing(operations) {
  let hasUnflushedWrite = false;
  const thrashingPoints = [];

  operations.forEach((op, index) => {
    if (op.type === 'write') {
      hasUnflushedWrite = true;
    } else if (op.type === 'read' && hasUnflushedWrite) {
      thrashingPoints.push({ index, prop: op.prop });
      hasUnflushedWrite = false;
    }
  });

  return {
    hasThrashing: thrashingPoints.length > 0,
    thrashingCount: thrashingPoints.length,
    thrashingPoints,
  };
}
```

### Event bubbling, capturing, dan event delegation untuk daftar dinamis

Ketika pengguna mengklik sebuah ikon `<span>` di dalam `<button data-action="inspect">` pada daftar transaksi, event klik tidak serta-merta hanya terjadi di `<span>`. Browser menjalankan alur propagasi tiga fase melintasi pohon DOM:

```mermaid
flowchart TB
    DOC["document / ul#item-list (Fase 1: Capture turun)"] --> BTN["button data-action=inspect (Menuju target)"]
    BTN --> SPAN["span ikon di dalam tombol (Fase 2: Target)"]
    SPAN -->|Event bubbling naik| LIST["ul#item-list mendeteksi event.target.closest('[data-action]') (Fase 3: Bubble)"]
```

1. **Capture Phase:** Event turun dari `window` → `document` → leluhur menuju elemen target (dengarkan hanya bila memasang opsi `{ capture: true }`).
2. **Target Phase:** Event mencapai elemen paling spesifik yang benar-benar menerima klik (`span` di dalam `<button>`).
3. **[Bubble Phase](../../05-lampiran/glosarium.md#event-bubbling):** Event memantul kembali naik dari elemen target melalui orang tua sampai ke `document`. Pemanggilan `event.stopPropagation()` menghentikan perjalanan ke node berikutnya pada fase yang tersisa (atau sejak capture bila dihentikan di fase 1), sedangkan `event.preventDefault()` sekadar membatalkan perilaku bawaan tag HTML (seperti perpindahan link atau reload submit form) tanpa menghentikan perambatan bubble.

Memanfaatkan fase bubble inilah yang melahirkan **[event delegation](../../05-lampiran/glosarium.md#event-delegation)**: pasang **satu** listener `click` di kontainer induk (`#item-list`), lalu panggil **`event.target.closest('[data-action]')`**. Metode `.closest()` berjalan naik mencari elemen tombol bersangkutan meskipun yang tersentuh kursor adalah `<svg>` atau `<span>` di dalamnya, dan tetap bekerja otomatis untuk baris HTML yang baru ditambahkan di masa depan tanpa perlu mendaftarkan listener tambahan. Jangan lupa memeriksa `listEl.contains(actionBtn)` supaya match tidak melompat keluar ke elemen induk lain di luar daftar.

Simulator propagasi lengkap pada `kode/src/dom-patterns.mjs` memodelkan ketiga fase dan pencarian atribut delegasi tersebut:

```javascript
// File: src/dom-patterns.mjs
export function dispatchDelegatedEvent({
  pathFromRoot,
  captureListeners = {},
  bubbleListeners = {},
  stopPropagationOn = null,
  actionAttr = 'action',
}) {
  if (!Array.isArray(pathFromRoot) || pathFromRoot.length === 0) {
    throw new RangeError('pathFromRoot wajib berisi minimal elemen target.');
  }

  const trace = [];
  let propagationStopped = false;

  // Fase 1: Capture (root -> ... -> parent)
  for (let i = 0; i < pathFromRoot.length - 1; i += 1) {
    const node = pathFromRoot[i];
    if (captureListeners[node.id]) {
      trace.push(`capture:${node.id}`);
      if (stopPropagationOn === `capture:${node.id}`) {
        propagationStopped = true;
        break;
      }
    }
  }

  // Fase 2: Target
  const target = pathFromRoot[pathFromRoot.length - 1];
  let matchedDelegatedNode = null;
  if (!propagationStopped) {
    if (captureListeners[target.id]) trace.push(`target-capture:${target.id}`);
    if (bubbleListeners[target.id]) trace.push(`target-bubble:${target.id}`);
    if (target.dataset && target.dataset[actionAttr]) {
      matchedDelegatedNode = { id: target.id, action: target.dataset[actionAttr] };
    }
    if (stopPropagationOn === `target:${target.id}`) {
      propagationStopped = true;
    }
  }

  // Fase 3: Bubble (parent -> ... -> root) + nearest action attribute lookup (closest)
  for (let i = pathFromRoot.length - 2; i >= 0 && !propagationStopped; i -= 1) {
    const node = pathFromRoot[i];
    if (!matchedDelegatedNode && node.dataset && node.dataset[actionAttr]) {
      matchedDelegatedNode = { id: node.id, action: node.dataset[actionAttr] };
    }
    if (bubbleListeners[node.id]) {
      trace.push(`bubble:${node.id}`);
      if (stopPropagationOn === `bubble:${node.id}`) {
        propagationStopped = true;
        break;
      }
    }
  }

  return { trace, matchedDelegatedNode, propagationStopped };
}
```

### Trio Observer modern: IntersectionObserver, ResizeObserver, & MutationObserver

Di era modern, Anda tidak lagi menulis event listener `scroll` atau `window.resize` yang menembak puluhan kali per detik dan memanggil `getBoundingClientRect()` di main thread. Browser memproses pemantauan asinkron di luar jalur kritik melalui tiga API khusus:

- **[`IntersectionObserver`](../../05-lampiran/glosarium.md#intersection-observer):** Memberi tahu secara efisien kapan elemen masuk atau keluar viewport atau kontainer scroll. Ideal untuk lazy loading gambar, infinite scroll sentinel, memicu animasi muncul satu kali, serta mencatat impresi kartu iklan — jangan lupa memanggil `observer.unobserve(el)` atau `.disconnect()` bila hanya perlu satu kali deteksi atau komponen di-unmount.
- **[`ResizeObserver`](../../05-lampiran/glosarium.md#resize-observer):** Mengawasi perubahan dimensi kotak **elemen spesifik**, bukan jendela browser keseluruhan. Sangat berguna saat library grafik Canvas atau SVG (seperti chart mutasi rekening) perlu menggambar ulang ukuran sumbu ketika sidebar dilipat pengguna. Pastikan tidak langsung mengubah ukuran elemen yang sedang diamati secara sinkron di dalam callback agar tidak memicu error loop `ResizeObserver loop completed with undelivered notifications`.
- **[`MutationObserver`](../../05-lampiran/glosarium.md#mutation-observer):** Memantau perubahan struktur DOM (penambahan anak, perubahan atribut `data-*`, modifikasi teks) yang dilakukan oleh script pihak ketiga yang tidak Anda kontrol — selalu batasi cakupan observasi sespesifik mungkin (`{ childList: true, attributes: true }`) ketimbang memantau seluruh `document.body` ber-`subtree: true` agar overhead kecil.

### Web Storage, IndexedDB, & Web Workers

Menyimpan data sementara di klien mengharuskan kita memilih media penyimpanan berdasarkan kapasitas, sifat sinkron/asinkron, masa hidup, dan keamanannya:

| Media penyimpanan | Kapasitas tipikal | Eksekusi API | Masa hidup | Kapan dipakai? & Larangan keras |
|---|---|---|---|---|
| **`localStorage`** | ±5–10 MB per origin | Sinkron (memblokir thread jika besar) | Persisten lintas reload & tab baru | Preferensi ringan UI (tema, filter urut, draft kecil). **Dilarang untuk token sesi/JWT.** |
| **`sessionStorage`** | ±5–10 MB per origin | Sinkron | Hanya sepanjang tab aktif (`window`) | State langkah form checkout sementara per tab terisolasi. **Dilarang untuk rahasia.** |
| **[`IndexedDB`](../../05-lampiran/glosarium.md#indexeddb)** | Ratusan MB+ (tergantung kuota disk) | Asinkron penuh (berindeks NoSQL) | Persisten lintas sesi & bekerja di Web Worker | Cache data katalog besar, riwayat transaksi offline, antrean mutasi aplikasi kasir. |

Di lingkungan Web Storage, bungkus selalu pembacaan dan penulisan ke dalam fungsi pembungkus tahan kesalahan seperti `createSafeStorageStore` pada `kode/src/dom-patterns.mjs`: tambahkan namespace prefix agar proyek di origin lokal sama tidak bentrok, sertakan nomor `schemaVersion` untuk menggugurkan struktur lama otomatis, tangani `SyntaxError` JSON rusak serta `QuotaExceededError` secara ramah, dan tolak penyimpanan kunci bertanda sensitif (`token`, `jwt`, `password`) karena seluruh [Web Storage](../../05-lampiran/glosarium.md#web-storage) tetap terbuka bagi script [XSS](../../05-lampiran/glosarium.md#xss) (selalu tempatkan sesi autentikasi pada [HttpOnly cookie](../../05-lampiran/glosarium.md#httponly-cookie) dari backend/BFF!).

Sedangkan untuk pemrosesan data berat di browser (parsing CSV 50.000 baris, kalkulasi agregasi statistik dashboard, enkripsi atau kompresi file di klien), offload komputasi tersebut ke **[Web Worker](../../05-lampiran/glosarium.md#web-worker)** terpisah (`new Worker('/calc-worker.js', { type: 'module' })`). Web Worker berjalan pada thread sistem operasi paralel terpisah dari UI main thread — ia tidak memiliki akses ke `document`/`window`, melainkan berkomunikasi melalui salinan terstruktur pesan asinkron `postMessage()` / `onmessage`, menjaga animasi CSS, scroll, dan input ketikan tetap mulus 60fps. Di sisi Node.js, pola ekivalennya menggunakan modul resmi `node:worker_threads`.

Implementasi `runSummaryInWorker` di `kode/src/worker-runner.mjs` memperlihatkan orkestrasi worker thread lengkap dengan timeout dan penghentian bersih `worker.terminate()`:

```javascript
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
```

## Praktik

Pada direktori `kode/` modul F09 terdapat dua lapisan praktik sekaligus: halaman laboratorium browser interaktif di `public/` yang melayani API Web nyata (`DocumentFragment`, event delegation, `ResizeObserver`, `IntersectionObserver`, `localStorage`, dan browser `Web Worker`) melalui `src/server.mjs`, serta utilitas teruji Node.js `node:worker_threads` di `src/` beserta suite `test/dom-storage-worker.test.mjs`.

### Langkah 1 · Amati `DocumentFragment`, delegasi `closest`, dan Web Worker di `public/app.js`

Perhatikan bagian awal `kode/public/app.js` yang merangkai 200 elemen daftar dalam satu penyisipan DOM sekaligus mendaftarkan hanya **satu** event listener delegasi di `#item-list` untuk menangani seluruh tombol melalui `.closest('[data-action]')`:

```javascript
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
```

### Langkah 2 · Jalankan server lab di browser

```powershell
Set-Location .\00-fondasi\F09-dom-api-event-delegation-storage-dan-web-workers\kode
pnpm start
```

Buka `http://127.0.0.1:3109` di browser dan uji keempat interaksi ini secara berurutan:

1. Klik **Render 200 Item (1 Fragment)** lalu klik tombol **Periksa** di beberapa baris → teks status menampilkan nomor `#` baris walau yang Anda klik adalah elemen `<span>` di dalam tombol, karena `.closest('[data-action]')` bekerja lewat bubbling.
2. Persempit jendela browser untuk melihat pembacaan lebar kartu dari `ResizeObserver`, lalu gulir kotak di bawahnya hingga elemen target muncul agar `IntersectionObserver` berubah status menjadi `sudah terlihat`.
3. Klik **Simpan Preferensi UI (`localStorage`)** dan amati di DevTools tab **Application → Local Storage** format JSON berversi `{ v: 1, data: ... }` tersimpan aman.
4. Klik **Hitung 200.000 Transaksi di Web Worker** → kalkulasi berjalan di thread terpisah melalui `/calc-worker.js` tanpa memblokir gulir atau interaksi UI utama.

Hentikan server dengan menekan `Ctrl+C`.

### Langkah 3 · Jalankan automated test (termasuk `worker_threads`) dan pemeriksaan modul F09

```powershell
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh `10` test pada `kode/` (termasuk eksekusi multi-thread nyata di `node:worker_threads`) dan seluruh suite pada `solusi/latihan-1..4` lulus sempurna dengan keluaran akhir:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F09).
```

## Konvensi & best practice production

- **Kelompokkan baca DOM sebelum tulis DOM, dan gunakan `requestAnimationFrame` untuk pembaruan visual manual:** Library grafik dan animasi kustom wajib memisahkan fase pengukuran (`offsetHeight`/`getBoundingClientRect`) dari fase penulisan gaya.
- **Jangan pernah memakai `innerHTML` untuk menyusun string dari input pengguna:** Pada DOM manipulation langsung, selalu gunakan `textContent` atau `document.createElement()` seperti di `public/app.js` agar terbebas total dari injeksi HTML dan XSS.
- **Selalu panggil `.disconnect()` pada `ResizeObserver`/`IntersectionObserver`/`MutationObserver` dan `.terminate()` pada `Worker` saat komponen di-unmount:** Observer dan thread worker yang lupa dimatikan menyebabkan kebocoran memori terus meningkat saat pengguna berpindah-pindah halaman SPA.
- **Sertakan `schemaVersion` & `try/catch` pada setiap pembungkus Web Storage, dan pindahkan data besar/kompleks ke `IndexedDB`:** Jangan biarkan satu nilai korup di browser pengguna melumpuhkan keseluruhan aplikasi.

> [!IMPORTANT]
> **Di production:** meletakkan token akses autentikasi atau refresh token di `localStorage` masih menjadi salah satu temuan audit keamanan OWASP yang paling sering muncul di aplikasi frontend. Meskipun pembungkus `localStorage` nyaman dipakai untuk state ringan seperti preferensi tampilan atau keranjang anonim sebelum login, **selalu tolak penyimpanan kredensial di Web Storage** — gunakan `HttpOnly` + `Secure` + `SameSite` cookie yang dikelola BFF/backend seperti dipelajari di F01, lalu simpan data operasional besar di `IndexedDB` yang tetap aman dari serangan kuota sinkron 5 MB.

## Kesalahan umum (anti-pattern)

### 1. Memicu layout thrashing dengan baca-tulis berselang-seling & membiarkan `localStorage` tanpa pelindung error

Memperbarui lebar sekumpulan kartu sambil membaca ukuran kartu sebelumnya dalam loop yang sama menghancurkan performa frame:

```javascript
// File: src/dom-patterns.mjs (salah)
// Pseudo-code, tidak untuk dijalankan
for (const card of cards) {
  card.style.width = `${containerWidth}px`; // Write membatalkan layout lama!
  totalHeight += card.offsetHeight;          // Read memaksa layout sinkron di TIAP iterasi!
}

const config = JSON.parse(localStorage.getItem('app:pref')); // Crash jika JSON rusak atau null!
```

Akibatnya: 100 kartu memicu 100 forced synchronous layout berurutan (membuat UI patah-patah parah di ponsel Android kelas menengah), dan satu karakter korup di `localStorage` melempar `SyntaxError` yang membuat seluruh halaman gagal me-render.

```javascript
// File: src/dom-patterns.mjs (benar)
const SENSITIVE_KEY_PATTERN = /(token|jwt|password|secret|pin|credential)/i;

function safeRemove(backend, key) {
  try {
    backend.removeItem(key);
  } catch {
    // Abaikan kegagalan pembersihan bila browser memblokir storage di mode privat ketat.
  }
}

export function createSafeStorageStore(
  backend,
  { namespace = 'app', schemaVersion = 1 } = {},
) {
  function scopedKey(key) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      throw new Error(`Ditolak menyimpan kunci sensitif "${key}" di Web Storage (gunakan cookie HttpOnly).`);
    }
    return `${namespace}:${key}`;
  }

  return {
    get(key, fallbackValue = null) {
      const fullKey = scopedKey(key);
      try {
        const raw = backend.getItem(fullKey);
        if (raw === null) return fallbackValue;
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.v !== schemaVersion) {
          safeRemove(backend, fullKey);
          return fallbackValue;
        }
        return parsed.data;
      } catch {
        safeRemove(backend, fullKey);
        return fallbackValue;
      }
    },
    set(key, value) {
      const fullKey = scopedKey(key);
      try {
        backend.setItem(fullKey, JSON.stringify({ v: schemaVersion, data: value }));
        return { ok: true, errorCode: null };
      } catch (err) {
        return {
          ok: false,
          errorCode: err?.name === 'QuotaExceededError' ? 'QUOTA_EXCEEDED' : 'STORAGE_ERROR',
        };
      }
    },
  };
}
```

> [!WARNING]
> **Jebakan:** menyetel event listener `scroll` untuk melacak elemen yang muncul di layar sering dicoba memakai `window.addEventListener('scroll', ...)` yang memanggil `el.getBoundingClientRect()` terus-menerus setiap piksel bergulir. Kebiasaan ini memakan anggaran frame 16,6 ms secara langsung di main thread dan membuat scroll terasa tersendat (**jank**). Selalu gantikan pola tersebut dengan `IntersectionObserver` asinkron!

### 2. Memasang ratusan listener langsung di tiap baris & memanggil `worker.postMessage` tanpa batas waktu / pembersihan

```javascript
// Pseudo-code, tidak untuk dijalankan
rows.forEach((row) => {
  row.querySelector('.btn-edit').addEventListener('click', (e) => {
    // Baris yang di-render belakangan tidak terpasang, dan target bisa mengenai <span> anak!
  });
});

const worker = new Worker('/calc-worker.js');
worker.postMessage(hugeData); // Jika lupa worker.terminate(), thread OS tetap hidup selamanya!
```

Akibatnya: kebocoran memori dari listener serta thread worker yatim piatu terus menumpuk setiap kali pengguna membuka dan menutup halaman laporan. Pakailah event delegation di container induk dengan `.closest('[data-action]')` dan pastikan setiap Web Worker dibatasi timeout dan dihentikan via `worker.terminate()` begitu tugas usai.

## Di dunia nyata

- **Rendering ringkasan mutasi & ekspor laporan CSV nasabah (FinCore):** Kalkulasi puluhan ribu baris mutasi rekening untuk preview ekspor CSV dijalankan di dalam Dedicated Web Worker sambil mengirim progres balik via `postMessage` sehingga indikator loading beranimasi mulus dan pengguna tetap dapat mengetik pencarian tanpa lag sedikit pun.
- **Lazy loading ribuan foto produk & tracking impresi (NusaMarket):** Gambar katalog produk di halaman kategori dipantau memakai `IntersectionObserver` dengan opsi `rootMargin: '200px'` agar gambar mulai diunduh tepat sebelum memasuki layar pengguna, sementara kartu di bawah lipatan layar tidak memboroskan bandwidth kuota awal.
- **Simpan otomatis form pendaftaran kunjungan sementara & delegasi tabel pasien (AntreRapi):** Draft input data pasien disimpan berkala memakai pembungkus `localStorage` ber-`schemaVersion` dengan TTL otomatis dan fallback aman saat mode penyamaran Safari/Chrome membatasi kuota storage, sedangkan tombol aksi di seluruh baris antrean dikelola satu listener delegasi di `<tbody>`.

## Latihan

Seluruh latihan di bawah dilengkapi implementasi referensi dan unit test otomatis pada `solusi/latihan-1` hingga `solusi/latihan-4`. Kerjakan versi Anda terlebih dahulu sebelum memeriksa kode jawaban.

1. **[Dasar] Penjadwal Operasi DOM Anti Layout Thrashing (`solusi/latihan-1`)**: tulis fungsi `countForcedLayouts(ops)` untuk menghitung jumlah baca sesudah tulis dan `scheduleReadsBeforeWrites(ops)` untuk mengelompokkan seluruh pembacaan geometri sebelum modifikasi DOM dijalankan.
   - *Kriteria selesai:* contoh daftar campuran 2 `thrashing` turun tepat menjadi `0` forced synchronous layout setelah melewati `scheduleReadsBeforeWrites()` pada test `solusi/latihan-1`.
2. **[Menengah] Simulator Propagasi & Delegasi `[data-action]` (`solusi/latihan-2`)**: implementasikan `simulateDelegation({ chainFromRoot, captureSet, bubbleSet, stopOnId })` yang menjalankan fase Capture → Target → Bubble, menghormati `stopOnId`, serta mengidentifikasi node aksi terdekat layaknya `event.target.closest()`.
   - *Kriteria selesai:* mengklik node anak `<svg>` di dalam tombol tetap mendeteksi `{ nodeId: 'btn-edit', action: 'edit-item' }` saat bubble, sementara penghentian di fase capture mencegah eksekusi target maupun bubble di `solusi/latihan-2`.
3. **[Menengah] Safe Storage Berversi dengan TTL & Guardrail Token (`solusi/latihan-3`)**: bangun `createVersionedStorage(backend, { prefix, version, nowFn })` yang mendukung waktu kedaluwarsa `ttlMs`, menggugurkan data kedaluwarsa/versi usang, memulihkan JSON rusak, melaporkan `QuotaExceededError`, dan menolak kunci sensitif (`token`, `jwt`, `password`).
   - *Kriteria selesai:* test `solusi/latihan-3` meloloskan siklus TTL aktif vs kedaluwarsa, JSON corrupt, quota error, serta melempar `Error` untuk key `id_token`.
4. **[Tantangan] Aggregator Laporan Off-Main-Thread di Worker Thread (`solusi/latihan-4`)**: pasangkan `report-worker.mjs` (`parentPort.on('message', ...)`) dengan `computeReportInWorker(values, { timeoutMs })` memakai `node:worker_threads` lengkap dengan pemanggilan `worker.terminate()` saat selesai maupun saat worker melewati `timeoutMs`.
   - *Kriteria selesai:* menghitung `count`, `sum`, dan `max` di thread terpisah secara akurat sekaligus menggagalkan simulasi hang 500 ms dengan `TimeoutError` ketika dibatasi `timeoutMs: 30` pada test `solusi/latihan-4`.

## Ringkasan

- Gunakan `DocumentFragment` / `.replaceChildren(frag)` untuk penyisipan massal dan pisahkan seluruh pembacaan geometri DOM ke awal sebelum penulisan agar terbebas dari layout thrashing.
- Terapkan event delegation (`induk.addEventListener` + `event.target.closest('[data-action]')`) dengan memahami perjalanan Capture → Target → Bubble.
- Gantikan listener `scroll` dan `resize` mahal dengan `IntersectionObserver`, `ResizeObserver`, serta `MutationObserver`, dan selalu `.disconnect()` saat komponen dilepas.
- Simpan state UI ringan secara aman melalui pembungkus Web Storage ber-`schemaVersion` yang tahan error parse/kuota dan bebas rahasia (`HttpOnly` cookie untuk autentikasi, `IndexedDB` untuk data besar offline).
- Pindahkan komputasi berat ke Web Worker (`postMessage`) lengkap dengan timeout dan `worker.terminate()` supaya animasi dan interaksi UI utama tetap 60fps.

## Referensi resmi

- [MDN · `DocumentFragment` & Rendering Performance](https://developer.mozilla.org/en-US/docs/Web/API/DocumentFragment)
- [MDN · Introduction to Events & Bubbling / Delegation](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Events)
- [MDN · `IntersectionObserver`, `ResizeObserver`, & `MutationObserver`](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API)
- [MDN · Web Storage API, `IndexedDB`, & Using Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)

---

← [F08 · JavaScript 3: Event Loop, Promise, async/await & fetch](../F08-javascript-3-event-loop-promise-async-await-dan-fetch/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F10 · TypeScript 1: tipe dasar, union, narrowing & strict tsconfig](../F10-typescript-1-tipe-dasar-union-narrowing-dan-strict-tsconfig/README.md) →
