# Modul 12 · Performa rendering & pengalaman pengguna

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md), [Virtualization](../../../05-lampiran/glosarium.md#virtualization), [Web Worker](../../../05-lampiran/glosarium.md#web-worker), Node.js `>= 26`, dan pnpm `>= 10`

Konsol operasional **AntreRapi** (`PT Antre Rapi Nusantara`) yang sudah menampung ribuan riwayat transaksi bulanan dapat terasa tersendat jika seluruh 5.000 baris di-render ke DOM sekaligus atau jika tombol ekspor CSV menyusun string raksasa secara sinkron di main thread. Akibatnya, metrik pengalaman pengguna di lapangan ([LCP](../../../05-lampiran/glosarium.md#lcp), [INP](../../../05-lampiran/glosarium.md#inp), dan [CLS](../../../05-lampiran/glosarium.md#cls)) langsung memburuk dan meja resepsionis kehilangan kelincahan saat melayani antrean jam sibuk.

Modul ini memandu kita mendiagnosis bottleneck secara berbasis bukti—membedakan biaya re-render React dari biaya layout DOM dan komputasi sinkron—lalu menerapkan kombinasi tepat antara isolasi state, [memoization](../../../05-lampiran/glosarium.md#memoization) manual (`memo`, `useMemo`, `useCallback`) di era [React Compiler](../../../05-lampiran/glosarium.md#react-compiler), **list virtualization** menggunakan `@tanstack/react-virtual`, dan **Web Worker** untuk ekspor CSV yang menjaga privasi pelanggan (`BR-05`) serta integritas nominal integer Rupiah (`BR-02`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan bottleneck akibat re-render komponen React yang berulang dari bottleneck layout DOM yang gemuk maupun komputasi sinkron di main thread dengan memakai [React DevTools Profiler](../../../05-lampiran/glosarium.md#react-devtools-profiler) dan ambang [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) (`LCP <= 2500 ms`, `INP <= 200 ms`, `CLS <= 0.1`).
2. Menerapkan `memo`, `useMemo`, dan `useCallback` secara terukur pada boundary komponen mahal sembari menjelaskan bagaimana [React Compiler](../../../05-lampiran/glosarium.md#react-compiler) dan [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react) mengubah kebutuhan memoization manual.
3. Mengimplementasikan list virtualization menggunakan `@tanstack/react-virtual` (`useVirtualizer`) lengkap dengan `overscan`, `initialRect`, fallback `ResizeObserver`, dan penataan posisi berbasis `transform: translateY(...)` agar 5.000 baris transaksi hanya me-render kurang dari 30 node DOM.
4. Memindahkan tugas komputasi sinkron berat seperti pembuatan CSV RFC 4180 ribuan baris beserta masking telepon (`BR-05`) ke Web Worker di luar main thread, lengkap dengan pembersihan `worker.terminate()` pada setiap jalur selesai, error, maupun exception sinkron.
5. Menguji perilaku virtualisasi, isolasi re-render, siklus hidup Web Worker berbasis dependency injection `WorkerFactory`, dan evaluator anggaran Core Web Vitals secara deterministik dengan [Vitest](../../../05-lampiran/glosarium.md#vitest) dan [Testing Library](../../../05-lampiran/glosarium.md#testing-library).
6. Membaca pola optimasi React generasi lama berbasis `React.PureComponent`, `shouldComponentUpdate`, dan penggunaan `React.memo` berlebihan, lalu memigrasikannya ke pola functional component modern yang ramping dan dapat diaudit.

---

## Konsep

### Masalah yang diselesaikan

Pada awal pengembangan AntreRapi Console dengan 20 hingga 30 data contoh, hampir semua strategi rendering terasa cepat: seluruh baris langsung masuk ke DOM, input catatan merespons instan, dan ekspor laporan selesai seketika. Masalah baru muncul ketika data cabang `salon-melati.antrerapi.test` atau `klinik-sehat.antrerapi.test` membengkak menjadi 5.000 transaksi bulanan, sementara admin mengoperasikan konsol dari laptop kasir kelas menengah.

Reaksi paling umum adalah membungkus semua komponen dengan `React.memo`, `useCallback`, dan `useMemo` tanpa membuka profiler. Pendekatan menebak jarang berhasil karena akar masalah sering kali bukan jumlah panggilan fungsi React, melainkan 5.000 node baris di DOM yang membebani Layout browser atau loop sinkron `buildBookingsCsv` yang mengunci main thread selama ratusan milidetik.

Dengan memahami pipeline React dan browser secara utuh, kita menargetkan biaya sebenarnya:

- Menekan kerja JavaScript tidak perlu lewat state colocation, referential equality, dan memoization terarah.
- Menjaga ukuran pohon DOM tetap kecil lewat list virtualization berdasarkan tinggi viewport, bukan jumlah data.
- Memindahkan komputasi sinkron berat ke Web Worker agar main thread tetap responsif.
- Mengukur keputusan dengan metrik Core Web Vitals objektif di CI dan telemetri lapangan.

```mermaid
flowchart LR
    A["Dataset 5.000 Baris AntreRapi"] --> B["useVirtualizer (@tanstack/react-virtual)"]
    B -->|"Hanya ~14-20 baris terlihat"| C["Main Thread UI (INP <= 200 ms)"]
    A -->|"Payload array ekspor CSV"| D["Web Worker (csv-export.worker.ts)"]
    D -->|"postMessage + worker.terminate()"| C
    E["Input Catatan Cepat"] -.->|"Terisolasi via memo + useCallback"| F["RevenueSummaryCard (0 extra render)"]
    C --> G["Composite GPU (transform translateY)"]
```

### 1. Core Web Vitals dan Critical Rendering Path

Pengalaman pengguna dinilai lewat tiga metrik [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) pada persentil ke-75 (p75):

| Metrik | Makna | Ambang baik | Pemicu umum di AntreRapi Console |
|---|---|---|---|
| **LCP** ([Largest Contentful Paint](../../../05-lampiran/glosarium.md#lcp)) | Waktu konten utama terbesar selesai tampil | `<= 2500 ms` | Bundle JS awal besar, media tanpa prioritas, waterfall API |
| **INP** ([Interaction to Next Paint](../../../05-lampiran/glosarium.md#inp)) | Latensi dari klik/ketikan hingga frame visual berikutnya tergambar | `<= 200 ms` | Loop CSV sinkron, re-render luas, DOM besar |
| **CLS** ([Cumulative Layout Shift](../../../05-lampiran/glosarium.md#cls)) | Pergeseran tata letak tak terduga selama halaman hidup | `<= 0.1` | Kontainer tabel atau banner status tanpa tinggi cadangan |

Pada layar 60 Hz, satu frame visual hanya memiliki anggaran sekitar `16,6 ms`. Dalam satu siklus [Event loop](../../../05-lampiran/glosarium.md#event-loop) dan [Critical Rendering Path (CRP)](../../../05-lampiran/glosarium.md#crp), JavaScript event handler, render React, [microtask queue](../../../05-lampiran/glosarium.md#microtask-queue), perhitungan gaya CSS, Layout, dan Paint berbagi satu main thread.

```mermaid
flowchart LR
    I["Input Pengguna (klik atau ketik)"] --> JS["Event Handler & React Render"]
    JS --> R["Recalculate Style & Render Tree"]
    R --> L["Layout / Reflow (geometri)"]
    L --> P["Paint (piksel)"]
    P --> C["Composite GPU (transform & opacity)"]
    C --> F["Frame Tampil (target INP <= 200 ms)"]
```

Tabel 5.000 baris menghasilkan puluhan ribu node di [Render tree](../../../05-lampiran/glosarium.md#render-tree) yang mahal saat tahap [Layout / Reflow](../../../05-lampiran/glosarium.md#layout-reflow) dan Paint. Mengubah properti geometris seperti `top` atau `height` saat scroll memaksa Layout berulang, sedangkan `transform: translateY(...)` dan `opacity` ditangani langsung di tahap [Composite](../../../05-lampiran/glosarium.md#composite) pada GPU.

Total latensi **INP** terdiri atas tiga komponen: **input delay** (antrean [macrotask](../../../05-lampiran/glosarium.md#macrotask) sebelum handler berjalan), **processing duration** (eksekusi handler dan render React), serta **presentation delay** (Recalculate Style hingga Composite selesai). Karena itu, optimasi efektif harus meninjau ketiganya sekaligus.

### 2. Mengukur bottleneck: React DevTools Profiler & browser trace

Aturan dasarnya sederhana: ukur dulu, ubah kemudian. Gunakan dua alat yang saling melengkapi:

1. **React DevTools Profiler** — Menunjukkan lapisan React melalui Flamegraph dan Ranked chart per commit. Aktifkan opsi perekaman penyebab render untuk membedakan perubahan props, state, Context, atau sekadar parent ikut re-render.
2. **Browser Performance Panel** — Menunjukkan seluruh main thread. Bila commit React hanya `4 ms` tetapi layar membeku `350 ms`, Long Task di atas `50 ms` pada trace browser menyingkap skrip sinkron, Recalculate Style, Layout, atau Paint berat.

Padukan lab data lokal dengan [Real User Monitoring (RUM)](../../../05-lampiran/glosarium.md#rum) karena CPU laptop pengembang jauh lebih kencang dibanding perangkat resepsionis cabang. Fungsi evaluator murni seperti `evaluateWebVitals` menjaga ambang `2500 ms`, `200 ms`, dan `0.1` tetap konsisten antara lokal, CI, dan production.

### 3. Re-render React, referential equality, dan memoization manual

Pada mesin [React Fiber](../../../05-lampiran/glosarium.md#fiber), perubahan state di parent memicu proses [Reconciliation](../../../05-lampiran/glosarium.md#reconciliation) ke seluruh subtree anak secara default. Re-render di React hanya menjalankan ulang fungsi komponen untuk membandingkan Virtual DOM—bukan menulis ulang seluruh DOM asli. Karena itu, optimasi manual hanya layak ketika komponen anak benar-benar mahal.

| API | Apa yang di-cache | Kapan tepat dipakai | Jebakan umum |
|---|---|---|---|
| `memo(Component)` | Output render selama props lolos `Object.is` | Komponen murni mahal di bawah parent yang sering berubah | Batal bila parent mengirim object/arrow function baru |
| `useMemo(fn, deps)` | Hasil kalkulasi (mis. `reduce` ribuan baris) | Komputasi berat atau menjaga referensi props/dependensi | Overhead memori untuk kalkulasi trivial |
| `useCallback(fn, deps)` | Referensi fungsi antar render | Callback menuju child `memo` atau dependensi hook | Sia-sia bila tidak ada child `memo` |

Sebelum memakai `memo`, terapkan dua perbaikan struktural tanpa biaya perbandingan: **state colocation** (turunkan state `operatorNote` ke komponen input kecil) dan **komposisi via `children`** agar subtree berat tidak ikut di-render ulang. Jaga pula [immutability](../../../05-lampiran/glosarium.md#immutability) dan [structural sharing](../../../05-lampiran/glosarium.md#structural-sharing); mutasi array `rows.push(...)` membuat perbandingan [referential equality](../../../05-lampiran/glosarium.md#referential-equality) `O(1)` keliru menganggap data tidak berubah.

### 4. React Compiler dan Rules of React

[React Compiler](../../../05-lampiran/glosarium.md#react-compiler) melakukan auto-memoization saat build selama kode mematuhi [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react): komponen/hook murni dan idempotent saat render, props dan state immutable, tidak membaca/menulis `ref.current` selama render, serta memanggil hook hanya di top-level.

Penguasaan `memo`, `useMemo`, dan `useCallback` tetap krusial karena masih banyak build enterprise belum mengaktifkan compiler (termasuk konfigurasi modul ini agar mekanisme manual terlihat jelas). Selain itu, React Compiler hanya mengoptimalkan render JavaScript—ia tidak memvirtualisasi 5.000 baris DOM maupun memindahkan ekspor CSV ke Web Worker.

### 5. List virtualization dengan `@tanstack/react-virtual`

[Virtualization](../../../05-lampiran/glosarium.md#virtualization) (windowing) hanya me-render baris yang masuk area pandang scroll aktif. Pada dataset 5.000 baris × `44 px` (tinggi logis `220.000 px`), viewport `360 px` hanya memperlihatkan sekitar 9 baris.

```mermaid
flowchart TB
    S["Array Sumber: 5.000 Baris (tinggi virtual 220.000 px)"] --> V["Kontainer Viewport (height: 360 px, overflow: auto)"]
    V --> O1["Overscan Atas (hingga 5 baris)"]
    V --> VIS["Baris Terlihat (~9 baris, 44 px/baris)"]
    V --> O2["Overscan Bawah (5 baris)"]
    O1 --> DOM["Total Node DOM Aktif: < 20 elemen"]
    VIS --> DOM
    O2 --> DOM
```

Parameter utama `useVirtualizer` pada `VirtualBookingTable`:

- `count`, `getScrollElement`, dan `estimateSize: () => 44` menghitung total tinggi inner spacer lewat `getTotalSize()` agar scrollbar tetap akurat. Untuk tinggi dinamis, gunakan `measureElement` berbasis [ResizeObserver](../../../05-lampiran/glosarium.md#resize-observer).
- `overscan: 5` menyiapkan sedikit buffer di luar viewport untuk mencegah kedipan kosong saat scroll cepat.
- `position: 'absolute'` dengan `transform: translateY(${virtualRow.start}px)` menjaga scroll tetap di jalur Composite GPU.
- `initialRect` dan custom `observeElementRect` memastikan lingkungan tanpa layout engine penuh (SSR dan [Happy DOM](../../../05-lampiran/glosarium.md#happy-dom)) tetap me-render baris awal, sementara guard `typeof ResizeObserver === 'undefined'` menjaga kompatibilitas runtime.

Trade-off penting: fitur pencarian bawaan browser (`Ctrl+F`) tidak melihat baris di luar DOM, jadi sediakan filter di sisi data. Beri kontainer scroll atribut `role="region"`, `tabIndex={0}`, dan `aria-label` agar memenuhi aksesibilitas [ARIA](../../../05-lampiran/glosarium.md#aria) dan [WCAG](../../../05-lampiran/glosarium.md#wcag). Untuk daftar pendek di bawah 50–100 baris, virtualization tidak diperlukan.

### 6. Memindahkan komputasi berat ke Web Worker

Virtualization tidak mengatasi blocking CPU saat pengguna menekan tombol ekspor CSV. Menyusun RFC 4180 beserta masking telepon (`BR-05`) dan regex `escapeCsvCell` di main thread dapat membekukan UI selama ekspor berjalan.

[Web Worker](../../../05-lampiran/glosarium.md#web-worker) menjalankan script pada thread terpisah tanpa akses langsung ke DOM. Komunikasi dilakukan melalui `postMessage` dan `onmessage` memakai structured clone algorithm. Tiga aturan arsitektur utama:

1. **Kelola ukuran payload:** Gunakan worker hanya untuk pekerjaan berat (bukan `< 1–2 ms`), dan pertimbangkan transferable objects untuk buffer biner besar.
2. **Bersihkan worker secara deterministik:** Setiap instance mengalokasikan memori thread OS. Pembungkus Promise `runCsvExport` wajib memanggil `worker.terminate()` pada jalur sukses (`onmessage`), error asinkron (`onerror`), dan exception sinkron (`try/catch` saat `postMessage`).
3. **Suntikkan `WorkerFactory` agar mudah diuji:** Di production gunakan `new Worker(new URL('../workers/csv-export.worker.ts', import.meta.url), { type: 'module' })`, sedangkan di Vitest suntikkan fake worker berbasis interface `CsvWorkerLike`.

Worker mengimpor langsung fungsi murni `buildBookingsCsv` dari `src/domain/booking-report.ts` agar aturan bisnis `BR-02` dan `BR-05` tetap satu sumber kebenaran, sementara `exportingRef` berbasis `useRef` di `App` mencegah klik ganda meluncurkan dua worker paralel.

### 7. Strategi pendamping

Di aplikasi skala penuh, padukan empat praktik berikut bersama virtualization dan worker:

- **Concurrent rendering (`useTransition` / `useDeferredValue`):** Memisahkan ketikan filter mendesak dari pembaruan daftar berat ([concurrency](../../../05-lampiran/glosarium.md#concurrency)).
- **Code splitting & bundle budget:** `React.lazy()` dan dynamic `import()` menurunkan ukuran bundle awal agar LCP cepat; di **Vite 8** berbasis [Rolldown](../../../05-lampiran/glosarium.md#rolldown) dan [Oxc](../../../05-lampiran/glosarium.md#oxc), Web Worker otomatis dipecah ke chunk produksi terpisah. Jaga [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) dan [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di CI.
- **Stabilitas visual (CLS):** Reservasi tinggi eksplisit pada kontainer `.scroll-viewport` (`360px`) mencegah lonjakan layout.
- **Animasi GPU & CSS statis:** Batasi animasi pada `transform`/`opacity`, hormati [prefers-reduced-motion](../../../05-lampiran/glosarium.md#prefers-reduced-motion), dan hindari runtime [CSS-in-JS](../../../05-lampiran/glosarium.md#css-in-js) berat di dalam baris virtual.

### Legacy Bridge Note

Di codebase React lama, penghematan render sering mengandalkan `React.PureComponent`, `shouldComponentUpdate`, atau `React.memo` membabi buta di seluruh komponen.

```tsx
// Pseudo-code, tidak untuk dijalankan
class LegacyRevenueSummary extends React.PureComponent<{
  rows: readonly BookingReportRow[];
  onExport: () => void;
}> {
  shouldComponentUpdate(nextProps: { rows: readonly BookingReportRow[]; onExport: () => void }) {
    return nextProps.rows.length !== this.props.rows.length;
  }

  render() {
    const total = this.props.rows.reduce((acc, row) => acc + row.totalRupiah, 0);
    return <p>{total}</p>;
  }
}
```

Override manual yang hanya memeriksa `rows.length` rawan menampilkan omzet basi saat harga satu transaksi berubah namun jumlah baris tetap sama, sedangkan `PureComponent` gugur bila parent mengirim arrow function inline baru. Pada React 19, migrasikan ke functional component dengan `memo` terarah (atau React Compiler), `useMemo` dengan dependensi jujur (`[rows]`), serta pisahkan state lokal dari selector Redux Toolkit/thunk klasik atau `useReducer` raksasa sebelum menerapkan virtualization dan Web Worker.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m12-rendering-perf`) menyatukan seluruh konsep modul ini pada Stack React 19.3.1, `@tanstack/react-virtual` 3.15.0, TypeScript 7.0.2 strict, Vite 8.4.2, dan Vitest 5.1.2 dengan lingkungan `happy-dom` 21.0.4.

### Langkah 1 · Memahami struktur proyek pendamping

Susunan berkas utama di dalam `kode/` memisahkan logika domain murni, worker latar belakang, komponen UI teroptimasi, dan pengujian deterministik secara tegas:

| Berkas | Tanggung jawab |
|---|---|
| `src/domain/booking-report.ts` | Tipe `BookingReportRow`, generator data 5.000 baris, masking telepon (`BR-05`), format Rupiah integer (`BR-02`), builder CSV RFC 4180, dan evaluator `evaluateWebVitals` |
| `src/components/virtual-booking-table.tsx` | Komponen `RevenueSummaryCard` (`memo` + `useMemo`) dan `VirtualBookingTable` (`memo` + `useVirtualizer`) |
| `src/workers/csv-export.worker.ts` | Titik masuk Web Worker yang memanggil `buildBookingsCsv` di thread terpisah |
| `src/lib/run-csv-export.ts` | Pembungkus Promise dengan lifecycle `worker.terminate()` lengkap dan dependency injection `WorkerFactory` |
| `src/app.tsx` | Komposisi UI AntreRapi Console dengan state lokal `operatorNote`, callback stabil `useCallback`, dan guard `exportingRef` |
| `src/styles.css` | Styling minimal termasuk kontainer `.scroll-viewport` setinggi `360px` dengan `overflow: auto` |
| `test/rendering-perf.test.tsx` | Suite 4 test Vitest untuk batas `< 30` node DOM, isolasi render `memo`, ekspor CSV via fake worker, dan ambang Core Web Vitals |

Berkas `kode/src/main.tsx` me-mount `<App />` di dalam `<StrictMode>` sehingga React membantu mendeteksi efek samping yang tidak murni selama tahap development. Di `kode/tsconfig.json`, mode `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, dan `erasableSyntaxOnly: true` diaktifkan agar setiap akses elemen seperti `rows[virtualRow.index]` wajib diperiksa keamanannya sebelum di-render.

### Langkah 2 · Domain murni, masking PII, format Rupiah, CSV RFC 4180, dan evaluator Core Web Vitals

Langkah pertama adalah menaruh seluruh logika pemrosesan data di modul TypeScript murni tanpa ketergantungan pada React maupun DOM. Keputusan ini menghasilkan satu kontrak bisnis yang dapat dijalankan langsung di dalam Web Worker dan diuji secara instan tanpa browser. Perhatikan bagaimana `formatRupiah` selalu menerima integer Rupiah (`totalRupiah`, sesuai `BR-02`), `maskPhoneNumber` menyamarkan digit tengah nomor pelanggan (`BR-05`), dan `escapeCsvCell` membungkus nilai yang mengandung koma, tanda kutip ganda, atau newline sesuai RFC 4180.

```typescript
// File: src/domain/booking-report.ts
export interface BookingReportRow {
  id: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  totalRupiah: number;
}

export function generateBookings(count = 5000): BookingReportRow[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `AR-${String(idx + 1).padStart(4, '0')}`,
    customerName: `Pelanggan #${idx + 1}`,
    customerPhone: `08123456${String(1000 + (idx % 9000))}`,
    serviceName: idx % 2 === 0 ? 'Potong & Cuci Premium' : 'Creambath Aromaterapi',
    totalRupiah: idx % 2 === 0 ? 120000 : 185000,
  }));
}

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) {
    return rawPhone;
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildBookingsCsv(rows: readonly BookingReportRow[]): string {
  const header = 'id,pelanggan,telepon,layanan,total_rupiah';
  const lines = rows.map((row) =>
    [
      escapeCsvCell(row.id),
      escapeCsvCell(row.customerName),
      escapeCsvCell(maskPhoneNumber(row.customerPhone)),
      escapeCsvCell(row.serviceName),
      String(row.totalRupiah),
    ].join(','),
  );
  return [header, ...lines].join('\r\n');
}

export interface WebVitalsSample {
  lcpMs: number;
  inpMs: number;
  cls: number;
}

export function evaluateWebVitals(sample: WebVitalsSample): {
  lcpOk: boolean;
  inpOk: boolean;
  clsOk: boolean;
  allGood: boolean;
} {
  const lcpOk = sample.lcpMs <= 2500;
  const inpOk = sample.inpMs <= 200;
  const clsOk = sample.cls <= 0.1;
  return {
    lcpOk,
    inpOk,
    clsOk,
    allGood: lcpOk && inpOk && clsOk,
  };
}
```

### Langkah 3 · Komponen ringkasan ter-memo dan tabel tervirtualisasi

Pada berkas komponen utama, kita memisahkan dua tanggung jawab ke dalam komponen ter-memo: `RevenueSummaryCard` yang menyimpan kalkulasi `reduce` di dalam `useMemo` (dan menyediakan hook opsional `onRenderCount` agar pengujian bisa menghitung jumlah render secara deterministik), serta `VirtualBookingTable` yang memanfaatkan `useVirtualizer` dari `@tanstack/react-virtual`.

Perhatikan tiga detail implementasi penting pada `VirtualBookingTable`: pertama, `key={row.id}` menjaga identitas baris stabil ketika jendela viewport bergeser; kedua, pengecekan `if (!row) { return null; }` memuaskan `noUncheckedIndexedAccess` dari TypeScript 7 strict; ketiga, kontainer scroll diberi `role="region"`, `tabIndex={0}`, dan `aria-label="Daftar booking"` agar tetap aksesibel bagi navigasi keyboard.

```tsx
// File: src/components/virtual-booking-table.tsx
import { useVirtualizer } from '@tanstack/react-virtual';
import { memo, useMemo, useRef } from 'react';
import {
  formatRupiah,
  maskPhoneNumber,
  type BookingReportRow,
} from '../domain/booking-report.ts';

export const RevenueSummaryCard = memo(function RevenueSummaryCard({
  rows,
  onExport,
  onRenderCount,
}: {
  rows: readonly BookingReportRow[];
  onExport: () => void;
  onRenderCount?: () => void;
}) {
  onRenderCount?.();

  const totalRupiah = useMemo(
    () => rows.reduce((sum, row) => sum + row.totalRupiah, 0),
    [rows],
  );

  return (
    <section className="panel" aria-labelledby="summary-heading">
      <h2 id="summary-heading">Ringkasan omzet</h2>
      <p>
        Total {rows.length} transaksi: <strong>{formatRupiah(totalRupiah)}</strong>
      </p>
      <button type="button" onClick={onExport}>
        Ekspor CSV via Web Worker
      </button>
    </section>
  );
});

export const VirtualBookingTable = memo(function VirtualBookingTable({
  rows,
}: {
  rows: readonly BookingReportRow[];
}) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 5,
    initialRect: { width: 800, height: 360 },
    observeElementRect: (instance, cb) => {
      const element = instance.scrollElement;
      if (!element) {
        return;
      }
      const rect = element.getBoundingClientRect();
      cb(
        rect.height > 0 && rect.width > 0
          ? { width: rect.width, height: rect.height }
          : { width: 800, height: 360 },
      );
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.contentRect.height > 0 && entry.contentRect.width > 0) {
          cb({ width: entry.contentRect.width, height: entry.contentRect.height });
        }
      });
      observer.observe(element);
      return () => observer.disconnect();
    },
  });

  const virtualItems = virtualizer.getVirtualItems();

  return (
    <section className="panel" aria-labelledby="virtual-list-heading">
      <h2 id="virtual-list-heading">Daftar booking tervirtualisasi ({rows.length} baris)</h2>
      <div
        ref={parentRef}
        role="region"
        className="scroll-viewport"
        tabIndex={0}
        aria-label="Daftar booking"
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualItems.map((virtualRow) => {
            const row = rows[virtualRow.index];
            if (!row) {
              return null;
            }
            return (
              <div
                key={row.id}
                data-testid="virtual-row"
                className="virtual-row"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <span>
                  <strong>{row.id}</strong> — {row.customerName} (
                  {maskPhoneNumber(row.customerPhone)})
                </span>
                <span>{formatRupiah(row.totalRupiah)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
});
```

### Langkah 4 · Web Worker ekspor CSV dan pembungkus Promise yang deterministik

Berkas worker menjaga scope komunikasi tetap terketik tanpa mencampur deklarasi DOM penuh ke dalam konfigurasi TypeScript proyek utama. Begitu menerima pesan berisi array `BookingReportRow[]`, worker memanggil `buildBookingsCsv(rows)` di thread latar belakang lalu mengirim balik objek `{ csv, rowCount }`.

```typescript
// File: src/workers/csv-export.worker.ts
import { buildBookingsCsv, type BookingReportRow } from '../domain/booking-report.ts';

interface WorkerScopeLike {
  onmessage: ((event: MessageEvent<readonly BookingReportRow[]>) => void) | null;
  postMessage: (message: { csv: string; rowCount: number }) => void;
}

const workerScope = self as unknown as WorkerScopeLike;

workerScope.onmessage = (event: MessageEvent<readonly BookingReportRow[]>) => {
  const rows = event.data;
  const csv = buildBookingsCsv(rows);
  workerScope.postMessage({ csv, rowCount: rows.length });
};
```

Untuk memanggil worker tersebut dengan aman dari UI, `runCsvExport` membungkus alur event-based Web Worker menjadi `Promise<CsvExportResult>` sekaligus memastikan `worker.terminate()` dipanggil pada jalur sukses, jalur error asinkron, maupun exception sinkron saat `postMessage`.

```typescript
// File: src/lib/run-csv-export.ts
import type { BookingReportRow } from '../domain/booking-report.ts';

export interface CsvExportResult {
  csv: string;
  rowCount: number;
}

export interface CsvWorkerLike {
  onmessage: ((event: MessageEvent<CsvExportResult>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage: (data: readonly BookingReportRow[]) => void;
  terminate: () => void;
}

export type WorkerFactory = () => CsvWorkerLike;

function defaultWorkerFactory(): CsvWorkerLike {
  return new Worker(new URL('../workers/csv-export.worker.ts', import.meta.url), {
    type: 'module',
  });
}

export function runCsvExport(
  rows: readonly BookingReportRow[],
  createWorker: WorkerFactory = defaultWorkerFactory,
): Promise<CsvExportResult> {
  return new Promise((resolve, reject) => {
    const worker = createWorker();

    worker.onmessage = (event) => {
      worker.terminate();
      resolve(event.data);
    };

    worker.onerror = (error) => {
      worker.terminate();
      reject(new Error(error.message || 'Ekspor CSV di Web Worker gagal.'));
    };

    try {
      worker.postMessage(rows);
    } catch (err) {
      worker.terminate();
      reject(err instanceof Error ? err : new Error('Gagal mengirim data ke Web Worker.'));
    }
  });
}
```

### Langkah 5 · Merangkai UI di `App` dengan isolasi state dan guard double-export

Pada `src/app.tsx`, data statis `REPORT_ROWS` dibuat di luar komponen agar referensinya selalu stabil sepanjang siklus hidup aplikasi. Callback `handleExport` dibungkus dengan `useCallback(..., [])` sehingga perubahan `operatorNote` tidak menciptakan referensi fungsi baru bagi `RevenueSummaryCard`. Penggunaan `exportingRef` mencegah pengguna memicu beberapa worker bersamaan ketika mengklik tombol ekspor berkali-kali secara cepat, sedangkan elemen `<p role="status">` mengumumkan perkembangan ekspor secara ramah bagi teknologi bantu.

```tsx
// File: src/app.tsx
import { useCallback, useRef, useState } from 'react';
import { RevenueSummaryCard, VirtualBookingTable } from './components/virtual-booking-table.tsx';
import { generateBookings } from './domain/booking-report.ts';
import { runCsvExport } from './lib/run-csv-export.ts';

const REPORT_ROWS = generateBookings(5000);

export function App() {
  const [operatorNote, setOperatorNote] = useState('');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const exportingRef = useRef(false);

  const handleExport = useCallback(() => {
    if (exportingRef.current) {
      return;
    }
    exportingRef.current = true;
    setExportStatus('Menjalankan ekspor CSV di Web Worker...');
    void runCsvExport(REPORT_ROWS)
      .then((res) => {
        setExportStatus(`CSV siap (${res.rowCount} baris, ${res.csv.length} karakter).`);
      })
      .catch((err: unknown) => {
        setExportStatus(err instanceof Error ? err.message : 'Ekspor gagal.');
      })
      .finally(() => {
        exportingRef.current = false;
      });
  }, []);

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 12 Performa Rendering &amp; Virtualization</h1>
        <label htmlFor="m12-note">Catatan cepat resepsionis:</label>{' '}
        <input
          id="m12-note"
          value={operatorNote}
          onChange={(e) => setOperatorNote(e.target.value)}
          placeholder="Mengetik di sini tidak me-render ulang ringkasan memo"
        />
      </header>

      <main>
        <RevenueSummaryCard rows={REPORT_ROWS} onExport={handleExport} />
        {exportStatus ? <p role="status">{exportStatus}</p> : null}
        <VirtualBookingTable rows={REPORT_ROWS} />
      </main>
    </div>
  );
}
```

### Langkah 6 · Menguji performa rendering secara deterministik di Vitest

Pengujian performa tidak harus selalu bergantung pada benchmark milidetik yang rapuh di mesin CI yang sibuk. Alih-alih menguji `expect(durationMs).toBeLessThan(10)`, kita menguji **properti struktural yang deterministik**: jumlah node DOM yang aktif di layar harus `< 30` dari 5.000 baris, jumlah panggilan render `RevenueSummaryCard` tetap `1` setelah pengguna mengetik `'Halo'`, fungsi `runCsvExport` benar-benar memanggil `worker.terminate()` dan menghasilkan data ter-mask + integer Rupiah, serta evaluator Core Web Vitals membedakan sampel hijau dan merah secara presisi.

```tsx
// File: test/rendering-perf.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useCallback, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  RevenueSummaryCard,
  VirtualBookingTable,
} from '../src/components/virtual-booking-table.tsx';
import {
  buildBookingsCsv,
  evaluateWebVitals,
  generateBookings,
} from '../src/domain/booking-report.ts';
import { runCsvExport, type CsvWorkerLike } from '../src/lib/run-csv-export.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 12 · Performa rendering, virtualization & Web Worker', () => {
  it('hanya me-render kurang dari 30 node DOM dari 5.000 baris transaksi', () => {
    const rows = generateBookings(5000);
    render(<VirtualBookingTable rows={rows} />);

    const renderedRows = screen.getAllByTestId('virtual-row');
    expect(renderedRows.length).toBeGreaterThan(0);
    expect(renderedRows.length).toBeLessThan(30);
  });

  it('mengisolasi re-render RevenueSummaryCard memakai memo + useCallback saat state catatan berubah', async () => {
    const user = userEvent.setup();
    const rows = generateBookings(10);
    let summaryRenders = 0;

    function MemoHarness() {
      const [note, setNote] = useState('');
      const handleExport = useCallback(() => {}, []);
      const handleRenderCount = useCallback(() => {
        summaryRenders += 1;
      }, []);
      return (
        <div>
          <input
            aria-label="Catatan"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <RevenueSummaryCard
            rows={rows}
            onExport={handleExport}
            onRenderCount={handleRenderCount}
          />
        </div>
      );
    }

    render(<MemoHarness />);
    expect(summaryRenders).toBe(1);

    await user.type(screen.getByLabelText('Catatan'), 'Halo');
    expect(summaryRenders).toBe(1);
  });

  it('menjalankan ekspor CSV via Web Worker dengan telepon ter-mask dan integer IDR', async () => {
    const rows = generateBookings(3);
    let terminated = false;

    const result = await runCsvExport(rows, () => {
      const fakeWorker: CsvWorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage: (data) => {
          const csv = buildBookingsCsv(data);
          fakeWorker.onmessage?.({
            data: { csv, rowCount: data.length },
          } as MessageEvent<{ csv: string; rowCount: number }>);
        },
        terminate: () => {
          terminated = true;
        },
      };
      return fakeWorker;
    });

    expect(terminated).toBe(true);
    expect(result.rowCount).toBe(3);
    expect(result.csv).toContain('0812-****-1000');
    expect(result.csv).toContain('120000');
  });

  it('mengevaluasi anggaran Core Web Vitals LCP, INP, dan CLS', () => {
    expect(evaluateWebVitals({ lcpMs: 1800, inpMs: 140, cls: 0.04 }).allGood).toBe(true);
    expect(evaluateWebVitals({ lcpMs: 3100, inpMs: 250, cls: 0.2 }).allGood).toBe(false);
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut dari root repository menggunakan PowerShell untuk memasang dependensi, memeriksa tipe, membangun bundle Vite produksi (beserta chunk Web Worker terpisah), menjalankan Vitest, dan mengeksekusi skrip verifikasi lengkap modul:

```powershell
cd 01-react/bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran akhir yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1` mencakup ketujuh pemeriksaan berikut:

```text
=== Menguji Modul 12 React · Performa Rendering & Virtualization ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Virtualization + Web Worker terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 12 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menambahkan `memo`, `useMemo`, atau `useCallback` ke seluruh komponen secara membabi buta tanpa bukti dari profiler. Selalu terapkan urutan prioritas yang benar: perbaiki struktur state dan komposisi terlebih dahulu, virtualisasi daftar yang melebihi `100` baris, pindahkan komputasi sinkron berat ke Web Worker, lalu pasang memoization hanya pada boundary yang terbukti mahal di Flamegraph.

- **Ukur di build produksi dan perangkat realistis:** Mode development React menyertakan `<StrictMode>` double-invocation serta peringatan ekstra yang memperlambat render. Selalu ambil profil final memakai `pnpm run build` dan `pnpm run preview` dengan CPU throttling 4× di DevTools agar merepresentasikan laptop kasir atau tablet meja depan.
- **Tentukan batas kapan memvirtualisasi daftar:** Gunakan `@tanstack/react-virtual` ketika daftar atau log audit dapat tumbuh di atas `100` item dengan struktur baris cukup kaya. Untuk daftar menu ringkas 15 item, biarkan HTML alami agar navigasi dan `Ctrl+F` browser tetap utuh.
- **Selalu lindungi siklus hidup Web Worker:** Bungkus pemanggilan worker dalam helper terpusat yang memanggil `worker.terminate()` pada jalur sukses, `onerror`, dan exception sinkron `postMessage`. Untuk operasi ekspor yang berpotensi ditekan dua kali, pasang guard `useRef` atau tombol nonaktif sementara di UI agar tab browser tidak menumpuk banyak worker paralel.
- **Masking PII dan jaga integritas Rupiah sebelum meninggalkan thread UI:** Sesuai aturan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-05`) dan kalkulasi uang aman (`BR-02`), masking nomor telepon (`0812-****-8901`) dan pemrosesan integer Rupiah dilakukan di fungsi domain murni yang dipakai ulang oleh UI maupun Web Worker sehingga file CSV yang diunduh staf tidak pernah membocorkan nomor penuh secara tidak sengaja.
- **Sediakan `initialRect` dan kontainer aksesibel pada virtualizer:** Berikan `initialRect` dan fallback dimensi positif agar SSR serta pengujian `happy-dom` menghasilkan render awal yang konsisten. Jangan lupa melengkapi kontainer scroll dengan `role="region"`, `tabIndex={0}`, dan `aria-label` yang deskriptif.
- **Jaga anggaran Core Web Vitals sebagai kontrak tim:** Pantau `LCP <= 2500 ms`, `INP <= 200 ms`, dan `CLS <= 0.1` pada persentil ke-75 di telemetri RUM, lalu terapkan fungsi evaluator murni dan bundle budget di CI agar regresi performa tertangkap sebelum merge ke production.
- **Rencanakan aktivasi React Compiler secara bertahap:** Biasakan tim mematuhi Rules of React (render murni, tidak memutasi props/state, tidak menyentuh `ref.current` saat render) mulai hari ini sehingga peralihan ke auto-memoization build-time nanti berlangsung mulus tanpa refactor besar.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membungkus komponen anak dengan `memo(Child)` sambil meneruskan arrow function inline `onExport={() => handleExport()}` atau object literal `config={{ dense: true }}` dari parent akan membatalkan seluruh perlindungan `memo` karena alamat referensi memori baru selalu tercipta di setiap siklus render.

### 1. Me-render ribuan baris tabel langsung ke DOM tanpa virtualization

Kesalahan paling klasik ketika volume data mulai tumbuh adalah melakukan `.map()` langsung atas seluruh array 5.000 baris ke dalam elemen `<tbody>`.

```tsx
// Pseudo-code, tidak untuk dijalankan
export function SlowBookingTable({ rows }: { rows: readonly BookingReportRow[] }) {
  return (
    <table>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td>{row.id}</td>
            <td>{row.customerName}</td>
            <td>{row.totalRupiah}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

**Akibatnya:** Browser terpaksa membuat puluhan ribu node DOM sekaligus saat mount awal. Memori tab melonjak, tahap Layout dan Paint memakan ratusan milidetik, serta `INP` menembus jauh di atas `200 ms` ketika pengguna mengetik di kotak pencarian atau menggulir layar. **Kode benar:** gunakan `useVirtualizer` sehingga hanya baris di area pandang viewport dan sedikit `overscan` yang masuk ke DOM:

```tsx
// Kode benar: hanya baris di viewport + overscan yang di-render
{virtualItems.map((virtualRow) => {
  const row = rows[virtualRow.index];
  if (!row) {
    return null;
  }
  return (
    <div
      key={row.id}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: `${virtualRow.size}px`,
        transform: `translateY(${virtualRow.start}px)`,
      }}
    >
      {row.customerName}
    </div>
  );
})}
```

### 2. Memakai `memo` sambil memutus referential equality di parent

Banyak developer sudah menambahkan `memo` pada `RevenueSummaryCard`, tetapi lupa bahwa setiap fungsi inline yang dibuat di dalam tubuh render parent memiliki identitas objek baru.

```tsx
// Pseudo-code, tidak untuk dijalankan
export function BrokenDashboard() {
  const [note, setNote] = useState('');
  return (
    <>
      <input value={note} onChange={(e) => setNote(e.target.value)} />
      <RevenueSummaryCard rows={REPORT_ROWS} onExport={() => void runCsvExport(REPORT_ROWS)} />
    </>
  );
}
```

**Akibatnya:** Setiap satu huruf yang diketik resepsionis pada input `note` menciptakan fungsi `onExport` baru. Shallow comparison `Object.is(prevProps.onExport, nextProps.onExport)` selalu bernilai `false`, sehingga kita justru membayar dua biaya sekaligus: biaya perbandingan `memo` **dan** biaya re-render penuh `RevenueSummaryCard`. **Kode benar:** stabilkan referensi callback menggunakan `useCallback`:

```tsx
// Kode benar: referensi onExport stabil selama dependensi tidak berubah
const handleExport = useCallback(() => {
  void runCsvExport(REPORT_ROWS);
}, []);

<RevenueSummaryCard rows={REPORT_ROWS} onExport={handleExport} />
```

### 3. Menyusun CSV ribuan baris secara sinkron di main thread dan lupa membersihkan worker

Dua kesalahan yang sering muncul berpasangan pada fitur ekspor laporan adalah mengeksekusi builder CSV langsung di event handler klik, atau ketika sudah pindah ke Web Worker lupa memanggil `worker.terminate()` setelah selesai maupun gagal.

```tsx
// Pseudo-code, tidak untuk dijalankan
function handleExportBlocking() {
  // Memblokir main thread dan membuat UI membeku
  const csv = buildBookingsCsv(hugeRows);
  downloadBlob(csv);
}

function handleExportLeaky() {
  const worker = new Worker(new URL('./csv-export.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event) => downloadBlob(event.data.csv);
  worker.postMessage(hugeRows); // Worker tidak pernah di-terminate!
}
```

**Akibatnya:** Versi sinkron membekukan UI selama ekspor berjalan (input delay `INP` langsung melonjak merah). Versi yang bocor meninggalkan thread worker aktif menumpuk di memori setiap kali admin mengunduh laporan harian atau saat error terjadi. **Kode benar:** gunakan helper `runCsvExport` yang memanggil `worker.terminate()` pada `onmessage`, `onerror`, dan blok `catch` sinkron.

### 4. Memosisikan baris virtual dengan `top` dan membiarkan kontainer tanpa tinggi tetap

Pada implementasi virtualizer buatan sendiri maupun saat mengubah CSS baris, tidak sedikit engineer menulis `style={{ top: virtualRow.start }}` atau melupakan `height` eksplisit pada kontainer viewport.

```tsx
// Pseudo-code, tidak untuk dijalankan
<div ref={parentRef} style={{ overflow: 'auto' }}>
  <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
    {virtualItems.map((vRow) => (
      <div key={vRow.key} style={{ position: 'absolute', top: `${vRow.start}px` }}>
        {rows[vRow.index]?.customerName}
      </div>
    ))}
  </div>
</div>
```

**Akibatnya:** Perubahan properti `top` memaksa browser menghitung ulang tahap Layout/Reflow alih-alih Composite GPU saat scroll berlangsung cepat, sementara kontainer tanpa tinggi tetap membuat viewport membentang penuh atau mendorong elemen footer ke bawah sehingga memicu pergeseran tata letak (`CLS`). **Kode benar:** tetapkan tinggi eksplisit pada `.scroll-viewport` (`height: 360px; overflow: auto;`) dan selalu geser baris dengan `transform: translateY(${virtualRow.start}px)`.

---

## Di dunia nyata

Di lingkungan SaaS B2B seperti **AntreRapi Console** yang melayani ratusan tenant seperti `salon-melati.antrerapi.test` dan `klinik-sehat.antrerapi.test`, beban performa biasanya terasa paling tajam pada tiga halaman operasional utama: daftar riwayat transaksi bulanan, papan log audit check-in pelanggan, serta layar ekspor tutup buku akhir bulan. Perangkat yang dipakai resepsionis di meja depan jarang berupa workstation pengembang terbaru; sering kali mereka menjalankan tab konsol bersamaan dengan aplikasi kasir atau chat WhatsApp Web di laptop berspesifikasi menengah dengan koneksi Wi-Fi cabang yang fluktuatif.

Alur kerja tim frontend yang matang untuk menangani keluhan "halaman riwayat terasa patah-patah saat tutup buku" biasanya mengikuti empat langkah disiplin. Pertama, engineer merekam profil interaksi nyata di DevTools menggunakan CPU throttling 4× untuk memisahkan apakah latensi terjadi saat mengetik catatan, saat scroll daftar, atau saat menekan tombol ekspor. Kedua, tim memindahkan input filter atau catatan lokal keluar dari parent yang membungkus tabel besar, lalu menstabilkan callback menuju komponen ringkasan omzet ter-memo. Ketiga, seluruh daftar riwayat ribuan baris diubah ke `@tanstack/react-virtual` dengan tinggi kontainer terukur sehingga jumlah node DOM turun drastis dari puluhan ribu menjadi belasan baris aktif. Keempat, ekspor laporan bulanan dipisahkan ke Web Worker khusus dengan aturan privasi `BR-05` dan integer Rupiah `BR-02` tetap terjamin, sementara chunk worker tersebut dipisah otomatis oleh Vite 8 saat production build.

Pendekatan serupa juga langsung berlaku ketika nanti Anda mengintegrasikan cache server [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) dan store UI [Zustand](../../../05-lampiran/glosarium.md#zustand) dalam skala multi-tenant: selector atomik menjaga komponen hanya berlangganan potongan state yang benar-benar dibaca, virtualization menahan biaya DOM untuk hasil query besar, dan Web Worker menjaga main thread tetap lapang untuk interaksi kritis resepsionis. Dengan kombinasi pengukuran RUM p75 dan gerbang performa di CI, performa bukan lagi kegiatan "pembersihan darurat" menjelang peluncuran, melainkan kebiasaan arsitektur sehari-hari.

---

## Latihan

Seluruh latihan mandiri beserta kunci solusi dan suite pengujiannya tersedia di direktori `solusi/latihan-1/` hingga `solusi/latihan-4/`. Kerjakan secara berurutan agar mental model Anda terbangun dari fungsi murni ke komponen UI teroptimasi.

1. **[Dasar]** Implementasikan fungsi murni `checkVitalsBudget(input)` di `solusi/latihan-1/src/vitals-budget.ts` untuk memeriksa apakah sampel metrik masih memenuhi anggaran `LCP <= 2500 ms`, `INP <= 200 ms`, dan `CLS <= 0.1`.
   - *Kriteria selesai:* Mengembalikan `{ passed: true, violations: [] }` saat seluruh metrik berada di batas hijau, mengembalikan `passed: false` beserta pesan pelanggaran spesifik (`'LCP melebihi 2500ms'`, `'INP melebihi 200ms'`, `'CLS melebihi 0.1'`) bila melampaui ambang, dan lulus `pnpm run typecheck && pnpm test` di `solusi/latihan-1/`.
2. **[Dasar]** Bangun pembentuk CSV RFC 4180 `buildCsv(rows)` beserta masking nomor telepon (`BR-05`) di `solusi/latihan-2/src/csv-builder.ts` tanpa bergantung pada React atau DOM.
   - *Kriteria selesai:* Header berisi `id,customer,phone,total_rupiah`, pemisah baris memakai `\r\n`, sel yang mengandung koma atau kutip ganda seperti `'Ayu, "Melati"'` di-escape menjadi `'"Ayu, ""Melati"""'`, nomor `'081234568901'` ter-mask menjadi `'0812-****-8901'`, nominal integer `150000` tetap utuh, dan lulus `pnpm run typecheck && pnpm test` di `solusi/latihan-2/`.
3. **[Menengah]** Isolasi re-render komponen anak `RowList` pada `MemoizedRowList` di `solusi/latihan-3/src/memoized-row-list.tsx` dengan memadukan `memo` dan `useCallback` sehingga pengetikan pada input `Catatan` tidak me-render ulang daftar.
   - *Kriteria selesai:* Nilai penghitung render `onChildRender` tetap `1` sebelum dan sesudah `userEvent.type` mengetik `'abc'` ke input berlabel `Catatan`, item tetap dapat dipilih untuk memperbarui elemen `role="status"`, dan lulus `pnpm run typecheck && pnpm test` di `solusi/latihan-3/`.
4. **[Tantangan]** Bangun komponen `VirtualizedQueue` untuk 2.000 item antrean menggunakan `@tanstack/react-virtual` (`useVirtualizer`) di `solusi/latihan-4/src/virtualized-queue.tsx` lengkap dengan `initialRect` dan penjaga `ResizeObserver` untuk lingkungan `happy-dom`.
   - *Kriteria selesai:* Baris memakai `data-testid="vq-row"` dan diposisikan memakai `transform: translateY(...)`, jumlah node `[data-testid="vq-row"]` di DOM lebih dari `0` dan kurang dari `25` meski menerima 2.000 item, serta lulus `pnpm run typecheck && pnpm test` di `solusi/latihan-4/`.

---

## Ringkasan

- Selalu ukur terlebih dahulu dengan **React DevTools Profiler** (untuk re-render komponen) dan **Browser Performance Panel** (untuk layout, paint, serta long task sinkron) sebelum menulis kode optimasi.
- Pahami anggaran **Core Web Vitals** (`LCP <= 2500 ms`, `INP <= 200 ms`, `CLS <= 0.1`) sebagai standar kualitas nyata pada persentil ke-75 perangkat pengguna, bukan sekadar angka di laptop pengembang.
- Prioritaskan **state colocation** dan komposisi `children` sebelum membungkus komponen dengan `memo`, serta pastikan callback dan nilai turunan menjaga **referential equality** lewat `useCallback` dan `useMemo` ketika memang diperlukan.
- Patuhi **Rules of React** agar kode siap memanfaatkan auto-memoization build-time dari **React Compiler** tanpa mengandalkan `PureComponent` atau `shouldComponentUpdate` manual yang rapuh.
- Gunakan **`@tanstack/react-virtual`** (`useVirtualizer`) untuk daftar besar (`> 100` baris) dengan `transform: translateY(...)`, `initialRect`, kontainer berdimensi tetap dan aksesibel (`role="region"`), serta fallback `ResizeObserver`.
- Pindahkan komputasi sinkron berat seperti ekspor CSV ribuan baris ke **Web Worker** memakai fungsi domain murni (`BR-02` dan `BR-05`), lalu pastikan `worker.terminate()` dipanggil pada jalur sukses, error, maupun exception sinkron.
- Uji performa melalui properti struktural yang deterministik di Vitest—jumlah node DOM tervirtualisasi, jumlah panggilan render, pemanggilan `terminate()` melalui `WorkerFactory`, dan evaluator anggaran Web Vitals.

---

## Referensi resmi

- [React Documentation · `<Profiler>` API](https://react.dev/reference/react/Profiler)
- [React Documentation · React Compiler Overview](https://react.dev/learn/react-compiler)
- [React Documentation · `memo`, `useMemo`, dan `useCallback`](https://react.dev/reference/react/memo)
- [TanStack Virtual · Documentation & API Reference](https://tanstack.com/virtual/latest)
- [web.dev · Web Vitals & INP Optimization](https://web.dev/articles/vitals)
- [MDN Web Docs · Using Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)
- [Vite Documentation · Web Workers Support](https://vite.dev/guide/features#web-workers)
- [Vitest Documentation · Configuration & Testing Guide](https://vitest.dev/config/)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2 & M5):

- [ ] Daftar riwayat antrean panjang dan kalender staf mempertahankan `INP <= 200 ms` tanpa re-render berantai saat filter maupun catatan lokal berubah.
- [ ] Ekspor laporan transaksi AntreRapi di akhir periode dijalankan di Web Worker dengan pembersihan `worker.terminate()`, format integer Rupiah (`BR-02`), dan nomor telepon pelanggan ter-mask (`BR-05`).
- [ ] Audit produksi akhir bersama React Compiler dan bundle budget selesai tanpa warning build serta memenuhi target Core Web Vitals (Milestone M5).

---

← [11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [13 · Autentikasi & manajemen sesi browser](../../bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/README.md) →
