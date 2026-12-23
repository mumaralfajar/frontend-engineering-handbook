# Modul 29 · Migrasi Codebase React Legacy (CRA/Webpack → Vite 8 & React 19)

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** Memahami anatomi proyek Vite 8 (Modul 01), testing (Modul 15), serta Strangler Fig (Modul 21).

Modul ini membahas strategi migrasi bertahap codebase React legacy berbasis Create React App (CRA) atau Webpack lama menuju [Vite](../../../05-lampiran/glosarium.md#vite) 8 dan React 19.3 tanpa menghentikan rilis fitur harian. Pendekatan ini penting karena tim operasional SaaS seperti AntreRapi Console tidak dapat menanggung pembekuan fitur berbulan-bulan, sementara beban build lambat dan pola API usang terus menghambat reliabilitas jadwal staf, layanan, serta antrean pelanggan lintas cabang.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menjelaskan alasan teknis pemisahan fase migrasi bundler (CRA atau Webpack lama ke Vite 8) dari upgrade mayor runtime (React 17/18 ke React 19) guna menekan risiko regresi.
2. Membedakan tingkat prioritas temuan legacy (`P0-BLOCKER`, `P1-CODEMOD`, dan `P2-INCREMENTAL`) berdasarkan dampaknya terhadap proses build, runtime browser, dan keterpeliharaan jangka panjang.
3. Merancang jembatan kompatibilitas sementara untuk konfigurasi environment (`ANTRERAPI_*` di atas `REACT_APP_*`) serta integrasi bertahap Axios atau Redux menuju [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query).
4. Membuat pemindai statis berbasis TypeScript strict untuk mengidentifikasi pola breaking seperti `ReactDOM.render`, `process.env.REACT_APP_*`, `defaultProps`, `PropTypes`, `forwardRef`, dan penggunaan Enzyme.
5. Mengonfigurasi komponen UI React 19 yang menerima prop `ref` secara langsung tanpa pembungkus `forwardRef` serta lulus pemeriksaan tipe TypeScript 7.0 (`exactOptionalPropertyTypes` dan `noUncheckedIndexedAccess`).
6. Menguji alur migrasi dan jembatan kompatibilitas secara deterministik menggunakan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 dan [Testing Library](../../../05-lampiran/glosarium.md#testing-library) melalui skrip verifikasi `uji.ps1`.

## Konsep

### Masalah yang diselesaikan

Bayangkan **AntreRapi Console** — aplikasi SaaS operasional dan penjadwalan multi-tenant yang melayani ratusan outlet seperti `salon-melati.antrerapi.test` dan `klinik-sehat.antrerapi.test`. Pada awal pertumbuhannya, produk ini dibangun dengan Create React App (`react-scripts` di atas Webpack 4), React 17, Redux thunk dengan Axios, `moment.js` untuk manipulasi tanggal, UI kit monolitik kaku, serta ratusan berkas tes Enzyme `shallow`. Setelah beberapa tahun menambah fitur jadwal staf, slot layanan, check-in meja depan, dan papan antrean real-time, tim mulai mengalami gejala nyata yang mengganggu produktivitas maupun pelanggan.

Waktu cold start development server membengkak hingga hampir satu menit. Setiap perubahan kecil pada komponen formulir booking memicu rebuild yang lambat, membuat umpan balik developer melambat drastis. Di sisi CI, pipeline production build menumpuk pemakaian memori karena Webpack harus mem-bundle seluruh graf modul sekaligus termasuk dependensi berat seperti `moment.js` beserta seluruh file locale yang sebenarnya tidak dibutuhkan. Lebih buruk lagi, tim tidak dapat mengadopsi fitur modern React 19, peningkatan [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking), maupun evaluasi [React Compiler](../../../05-lampiran/glosarium.md#react-compiler) karena ekosistem lama mengunci versi library inti.

Godaan pertama yang sering muncul dalam rapat arsitektur adalah rewrite total dari nol pada repository baru. Di atas kertas, repository bersih terasa memikat karena developer bebas dari utang teknis lama. Namun di dunia operasional nyata, rewrite total hampir selalu memicu dua risiko besar: feature freeze yang membuat pesaing menyalip, serta munculnya regresi logika bisnis tersembunyi — misalnya selisih konversi zona waktu antara `Asia/Jakarta`, `Asia/Makassar`, dan `Asia/Jayapura`, atau pembulatan nominal Rupiah yang seharusnya tetap berupa integer. Solusi yang terbukti jauh lebih aman adalah migrasi bertahap berbasis prinsip [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig): mengganti fondasi build, kontrak API komponen, dan lapisan data sedikit demi sedikit sambil menjaga aplikasi tetap hidup di production setiap hari.

### Memisahkan migrasi bundler dan upgrade mayor React

Prinsip terpenting dalam migrasi codebase produksi adalah memisahkan perubahan **lapisan tooling/build** dari perubahan **lapisan runtime/framework**. Mengapa pemisahan ini wajib? Karena keduanya gagal dengan gejala yang sangat berbeda dan sulit di-debug bila digabungkan dalam satu pull request raksasa.

Pada level bundler, peralihan dari CRA/Webpack lama ke Vite 8 mengubah cara modul diresolusi dan disajikan. Webpack tradisional memproses dan mem-bundle graf modul di awal sebelum dev server siap melayani browser. Sebaliknya, Vite memanfaatkan native [ESM](../../../05-lampiran/glosarium.md#esm) di mode development sehingga browser meminta modul sesuai kebutuhan dan Hot Module Replacement (HMR) berlangsung dalam hitungan milidetik. Untuk production build, Vite 8 menggunakan bundler modern berbasis Rolldown yang menghasilkan bundle ramping dan cepat. Masalah yang muncul pada fase ini umumnya berkaitan dengan perbedaan resolusi path, modul CommonJS tanpa ekspor ESM yang bersih, ekstensi berkas `.jsx`/`.tsx`, atau akses variabel Node seperti `process.env` yang tidak tersedia di browser.

Sementara itu, upgrade mayor dari React 17/18 ke React 19 mengubah perilaku reconciler, API root, dan definisi tipe TypeScript (`@types/react`). Pada fase ini, error yang muncul biasanya berupa peringatan `defaultProps` yang tidak lagi berjalan, ketidakcocokan tipe `ref`, perilaku `act` di suite pengujian, atau ketidakstabilan library pihak ketiga yang mengakses properti internal React. Bila sebuah halaman kalender jadwal staf gagal di-render setelah Anda mengganti bundler sekaligus menaikkan versi React secara bersamaan, Anda terpaksa menebak apakah akar masalahnya berasal dari optimasi dependensi Rolldown atau perubahan lifecycle React 19.

```mermaid
flowchart LR
    A["CRA / Webpack 4 dan React 17-18"] --> B["Fase 1: Inventarisasi dan Audit P0"]
    B --> C["Fase 2: Migrasi Bundler ke Vite 8"]
    C --> D["Gate CI: Build dan Tes Tetap Hijau"]
    D --> E["Fase 3: Upgrade Runtime ke React 19.3"]
    E --> F["Fase 4: Refactor Inkremental P1 dan P2"]
    F --> G["AntreRapi Console Modern (Vite 8 + React 19)"]
```

Dengan memecah pekerjaan menjadi beberapa fase kecil, setiap fase memiliki kriteria rollback yang jelas. Bila konfigurasi Vite 8 bermasalah pada hari deployment, tim dapat memutar balik skrip build ke CRA sementara tanpa kehilangan fitur jadwal terbaru. Setelah metrik Core Web Vitals dan suite pengujian hijau di production di atas Vite 8, barulah tim menaikkan versi `react` dan `react-dom` ke 19.3 pada pull request terpisah.

### Taksonomi prioritas pola legacy (P0, P1, P2)

Sebelum menyentuh kode aplikasi, Anda perlu mengubah opini subjektif tentang "kode jelek" menjadi daftar inventarisasi objektif yang dapat diukur dari waktu ke waktu. Pemindai pada `kode/src/migration/legacy-scanner.ts` membagi pola legacy ke dalam tiga tingkat prioritas agar tim fokus pada hal yang benar-benar menghambat rilis lebih dulu.

| Prioritas | Pola Legacy | Alasan Teknis | Strategi Penyelesaian |
| --- | --- | --- | --- |
| `P0-BLOCKER` | `ReactDOM.render(...)` | API root legacy dihapus pada React 19 dan langsung memutus bootstrap aplikasi. | Ganti segera dengan `createRoot(container).render(<App />)` dari `react-dom/client`. |
| `P0-BLOCKER` | `process.env.REACT_APP_*` | Variabel Node `process` tidak tersedia secara bawaan di runtime browser Vite 8. | Alihkan ke runtime config `window.__ENV__` atau `import.meta.env` melalui jembatan transisi. |
| `P1-CODEMOD` | `Component.defaultProps = ...` | React 19 mengabaikan `defaultProps` pada function component sehingga nilai default hilang diam-diam. | Pindahkan ke parameter default ES6 menggunakan codemod otomatis dan verifikasi dengan tes unit. |
| `P1-CODEMOD` | `PropTypes` | Pemeriksaan prop runtime dihapus di React 19 dan menimbulkan bobot bundle yang tidak perlu. | Hapus impor `prop-types` dan andalkan TypeScript strict mode saat compile time. |
| `P2-INCREMENTAL` | `forwardRef` | Masih berfungsi untuk kompatibilitas sementara, tetapi menambah boilerplate dan kerumitan tipe generik. | Sederhanakan menjadi prop `ref` langsung saat komponen disentuh dalam fitur baru. |
| `P2-INCREMENTAL` | Enzyme `shallow(...)` | Bergantung pada internal React lama dan mendorong tes yang rapuh terhadap refactor struktur. | Tulis ulang per berkas tes ke React Testing Library berbasis peran aksesibel (ARIA). |

Mental model di balik tiga tier ini sangat sederhana: **P0 mencegah aplikasi berjalan atau di-build**, **P1 menghilangkan perilaku yang secara resmi dicabut dan berpotensi menghasilkan bug diam-diam**, dan **P2 mengurangi utang teknis secara organik tanpa menghentikan backlog produk**. Anda tidak perlu memblokir pengiriman fitur check-in pelanggan hanya karena satu modal pengaturan masih memakai `forwardRef`. Sebaliknya, setiap kemunculan baru `P0-BLOCKER` harus langsung ditolak oleh pipeline CI sejak hari pertama migrasi.

```mermaid
flowchart TB
    S["Kode Sumber Repository"] --> P0{"Ada Pola P0?"}
    P0 -- Ya --> B0["Blokir Merge di CI"]
    P0 -- Tidak --> P1{"Ada Pola P1?"}
    P1 -- Ya --> B1["Jadwalkan Codemod Batch"]
    P1 -- Tidak --> P2{"Ada Pola P2?"}
    P2 -- Ya --> B2["Refactor Saat Fitur Disentuh"]
    P2 -- Tidak --> OK["Siap React 19 + Vite 8"]
```

### Breaking changes React 17/18 menuju React 19

Memahami alasan di balik penghapusan API lama membuat proses migrasi jauh lebih terarah dibanding sekadar mengikuti pesan error compiler. Pada React 19, ada empat perubahan besar yang paling sering ditemui di codebase SaaS seperti AntreRapi Console.

Pertama, `ReactDOM.render` digantikan sepenuhnya oleh `createRoot` dari `react-dom/client`. Arsitektur root baru merupakan prasyarat bagi fitur concurrent rendering, transisi non-blocking, dan automatic batching state update. Tanpa `createRoot`, pembaruan cepat pada daftar antrean pelanggan yang masuk melalui Server-Sent Events (SSE) tidak bisa memanfaatkan penjadwalan prioritas React secara optimal.

Kedua, `defaultProps` pada function component tidak lagi dijalankan. Di JavaScript modern, nilai default dapat dinyatakan langsung di destructuring parameter fungsi. Masalah halus yang sering terlewat terjadi ketika caller secara eksplisit mengirim `null` versus `undefined`: parameter default ES6 hanya aktif untuk `undefined`, bukan `null`. Oleh sebab itu, saat memigrasikan komponen harga layanan Rupiah atau konfigurasi slot jadwal, selalu pastikan tipe prop memperjelas apakah `null` merupakan nilai valid atau tidak.

Ketiga, dukungan `PropTypes` runtime dihapus. Di era JavaScript tanpa tipe statis, `PropTypes` membantu menangkap kesalahan bentuk data saat development. Namun dengan TypeScript 7.0 strict mode — khususnya flag `noUncheckedIndexedAccess` dan `exactOptionalPropertyTypes` — validasi kontrak komponen terjadi jauh lebih awal saat pengetikan dan di CI tanpa menambah biaya komputasi di browser pengguna.

Keempat, `forwardRef` disederhanakan menjadi prop `ref` biasa pada function component. Sebelumnya, membungkus komponen input atau tombol generik dengan `forwardRef` sering mengacaukan inferensi tipe TypeScript dan memaksa developer menulis wrapper tambahan. Di React 19, Anda cukup mendeklarasikan `ref?: Ref<HTMLInputElement>` pada objek props dan meneruskannya ke elemen DOM. Perubahan ini juga sejalan dengan `exactOptionalPropertyTypes: true` di `tsconfig.json`: properti opsional tidak boleh disalahartikan sebagai wajib bernilai `undefined` kecuali memang diperlukan.

```tsx
// Sebelum (React 17/18): wrapper forwardRef + defaultProps + PropTypes
const QueueSearchLegacy = React.forwardRef(function QueueSearch(props, ref) {
  return <input ref={ref} placeholder={props.placeholder} />;
});
QueueSearchLegacy.defaultProps = { placeholder: 'Cari pelanggan...' };

// Sesudah (React 19 + TypeScript strict): parameter default ES6 + ref-as-prop
import type { Ref } from 'react';

export function QueueSearch({
  placeholder = 'Cari pelanggan...',
  ref,
}: {
  placeholder?: string;
  ref?: Ref<HTMLInputElement>;
}) {
  return <input ref={ref} placeholder={placeholder} />;
}
```

### Jembatan kompatibilitas env dan runtime config multi-tenant

Salah satu hambatan paling menyebalkan saat memindahkan proyek CRA ke Vite adalah cara kedua alat tersebut menangani variabel environment. Di CRA, plugin Webpack menyisipkan nilai dari `process.env.REACT_APP_*` langsung ke kode JavaScript saat build. Akibatnya, kode lama kerap dipenuhi referensi langsung ke `process.env`. Saat kode yang sama dijalankan di browser lewat Vite 8, objek `process` tidak ada dan aplikasi langsung mengalami crash `ReferenceError: process is not defined`.

Selain itu, di aplikasi multi-tenant seperti AntreRapi Console (aturan bisnis `BR-01`), mengunci konfigurasi API URL per environment di dalam hasil build justru menghambat operasional Docker dan Kubernetes. Tim harus melakukan rebuild image berulang kali untuk staging, UAT, dan production padahal kode sumbernya identik. Pendekatan yang jauh lebih sehat adalah memisahkan pembacaan environment melalui sebuah fungsi jembatan tunggal, misalnya `resolveLegacyEnvVar` di `src/migration/compat-bridge.tsx`.

Selama masa transisi, jembatan ini menerapkan urutan prioritas yang jelas: membaca prefix baru `ANTRERAPI_*` terlebih dahulu (yang di produksi dapat diisi oleh runtime config `window.__ENV__` atau skrip `env.js`), dan hanya jatuh ke prefix lama `REACT_APP_*` jika kunci baru belum tersedia. Keuntungan mental model ini bersifat ganda. Pertama, migrasi skrip deployment DevOps tidak perlu sinkron di detik yang sama dengan pull request frontend. Kedua, seluruh pembacaan konfigurasi terpusat pada satu modul sehingga mudah diuji dengan unit test dan mudah diaudit saat tim siap menghapus fallback `REACT_APP_*` sepenuhnya.

### Migrasi inkremental data layer dan suite pengujian

Pola legacy pada aplikasi enterprise jarang berhenti di level bundler. Di belakang layar, codebase lama biasanya menggabungkan Axios instance dengan interceptor global, Redux thunk untuk caching server state, serta ratusan berkas tes Enzyme. Mengganti semuanya sekaligus dalam satu sprint hampir pasti melanggar keandalan aturan bisnis penting seperti isolasi cache tenant (`BR-01`), format integer Rupiah (`BR-02`), serta anti double-submit dengan `Idempotency-Key` dan penanganan `409 Conflict` (`BR-04`).

Untuk data layer, pola adapter inkremental jauh lebih pragmatis. Anda tetap menggunakan pemanggil Axios legacy yang sudah memiliki interceptor otentikasi dan header tenant, lalu membungkusnya di dalam adapter kecil yang membuka properti `.data` serta melempar `Error` eksplisit setiap kali status HTTP berada di luar rentang 200–299. Mengapa pelemparan error ini krusial? Karena beberapa interceptor Axios lama menelan error HTTP dan mengembalikan objek respons berisi status `500`. TanStack Query mengandalkan Promise yang di-reject untuk memicu mekanisme retry, state `isError`, serta rollback optimistic update saat dua resepsionis berebut slot jadwal yang sama.

Hal serupa berlaku untuk migrasi tes. Enzyme menguji detail implementasi internal komponen — seperti memanggil `wrapper.state()` atau memeriksa properti child secara dangkal dengan `shallow`. Ketika sebuah komponen di-refactor memakai Hooks atau React 19 `ref`-as-prop, tes Enzyme gagal meskipun pengalaman pengguna tetap benar. Dengan mendeteksi impor `enzyme` yang masih memanggil `shallow` atau `mount`, tim dapat memprioritaskan penulisan ulang berkas tes paling kritis (alur check-in, perhitungan harga layanan, dan pemindahan cabang tenant) ke React Testing Library yang memverifikasi perilaku berdasarkan peran aksesibel.

### Trade-off: regex scanner vs AST codemod vs hybrid

Saat membangun guardrail migrasi di CI, tim sering bertanya apakah cukup menggunakan ekspresi reguler (regex) atau harus langsung membangun rule Abstract Syntax Tree (AST) penuh seperti `jscodeshift` atau plugin ESLint kustom.

| Kriteria | Regex Scanner | AST Codemod / ESLint Rule | Pendekatan Hybrid (Rekomendasi) |
| --- | --- | --- | --- |
| Kecepatan eksekusi | Sangat cepat (milidetik per ratusan file). | Lebih lambat karena perlu parsing sintaks & tipe. | Cepat di CI untuk gating, AST hanya saat transformasi batch. |
| Akurasi terhadap konteks | Bisa menghasilkan false positive di komentar atau string. | Sangat akurat karena memahami node sintaks JS/TS. | Memadai: regex memindai kandidat, AST/review manusia memodifikasi. |
| Biaya pemeliharaan | Rendah; cukup array aturan deklaratif. | Sedang hingga tinggi saat sintaks TS/JSX berkembang. | Seimbang; tim tidak over-engineer untuk rule sekali pakai. |
| Cocok untuk | Audit awal, pelacakan progres, dan gate `P0-BLOCKER`. | Refactor massal aman seperti `defaultProps` → parameter ES6. | Migrasi skala menengah hingga besar lintas banyak skuad. |

Contoh pemindai di Modul 29 sengaja menggunakan pendekatan deklaratif berbasis regex ringan karena tujuan utamanya adalah memberikan visibilitas instan dan menjadi contoh guardrail portabel tanpa dependensi parser berat. Di repository skala besar dengan ratusan ribu baris kode, Anda dapat mengombinasikan pemindai cepat ini dengan AST codemod resmi React untuk memindahkan `defaultProps` dan `forwardRef` secara presisi.

### Legacy Bridge Note

Saat bekerja di codebase React enterprise Indonesia yang sudah berumur 3–6 tahun, Anda hampir pasti akan menemui kombinasi pola legacy berikut di luar masalah CRA dan React 17/18:

- **CRA / Webpack 4 legacy dan polyfill darurat:** Banyak proyek lama bertahan memakai `craco` atau `react-app-rewired` untuk memaksa konfigurasi Babel/Webpack. Saat pindah ke Vite 8, godaan umum adalah memasang `vite-plugin-commonjs` dan polyfill `global`/`process` ke seluruh aplikasi. Perlakukan hal tersebut sebagai perancah sementara dengan tanggal kedaluwarsa jelas di backlog.
- **`moment.js` dan manipulasi tanggal manual:** Aplikasi penjadwalan lama kerap mengandalkan `moment.js` untuk parsing string tanggal lokal atau menambah durasi slot secara manual (`new Date(dateString)` tanpa penanda zona `Z`). Selain memperbesar ukuran bundle karena seluruh locale ikut masuk, parsing lokal menimbulkan bug perpindahan tanggal bagi outlet di `Asia/Makassar` (WITA) dan `Asia/Jayapura` (WIT). Pola modernnya adalah menyimpan timestamp dalam UTC ISO-8601 dan memformatnya dengan `Intl.DateTimeFormat('id-ID', { timeZone })`. Begitu juga untuk nominal biaya layanan: gunakan integer Rupiah murni dan format melalui `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` daripada aritmetika floating-point.
- **`useMemo` dan `useCallback` defensif tanpa React Compiler:** Pada codebase React 17/18, banyak tim membungkus hampir setiap ekspresi dan handler di dalam `useMemo`/`useCallback` karena takut re-render. Di masa transisi menuju [React Compiler](../../../05-lampiran/glosarium.md#react-compiler), jangan menghapus seluruh memoization sekaligus secara membabi buta. Ukur komponen paling berat menggunakan [React DevTools Profiler](../../../05-lampiran/glosarium.md#react-devtools-profiler) lebih dulu, pastikan komponen mematuhi Rules of React (murni dan bebas mutasi prop/state), baru kurangi boilerplate manual secara terukur.
- **Chart jadwal SVG/DOM berat tanpa virtualisasi:** Layar timeline puluhan staf lintas ruangan di aplikasi booking lama sering me-render ribuan node `<div>` atau `<svg>` sekaligus tanpa windowing. Alih-alih sekadar menaikkan versi React lalu berharap performa membaik otomatis, gabungkan migrasi React 19 dengan virtualisasi baris staf atau rendering Canvas (lihat Modul 28) agar metrik `INP` tetap terjaga di bawah 200 milidetik.
- **UI kit monolitik kaku tanpa headless primitives:** Banyak proyek CRA lama terikat pada library UI versi lawas yang tidak mendukung React 19 `ref`-as-prop, mengunci markup DOM, dan memblokir aksesibilitas keyboard WCAG 2.2 AA. Gunakan jembatan komponen tipis seperti `LegacyInputBridge` untuk memutus ketergantungan langsung komponen fitur ke UI kit lama, sehingga migrasi menuju arsitektur headless primitives (dibahas pada Modul 30) dapat dilakukan satu komponen demi satu komponen.

## Praktik

Pada bagian ini kita membangun proyek referensi AntreRapi untuk memindai pola legacy dan menerapkan jembatan kompatibilitas menuju Vite 8 serta React 19.3 dengan TypeScript 7.0 strict.

### Langkah 1 · Memeriksa konfigurasi proyek Vite 8 dan TypeScript 7

Struktur proyek berada di folder `kode/` dengan konfigurasi ESM penuh (`"type": "module"`). Versi paket kunci pada `kode/package.json` menggunakan baseline React 19.3.1, Vite 8.4.2, Vitest 5.1.2, dan TypeScript 7.0.2.

```json
{
  "name": "antrerapi-m29-legacy-migration",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1 --port 4173 --strictPort",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.15",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.3.0",
    "typescript": "7.0.2",
    "vite": "8.4.2",
    "vitest": "5.1.2"
  }
}
```

Konfigurasi Vite 8 dan Vitest 5 disatukan di `kode/vite.config.ts`, sementara `kode/tsconfig.json` mengaktifkan flag ketat termasuk `noUncheckedIndexedAccess` dan `exactOptionalPropertyTypes` agar kontrak prop seperti `ref?` diperiksa secara ketat tanpa kelonggaran.

```typescript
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

Isi `kode/tsconfig.json` menegakkan standar TypeScript 7.0 strict untuk seluruh sumber, tes, dan konfigurasi Vite:

```json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "types": ["vite/client"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "skipLibCheck": true
  },
  "include": ["src", "test", "vite.config.ts"]
}
```

Berbeda dari CRA yang menyembunyikan `index.html` di folder `public/` dengan placeholder `%PUBLIC_URL%`, Vite memosisikan `index.html` di root proyek sebagai entry point graf modul ESM.

```html
<!-- File: index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AntreRapi — Migrasi Codebase React Legacy ke Vite 8 & React 19</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

### Langkah 2 · Membuat entry point React 19 dengan `createRoot` dan stylesheet

Pada `kode/src/main.tsx`, bootstrap aplikasi tidak lagi memakai `ReactDOM.render`, melainkan `createRoot` dari `react-dom/client` yang dibungkus `<StrictMode>` agar pola tidak aman langsung terdeteksi selama development.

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

Gaya visual dasar antarmuka perencana migrasi didefinisikan di `kode/src/styles.css`:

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

button {
  border: 1px solid #0284c7;
  background: #0284c7;
  color: #ffffff;
  padding: 0.45rem 0.85rem;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
}
```

### Langkah 3 · Mengimplementasikan pemindai pola legacy deklaratif

Inti audit awal berada pada `kode/src/migration/legacy-scanner.ts`. Seluruh aturan disimpan sebagai array `RULES` bertipe ketat sehingga penambahan pola baru — misalnya deteksi `moment(` — cukup menambahkan satu objek tanpa mengubah logika iterasi `scanLegacyReactCode`. Urutan aturan menempatkan `P0-BLOCKER` lebih dulu agar laporan di UI maupun log CI langsung menyoroti penghambat utama.

```typescript
// File: src/migration/legacy-scanner.ts
export type LegacyPatternId =
  | 'CRA_REACT_APP_ENV'
  | 'REACTDOM_RENDER'
  | 'FORWARD_REF'
  | 'FUNCTION_DEFAULT_PROPS'
  | 'PROP_TYPES'
  | 'ENZYME_SHALLOW';

export interface MigrationTask {
  readonly pattern: LegacyPatternId;
  readonly priority: 'P0-BLOCKER' | 'P1-CODEMOD' | 'P2-INCREMENTAL';
  readonly recommendation: string;
}

const RULES: readonly {
  pattern: LegacyPatternId;
  regex: RegExp;
  priority: MigrationTask['priority'];
  recommendation: string;
}[] = [
  {
    pattern: 'REACTDOM_RENDER',
    regex: /\bReactDOM\.render\s*\(/,
    priority: 'P0-BLOCKER',
    recommendation: 'Ganti ReactDOM.render dengan createRoot(container).render(<App />).',
  },
  {
    pattern: 'CRA_REACT_APP_ENV',
    regex: /\bprocess\.env\.REACT_APP_/,
    priority: 'P0-BLOCKER',
    recommendation: 'Migrasikan ke runtime config window.__ENV__ atau Vite env.',
  },
  {
    pattern: 'FUNCTION_DEFAULT_PROPS',
    regex: /\.\s*defaultProps\s*=/,
    priority: 'P1-CODEMOD',
    recommendation: 'Pindahkan defaultProps function component ke parameter default ES6.',
  },
  {
    pattern: 'PROP_TYPES',
    regex: /\bPropTypes\b/,
    priority: 'P1-CODEMOD',
    recommendation: 'Hapus PropTypes dan andalkan TypeScript strict mode.',
  },
  {
    pattern: 'FORWARD_REF',
    regex: /\bforwardRef\s*[<(]/,
    priority: 'P2-INCREMENTAL',
    recommendation: 'Sederhanakan forwardRef menjadi prop ref langsung di React 19.',
  },
  {
    pattern: 'ENZYME_SHALLOW',
    regex: /\bshallow\s*\(/,
    priority: 'P2-INCREMENTAL',
    recommendation: 'Tulis ulang tes Enzyme shallow menjadi Testing Library berbasis perilaku pengguna.',
  },
];

export function scanLegacyReactCode(source: string): readonly MigrationTask[] {
  return RULES.filter((rule) => rule.regex.test(source)).map((rule) => ({
    pattern: rule.pattern,
    priority: rule.priority,
    recommendation: rule.recommendation,
  }));
}
```

Perhatikan penggunaan regex `/\bforwardRef\s*[<(]/` yang tidak hanya menangkap pemanggilan `forwardRef(...)`, melainkan juga bentuk generik TypeScript `forwardRef<HTMLButtonElement, Props>(...)` yang sangat lazim ditemui pada design system enterprise.

### Langkah 4 · Membangun jembatan kompatibilitas env dan `ref`-as-prop

Berkas `kode/src/migration/compat-bridge.tsx` memperlihatkan dua mekanisme jembatan yang menjaga koeksistensi kode lama dan baru: `resolveLegacyEnvVar` yang memprioritaskan `ANTRERAPI_*` di atas `REACT_APP_*`, serta `LegacyInputBridge` yang sudah menerima `ref` langsung sebagai prop React 19.

```tsx
// File: src/migration/compat-bridge.tsx
import type { Ref } from 'react';

export function resolveLegacyEnvVar(
  legacyEnv: Readonly<Record<string, string | undefined>>,
  keyWithoutPrefix: string,
): string | undefined {
  return legacyEnv[`ANTRERAPI_${keyWithoutPrefix}`] ?? legacyEnv[`REACT_APP_${keyWithoutPrefix}`];
}

export function LegacyInputBridge({
  label,
  ref,
}: {
  label: string;
  ref?: Ref<HTMLInputElement>;
}) {
  return (
    <label>
      <span>{label}</span>
      <input ref={ref} type="text" />
    </label>
  );
}
```

Perhatikan bahwa properti `legacyEnv` bertipe `Readonly<Record<string, string | undefined>>` sehingga aman dipanggil di bawah `noUncheckedIndexedAccess: true` tanpa mengklaim bahwa setiap kunci selalu bertipe `string`.

### Langkah 5 · Merangkai UI perencana migrasi di `src/app.tsx`

Komponen utama `App` pada `kode/src/app.tsx` memungkinkan Anda membandingkan hasil pemindaian cuplikan kode legacy versus kode modern secara interaktif sekaligus menguji pemfokusan input lewat prop `ref` native React 19.

```tsx
// File: src/app.tsx
import { useRef, useState } from 'react';
import { LegacyInputBridge } from './migration/compat-bridge.tsx';
import { scanLegacyReactCode } from './migration/legacy-scanner.ts';

const LEGACY_SAMPLE = `
const url = process.env.REACT_APP_API_URL;
const Btn = React.forwardRef((props, ref) => <button ref={ref} />);
Btn.defaultProps = { type: 'button' };
ReactDOM.render(<Btn />, document.getElementById('root'));
`;

const MODERN_SAMPLE = `
createRoot(document.getElementById('root')!).render(<App />);
`;

export function App() {
  const [scanLegacy, setScanLegacy] = useState<boolean>(true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const tasks = scanLegacyReactCode(scanLegacy ? LEGACY_SAMPLE : MODERN_SAMPLE);

  return (
    <main className="shell">
      <section className="panel">
        <h1>Migrasi React Legacy (CRA/Webpack → Vite 8 &amp; React 19)</h1>
        <button type="button" onClick={() => setScanLegacy((v) => !v)}>
          {scanLegacy ? 'Pindai Kode Modern' : 'Pindai Kode Legacy'}
        </button>
        <p data-testid="task-count">Temuan Migrasi: {tasks.length}</p>
        <ul>
          {tasks.map((t) => (
            <li key={t.pattern}>
              <strong>[{t.priority}]</strong> {t.pattern} — {t.recommendation}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>React 19 Native ref-as-prop</h2>
        <LegacyInputBridge label="Nama Klinik" ref={inputRef} />
        <button type="button" onClick={() => inputRef.current?.focus()}>
          Fokus Input
        </button>
      </section>
    </main>
  );
}
```

### Langkah 6 · Menulis tes verifikasi berbasis Testing Library dan Vitest 5

Berkas `kode/test/migration.test.tsx` menguji seluruh enam aturan pemindai, prioritas fallback variabel environment dengan domain fiktif `*.antrerapi.test`, dan interaksi pengguna yang mengubah jumlah temuan dari 4 menjadi 0.

```tsx
// File: test/migration.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { resolveLegacyEnvVar } from '../src/migration/compat-bridge.tsx';
import { scanLegacyReactCode } from '../src/migration/legacy-scanner.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 29 — Migrasi Codebase React Legacy ke Vite 8 & React 19', () => {
  it('mendeteksi 6 pola breaking legacy dan mengklasifikasikan prioritasnya', () => {
    const sample = `
      const api = process.env.REACT_APP_API_URL;
      ReactDOM.render(<App />, root);
      const C = forwardRef((p, r) => <div ref={r} />);
      C.defaultProps = { x: 1 };
      C.propTypes = { x: PropTypes.number };
      const wrapper = shallow(<C />);
    `;
    const tasks = scanLegacyReactCode(sample);
    expect(tasks.length).toBe(6);
    expect(tasks[0]?.priority).toBe('P0-BLOCKER');
  });

  it('memprioritaskan ANTRERAPI_* di atas REACT_APP_* dan meneruskan ref sebagai prop', async () => {
    expect(
      resolveLegacyEnvVar(
        { ANTRERAPI_API_URL: 'https://new.antrerapi.test', REACT_APP_API_URL: 'https://old.antrerapi.test' },
        'API_URL',
      ),
    ).toBe('https://new.antrerapi.test');

    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByTestId('task-count').textContent).toBe('Temuan Migrasi: 4');
    await user.click(screen.getByRole('button', { name: /pindai kode modern/i }));
    expect(screen.getByTestId('task-count').textContent).toBe('Temuan Migrasi: 0');
  });
});
```

### Menjalankan dan menguji

Buka terminal PowerShell di dalam folder `kode/` modul ini, lalu jalankan perintah instalasi, pengujian unit, dan skrip verifikasi menyeluruh `uji.ps1` (yang juga memverifikasi `solusi/latihan-1` sampai `solusi/latihan-4`, header `File:`, serta kebersihan encoding UTF-8 tanpa BOM):

```powershell
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
=== Menguji Modul 29 React · Migrasi Codebase React Legacy ke Vite 8 & React 19 ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
...
vite v8.4.2 building client environment for production...
✓ 18 modules transformed.
dist/index.html                   0.47 kB │ gzip:  0.32 kB
dist/assets/index-BSDWzE-g.css    0.49 kB │ gzip:  0.31 kB
dist/assets/index-DLBnQhET.js   221.37 kB │ gzip: 69.49 kB
✓ built in 164ms
...
 ✓ test/migration.test.tsx (2 tests) 104ms
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
...
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Scanner migrasi CRA -> Vite 8 & ref-as-prop React 19 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 29 React).
```

## Konvensi & best practice production

Tim engineering frontend profesional tidak memandang migrasi sebagai satu event heroik akhir pekan, melainkan sebagai proses rekayasa terukur dengan mekanisme pengaman otomatis. Terapkan konvensi berikut saat memimpin migrasi CRA/Webpack menuju Vite 8 dan React 19 di repository aktif:

1. **Ratchet rule di CI (cegah regresi baru):** Setelah `P0-BLOCKER` bersih, pasang skrip pemindai di pipeline CI agar tidak ada developer baru yang menyalin `ReactDOM.render`, `process.env.REACT_APP_*`, atau `shallow(` dari tutorial lama. Untuk temuan `P1-CODEMOD` dan `P2-INCREMENTAL`, simpan baseline jumlah temuan sehingga jumlah tersebut hanya boleh turun dari sprint ke sprint.
2. **Satu variabel perubahan per fase deployment:** Pada fase migrasi bundler, bekukan upgrade mayor library UI maupun state management. Pantau metrik error rate (Sentry/OpenTelemetry), waktu build CI, ukuran chunk JavaScript ter-gzip, dan Core Web Vitals (`INP`, `LCP`) sebelum melangkah ke fase React 19.
3. **Runtime config alih-alih bake-in env untuk multi-tenant SaaS:** Pisahkan nilai konfigurasi endpoint API, tenant slug default, dan feature flag ke runtime config yang disuntikkan container saat startup sehingga image yang sama dapat di-deploy ke staging dan production tanpa rebuild.
4. **Standarisasi tipe dan locale saat menyentuh komponen legacy:** Setiap kali komponen lama di-refactor dari `PropTypes` ke TypeScript strict, manfaatkan momentum yang sama untuk membersihkan kalkulasi uang (pastikan integer Rupiah diformat dengan `Intl.NumberFormat('id-ID', ...)`) dan konversi jadwal (pastikan timestamp UTC ISO-8601 diformat ke zona waktu outlet `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`).
5. **Batas waktu penghapusan perancah sementara:** Setiap adapter kompatibilitas — termasuk `resolveLegacyEnvVar` atau wrapper `adaptAxiosToFetchJson` — harus memiliki komentar pemilik modul dan tiket kedaluwarsa di backlog agar tidak mengendap menjadi lapisan legacy baru.

> [!IMPORTANT]
> **Di production:** Jangan menggabungkan migrasi bundler (CRA → Vite 8) dan upgrade mayor React (17 → 19) dalam satu PR raksasa. Pisahkan menjadi fase bundler lebih dulu (build tetap berjalan di React 18), baru upgrade ke React 19 setelah seluruh tes hijau dan telemetry production stabil minimal satu siklus rilis.

## Kesalahan umum (anti-pattern)

### 1. Memakai `process.env.REACT_APP_*` langsung di codebase Vite 8

```typescript
// File: src/config/api.ts (salah)
// Pseudo-code, tidak untuk dijalankan
export const API_BASE_URL = process.env.REACT_APP_API_URL || 'https://api.antrerapi.test';
```

Akibatnya: Aplikasi langsung crash di browser saat pertama kali di-load dengan `ReferenceError: process is not defined`, atau bahkan jika di-polyfill dengan `define`, nilai konfigurasi terkunci permanen di bundle sehingga image container tidak bisa dipromosikan dari staging ke production tanpa rebuild.

```typescript
// File: src/config/api.ts (benar)
import { resolveLegacyEnvVar } from '../migration/compat-bridge.tsx';

export function getApiBaseUrl(runtimeEnv: Readonly<Record<string, string | undefined>>): string {
  return resolveLegacyEnvVar(runtimeEnv, 'API_URL') ?? 'https://api.antrerapi.test';
}
```

### 2. Mengandalkan `defaultProps` pada function component di React 19

```tsx
// File: src/components/service-price.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export function ServicePrice({ amount, currency }: { amount: number; currency?: string }) {
  return <span>{`${currency} ${amount}`}</span>;
}
ServicePrice.defaultProps = { currency: 'IDR' };
```

Akibatnya: React 19 mengabaikan `defaultProps` pada function component sehingga `currency` bernilai `undefined` saat caller tidak mengirimkannya. Pada tampilan struk layanan, pengguna bisa melihat teks rusak `undefined 150000` alih-alih format Rupiah yang benar.

```tsx
// File: src/components/service-price.tsx (benar)
export function ServicePrice({ amount, currency = 'IDR' }: { amount: number; currency?: 'IDR' }) {
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
  return <span>{formatted}</span>;
}
```

### 3. Menelan status HTTP non-2xx di dalam adapter TanStack Query

```typescript
// File: src/api/queue-adapter.ts (salah)
// Pseudo-code, tidak untuk dijalankan
export async function fetchQueueSummary(legacyCall: () => Promise<{ data: unknown; status: number }>) {
  const res = await legacyCall();
  return res.data;
}
```

Akibatnya: Saat backend membalas `500 Internal Server Error` atau `409 Conflict`, Promise tetap resolved sehingga TanStack Query menganggap request sukses, menimpa cache dengan payload `null` atau objek error mentah, serta gagal memicu retry maupun rollback optimistic update.

```typescript
// File: src/api/queue-adapter.ts (benar)
export async function adaptAxiosToFetchJson<T>(
  legacyRequest: () => Promise<{ readonly data: T; readonly status: number }>,
): Promise<T> {
  const res = await legacyRequest();
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.data;
}
```

### 4. Menggunakan `forwardRef` dan Enzyme `shallow` secara permanen pada kode baru

```tsx
// File: src/components/staff-filter.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
import { forwardRef } from 'react';

export const StaffFilter = forwardRef<HTMLInputElement, { label: string }>(
  ({ label }, ref) => (
    <label>
      <span>{label}</span>
      <input ref={ref} />
    </label>
  ),
);
```

Akibatnya: Setiap fitur baru terus memperpanjang daftar temuan `P2-INCREMENTAL` dan memperlambat penghapusan pola usang. Selain itu, bila komponen ini diuji dengan Enzyme `shallow`, perubahan internal sederhana pada pembungkus label langsung mematahkan tes walau perilaku DOM tetap benar.

```tsx
// File: src/components/staff-filter.tsx (benar)
import type { Ref } from 'react';

export function StaffFilter({ label, ref }: { label: string; ref?: Ref<HTMLInputElement> }) {
  return (
    <label>
      <span>{label}</span>
      <input ref={ref} type="text" />
    </label>
  );
}
```

> [!WARNING]
> **Jebakan:** Mengandalkan `vite-plugin-commonjs` atau polyfill `global` / `process` secara permanen hanya menyembunyikan utang teknis; tetapkan batas waktu penghapusan di backlog migrasi dan ukur jumlah modul legacy yang masih membutuhkan shim tersebut di setiap sprint.

## Di dunia nyata

Dalam ekosistem SaaS operasional dan konsol penjadwalan multi-tenant seperti AntreRapi Console (`*.antrerapi.test`), migrasi codebase React legacy hampir tidak pernah berlangsung dalam ruang hampa. Bisnis tetap menerima reservasi harian, resepsionis tetap melakukan check-in di jam sibuk akhir pekan, dan cabang lintas zona waktu (`Asia/Jakarta`, `Asia/Makassar`, dan `Asia/Jayapura`) tetap membuka jadwal staf secara bersamaan.

Pola eksekusi yang lazim diterapkan tim profesional dimulai dari satu minggu audit terukur. Tim menjalankan pemindai pola legacy di seluruh workspace, mengelompokkan temuan berdasarkan domain fitur (misalnya modul check-in meja depan, kalender jadwal staf, katalog layanan, dan laporan transaksi Rupiah), lalu menempelkan estimasi risiko pada setiap modul. Fitur dengan cakupan tes tinggi seperti halaman pengaturan outlet sering dipilih sebagai proyek percontohan pertama untuk memvalidasi konfigurasi Vite 8 dan pipeline CI baru.

Setelah Vite 8 mengudara di production dengan pemantauan bundel dan metrik error yang stabil, tim mengeksekusi upgrade React 19 pada cabang integrasi berumur pendek. Seluruh `P0-BLOCKER` seperti `ReactDOM.render` dan `process.env.REACT_APP_*` diselesaikan terlebih dahulu bersama tim platform DevOps yang menyiapkan injeksi konfigurasi runtime `ANTRERAPI_*`. Barulah `defaultProps` dan `PropTypes` dirapikan melalui codemod terarah per folder, sementara `forwardRef`, adapter Axios ke TanStack Query, serta penghapusan Enzyme `shallow` dijalankan paralel mengikuti ritme pengiriman fitur produk.

Dampak nyatanya terasa langsung pada kecepatan kerja tim maupun pengalaman pengguna: waktu startup dev server turun dari puluhan detik ke sub-detik, ukuran bundle JavaScript menyusut signifikan setelah dependensi berat seperti `moment.js` dan `prop-types` terangkat, dan bug akibat konflik tipe data pada slot layanan berkurang tajam karena penegakan TypeScript 7 strict. Yang paling penting, seluruh transformasi itu tercapai tanpa satu hari pun pembekuan fitur bagi pelanggan.

## Latihan

Kerjakan empat latihan berjenjang berikut untuk mengasah keterampilan audit dan refactor inkremental Anda. Setiap solusi referensi dilengkapi penjelasan arsitektur dan suite pengujian Vitest 5 terpisah yang otomatis diverifikasi oleh `kode/uji.ps1`.

1. **[Dasar] Pemindai Blocker CRA ke Vite** — Buat fungsi `findCraBlockers(source: string)` pada `src/cra-scanner.ts` yang mendeteksi pemakaian `process.env.REACT_APP_` dan `ReactDOM.render(` lalu mengembalikan daftar identifier blocker `REACT_APP_ENV` serta `LEGACY_REACTDOM_RENDER`. Referensi solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
   - *Kriteria selesai:* Kedua pola blocker terdeteksi akurat pada skenario uji di `solusi/latihan-1/test/cra-scanner.test.ts` dan lulus `pnpm run typecheck && pnpm test`.
2. **[Menengah] Refactor `forwardRef` ke `ref`-as-prop React 19** — Buat komponen `ModernField` pada `src/ref-prop-component.tsx` yang menerima prop `label: string` dan `ref?: Ref<HTMLInputElement>` langsung tanpa membungkus komponen dengan `forwardRef`. Referensi solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
   - *Kriteria selesai:* Komponen lulus typecheck React 19 strict (`exactOptionalPropertyTypes: true`) tanpa impor `forwardRef` dan mengembalikan elemen `label` pada `solusi/latihan-2/test/ref-prop-component.test.ts`.
3. **[Menengah] Adapter Inkremental Axios/Redux ke TanStack Query** — Tulis fungsi generik `adaptAxiosToFetchJson<T>` pada `src/query-adapter.ts` yang membuka payload `.data` saat status HTTP berada di rentang `200..299` dan melempar `Error` berpesan `HTTP <status>` untuk status non-2xx. Referensi solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
   - *Kriteria selesai:* Status `200` mengembalikan objek `.data` bertipe `T` dan status `500` melempar error yang ditangkap TanStack Query untuk retry pada `solusi/latihan-3/test/query-adapter.test.ts`.
4. **[Tantangan] Deteksi Tes Enzyme Legacy Menuju Testing Library** — Buat fungsi `detectEnzymeUsage(testSource: string)` pada `src/enzyme-audit.ts` yang mengidentifikasi berkas tes yang mengimpor dari `'enzyme'` (baik kutip tunggal maupun ganda) sekaligus memanggil `shallow(` atau `mount(`. Referensi solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).
   - *Kriteria selesai:* Berkas tes Enzyme menghasilkan `true`, sedangkan berkas tes `@testing-library/react` menghasilkan `false` dan lulus `pnpm run typecheck && pnpm test` di `solusi/latihan-4/`.

## Ringkasan

- Pisahkan migrasi bundler (CRA/Webpack lama ke Vite 8) dari upgrade mayor runtime (React 17/18 ke React 19) agar penyebab regresi selalu terisolasi dan mudah di-rollback.
- Prioritaskan temuan legacy ke dalam tiga tingkat: `P0-BLOCKER` (`ReactDOM.render`, `process.env.REACT_APP_*`), `P1-CODEMOD` (`defaultProps` function component, `PropTypes`), dan `P2-INCREMENTAL` (`forwardRef`, Enzyme `shallow`).
- Terapkan jembatan kompatibilitas tunggal (`resolveLegacyEnvVar`) yang memprioritaskan `ANTRERAPI_*` di atas `REACT_APP_*` supaya transisi environment dan runtime config berjalan mulus.
- Manfaatkan prop `ref` langsung di React 19 beserta parameter default ES6 dan TypeScript 7 strict untuk menghapus boilerplate `forwardRef`, `defaultProps`, serta `PropTypes`.
- Gunakan adapter tipis (`adaptAxiosToFetchJson`) agar fitur legacy dapat berpindah ke TanStack Query satu per satu sambil tetap melempar error pada status HTTP non-2xx.
- Audit utang teknis pendukung seperti `moment.js`, `useMemo`/`useCallback` berlebihan, chart DOM berat tanpa virtualisasi, dan UI kit kaku agar migrasi juga meningkatkan performa runtime (`INP <= 200ms`).
- Jadikan pemindai pola legacy sebagai ratchet gate di CI sehingga codebase yang sudah bersih tidak kembali tercemar pola lama di rilis berikutnya.

## Referensi resmi

- [React 19 Upgrade Guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)
- [React `createRoot` Reference](https://react.dev/reference/react-dom/client/createRoot)
- [React `forwardRef` Reference](https://react.dev/reference/react/forwardRef)
- [Vite Guide & Getting Started](https://vite.dev/guide/)
- [Vite Env Variables and Modes](https://vite.dev/guide/env-and-mode)
- [Vitest Documentation](https://vitest.dev/guide/)
- [React Testing Library Introduction](https://testing-library.com/docs/react-testing-library/intro/)
- [TanStack Query React Overview](https://tanstack.com/query/latest/docs/framework/react/overview)
- [MDN `Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)
- [MDN `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)

## Checkpoint capstone

Terapkan hasil modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) sebagai bagian dari penyelesaian Milestone M5 (`BR-01`–`BR-05`):

- [x] Seluruh kode Capstone AntreRapi bebas pola legacy React 17/18 (`ReactDOM.render`, `forwardRef`, `defaultProps`) dan terverifikasi pada React 19.3 + Vite 8.
- [ ] Pasang skrip pemindai `P0-BLOCKER` pada pipeline CI repository Anda agar impor `enzyme`, `PropTypes`, maupun `process.env.REACT_APP_*` otomatis ditolak sebelum merge.
- [ ] Dokumentasikan jadwal penghapusan seluruh jembatan kompatibilitas sementara (`resolveLegacyEnvVar` dan adapter Axios legacy) beserta metrik ukuran bundle sebelum/sesudah migrasi.

---

← [Modul 28 · Canvas, Data Visualization & Rich Interactive Editor](../28-canvas-data-visualization-dan-rich-interactive-editor/README.md) · [Modul 30 · Headless UI Architecture & Publishing Design System](../30-headless-ui-architecture-dan-publishing-design-system/README.md) →
