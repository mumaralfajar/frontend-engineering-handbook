# Modul 28 · Canvas, Data Visualization & Rich Interactive Editor

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±5 jam  
> **Prasyarat:** Menguasai `useRef`, performa rendering (Modul 12), serta aksesibilitas WCAG 2.2 AA.

Modul ini membedah cara mengintegrasikan API grafis imperatif browser—khususnya HTML5 Canvas 2D, grafik okupansi real-time, serta editor jadwal interaktif bergaya drag-and-drop—ke dalam arsitektur deklaratif React 19.3 tanpa mengorbankan performa 60fps, kebersihan manajemen memori, maupun kepatuhan aksesibilitas WCAG 2.2 AA pada konsol operasional AntreRapi.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan kasus penggunaan DOM/HTML, SVG, HTML5 Canvas 2D, dan WebGL beserta dampak masing-masing terhadap [Critical Rendering Path](../../../05-lampiran/glosarium.md#crp), memori browser, dan [INP](../../../05-lampiran/glosarium.md#inp).
2. Merancang integrasi library non-React dan HTML5 Canvas 2D menggunakan fungsi cleanup dari `ref` callback React 19 secara deterministik, termasuk ketahanan terhadap pemanggilan ganda di `StrictMode`.
3. Mengonfigurasi ukuran backing buffer Canvas agar tetap tajam pada layar HiDPI memakai `window.devicePixelRatio` serta menyesuaikan dimensi secara responsif tanpa distorsi koordinat logis.
4. Membuat engine interaksi penjadwalan (drag pointer dan snap-to-grid 15 menit) yang memisahkan pembaruan visual frekuensi tinggi dari commit state React sehingga tidak memicu badai re-render.
5. Menyediakan alternatif kontrol keyboard penuh, pengumuman `aria-live="polite"`, semantik `<figure>`/`<figcaption>`, serta dukungan [prefers-reduced-motion](../../../05-lampiran/glosarium.md#prefers-reduced-motion) bagi komponen Canvas dan scheduler interaktif.
6. Menguji renderer Canvas 2D, pembersihan `ref` callback, pembulatan snap-to-grid, dan alur keyboard secara otomatis menggunakan Vitest 5 dan Testing Library tanpa ketergantungan pada browser penuh.

## Konsep

### Masalah yang diselesaikan

Model deklaratif React unggul untuk UI berbasis dokumen dan formulir bisnis: Anda mendeskripsikan tampilan berdasarkan state saat ini, lalu mesin [Reconciliation](../../../05-lampiran/glosarium.md#reconciliation) React Fiber menghitung diff dan memperbarui node DOM yang berubah. Namun, keunggulan ini berubah menjadi hambatan saat aplikasi harus menangani visualisasi data padat dan editor jadwal interaktif berfrekuensi tinggi di AntreRapi Console (`*.antrerapi.test`).

Pada dashboard okupansi klinik multi-cabang (`klinik-sehat.antrerapi.test`), resepsionis memantau utilisasi puluhan ruang perawatan sepanjang hari. Jika setiap batang grafik, titik kurva, dan garis bantu di-render sebagai `<div>` atau `<svg>` individual, jumlah node DOM membengkak cepat. Setiap filter atau update antrean memaksa browser menjalankan ulang kalkulasi style, [Layout / Reflow](../../../05-lampiran/glosarium.md#layout-reflow), dan Paint. Di sisi lain, saat resepsionis menggeser blok jadwal pasien, browser memancarkan `pointermove` 60–120 kali per detik. Memanggil `setState` pada seluruh daftar slot di setiap piksel memicu rekonsiliasi React puluhan kali per detik hanya untuk memindahkan satu elemen secara visual.

Persoalan kedua bersifat arsitektural: menjembatani dunia deklaratif React dengan API browser imperatif. React tidak mengelola piksel di dalam bitmap `<canvas>` maupun listener internal widget non-React. Tanpa batas kepemilikan yang tegas, aplikasi rentan mengalami kebocoran memori setelah unmount, state usang akibat [Stale closure](../../../05-lampiran/glosarium.md#stale-closure), serta regresi aksesibilitas yang membuat `<canvas>` tak terbaca oleh screen reader maupun keyboard.

### Memilih teknologi rendering: SVG, HTML/DOM, Canvas 2D, dan WebGL

Keputusan arsitektur paling mahal sebelum menulis kode grafis adalah memilih media rendering yang tepat berdasarkan cara browser memprosesnya:

- **HTML/DOM + CSS Grid** menyimpan setiap elemen di DOM sehingga otomatis mewarisi aksesibilitas, fokus keyboard, dan layout teks native. Ideal untuk kartu slot jadwal berukuran sedang (10–100 slot terlihat, atau dipadukan [Virtualization](../../../05-lampiran/glosarium.md#virtualization) untuk ribuan baris) dengan animasi GPU via `transform`.
- **SVG** bersifat retained-mode berbasis vektor XML yang tajam pada resolusi apa pun dan mendukung event per node. Kelemahannya adalah beban memori dan layout per node; lebih dari 1.000–2.000 elemen aktif yang beranimasi akan menaikkan [INP](../../../05-lampiran/glosarium.md#inp) secara drastis.
- **HTML5 Canvas 2D** bersifat immediate-mode berbasis bitmap raster. Browser hanya memelihara satu node DOM `<canvas>`, sementara kode Anda menggambar langsung ke buffer piksel. Menggambar ribuan batang okupansi tidak membebani tahap Layout. Konsekuensinya, Anda mengelola sendiri skalabilitas DPR, hit-testing manual, dan fallback teks/DOM agar lolos [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA.
- **WebGL / WebGPU** memakai akselerasi shader GPU untuk puluhan ribu hingga jutaan titik atau adegan 3D, tetapi menambah kompleksitas *context lost* dan batas context aktif.

| Kriteria | HTML / DOM | SVG | HTML5 Canvas 2D | WebGL / WebGPU |
|---|---|---|---|---|
| Model | Retained (DOM) | Retained (vektor) | Immediate (bitmap) | GPU pipeline |
| Kapasitas nyaman | < 500 terlihat | < 1.000 node dinamis | 1.000–20.000 primitif | > 50.000 titik / 3D |
| HiDPI | Otomatis | Otomatis | Perlu `devicePixelRatio` | Perlu DPR & viewport |
| Aksesibilitas | Sangat baik | Baik (`<title>`, focus) | Wajib fallback ARIA/DOM | Wajib fallback DOM |
| Contoh AntreRapi | Kartu slot jadwal | Ikon & KPI ringkas | Grafik okupansi padat | Tidak umum diperlukan |

Pendekatan hibrida sering kali optimal di production: pakai Canvas 2D untuk grafik okupansi padat, lalu dampingi elemen HTML semantik (daftar slot fokus keyboard dan `<figcaption>`) untuk interaksi manusia serta teknologi bantu.

### Sistem koordinat Canvas 2D, layar HiDPI, dan ResizeObserver

Canvas 2D tampak buram di layar Retina atau 4K jika kita mencampur dua pasang dimensi yang terpisah: **ukuran CSS** (ruang logis tata letak halaman dalam CSS pixel) dan **ukuran backing buffer** (`canvas.width` dan `canvas.height`, default `300 x 150` piksel fisik bitmap).

Pada layar dengan `window.devicePixelRatio = 2`, satu CSS pixel setara `2 x 2` piksel fisik. Jika ukuran CSS `480 x 160` memakai buffer `480 x 160`, browser meregangkan bitmap dua kali lipat dan memburamkan tepi lurus. Untuk mengatasinya:

1. Kalikan dimensi logis dengan `safeDpr = Math.max(1, devicePixelRatio)`. Batas bawah `1` mencegah zoom keluar ekstrem (`< 1`) menyusutkan buffer.
2. Panggil `ctx.save()`, lalu `ctx.scale(safeDpr, safeDpr)` (atau `ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0)`). Seluruh instruksi seperti `fillRect` tetap memakai koordinat logis CSS.
3. Bersihkan area via `ctx.clearRect(0, 0, logicalWidth, logicalHeight)` sebelum menggambar ulang, lalu tutup dengan `ctx.restore()`.

Menetapkan ulang `canvas.width` atau `canvas.height` secara implisit mereset seluruh state konteks 2D sekaligus menghapus piksel lama. Namun, menjaga pasangan `save()`/`scale()`/`clearRect()`/`restore()` tetap eksplisit melindungi kode saat kelak di-refactor agar buffer hanya diubah ketika ukuran benar-benar berganti.

Pada konsol responsif di mana sidebar bisa dilipat, `window.resize` tidak menangkap perubahan lebar kontainer. Pasang [ResizeObserver](../../../05-lampiran/glosarium.md#resize-observer) pada `<canvas>` atau `<figure>` pembungkusnya, lalu jadwalkan redraw lewat `requestAnimationFrame` agar perubahan ukuran bebas layout thrashing.

### Siklus hidup integrasi imperatif dengan ref callback cleanup React 19

Sebelum React 19, integrasi Canvas atau widget non-React umumnya memadukan `useRef` dan `useEffect`. Pendekatan itu memisahkan setup dari node DOM dan rawan gagal ketika `<canvas>` di-render kondisional (di dalam tab/modal) karena `ref.current` masih `null` saat mount pertama.

React 19 memungkinkan `ref` callback mengembalikan fungsi cleanup `() => void`. React menjalankan `ref(node)` segera setelah elemen terpasang, lalu otomatis mengeksekusi cleanup ketika elemen dilepas atau tepat sebelum memanggil referensi callback baru.

```mermaid
flowchart LR
    A["Komponen OccupancyCanvas"] -->|"ref callback (node)"| B["Hitung DPR dan panggil drawOccupancyChart"]
    B --> C["Gambar bitmap Canvas 2D dan pasang observer"]
    A -->|"prop data berubah / unmount"| D["Jalankan cleanup() dari return ref"]
    D --> E["Putus ResizeObserver / destroy() widget non-React"]
```

Apabila `ref` callback ditulis inline tanpa memoization, setiap re-render induk menciptakan fungsi baru sehingga React terus menjalankan cleanup dan setup ulang meski `data` tidak berubah. Membungkus `canvasRef` dengan `useCallback` membatasi teardown hanya saat dependensi nyata berubah atau saat unmount. Selain itu, React `StrictMode` di development menjalankan urutan mount → cleanup → mount ulang; pastikan setup dan cleanup bersifat simetris serta idempoten.

### Interaksi 60fps: pointer events, snap-to-grid, dan pemisahan state

Agar drag slot jadwal di AntreRapi terasa mulus pada 60Hz (16,67 ms/frame) maupun 120Hz (8,33 ms/frame), pisahkan interaksi menjadi dua jalur: **preview imperatif** selama drag dan **commit deklaratif** saat selesai.

```mermaid
flowchart TD
    P1["pointerdown pada slot jadwal"] --> P2["Simpan anchor awal dan aktifkan setPointerCapture"]
    P2 --> P3["pointermove (60-120 event per detik)"]
    P3 --> P4["snapSlotOffsetMinutes(deltaPx) tanpa setState"]
    P4 --> P5["Update GPU transform translateY via requestAnimationFrame"]
    P5 -->|"gerak lanjut"| P3
    P5 --> P6["pointerup atau pointercancel"]
    P6 --> P7["Commit startMinutes baru ke state React"]
    P7 --> P8["Perbarui aria-live dan kirim mutasi API"]
```

Pemisahan ini memberi empat manfaat langsung: (1) menghindari rekonsiliasi ulang seluruh daftar slot di setiap piksel gerakan; (2) memindahkan elemen melalui `transform: translateY(...)` di tahap [Composite](../../../05-lampiran/glosarium.md#composite) GPU alih-alih memicu Layout/Reflow seperti `style.top`; (3) mempertahankan penerimaan event saat kursor keluar kartu berkat `setPointerCapture(pointerId)` serta memulihkan posisi pada `pointercancel`; dan (4) mengisolasi kalkulasi snap-to-grid 15 menit beserta clamping jam operasional (08:00–17:00) sebagai [Pure function](../../../05-lampiran/glosarium.md#pure-function) yang cepat diuji di Vitest.

Untuk konsistensi domain Indonesia, simpan timestamp jadwal dalam **UTC ISO-8601** (misalnya `2026-12-23T02:00:00Z`) dan format saat tampilan ke zona cabang (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) memakai `Intl.DateTimeFormat('id-ID', { timeZone })`. Nilai uang muka (DP) dan pendapatan pada tooltip grafik disimpan sebagai integer Rupiah bebas floating-point lalu diformat dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.

### Pola rich interactive editor: Command pattern, Undo/Redo, dan resolusi konflik

Saat staf mengelola puluhan jadwal per hari, kebutuhan **Undo/Redo** dan **conflict handling** muncul secara alami. Dengan [Command pattern](../../../05-lampiran/glosarium.md#command-pattern), setiap perubahan dibungkus sebagai objek immutable berisi `apply` dan `revert`. Karena kita memanfaatkan [Immutability](../../../05-lampiran/glosarium.md#immutability) dan [Structural sharing](../../../05-lampiran/glosarium.md#structural-sharing), menggeser satu slot dari 100 slot hanya mengalokasikan satu objek baru sehingga riwayat 50 langkah Undo sangat hemat memori.

```ts
// Contoh konseptual: riwayat Undo/Redo immutable dengan Command pattern
interface SchedulerCommand<TState> {
  readonly label: string;
  apply(state: TState): TState;
  revert(state: TState): TState;
}

function pushCommand<TState>(
  history: { readonly past: readonly SchedulerCommand<TState>[]; readonly present: TState },
  command: SchedulerCommand<TState>,
  maxDepth = 50,
) {
  const nextPresent = command.apply(history.present);
  const nextPast = [...history.past.slice(-(maxDepth - 1)), command];
  return { past: nextPast, present: nextPresent, future: [] as readonly SchedulerCommand<TState>[] };
}
```

Batasi `maxDepth` agar sesi konsol 10 jam tidak membocorkan memori. Untuk kolaborasi multi-resepsionis, kirim `Idempotency-Key` pada setiap mutasi commit dan rollback optimistis bila server membalas `409 Conflict` (`ProblemDetails` RFC 9457). Pada skala ribuan blok atau ratusan ribu titik data, gabungkan viewport culling dan pindahkan agregasi histogram ke [Web Worker](../../../05-lampiran/glosarium.md#web-worker) agar main thread tetap responsif.

### Aksesibilitas Canvas dan scheduler interaktif (WCAG 2.2 AA)

Elemen `<canvas>` bersifat opak bagi screen reader, sedangkan drag-and-drop khusus mouse melanggar **WCAG 2.2 SC 2.5.7 (Dragging Movements)**. Empat kontrol aksesibilitas wajib hadir:

1. **Semantik Canvas:** Bungkus `<canvas>` dalam `<figure>` dengan `aria-label` dan `<figcaption>` berisi ringkasan angka nyata; sediakan tabel `<table>` pendamping untuk dataset kompleks.
2. **Navigasi keyboard penuh:** Beri `tabIndex={0}` (atau pola [Roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex) untuk grid padat), tangani tombol panah dengan `e.preventDefault()`, serta sediakan tombol aksi eksplisit (`Geser +15m`).
3. **Wilayah `aria-live`:** Umumkan hasil pergeseran slot di `<p role="status" aria-live="polite">` agar pengguna screen reader mendapat konfirmasi tanpa mengganggu alur baca.
4. **Sensitivitas gerak & kontras:** Hormati `@media (prefers-reduced-motion: reduce)` serta jaga rasio kontras teks `>= 4.5:1` dan grafis non-teks `>= 3:1`.

### Legacy Bridge Note

Aplikasi React legacy (CRA/Webpack 4 atau React 16–18) kerap menyimpan pola integrasi rapuh yang perlu dimigrasikan bertahap:

- **Wrapper class component:** Plugin jQuery atau grafik imperatif dahulu memakai `componentDidMount`, `componentDidUpdate`, dan `componentWillUnmount`. Pindahkan inisialisasi serta `instance.destroy()` ke `ref` callback React 19 memakai adapter `bindImperativeWidget` (lihat Latihan 4).
- **Manipulasi tanggal `moment.js`:** Ganti kalkulasi tanggal manual rawan selisih zona waktu dengan aritmetika menit/UTC murni serta `Intl.DateTimeFormat('id-ID', { timeZone })` di layer tampilan.
- **SVG/DOM chart berat tanpa virtualisasi:** Alihkan grafik terpadat ke Canvas 2D dengan `<figcaption>` aksesibel dan `ResizeObserver`, sementara tabel tetap di-virtualisasi.
- **`useMemo`/`useCallback` berlebihan tanpa [React Compiler](../../../05-lampiran/glosarium.md#react-compiler):** Hapus memoization kalkulasi UI biasa saat Compiler aktif. Kasus khusus tetap berlaku pada batas kontrak imperatif seperti `canvasRef` yang mengontrol siklus cleanup dan re-mount.

## Praktik

Pada bagian praktik ini, kita akan menelusuri implementasi referensi AntreRapi Console di folder `./kode/` yang dibangun dengan React 19.3.1, Vite 8.4.2, TypeScript 7.0.2 strict (`noUncheckedIndexedAccess` dan `exactOptionalPropertyTypes`), serta Vitest 5.1.2 dengan lingkungan `jsdom`. Setiap berkas sumber memakai header `File:` eksplisit agar dapat diverifikasi otomatis oleh skrip `uji.ps1`.

### Langkah 1 · Siapkan titik masuk aplikasi, konfigurasi Vite 8, dan styling dasar

Kita mulai dari berkas konfigurasi pengujian serta shell HTML dan CSS aplikasi. Konfigurasi `vite.config.ts` menggabungkan `@vitejs/plugin-react` dan runner Vitest dengan lingkungan `jsdom` sehingga pengujian komponen React dan mock `HTMLCanvasElement.prototype.getContext` berjalan cepat di Node.js.

```ts
// File: vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

Berkas `index.html` menetapkan atribut bahasa `lang="id"` (penting agar screen reader melafalkan teks bahasa Indonesia dengan benar) dan memuat entrypoint Vite `src/main.tsx`.

```html
<!-- File: index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AntreRapi — Canvas, Data Visualization & Interactive Scheduler</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Entrypoint `src/main.tsx` membungkus `<App />` dengan `<StrictMode>` sehingga setiap ketidakkonsistenan setup/cleanup `ref` callback langsung teruji melalui siklus mount ganda selama development.

```tsx
// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

Gaya dasar pada `src/styles.css` menjaga layout satu kolom rapi, kontras warna tinggi antara latar putih `#ffffff`, teks gelap `#0f172a`, dan tombol aksi `#0284c7`, serta ukuran padding tombol yang nyaman disentuh.

```css
/* File: src/styles.css */
:root {
  color-scheme: light;
  font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
  background: #f8fafc;
  color: #0f172a;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
}

.shell {
  max-width: 920px;
  margin: 0 auto;
  padding: 2rem 1.25rem;
}

.panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.25rem;
  margin-bottom: 1rem;
}

.slot-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.65rem 0.9rem;
  margin-bottom: 0.5rem;
  background: #f8fafc;
}

button {
  border: 1px solid #0284c7;
  background: #0284c7;
  color: #ffffff;
  padding: 0.35rem 0.75rem;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
}
```

### Langkah 2 · Bangun renderer grafik okupansi Canvas 2D dengan dukungan HiDPI

Logika penggambaran Canvas diisolasi penuh di `src/canvas/queue-chart.ts` sebagai fungsi TypeScript murni yang tidak mengimpor React. Pemisahan ini memudahkan pengujian unit, penggunaan ulang di luar React, serta menjaga batas arsitektur antara domain grafis imperatif dan pohon komponen.

```ts
// File: src/canvas/queue-chart.ts
export interface HourlyOccupancy {
  readonly hourLabel: string;
  readonly count: number;
}

export function drawOccupancyChart(
  canvas: HTMLCanvasElement,
  data: readonly HourlyOccupancy[],
  dpr = 1,
): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const logicalWidth = 480;
  const logicalHeight = 160;
  canvas.width = logicalWidth * dpr;
  canvas.height = logicalHeight * dpr;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, logicalWidth, logicalHeight);

  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const barWidth = Math.floor((logicalWidth - 40) / Math.max(1, data.length));

  data.forEach((item, index) => {
    const barHeight = Math.round((item.count / maxCount) * 110);
    const x = 20 + index * barWidth;
    const y = logicalHeight - 24 - barHeight;
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(x + 4, y, Math.max(8, barWidth - 8), barHeight);
  });

  ctx.restore();
  return true;
}
```

Cermati beberapa detail desain penting pada fungsi `drawOccupancyChart` di atas:

- Pengecekan `if (!ctx) return false;` menjaga agar kode gagal dengan aman bila dijalankan pada lingkungan tanpa dukungan konteks 2D (misalnya saat test tidak mem-mock `getContext`).
- Nilai `maxCount` dan pembagi panjang `data.length` memakai batas minimum `1` untuk mencegah pembagian dengan nol ketika array data masih kosong.
- Ukuran backing buffer `canvas.width` dan `canvas.height` dikalikan `dpr`, sedangkan koordinat `fillRect` tetap memakai ukuran logis `480 x 160` berkat `ctx.scale(dpr, dpr)`.

### Langkah 3 · Bungkus Canvas ke komponen React 19 memakai ref callback cleanup

Selanjutnya, kita menjembatani fungsi imperatif tadi ke React 19 melalui `src/components/occupancy-canvas.tsx`. Di sini `canvasRef` mengembalikan fungsi cleanup langsung sehingga React mengeksekusi `onCleanup?.()` saat komponen dilepas atau sebelum setup ulang akibat perubahan `data`.

```tsx
// File: src/components/occupancy-canvas.tsx
import { useCallback } from 'react';
import { drawOccupancyChart, type HourlyOccupancy } from '../canvas/queue-chart.ts';

export function OccupancyCanvas({
  data,
  onCleanup,
}: {
  data: readonly HourlyOccupancy[];
  onCleanup?: () => void;
}) {
  const canvasRef = useCallback(
    (node: HTMLCanvasElement | null) => {
      if (!node) return;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      drawOccupancyChart(node, data, dpr);
      return () => {
        onCleanup?.();
      };
    },
    [data, onCleanup],
  );

  return (
    <figure>
      <canvas
        ref={canvasRef}
        aria-label="Grafik okupansi antrean per jam"
        style={{ width: '100%', maxWidth: '480px', height: '160px', border: '1px solid #cbd5e1' }}
      />
      <figcaption>Okupansi jam sibuk: {data.map((d) => `${d.hourLabel} (${d.count})`).join(', ')}</figcaption>
    </figure>
  );
}
```

Perhatikan bagaimana aspek aksesibilitas langsung menyatu dengan struktur komponen: `<canvas>` diberi `aria-label`, lalu seluruh ringkasan angka okupansi ditampilkan secara semantik di dalam `<figcaption>`. Pengguna screen reader maupun pengunjung dengan koneksi grafis bermasalah tetap memperoleh informasi penuh yang identik dengan gambar grafik.

### Langkah 4 · Buat engine snap-to-grid 15 menit yang murni dan immutable

Pada `src/scheduler/slot-drag-engine.ts`, seluruh aturan batas jam operasional (`08:00` hingga `17:00`), pembulatan kelipatan 15 menit, pemformatan label `WIB`, serta pergeseran slot secara immutable ditulis tanpa ketergantungan framework.

```ts
// File: src/scheduler/slot-drag-engine.ts
export interface SchedulerSlot {
  readonly id: string;
  readonly patientName: string;
  readonly startMinutes: number;
}

export function snapMinutesToGrid(rawMinutes: number, stepMinutes = 15): number {
  const clamped = Math.max(8 * 60, Math.min(17 * 60, rawMinutes));
  return Math.round(clamped / stepMinutes) * stepMinutes;
}

export function formatMinutesLabel(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
    .toString()
    .padStart(2, '0');
  const mins = (totalMinutes % 60).toString().padStart(2, '0');
  return `${hours}:${mins} WIB`;
}

export function shiftSlotMinutes(
  slots: readonly SchedulerSlot[],
  slotId: string,
  deltaMinutes: number,
): readonly SchedulerSlot[] {
  return slots.map((slot) =>
    slot.id === slotId
      ? { ...slot, startMinutes: snapMinutesToGrid(slot.startMinutes + deltaMinutes) }
      : slot,
  );
}
```

Penggunaan `readonly` pada interface `SchedulerSlot` dan tipe kembalian array `readonly SchedulerSlot[]` memaksa pemanggil mematuhi [Immutability](../../../05-lampiran/glosarium.md#immutability) sejak waktu kompilasi TypeScript 7.0 strict. Karena `shiftSlotMinutes` hanya membuat objek baru untuk slot yang `id`-nya cocok, slot lain mempertahankan referensi memori aslinya (structural sharing).

### Langkah 5 · Rakit antarmuka scheduler aksesibel dengan keyboard dan aria-live

Berkas `src/app.tsx` menggabungkan `OccupancyCanvas` dan daftar slot jadwal yang bisa dioperasikan memakai tombol panah keyboard maupun tombol klik `+15m`. Setiap perpindahan slot secara otomatis memperbarui teks wilayah status `role="status"` dengan `aria-live="polite"`.

```tsx
// File: src/app.tsx
import { useState, type KeyboardEvent } from 'react';
import type { HourlyOccupancy } from './canvas/queue-chart.ts';
import { OccupancyCanvas } from './components/occupancy-canvas.tsx';
import {
  formatMinutesLabel,
  shiftSlotMinutes,
  type SchedulerSlot,
} from './scheduler/slot-drag-engine.ts';

const OCCUPANCY: readonly HourlyOccupancy[] = [
  { hourLabel: '08:00', count: 4 },
  { hourLabel: '09:00', count: 9 },
  { hourLabel: '10:00', count: 6 },
];

const INITIAL_SLOTS: readonly SchedulerSlot[] = [
  { id: 'SL-1', patientName: 'Siti Rahma', startMinutes: 9 * 60 },
  { id: 'SL-2', patientName: 'Budi Santoso', startMinutes: 10 * 60 },
];

export function App() {
  const [slots, setSlots] = useState<readonly SchedulerSlot[]>(INITIAL_SLOTS);
  const [announcement, setAnnouncement] = useState<string>('');

  function moveSlot(slotId: string, deltaMinutes: number) {
    setSlots((prev) => {
      const next = shiftSlotMinutes(prev, slotId, deltaMinutes);
      const updated = next.find((s) => s.id === slotId);
      if (updated) {
        setAnnouncement(`Jadwal ${updated.patientName} dipindah ke ${formatMinutesLabel(updated.startMinutes)}.`);
      }
      return next;
    });
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>, slotId: string) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      moveSlot(slotId, 15);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      moveSlot(slotId, -15);
    }
  }

  return (
    <main className="shell">
      <section className="panel">
        <h1>Canvas Okupansi &amp; Scheduler Interaktif AntreRapi</h1>
        <OccupancyCanvas data={OCCUPANCY} />
      </section>

      <section className="panel">
        <h2>Atur Slot Jadwal (Keyboard Panah / Tombol ±15 Menit)</h2>
        {slots.map((slot) => (
          <div
            key={slot.id}
            className="slot-row"
            tabIndex={0}
            aria-label={`Slot ${slot.patientName} ${formatMinutesLabel(slot.startMinutes)}`}
            onKeyDown={(e) => handleKeyDown(e, slot.id)}
          >
            <span>
              <strong>{slot.patientName}</strong> —{' '}
              <span data-testid={`time-${slot.id}`}>{formatMinutesLabel(slot.startMinutes)}</span>
            </span>
            <button type="button" onClick={() => moveSlot(slot.id, 15)}>
              Geser +15m ({slot.id})
            </button>
          </div>
        ))}
        <p role="status" aria-live="polite" data-testid="scheduler-live">
          {announcement}
        </p>
      </section>
    </main>
  );
}
```

### Langkah 6 · Tulis pengujian otomatis Canvas, cleanup ref, dan alur aria-live

Karena `jsdom` tidak mengimplementasikan rasterisasi grafis Canvas 2D secara native, suite `test/canvas-scheduler.test.tsx` menyuntikkan mock terbatas pada `HTMLCanvasElement.prototype.getContext` untuk memverifikasi kontrak gambar (`fillRect`, `save`, `scale`, `clearRect`, `restore`), pemanggilan cleanup ref saat `unmount()`, perhitungan dimensi buffer DPR `2`, serta pembaruan UI dan `aria-live` menggunakan `@testing-library/user-event`.

```tsx
// File: test/canvas-scheduler.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import { drawOccupancyChart } from '../src/canvas/queue-chart.ts';
import { OccupancyCanvas } from '../src/components/occupancy-canvas.tsx';
import { snapMinutesToGrid } from '../src/scheduler/slot-drag-engine.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 28 — Canvas, Snap-to-Grid & Keyboard Scheduler', () => {
  it('menggambar grafik Canvas 2D dengan skala DPR dan menjalankan ref cleanup saat unmount', () => {
    const fillRect = vi.fn();
    const clearRect = vi.fn();
    const scale = vi.fn();
    const save = vi.fn();
    const restore = vi.fn();

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillStyle: '',
      fillRect,
      clearRect,
      scale,
      save,
      restore,
    } as unknown as CanvasRenderingContext2D);

    const onCleanup = vi.fn();
    const { unmount } = render(
      <OccupancyCanvas data={[{ hourLabel: '08:00', count: 5 }]} onCleanup={onCleanup} />,
    );

    expect(fillRect).toHaveBeenCalledTimes(1);
    unmount();
    expect(onCleanup).toHaveBeenCalledTimes(1);

    const canvas = document.createElement('canvas');
    expect(drawOccupancyChart(canvas, [{ hourLabel: '09:00', count: 3 }], 2)).toBe(true);
    expect(canvas.width).toBe(960);
  });

  it('melakukan snap ke grid 15 menit dan memperbarui aria-live saat digeser', async () => {
    expect(snapMinutesToGrid(9 * 60 + 8)).toBe(9 * 60 + 15);

    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /geser \+15m \(sl-1\)/i }));
    expect(screen.getByTestId('time-SL-1').textContent).toBe('09:15 WIB');
    expect(screen.getByTestId('scheduler-live').textContent).toContain('09:15 WIB');
  });
});
```

### Menjalankan dan menguji

Pastikan Anda berada di dalam subfolder `kode/`, lalu jalankan instalasi dependensi, pengujian unit/komponen, serta skrip verifikasi menyeluruh `uji.ps1` yang turut menguji keempat proyek latihan di `solusi/`:

```powershell
cd 01-react/bagian-6-integrasi-dan-topik-khusus/28-canvas-data-visualization-dan-rich-interactive-editor/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran verifikasi yang diharapkan pada Node.js >= 26 dan pnpm >= 10:

```text
=== Menguji Modul 28 React · Canvas, Data Visualization & Interactive Scheduler ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Canvas HiDPI ref cleanup, snap-to-grid & keyboard aria-live terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 28 React).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan memanggil `setState` pada seluruh daftar slot di setiap event `pointermove`. Hitung offset snap-to-grid secara imperatif menggunakan `requestAnimationFrame` dan pratinjau `transform: translateY(...)` pada layer GPU, lalu commit perubahan ke state React hanya saat event `pointerup`.

Selain pemisahan jalur preview dan commit di atas, terapkan konvensi produksi berikut saat mengembangkan modul visualisasi data dan editor interaktif pada konsol multi-tenant:

- **Jaga kebersihan siklus hidup dan batas memori:** Setiap instance imperatif (`ResizeObserver`, `IntersectionObserver`, chart instance pihak ketiga, `requestAnimationFrame` ID, atau listener `pointermove`/`keydown` pada `window`) wajib dilepas di dalam fungsi cleanup yang dikembalikan oleh `ref` callback React 19. Jangan menaruh logika `destroy()` hanya pada event klik tombol tutup modal, karena pengguna dapat berpindah rute tanpa menekan tombol tersebut.
- **Patuhi stabilitas identitas `ref` callback:** Ketika `ref` callback melakukan setup berat atau memasang observer, bungkus dengan `useCallback` berdependensi minimal agar re-render komponen induk tidak terus-menerus membongkar lalu membangun ulang Canvas. Bila memakai props callback opsional seperti `onCleanup`, dokumentasikan agar pemanggil menstabilkan referensinya atau menyimpannya di dalam `ref` lokal agar tidak memicu siklus teardown palsu.
- **Terapkan *code splitting* untuk editor dan chart berat:** Library editor rich-text atau charting berukuran ratusan kilobyte (seperti ProseMirror/TipTap, ECharts, atau Konva) tidak boleh masuk ke bundle awal halaman login atau daftar antrean sederhana. Muat secara lazy via `React.lazy()` dan `<Suspense>` agar waktu [LCP](../../../05-lampiran/glosarium.md#lcp) halaman utama tetap ringan sesuai bundle budget CI.
- **Lindungi privasi data pada Canvas dan ekspor gambar ([UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)):** Data pribadi pelanggan (seperti nomor telepon penuh atau catatan medis klinik) tidak boleh digambar ke snapshot gambar yang mudah diunduh atau dibagikan tanpa izin. Gunakan nama tampilan ringkas atau nomor ter-mask (`0812-****-8901`) pada label tooltip grafik dan hasil ekspor PNG `canvas.toDataURL()`.
- **Standarkan perhitungan waktu dan uang:** Semua timestamp sumber jadwal wajib berupa UTC ISO-8601 dan diformat saat tampilan ke zona cabang (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`). Semua metrik nilai transaksi, omzet harian, atau uang muka (DP) pada tooltip grafik disimpan sebagai integer Rupiah dan diformat melalui `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.
- **Verifikasi visual dan aksesibilitas lintas layer:** Lengkapi unit test `jsdom` (seperti di `kode/test/canvas-scheduler.test.tsx`) dengan pengujian Playwright E2E + `@axe-core/playwright` untuk memastikan rasio kontras warna, keterbacaan `<figcaption>`, navigasi keyboard `Tab`/`ArrowUp`/`ArrowDown`, serta ketajaman Canvas pada viewport HiDPI (`deviceScaleFactor: 2`).

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membuat jadwal drag-and-drop yang hanya merespons mouse akan memblokir pengguna keyboard dan gagal lolos audit WCAG 2.2 AA (SC 2.5.7 Dragging Movements); selalu sertakan kontrol tombol panah (`ArrowUp`/`ArrowDown`) serta wilayah status `aria-live="polite"`.

Berikut empat kesalahan arsitektural yang paling sering memicu bug performa, kebocoran memori, maupun cacat visual di aplikasi produksi:

### 1. Memanggil `setState` di dalam handler `pointermove` tanpa throttling

```tsx
// Salah: memicu rekonsiliasi React 60-120 kali per detik selama drag
function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
  if (!draggingId) return;
  const deltaPx = event.clientY - startY;
  setSlots((prev) => shiftSlotMinutes(prev, draggingId, Math.round(deltaPx / 20) * 15));
}
```

**Akibatnya:** Setiap getaran tangan 1–2 piksel memicu salinan array baru, render ulang seluruh papan jadwal, dan lonjakan [INP](../../../05-lampiran/glosarium.md#inp) di perangkat kasir berspesifikasi sedang.

```tsx
// Benar: preview visual di GPU via rAF, commit ke state React saat pointerup
const previewOffsetRef = useRef(0);
const rafRef = useRef<number | null>(null);

function onPointerMove(event: React.PointerEvent<HTMLDivElement>, el: HTMLDivElement) {
  const deltaPx = event.clientY - startYRef.current;
  previewOffsetRef.current = Math.round(deltaPx / 20) * 20;
  if (rafRef.current !== null) return;
  rafRef.current = requestAnimationFrame(() => {
    el.style.transform = `translateY(${previewOffsetRef.current}px)`;
    rafRef.current = null;
  });
}

function onPointerUp(slotId: string, el: HTMLDivElement) {
  if (rafRef.current !== null) {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }
  el.style.transform = '';
  const deltaMinutes = (previewOffsetRef.current / 20) * 15;
  setSlots((prev) => shiftSlotMinutes(prev, slotId, deltaMinutes));
}
```

### 2. Mengatur ukuran Canvas hanya melalui CSS tanpa menyesuaikan backing buffer DPR

```tsx
// Salah: ukuran bitmap default browser tetap 300x150 piksel
<canvas ref={drawChart} style={{ width: '480px', height: '160px' }} />
```

**Akibatnya:** Rasio aspek grafik menjadi gepeng/tertarik (karena `480/160 = 3.0` berbeda dari `300/150 = 2.0`), dan pada layar Retina `devicePixelRatio = 2` seluruh tepi batang dan teks tampak kabur.

```ts
// Benar: sesuaikan backing buffer fisik dengan CSS size dan DPR aman (>= 1)
function syncCanvasHiDpi(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number) {
  const safeDpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssWidth * safeDpr);
  canvas.height = Math.round(cssHeight * safeDpr);
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
  return ctx;
}
```

### 3. Menggunakan `ref` callback inline tanpa memoization untuk setup observer atau chart berat

```tsx
// Salah: setiap state induk berubah, callback baru memicu cleanup & setup ulang penuh
<canvas
  ref={(node) => {
    if (!node) return;
    const observer = new ResizeObserver(() => redraw(node, data));
    observer.observe(node);
    return () => observer.disconnect();
  }}
/>
```

**Akibatnya:** Bahkan ketika jam dinding UI berdetak setiap detik atau modal tidak terkait dibuka, `ResizeObserver` terus-menerus diputus dan dibuat ulang tanpa alasan.

```tsx
// Benar: stabilkan identitas callback dengan useCallback
const canvasRef = useCallback(
  (node: HTMLCanvasElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(() => redraw(node, data));
    observer.observe(node);
    return () => observer.disconnect();
  },
  [data],
);
```

### 4. Memanggil updater state lain secara tidak murni atau gagal memeriksa batas array

```tsx
// Salah: mutasi array langsung dan tidak menjaga indeks ujung saat reorder keyboard
function moveUp(list: string[], index: number) {
  const temp = list[index]!;
  list[index] = list[index - 1]!; // Bug jika index === 0 (menulis undefined!)
  list[index - 1] = temp;
  return list; // Referensi sama: React dapat melewatkan re-render
}
```

**Akibatnya:** Menekan panah atas pada slot paling awal memasukkan `undefined` ke dalam array, dan mutasi langsung merusak perbandingan referensi React serta menghasilkan bug visual tersembunyi.

```ts
// Benar: fungsi murni immutable dengan penjagaan batas ujung eksplisit
function moveUpSafe<T>(list: readonly T[], index: number): readonly T[] {
  if (index <= 0 || index >= list.length) return list;
  const copy = [...list];
  const current = copy[index]!;
  copy[index] = copy[index - 1]!;
  copy[index - 1] = current;
  return copy;
}
```

### Catatan halus tentang updater `setSlots` pada `src/app.tsx`

Di dalam `kode/src/app.tsx`, `setAnnouncement(...)` dipanggil di dalam fungsi updater `setSlots((prev) => ...)`. Untuk contoh ringkas di modul ini perilaku tersebut berjalan baik karena `App` memanggil updater sekali per interaksi pengguna; namun pada aplikasi production dengan React `StrictMode`, fungsi updater *seharusnya tetap murni* tanpa memicu `setState` komponen lain di dalamnya (sebab `StrictMode` dapat menjalankan updater dua kali). Di production, hitung `next` terlebih dahulu di luar updater atau pindahkan pengumuman ke handler setelah commit perubahan.

## Di dunia nyata

Bayangkan operasional harian di sebuah tenant jaringan klinik kecantikan dan studio perawatan multi-cabang yang memakai AntreRapi Console—misalnya `klinik-sehat.antrerapi.test` dengan cabang di Jakarta Selatan (`Asia/Jakarta`), Denpasar (`Asia/Makassar`), dan Jayapura (`Asia/Jayapura`). Pada akhir pekan menjelang liburan, satu meja resepsionis cabang Jakarta menangani 18 ruangan terapi, 22 staf terapis aktif, serta lonjakan hingga 260 reservasi per hari dengan nilai uang muka (DP) rata-rata `Rp150.000` hingga `Rp450.000` per sesi.

Versi awal konsol operasional merender grafik okupansi per 15 menit memakai ratusan node `<svg>` dan menangani perpindahan jadwal dengan memanggil `setState` penuh setiap kali pointer bergerak di tablet resepsionis. Akibatnya, saat promosi akhir bulan berjalan, tablet kelas menengah sering tersendat (frame time melonjak di atas 120 ms saat drag), tepi label grafik tampak pecah di layar HiDPI desktop manajer, dan dua staf resepsionis yang memakai keyboard serta pembaca layar mengalami kesulitan menggeser antrean mendesak karena kontrol drag hanya merespons sentuhan.

Dengan menerapkan arsitektur pada modul ini, tim frontend memecah antarmuka menjadi dua lapis terukur:

1. **Lapisan Canvas 2D berkecepatan tinggi** untuk heatmap okupansi dan grafik kepadatan antrean per jam. Data timestamp UTC ISO-8601 (`2026-12-23T02:00:00Z`) di-bucket sesuai zona waktu cabang aktif (`09:00 WIB`, `10:00 WITA`, `11:00 WIT`), dan tooltip nominal DP diformat dari integer Rupiah menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` sambil menjaga privasi nomor kontak pelanggan ter-mask (`0812-****-8901`). Komponen diikat melalui `ref` callback cleanup React 19 agar berpindah tab cabang tidak pernah meninggalkan observer menggantung.
2. **Lapisan Scheduler Aksesibel** yang memisahkan pratinjau drag GPU (`translateY` ter-snap per 15 menit lewat `requestAnimationFrame`) dari commit state React saat `pointerup`, sekaligus mempertahankan kontrol tombol panah, tombol `+15m/-15m`, serta wilayah status `aria-live="polite"`. Hasilnya, resepsionis dapat menyelesaikan reschedule cepat dengan mouse, sentuhan, maupun keyboard saja tanpa melanggar anggaran performa `INP <= 200ms`.

## Latihan

Seluruh latihan berikut terhubung ke subfolder nyata di `./solusi/`. Kerjakan secara mandiri di berkas baru atau salinan lokal, lalu bandingkan dengan implementasi referensi beserta test Vitest masing-masing.

1. **[Dasar] Skala Backing Buffer Canvas HiDPI** — Implementasikan fungsi `computeCanvasBackingSize(cssWidth, cssHeight, devicePixelRatio)` yang menghitung ukuran fisik bitmap Canvas dalam bilangan bulat dengan batas minimal `devicePixelRatio = 1`. Rujukan solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
   - *Kriteria selesai:* `computeCanvasBackingSize(400, 150, 2)` mengembalikan `{ width: 800, height: 300 }`, DPR `< 1` seperti `0.5` tetap dijaga sebagai `1` (`{ width: 400, height: 150 }`), dan `pnpm test` pada `solusi/latihan-1/` lulus.
2. **[Menengah] Engine Snap-to-Grid 15 Menit** — Buat fungsi murni `snapSlotOffsetMinutes(deltaPx, pxPerQuarterHour)` yang membulatkan pergeseran piksel pointer (baik positif ke bawah maupun negatif ke atas) ke kelipatan 15 menit terdekat dengan skala default `20px` per 15 menit. Rujukan solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
   - *Kriteria selesai:* Offset `28` menghasilkan `15`, offset `42` menghasilkan `30`, offset `-19` menghasilkan `-15`, dan suite test pada `solusi/latihan-2/` lulus tanpa error tipe.
3. **[Menengah] Reorder Slot Aksesibel via Keyboard** — Implementasikan fungsi generik immutable `moveItemByDirection<T>(list, index, direction)` untuk memindahkan item array satu posisi ke `'up'` atau `'down'` saat pengguna menekan tombol panah keyboard. Rujukan solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
   - *Kriteria selesai:* Pemindahan elemen tengah menukar posisi tanpa memutasi array asal, pemindahan indeks ujung (`0` ke `'up'` atau `length - 1` ke `'down'`) mengembalikan array tanpa perubahan, dan test pada `solusi/latihan-3/` lulus.
4. **[Tantangan] Migrasi Wrapper Class ke Ref Cleanup React 19** — Tulis helper `bindImperativeWidget(mount)` yang menerima callback inisialisasi widget non-React bertipe `ImperativeWidget` (`{ destroy(): void }`) dan mengembalikan fungsi `ref` callback React 19 lengkap dengan teardown otomatis. Rujukan solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).
   - *Kriteria selesai:* Saat `ref` dipanggil dengan `null`, `mount` tidak dijalankan; saat dipanggil dengan elemen lalu fungsi cleanup yang dikembalikan dieksekusi, `instance.destroy()` terpanggil tepat satu kali, dan test pada `solusi/latihan-4/` lulus.

## Ringkasan

- Pilih teknologi grafis sesuai jumlah elemen dan kebutuhan interaksi: HTML/DOM atau SVG untuk elemen sedikit yang butuh aksesibilitas native, Canvas 2D untuk visualisasi padat atau immediate-mode, dan WebGL hanya bila Canvas 2D mencapai batas frame budget.
- Selalu bedakan ukuran CSS (logis) dan ukuran backing buffer Canvas (fisik) memakai `safeDpr = Math.max(1, window.devicePixelRatio || 1)` serta transformasi `ctx.scale(safeDpr, safeDpr)` agar grafik tetap tajam di layar HiDPI.
- Gunakan `ref` callback dengan return cleanup React 19 untuk menyatukan mount dan teardown Canvas/observer/widget imperatif dalam satu lokasi, serta stabilkan referensinya dengan `useCallback` ketika setup bersifat berat.
- Pisahkan jalur preview interaksi frekuensi tinggi (`pointermove` + `requestAnimationFrame` + GPU `transform: translateY`) dari jalur commit state React (`pointerup`) agar animasi drag tetap 60fps tanpa badai re-render.
- Tulis logika domain snap-to-grid, clamping jam operasional, dan reorder keyboard sebagai fungsi murni immutable di luar komponen React sehingga mudah diuji deterministik dengan Vitest.
- Pastikan setiap Canvas disertai alternatif semantik (`<figure>`, `<figcaption>`, `aria-label`) dan setiap interaksi drag menyediakan kontrol keyboard/tombol serta pengumuman `aria-live="polite"` sesuai WCAG 2.2 AA.
- Hindari ketergantungan legacy seperti wrapper class `componentDidUpdate` atau `moment.js`; kelola waktu dalam UTC ISO-8601 yang diformat ke WIB/WITA/WIT dan uang dalam integer Rupiah diformat via `Intl.NumberFormat('id-ID', ...)`.

## Referensi resmi

- [React Docs — `ref` Callback Cleanup Functions](https://react.dev/reference/react-dom/components/common#ref-callback)
- [MDN — `Window.devicePixelRatio` & Canvas HiDPI](https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio)
- [MDN — Optimizing HTML5 Canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas)
- [MDN — `ResizeObserver` API](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver)
- [MDN — Pointer Events & Pointer Capture](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
- [W3C WCAG 2.2 — Success Criterion 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)

## Checkpoint capstone

- [x] Pola integrasi non-React terisolasi dengan cleanup `ref` callback React 19 yang bersih, skala Canvas HiDPI, serta navigasi keyboard + `aria-live` terverifikasi di [Capstone AntreRapi Milestone M5](../../capstone-saas-booking-console/README.md).
- [ ] Uji manual perpindahan slot jadwal dengan tombol panah keyboard dan screen reader lokal (NVDA/VoiceOver) pada tenant contoh `klinik-sehat.antrerapi.test` dengan variasi zona waktu `Asia/Jakarta`, `Asia/Makassar`, dan `Asia/Jayapura`.

---

← [Modul 27 · React 19 Compiler & Fine-Grained Optimization](../27-react-19-compiler-dan-fine-grained-optimization/README.md) · [Modul 29 · Migrasi Codebase React Legacy ke Vite 8 & React 19](../29-migrasi-codebase-react-legacy-ke-vite-dan-react-19/README.md) →
