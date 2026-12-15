# Modul 12 · Performa rendering & pengalaman pengguna

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md), [Virtualization](../../../05-lampiran/glosarium.md#virtualization), [Web Worker](../../../05-lampiran/glosarium.md#web-worker), Node.js `>= 26`, dan pnpm `>= 10`

Konsol operasional **AntreRapi** (`PT Antre Rapi Nusantara`) yang sudah terisi ribuan riwayat transaksi bulanan bisa terasa lambat jika seluruh 5.000 baris di-render ke DOM sekaligus atau jika tombol ekspor CSV menyusun string raksasa secara sinkron di main thread. Akibatnya, metrik pengalaman pengguna lapangan ([LCP](../../../05-lampiran/glosarium.md#lcp), [INP](../../../05-lampiran/glosarium.md#inp), dan [CLS](../../../05-lampiran/glosarium.md#cls)) langsung memerah.

Modul ini membahas cara membedakan masalah re-render vs layout berat lewat React DevTools Profiler, batas kapan [memoization](../../../05-lampiran/glosarium.md#memoization) manual (`memo`, `useMemo`, `useCallback`) tetap berguna di era [React Compiler](../../../05-lampiran/glosarium.md#react-compiler), **list virtualization** dengan `@tanstack/react-virtual`, **Web Worker** untuk ekspor CSV tanpa memblokir UI, serta kode legacy `PureComponent` / `shouldComponentUpdate`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan bottleneck akibat **re-render komponen** dari bottleneck **layout/komputasi berat** memakai React DevTools Profiler dan metrik **Core Web Vitals** (`LCP <= 2500ms`, `INP <= 200ms`, `CLS <= 0.1`).
2. Menerapkan `memo`, `useMemo`, dan `useCallback` secara terukur pada boundary mahal sembari mengenali peran **React Compiler** sebagai auto-memoization build-time.
3. Mengimplementasikan **list virtualization** menggunakan `@tanstack/react-virtual` (`useVirtualizer`) agar 5.000 baris transaksi hanya me-render `< 30` node DOM.
4. Memindahkan komputasi berat seperti pembuatan CSV ribuan baris ke **Web Worker** di luar main thread lalu membersihkan worker lewat `worker.terminate()`.
5. Membaca pola optimasi React kelas lama berbasis **`PureComponent`** dan **`shouldComponentUpdate`** serta memigrasikannya ke functional component modern.

---

## Konsep

```mermaid
flowchart LR
    A["5.000 Baris AntreRapi"] --> B["useVirtualizer (@tanstack/react-virtual)"]
    B -->|"Hanya ~12-20 baris terlihat"| C["Main Thread UI (INP <= 200ms)"]
    A -->|"Ekspor CSV"| D["Web Worker (csv-export.worker.ts)"]
    D -->|"postMessage + terminate()"| C
    E["Input Catatan Cepat"] -.->|"Terisolasi via memo + useCallback"| F["RevenueSummaryCard (0 extra render)"]
```

### Masalah yang diselesaikan

Tanpa pengukuran profiler terlebih dahulu, developer sering membungkus semua komponen dengan `memo` secara acak padahal penyebab lag sebenarnya adalah 5.000 node `<tr>` di DOM atau loop sinkron `buildBookingsCsv` selama 300ms di main thread. Menggabungkan virtualization untuk DOM besar dan Web Worker untuk komputasi sinkron menurunkan durasi commit dan menjaga interaksi pengguna tetap responsif.

### 1. Mengukur Bottleneck: Re-render vs Layout Berat

Sebelum mengoptimasi, pakai **React DevTools Profiler** (tab Flamegraph & Ranked) untuk melihat:

- **Re-render berlebihan:** Komponen dengan props stabil ikut re-render karena parent memperbarui state lokal tak terkait (misalnya `operatorNote`) atau mengirim callback baru di setiap render.
- **Layout & DOM berat:** Commit hanya terjadi sekali, tetapi browser butuh ratusan milidetik di tahap Style/Layout/Paint karena jumlah node DOM terlalu besar (`>= 1.500` node) atau eksekusi script sinkron di main thread membuat `INP > 200ms`.

### 2. Memoization Manual vs React Compiler

**React Compiler** (stabil di ekosistem React 19) otomatis me-memoize komponen dan nilai yang memenuhi Rules of React saat build. Namun, `memo`, `useMemo`, dan `useCallback` tetap penting Anda kuasai karena dua alasan: (a) banyak proyek enterprise masih memelihara build tanpa compiler aktif, dan (b) saat meneruskan callback atau array turunan ke komponen pihak ketiga atau efek berbiaya tinggi, menjaga [referential equality](../../../05-lampiran/glosarium.md#referential-equality) memastikan komponen anak tidak membuang hasil render sebelumnya.

### 3. List Virtualization & Web Worker untuk Ekspor CSV

- **`useVirtualizer` (`@tanstack/react-virtual`):** Hanya menghitung posisi Y baris yang masuk ke jendela viewport (`height: 360px` + `overscan: 5`), sehingga daftar 5.000 item cukup membuat ~15 elemen DOM di layar.
- **Web Worker (`csv-export.worker.ts`):** Menerima array baris lewat `postMessage`, menyusun CSV RFC 4180 beserta masking telepon (`BR-05`) di thread terpisah, lalu `runCsvExport` memanggil `worker.terminate()` setelah selesai agar memori thread segera dilepas.

### Legacy Bridge Note

Pada React 15–16 berbasis Class Component, penghematan render ditulis dengan mewarisi `React.PureComponent` atau meng-override `shouldComponentUpdate`:

```tsx
// Pseudo-code, tidak untuk dijalankan
class LegacySummary extends React.PureComponent<{ total: number }> {
  render() {
    return <p>{this.props.total}</p>;
  }
}
```

`PureComponent` hanya melakukan shallow comparison seluruh `props` dan `state`. Di React 19, fungsinya digantikan oleh `memo(...)` (atau otomatis oleh React Compiler), sementara state turunan cukup memakai `useMemo`.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m12-rendering-perf`) memadukan `useVirtualizer`, `memo` + `useMemo` + `useCallback`, Web Worker CSV, serta evaluator anggaran Core Web Vitals.

### Langkah 1 · Virtualized List & Komponen Memo (`RevenueSummaryCard`)

```tsx
// File: src/components/virtual-booking-table.tsx
// ...
export function VirtualBookingTable({ rows }: { rows: readonly BookingReportRow[] }) {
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
// ...
```

### Langkah 2 · Web Worker & Pembungkus `runCsvExport`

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

```typescript
// File: src/lib/run-csv-export.ts
// ...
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

### Langkah 3 · Evaluator Core Web Vitals

```typescript
// File: src/domain/booking-report.ts
// ...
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

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-2-state-data-dan-ui/12-performa-rendering-dan-pengalaman-pengguna/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 12 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan langsung menambahkan `memo` ke seluruh komponen tanpa profil nyata. Prioritaskan perbaikan arsitektur terlebih dahulu—turunkan state lokal sedekat mungkin ke input, virtualisasi daftar `> 100` baris, dan pindahkan komputasi sinkron berat ke Web Worker—karena biaya `memo` berlebih lebih mahal daripada render ringkas.

- **Selalu panggil `worker.terminate()` setelah ekspor selesai atau gagal:** Mencegah kebocoran memori worker thread di tab yang dibuka seharian oleh resepsionis.
- **Berikan `initialRect` pada `useVirtualizer` bila diperlukan untuk SSR/test:** Memastikan pengukuran awal deterministik di lingkungan tanpa layout engine penuh seperti `happy-dom`.
- **Pantau anggaran Core Web Vitals:** Jaga `LCP <= 2500ms`, `INP <= 200ms`, dan `CLS <= 0.1` pada persentil ke-75.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membungkus komponen anak dengan `memo(Child)` sambil meneruskan inline arrow function `onExport={() => handleExport()}` di setiap render parent akan membatalkan seluruh efek `memo` karena referensi fungsi baru tercipta di setiap render.

### 1. Me-render ribuan baris tabel langsung tanpa virtualization

```tsx
// Pseudo-code, tidak untuk dijalankan
<tbody>{rows.map((r) => <tr key={r.id}>...</tr>)}</tbody> // 5.000 baris = puluhan ribu node DOM!
```

**Akibatnya:** Browser membeku saat mount maupun saat scroll dan `INP` melonjak jauh di atas `200ms`. **Perbaikannya:**

```tsx
// Kode benar: hanya baris di viewport + overscan yang di-render
{virtualizer.getVirtualItems().map((vRow) => (
  <div key={rows[vRow.index]!.id} style={{ transform: `translateY(${vRow.start}px)` }}>
    {rows[vRow.index]!.customerName}
  </div>
))}
```

### 2. Lupa me-memoize callback yang dikirim ke komponen `memo`

```tsx
// Pseudo-code, tidak untuk dijalankan
<RevenueSummaryCard rows={rows} onExport={() => exportNow()} /> // Referensi onExport selalu baru!
```

**Akibatnya:** `RevenueSummaryCard` tetap ikut re-render setiap kali `operatorNote` diketik. **Perbaikannya:**

```tsx
// Kode benar: stabilkan referensi callback dengan useCallback
const handleExport = useCallback(() => {
  void runCsvExport(rows);
}, [rows]);
<RevenueSummaryCard rows={rows} onExport={handleExport} />
```

---

## Di dunia nyata

Laporan transaksi bulanan, log audit, dan daftar ribuan antrean pelanggan adalah fitur wajib di aplikasi SaaS B2B seperti AntreRapi. Dengan memadukan `@tanstack/react-virtual`, isolasi komponen ter-profiler, dan ekspor CSV berbasis Web Worker, meja resepsionis tetap gesit pada perangkat laptop kasir berspesifikasi menengah.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Implementasikan fungsi `checkVitalsBudget` untuk memeriksa anggaran `LCP <= 2500ms`, `INP <= 200ms`, dan `CLS <= 0.1` (`solusi/latihan-1/`).
   - *Kriteria selesai:* Mengembalikan `passed: true` di batas hijau dan daftar pelanggaran spesifik bila melewati ambang.
2. **[Dasar]** Buat pembentuk CSV RFC 4180 beserta masking telepon (`BR-05`) di luar UI (`solusi/latihan-2/`).
   - *Kriteria selesai:* Teks mengandung koma dan kutip di-escape benar (`""`) serta telepon ter-mask `0812-****-8901`.
3. **[Menengah]** Isolasi re-render `RowList` memakai `memo` dan `useCallback` ketika input `Catatan` di parent berubah (`solusi/latihan-3/`).
   - *Kriteria selesai:* Penghitung render `RowList` tetap `1` setelah user mengetik `'abc'` pada input catatan.
4. **[Tantangan]** Bangun `VirtualizedQueue` untuk 2.000 item menggunakan `@tanstack/react-virtual` (`solusi/latihan-4/`).
   - *Kriteria selesai:* Jumlah elemen `[data-testid="vq-row"]` di DOM kurang dari 25 baris dan lulus `pnpm test`.

---

## Ringkasan

- Ukur dengan **React DevTools Profiler** sebelum mengoptimasi agar tepat sasaran antara re-render vs DOM/komputasi berat.
- Gunakan **`@tanstack/react-virtual`** (dibungkus `memo` serta `role="region"` pada kontainer gulir) untuk menjaga jumlah node DOM tetap kecil pada daftar ribuan item.
- Pindahkan tugas berat seperti pembuatan CSV ribuan baris ke **Web Worker** dengan pembersihan `worker.terminate()` baik saat sukses, error, maupun exception sinkron.
- Pantau anggaran **Core Web Vitals** (`LCP <= 2500 ms`, `INP <= 200 ms`, `CLS <= 0.1`) sebagai gerbang kualitas pengalaman pengguna.

---

## Referensi resmi

- [React DevTools Profiler & Performance](https://react.dev/reference/react/Profiler)
- [React Compiler Overview](https://react.dev/learn/react-compiler)
- [TanStack Virtual Documentation](https://tanstack.com/virtual/latest)
- [web.dev Core Web Vitals](https://web.dev/articles/vitals)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2 & M5):

- [ ] Daftar riwayat antrean panjang dan kalender mempertahankan `INP <= 200ms` tanpa re-render berantai.
- [ ] Ekspor laporan transaksi AntreRapi di akhir periode dijalankan di Web Worker dengan integer IDR (`BR-02`) dan telepon ter-mask (`BR-05`).

---

← [11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [13 · Autentikasi & manajemen sesi browser](../../bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/README.md) →
