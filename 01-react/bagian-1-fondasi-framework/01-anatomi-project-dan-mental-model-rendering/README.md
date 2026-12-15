# Modul 01 · Anatomi project & mental model rendering

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F16 · Peta arsitektur rendering & performa](../../../00-fondasi/F16-peta-arsitektur-rendering-dan-performa/README.md)

Di bagian fondasi sebelumnya, Anda mengolah DOM browser secara langsung memakai perintah imperatif seperti `document.createElement` dan mutasi properti satu per satu. Ketika tampilan konsol **AntreRapi** berkembang menjadi puluhan kartu layanan, filter staf, dan ringkasan kapasitas tenant sekaligus, menjaga sinkronisasi DOM manual cepat sekali menimbulkan bug tampilan tertinggal. Modul pertama di track React ini membedah anatomi proyek Vite 8 + React 19.3 dengan TypeScript 7.0 strict, menjelaskan bagaimana JSX berubah menjadi pohon `ReactElement` lalu diproses oleh **Fiber reconciliation**, serta membuktikan mengapa fungsi render wajib murni agar selamat di dalam `<StrictMode>`.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjelaskan peran setiap berkas kunci pada proyek SPA Vite 8 + React 19.3 + TypeScript 7.0 strict (`index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.tsx`, dan `src/app.tsx`).
2. Membedakan sintaksis JSX, objek deskriptif `ReactElement`, dan proses **[Fiber](../../../05-lampiran/glosarium.md#fiber)** reconciliation hingga menghasilkan pembaruan DOM nyata di browser.
3. Menerapkan aturan kemurnian fungsi render (pure render) di React 19 serta memahami tujuan pemanggilan ganda pada mode pengembangan `<StrictMode>`.
4. Membaca dan memigrasikan pola warisan `Class Component` serta `ReactDOM.render` menuju `Function Component` dan `createRoot` modern.

## Konsep

### Masalah yang diselesaikan

Bayangkan resepsionis di cabang `salon-melati.antrerapi.test` membuka layar utama **AntreRapi Console** untuk melihat daftar layanan aktif, jumlah staf, dan potensi pendapatan paket dasar. Bila kita menulis kode DOM imperatif seperti di skrip vanila, setiap penambahan satu layanan baru mengharuskan kita menulis ulang `innerHTML` atau menyisipkan node `<li>` secara manual, menghitung ulang total staf, lalu memformat ulang angka Rupiah di tiga tempat terpisah. Satu saja cabang kondisi terlewat, angka total di header langsung tidak cocok dengan daftar kartu di bawahnya.

React menyelesaikan kerumitan ini dengan **model mental deklaratif** (`UI = f(state)`): Anda cukup menulis fungsi TypeScript yang menerima data (`props` atau `state`) lalu mengembalikan deskripsi struktur tampilan yang diinginkan untuk kondisi saat ini. Urusan menghitung selisih perubahan antara tampilan lama dan tampilan baru serta menyentuh node DOM browser diserahkan sepenuhnya kepada engine rekonsiliasi React.

### Struktur project Vite 8 + React 19.3 dengan TypeScript strict

Pada proyek SPA modern tahun 2026, kita tidak lagi memakai bundler lama berbasis Webpack atau Create React App. Track ini memadukan **React 19.3.1** dengan **Vite 8.4.2** (digerakkan oleh **[Rolldown](../../../05-lampiran/glosarium.md#rolldown)** dan **[Oxc](../../../05-lampiran/glosarium.md#oxc)**) dan **TypeScript 7.0 strict**:

- **`index.html`:** Berkas HTML tunggal (entry point) yang memuat elemen wadah `<div id="root"></div>` dan mengimpor skrip modul `<script type="module" src="/src/main.tsx"></script>` secara langsung saat development via native ES Modules.
- **`vite.config.ts`:** Mendaftarkan `@vitejs/plugin-react` untuk mengompilasi JSX (`react-jsx`) serta Hot Module Replacement (HMR) cepat, sekaligus konfigurasi runner **Vitest 5** di lingkungan `happy-dom`.
- **`tsconfig.json`:** Mengaktifkan `"jsx": "react-jsx"` (tanpa perlu `import React from 'react'` di setiap file), `"moduleResolution": "bundler"`, `"types": ["vite/client"]`, serta seluruh flag ketat TypeScript 7 (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly`).
- **`src/main.tsx`:** Titik masuk JavaScript yang mengambil `#root` lalu memasang akar aplikasi React melalui `createRoot(rootEl).render(...)` di dalam `<StrictMode>`.

Perbedaan cara kerja Vite 8 antara mode pengembangan dan mode produksi juga penting dipahami sejak hari pertama. Saat Anda menjalankan `pnpm run dev`, Vite tidak membundel seluruh ratusan berkas `.tsx` menjadi satu paket raksasa terlebih dahulu; browser meminta langsung modul lewat native ES Modules dan Oxc mentranspilasi berkas yang diminta secara instan dalam hitungan milidetik. Sebaliknya, ketika menjalankan `pnpm run build`, bundler Rust **Rolldown** menelusuri seluruh graf impor, melakukan tree-shaking ekspor mati, memecah chunk kode, serta menambahkan hash isi pada nama berkas (`dist/assets/index-*.js` dan `.css`) agar aman di-cache permanen oleh CDN dan browser.

Perhatikan kode `kode/src/main.tsx` yang melakukan inisialisasi akar aplikasi dengan pengecekan null eksplisit sesuai aturan strict TypeScript:

```tsx
// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './styles.css';

const rootEl = document.getElementById('root');
if (rootEl === null) {
  throw new Error('Elemen #root tidak ditemukan pada index.html.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

### JSX, ReactElement tree, Virtual DOM & Fiber reconciliation loop

Banyak pemula mengira JSX adalah string HTML atau langsung menciptakan elemen DOM `HTMLElement`. Kenyataannya, transformasi **`react-jsx`** mengubah setiap tag `<ServiceCard service={svc} />` menjadi pemanggilan fungsi `jsx(ServiceCard, { service: svc }, key)` yang mengembalikan objek JavaScript ringan biasa bernama **ReactElement** (`{ $$typeof, type, key, props }`). Mengembalikan objek `ReactElement` sangat murah karena browser belum menyentuh Layout maupun Paint sama sekali pada tahap ini.

Berikut perjalanan dari penulisan JSX hingga piksel tampil di layar browser:

```mermaid
flowchart LR
    JSX["Kode JSX (.tsx)"] -->|Kompilasi Oxc / Vite| EL["Pohon ReactElement (Objek JS)"]
    EL -->|Render Phase (Fiber)| WORK["Pohon Fiber Work-In-Progress"]
    WORK -->|Reconciliation / Diffing| EFF["Daftar Perubahan Minimal"]
    EFF -->|Commit Phase| DOM["DOM Nyata Browser"]
```

Dalam siklus hidup React Fiber terdapat dua fase berurutan dengan sifat sangat berbeda:

1. **Render Phase (dapat diinterupsi dan diulang):** React memanggil fungsi komponen Anda (seperti `App` dan `ServiceCard`) untuk membangun pohon **ReactElement** dan membandingkannya dengan pohon **[Fiber](../../../05-lampiran/glosarium.md#fiber)** sebelumnya. Pada React 19 concurrent rendering, fase ini dapat dijeda atau dijalankan ulang oleh scheduler jika ada interaksi pengguna berprioritas lebih tinggi—karena itu **dilarang keras melakukan efek samping** (seperti memanggil `fetch`, mengubah `document.title`, atau memutasi variabel luar) di dalam tubuh fungsi render!
2. **Commit Phase (sinkron dan tidak bisa dijeda):** Setelah daftar perubahan final selesai dihitung, React menerapkan pembaruan minimal ke DOM nyata dalam satu gelombang konsisten, lalu menjalankan callback `ref` maupun `useEffect`.

Di balik layar, setiap simpul pada pohon Fiber menyimpan informasi komponen, `props` terbaru, dan penunjuk ke pohon versi sebelumnya (`alternate`) agar React dapat membandingkan dua versi pohon tanpa membuang seluruh elemen DOM yang tidak berubah. Misalnya, bila hanya harga satu layanan berubah dari `Rp 85.000` menjadi `Rp 95.000`, Fiber hanya memperbarui simpul teks di dalam satu elemen `<p>` milik layanan tersebut tanpa menghancurkan elemen `<header>` maupun kartu layanan sebelahnya. Inilah alasan mengapa Virtual DOM bersama Fiber reconciliation membuat kode deklaratif terasa cepat dan mudah dinalar di aplikasi UI besar.

Perhatikan pula dua aturan sintaksis dasar JSX di TypeScript strict: pertama, setiap komponen wajib mengembalikan satu simpul akar; bila tidak ingin membungkus dengan elemen `<div>` tambahan yang mengacaukan CSS Grid atau Flexbox, gunakan React Fragment singkat (`<>...</>`) atau `<Fragment key={...}>` di dalam perulangan daftar. Kedua, seluruh nilai di dalam kurung kurawal `{...}` merupakan ekspresi JavaScript (bukan statement `if` atau `for`), sehingga transformasi daftar memakai `.map()` dan percabangan langsung memakai operator ternary atau nilai turunan lokal.

### Component tree CSR, `<StrictMode>`, & aturan kemurnian render

Dalam arsitektur **[CSR (Client-Side Rendering)](../../../00-fondasi/F16-peta-arsitektur-rendering-dan-performa/README.md)**, server cukup mengirim `index.html` tipis beserta berkas bundle JavaScript terkompresi hasil `vite build`. Seluruh komponen **AntreRapi Console** dieksekusi di browser untuk merakit DOM di dalam `#root`. Supaya aplikasi tetap bebas bug tersembunyi akibat mutasi tidak sengaja, React menyediakan pembungkus **`<StrictMode>`** pada `main.tsx`: khusus pada mode development (`pnpm run dev` dan test Vitest), React sengaja memanggil fungsi komponen dan fungsi inisialisasi state **dua kali** secara berurutan. Jika sebuah komponen tidak murni (misalnya menambah penghitung global `let count = 0` di luar komponen setiap kali dipanggil), hasil tampilan kedua langsung melompat salah sehingga bug terdeteksi sebelum sampai ke production.

Amati pemisahan logika domain murni di `kode/src/domain/booking.ts` dan komponen murni `kode/src/components/service-card.tsx` serta `kode/src/app.tsx`:

```typescript
// File: src/domain/booking.ts
export type IndonesiaTimeZone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface OutletService {
  readonly serviceId: string;
  readonly name: string;
  readonly durationMinutes: number;
  readonly priceIdr: number;
  readonly activeStaffCount: number;
}

const ZONE_LABELS: Readonly<Record<IndonesiaTimeZone, string>> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export function formatRupiah(amountIdr: number): string {
  if (!Number.isSafeInteger(amountIdr) || amountIdr < 0) {
    throw new RangeError('Nominal IDR wajib bilangan bulat non-negatif.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amountIdr);
}

export function formatSlotTime(isoUtc: string, timeZone: IndonesiaTimeZone): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Timestamp UTC tidak valid: ${isoUtc}`);
  }
  const timeText = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(date);
  return `${timeText} ${ZONE_LABELS[timeZone]}`;
}

export function calculateOutletCapacity(services: readonly OutletService[]): {
  readonly totalServices: number;
  readonly totalActiveStaff: number;
  readonly totalRevenuePotentialIdr: number;
} {
  let totalActiveStaff = 0;
  let totalRevenuePotentialIdr = 0;
  for (const svc of services) {
    totalActiveStaff += svc.activeStaffCount;
    totalRevenuePotentialIdr += svc.priceIdr;
  }
  return {
    totalServices: services.length,
    totalActiveStaff,
    totalRevenuePotentialIdr,
  };
}
```

```tsx
// File: src/components/service-card.tsx
import { formatRupiah, type OutletService } from '../domain/booking.ts';

export interface ServiceCardProps {
  readonly service: OutletService;
}

export function ServiceCard({ service }: ServiceCardProps) {
  return (
    <li className="service-card" data-service-id={service.serviceId}>
      <h2>{service.name}</h2>
      <p>Durasi: {service.durationMinutes} menit</p>
      <p>Tarif: {formatRupiah(service.priceIdr)}</p>
      <p>Staf aktif: {service.activeStaffCount} orang</p>
    </li>
  );
}
```

```tsx
// File: src/app.tsx
import { ServiceCard } from './components/service-card.tsx';
import {
  calculateOutletCapacity,
  formatRupiah,
  formatSlotTime,
  type IndonesiaTimeZone,
  type OutletService,
} from './domain/booking.ts';

export interface AppProps {
  readonly tenantDomain?: string | undefined;
  readonly timeZone?: IndonesiaTimeZone | undefined;
  readonly openedAtUtc?: string | undefined;
  readonly services?: readonly OutletService[] | undefined;
}

export const DEFAULT_SERVICES: readonly OutletService[] = [
  {
    serviceId: 'SVC-01',
    name: 'Potong Rambut & Cuci',
    durationMinutes: 45,
    priceIdr: 85_000,
    activeStaffCount: 3,
  },
  {
    serviceId: 'SVC-02',
    name: 'Perawatan Wajah Dasar',
    durationMinutes: 60,
    priceIdr: 175_000,
    activeStaffCount: 2,
  },
];

export function App({
  tenantDomain = 'salon-melati.antrerapi.test',
  timeZone = 'Asia/Jakarta',
  openedAtUtc = '2026-06-10T02:00:00Z',
  services = DEFAULT_SERVICES,
}: AppProps) {
  const summary = calculateOutletCapacity(services);

  return (
    <main className="console-shell">
      <header>
        <h1>AntreRapi Console · {tenantDomain}</h1>
        <p>Jadwal pembukaan: {formatSlotTime(openedAtUtc, timeZone)}</p>
        <p data-testid="capacity-summary">
          {summary.totalServices} layanan · {summary.totalActiveStaff} staf · Paket dasar{' '}
          {formatRupiah(summary.totalRevenuePotentialIdr)}
        </p>
      </header>
      <ul className="service-grid">
        {services.map((service) => (
          <ServiceCard key={service.serviceId} service={service} />
        ))}
      </ul>
    </main>
  );
}
```

### Legacy Bridge Note

Saat bergabung dengan perusahaan yang memiliki codebase React berumur lima hingga delapan tahun, Anda hampir pasti masih menjumpai dua pola warisan berikut:

| Pola lama (React 15–17) | Pola modern (React 19.3) | Mengapa bermigrasi |
|---|---|---|
| `ReactDOM.render(<App />, container)` | `createRoot(container).render(<StrictMode><App /></StrictMode>)` | `ReactDOM.render` sudah dihapus pada React 19 dan tidak mendukung concurrent rendering |
| `class ServiceCard extends React.Component` | `export function ServiceCard({ service }: ServiceCardProps)` | Function component bebas boilerplate `this`, mendukung Hooks, serta dapat dioptimalkan oleh React Compiler |

Jika harus memelihara komponen class lama yang tidak bisa langsung ditulis ulang hari itu juga, hindari memutasi `this.state` secara langsung, gunakan `PureComponent` hanya bila seluruh props immutable, dan bungkus komponen baru di sebelahnya memakai Function Component TypeScript strict. Langkah migrasi aman pada tim besar biasanya dimulai dari memindahkan pemanggilan `ReactDOM.render` di file root menjadi `createRoot`, menambahkan `<StrictMode>` di satu rute fitur baru terlebih dahulu, lalu mengonversi komponen class daun secara bertahap dari bawah pohon komponen ke atas.

## Praktik

Direktori `kode/` modul 01 menyediakan proyek lengkap Vite 8 + React 19.3 + TypeScript 7.0 untuk layar katalog layanan **AntreRapi Console** beserta suite pengujian **Vitest 5** + **Testing Library** + **Happy DOM**.

### Langkah 1 · Telusuri konfigurasi Vite 8, `tsconfig.json`, dan titik masuk `src/main.tsx`

Buka `kode/package.json`, `kode/tsconfig.json`, dan `kode/vite.config.ts`. Perhatikan bahwa `vite.config.ts` mengimpor `defineConfig` dari `'vitest/config'` sehingga satu konfigurasi melayani pengembangan browser sekaligus pengujian unit DOM di Happy DOM tanpa duplikasi berkas config. Amati pula berkas `kode/test/app.test.tsx`: kita memanggil `afterEach(() => cleanup())` secara eksplisit karena Vitest dijalankan dengan `globals: false` untuk menjaga kebersihan impor modul TypeScript, serta membungkus `<App />` dengan `<StrictMode>` di dalam test agar jaminan kemurnian teruji otomatis di pipeline CI.

### Langkah 2 · Jalankan development server lokal Vite 8

Masuk ke folder `kode/` modul 01, pasang dependency lewat pnpm, lalu nyalakan server dev Vite:

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\01-anatomi-project-dan-mental-model-rendering\kode
pnpm install
pnpm run dev
```

Buka URL lokal `http://localhost:5173` yang ditampilkan di terminal untuk melihat tampilan kartu layanan cabang `salon-melati.antrerapi.test` beserta format Rupiah integer dan waktu WIB. Coba buka DevTools browser bagian tab Network dan amati bagaimana berkas `.tsx` disajikan langsung sebagai ES Module, sedangkan setelah `pnpm run build` berkas produksi di `dist/` telah diringkas menjadi beberapa aset ber-hash siap tayang. Tekan `Ctrl+C` apabila selesai mengamati.

### Langkah 3 · Uji typecheck, build production, Vitest, dan skrip `uji.ps1`

```powershell
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: kompilasi TypeScript strict, bundling produksi Rolldown (`dist/`), unit test React + `<StrictMode>`, serta keempat solusi latihan lulus dengan keluaran akhir:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 01 React).
```

## Konvensi & best practice production

- **Wajibkan TypeScript `strict: true` bersama `noUncheckedIndexedAccess` dan `exactOptionalPropertyTypes`:** Menangkap kesalahan pembacaan elemen array tanpa pengecekan `undefined` atau properti opsional ambigu sejak waktu kompilasi, bukan di komputer pelanggan.
- **Pertahankan `<StrictMode>` di `src/main.tsx`:** Jangan pernah menghapus `<StrictMode>` hanya karena log efek samping atau console tercatat dua kali saat development; kemunculan bug akibat double-render adalah alarm dini bahwa komponen Anda belum murni. Untuk fungsi helper yang menerima array data, gunakan selalu `readonly` di definisi tipe TypeScript (`readonly OutletService[]`) sehingga compiler menolak mutasi tidak sengaja seperti `.push()` atau `.sort()` di dalam tubuh komponen.
- **Pisahkan kalkulasi domain ke fungsi TypeScript murni di luar JSX:** Helper seperti `formatRupiah`, `formatSlotTime`, dan `calculateOutletCapacity` di `src/domain/booking.ts` dapat diuji cepat tanpa perlu merakit DOM virtual.
- **Jangan pernah memakai `React.FC` untuk komponen baru:** Deklarasikan parameter fungsi dan interface props secara eksplisit (`export function ServiceCard({ service }: ServiceCardProps)`) agar dukungan generics serta `children` tetap eksplisit. Selain itu, hindari menulis file index barrel bertumpuk (`src/components/index.ts`) yang mengekspor ulang puluhan komponen secara membabi buta karena dapat menghambat performa HMR Vite maupun menyembunyikan circular dependency antar-modul.
- **Aktifkan validasi tipe sebelum `vite build`:** Vite melakukan transpilasi cepat memakai Oxc tanpa mengecek tipe TypeScript secara penuh; selalu rangkai `"tsc --noEmit && vite build"` di pipeline CI. Dengan memisahkan skrip `typecheck` dari `vite build`, tim tetap menikmati bundling produksi sub-detik sekaligus memastikan kontrak DTO dan `OutletService` bersih dari bug nullability sebelum artefak `dist/` diunggah ke CDN.

> [!IMPORTANT]
> **Di production:** `<StrictMode>` otomatis tidak menjalankan pemanggilan ganda di hasil build produksi (`vite build`), sehingga performa aplikasi pelanggan tidak terpengaruh sama sekali. Namun jika Anda menonaktifkan `<StrictMode>` selama pengembangan demi "menghilangkan peringatan", bug mutasi array/objek saat render akan lolos ke production dan meledak tidak menentu ketika fitur concurrent React 19 seperti `useTransition` aktif!

## Kesalahan umum (anti-pattern)

### 1. Memutasi array prop atau variabel luar di dalam tubuh fungsi render

Menulis kode yang mengubah objek di luar fungsi komponen saat render berlangsung membuat hasil UI bergantung pada berapa kali React memanggil fungsi tersebut:

```tsx
// File: src/app.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
let renderCounter = 0;

function BrokenOutletBanner({ services }: { services: { name: string }[] }) {
  renderCounter += 1; // Side effect mutasi global di dalam render!
  services.sort((a, b) => a.name.localeCompare(b.name)); // Memutasi array prop secara in-place!
  return <p>Render ke-{renderCounter}</p>;
}
```

Akibatnya: di dalam `<StrictMode>`, `renderCounter` melompat ganda (`2, 4, 6`), dan pengurutan in-place (`Array.prototype.sort`) mengubah data milik komponen induk tanpa sepengetahuannya sehingga urutan kartu berubah liar saat re-render.

Perbaikannya: hitung nilai hanya dari parameter lokal dan gunakan method non-mutating (`services.toSorted(...)` atau `[...services].sort(...)`) seperti prinsip immutability yang sudah dipelajari di Fondasi.

### 2. Menggunakan JSX untuk memanggil fungsi utilitas DOM imperatif secara langsung saat render

Menulis perintah mutasi browser seperti `document.title = ...` langsung di baris atas komponen membuat efek berjalan bahkan jika Fiber membatalkan pohon render tersebut:

```tsx
// File: src/app.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenTitleUpdater({ tenantDomain }: { tenantDomain: string }) {
  document.title = tenantDomain; // Mutasi DOM langsung sebelum Commit Phase!
  return <h1>{tenantDomain}</h1>;
}
```

Akibatnya: judul tab browser berkedip atau menampilkan domain lama apabila pohon `ReactElement` dibatalkan oleh pembaruan prioritas lebih tinggi sebelum mencapai Commit Phase.

Perbaikannya: biarkan fungsi render murni mengembalikan JSX, lalu taruh sinkronisasi sistem eksternal di fase setelah commit (yang kita bahas tuntas di Modul 03) atau melalui metadata dokumen resmi.

> [!WARNING]
> **Jebakan:** Vite tidak menjalankan `tsc` saat `vite dev` maupun `vite build`! Jangan pernah mengira layar browser yang berjalan mulus berarti seluruh tipe TypeScript sudah valid. Selalu jalankan `pnpm run typecheck` (`tsc --noEmit`) secara terpisah sebelum membuat commit.

## Di dunia nyata

- **Konsol operasional SaaS multi-tenant (`AntreRapi`):** Tim frontend membungkus root SPA Vite 8 memakai `<StrictMode>` sejak hari pertama proyek sehingga fungsi kalkulasi kapasitas cabang dan antrean pelanggan dijamin murni serta aman saat digabungkan dengan fitur transisi concurrent React 19.
- **Migrasi bertahap di software house:** Aplikasi dashboard HR warisan tahun 2019 yang masih memakai `ReactDOM.render` dan `Class Component` dimigrasikan per halaman menuju `createRoot` serta Function Component TypeScript strict, mengurangi ukuran bundle vendor dan menghilangkan ratusan baris boilerplate lifecycle.

## Latihan

Empat latihan di bawah tersedia lengkap dengan implementasi referensi dan unit test **Vitest 5** di folder `solusi/latihan-1` hingga `solusi/latihan-4`. Kerjakan secara mandiri sebelum memeriksa solusi.

1. **[Dasar] Memperbaiki Komponen Tidak Murni di `<StrictMode>` (`solusi/latihan-1`)**: tulis ulang `PureQueueCounter` di `src/pure-queue-counter.tsx` tanpa memutasi variabel luar sehingga jumlah pelanggan menunggu dan penomoran `#1, #2, #3` tetap persis akurat saat dibungkus `<StrictMode>`.
   - *Kriteria selesai:* `tsc --noEmit` dan `vitest run` di `solusi/latihan-1` memastikan penghitung dan nomor urut tetap benar di dalam `<StrictMode>`.
2. **[Menengah] Inspeksi Pohon `ReactElement` (`solusi/latihan-2`)**: implementasikan `inspectElementTree(root)` pada `src/inspect-element-tree.ts` menggunakan `isValidElement` untuk mengubah pohon JSX (`ReactNode`) menjadi struktur `{ typeName, key, children }` guna melihat representasi objek sebelum menyentuh DOM.
   - *Kriteria selesai:* test `solusi/latihan-2` memverifikasi node HTML (`'section'`, `'h1'`) dan nama komponen fungsi (`'CustomBadge'`) beserta properti `key` diekstrak akurat.
3. **[Menengah] Header Tenant AntreRapi & Aturan Bisnis (`solusi/latihan-3`)**: bangun `OutletHeader` di `src/outlet-header.tsx` yang memvalidasi slug tenant (`BR-01`), menolak nominal uang muka float (`BR-02`), serta memformat jam buka UTC ke `Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), atau `Asia/Jayapura` (WIT) (`BR-03`).
   - *Kriteria selesai:* test `solusi/latihan-3` meloloskan format `WIT` dan `Rp 50.000`, serta melempar `RangeError` untuk nominal `50.5`.
4. **[Tantangan] Migrasi Legacy `Class Component` + `ReactDOM.render` (`solusi/latihan-4`)**: migrasi komponen banner antrean warisan menjadi Function Component `ModernBookingBanner` dan helper mounting `mountBookingBanner` memakai `createRoot` + `<StrictMode>` pada `src/modern-booking-banner.tsx`.
   - *Kriteria selesai:* test `solusi/latihan-4` membuktikan mounting dengan `createRoot` me-render status antrean ke elemen DOM host tanpa `ReactDOM.render`.

## Ringkasan

- Proyek SPA React modern di track ini memadukan **Vite 8** (Rolldown/Oxc), **React 19.3** (`createRoot` + `<StrictMode>`), dan **TypeScript 7.0 strict** (`"jsx": "react-jsx"`).
- Kode JSX dikompilasi menjadi objek `ReactElement` ringan; React Fiber menjalankan Render Phase secara murni lalu memetakan perubahan minimal ke browser pada Commit Phase.
- Menjaga fungsi render tetap murni (tanpa memutasi array/objek prop maupun variabel global) menjamin aplikasi aman di dalam `<StrictMode>` dan fitur concurrent React 19.
- Tinggalkan pola warisan `ReactDOM.render` dan `Class Component` baru demi `createRoot` serta Function Component terketik ketat.

## Referensi resmi

- [React Docs · Describing the UI & Keeping Components Pure](https://react.dev/learn/keeping-components-pure)
- [React Docs · `createRoot` & `<StrictMode>`](https://react.dev/reference/react-dom/client/createRoot)
- [Vite Docs · Getting Started & Features (Vite 8)](https://vite.dev/guide/)
- [Vitest Docs · Getting Started](https://vitest.dev/guide/)

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Struktur root proyek Vite 8 + React 19.3 + TypeScript 7.0 strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) dan mounting `createRoot` + `<StrictMode>` sudah terpasang rapi.
- [ ] Domain helper di `src/domain/` menegakkan format integer IDR bebas floating-point (`BR-02`) dan konversi UTC ke WIB/WITA/WIT (`BR-03`), serta seluruh komponen shell awal lulus `<StrictMode>` murni.

---

[Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [02 · Komponen, komposisi & control flow](../02-komponen-komposisi-dan-control-flow/README.md) →
