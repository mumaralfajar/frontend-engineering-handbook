# F12 · Tooling modern: Node.js, pnpm, bundler, Vite & linter

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F11 · TypeScript 2: generics, utility/mapped types & discriminated union](../F11-typescript-2-generics-utility-mapped-types-dan-discriminated-union/README.md)

Di balik setiap aplikasi frontend yang siap production terdapat ekosistem toolchain yang mengubah berkas TypeScript, modul CSS, dan ratusan paket eksternal menjadi aset web yang kecil, cepat diunduh, serta terjaga konsistensi kodenya. Modul ini membongkar cara kerja **Node.js 26 LTS**, arsitektur **pnpm 10** yang bebas [phantom dependency](../../05-lampiran/glosarium.md#phantom-dependency), perbedaan dev server ESM versus bundler production **Vite 8** ([Rolldown](../../05-lampiran/glosarium.md#rolldown) dan [Oxc](../../05-lampiran/glosarium.md#oxc)), pembuktian [tree-shaking](../../05-lampiran/glosarium.md#tree-shaking) dan [code splitting](../../05-lampiran/glosarium.md#code-splitting), jebakan variabel lingkungan build-time, hingga otomasi mutu kode dengan [Biome](../../05-lampiran/glosarium.md#biome) dan ESLint/Prettier.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengelola skrip proyek, penguncian versi deterministik, serta isolasi `node_modules` pada Node.js 26 LTS dan pnpm 10 tanpa terjebak phantom dependency.
2. Menjelaskan perbedaan alur kerja dev server berbasis native ES Modules dan [HMR](../../05-lampiran/glosarium.md#hmr) versus proses bundling production Vite 8 berbasis Rolldown dan Oxc.
3. Menerapkan tree-shaking, code splitting memakai dynamic `import()`, serta pemisahan variabel lingkungan build-time (`VITE_*`) terhadap secret runtime server.
4. Mengonfigurasi Biome 2 (`biome check .`) serta memahami posisinya bersama ESLint + Prettier dan verifikasi pra-commit di pipeline CI.

## Konsep

### Masalah yang diselesaikan

Developer pemula kerap memandang berkas konfigurasi seperti `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, dan `biome.json` sebagai kode misterius bawaan template yang sebaiknya tidak disentuh. Sikap tersebut baru terasa dampaknya saat masalah nyata menghantam tim: aplikasi berjalan mulus di laptop pengembang tetapi mendadak gagal ketika di-build di CI karena satu dependensi tidak tertulis di `package.json`; bundel awal membengkak hingga beberapa megabyte karena modul laporan jarang pakai ikut dimuat di halaman beranda; atau lebih fatal lagi, secret gateway pembayaran bocor ke seluruh dunia karena diberi awalan `VITE_`.

Di sisi alur kerja harian, banyak engineer masih menunggu puluhan detik untuk me-reload browser setelah menyunting satu baris CSS pada bundler generasi lama yang membangun ulang seluruh graf modul dari nol, atau menghabiskan setengah jam di sesi code review sekadar memperdebatkan tanda kutip tunggal versus ganda dan titik koma. Tooling frontend modern dirancang justru untuk memusnahkan seluruh gesekan manual tersebut secara deterministik dan berkecepatan native.

### Runtime Node.js 26 LTS, npm script, dan pnpm bebas phantom dependency

Perlu dibedakan secara tegas dua lingkungan yang memakai JavaScript di proyek frontend:

- **Browser** adalah target tempat aplikasi UI hasil akhir berjalan, sedangkan **Node.js 26 LTS** adalah runtime CLI di komputer pengembang dan server CI yang mengeksekusi bundler, test runner, linter, serta skrip verifikasi. Node.js 26 turut membawa dukungan native untuk mengeksekusi berkas `.ts` tanpa langkah build tambahan selama kode mengikuti aturan erasable syntax TypeScript.
- **npm script di `package.json`:** Berkas `package.json` berfungsi sebagai papan kendali standar proyek melalui properti `"scripts"` (`dev`, `build`, `preview`, `typecheck`, `lint`, `test`). Kelebihan utama memanggil tool lewat `pnpm run typecheck` daripada mengandalkan binary global di sistem operasi adalah pnpm otomatis mengutamakan versi paket di folder lokal `./node_modules/.bin`, sehingga seluruh tim memakai versi compiler dan linter yang persis sama.

Lalu mengapa handbook ini menetapkan **pnpm 10** ketimbang package manager klasik? Pada struktur `node_modules` datar (flat) tradisional, semua sub-dependency ikut dinaikkan (di-hoist) ke direktori akar `node_modules/`. Akibatnya, kode aplikasi Anda bisa mengimpor library tertentu secara diam-diam meskipun Anda lupa menuliskannya di `package.json`—inilah yang dinamakan **[phantom dependency](../../05-lampiran/glosarium.md#phantom-dependency)**. Begitu sub-dependency utama menghapus atau mengganti versinya di repositori lain, proyek Anda tiba-tiba runtuh tanpa pesan yang jelas.

pnpm memecahkan dua masalah sekaligus melalui **content-addressable store** global dan struktur symlink ketat: setiap versi paket hanya disimpan satu kali di disk keras komputer Anda lalu ditautkan melalui hard link, sementara `node_modules/` proyek hanya mengekspos paket yang benar-benar Anda deklarasikan di `package.json`. Ditambah berkas **`pnpm-lock.yaml`** dan flag `--frozen-lockfile` di server CI, grafik versi seluruh dependensi terkunci hingga ke tingkat patch dan hash integritasnya.

### Cara kerja dev server native ESM vs bundler production (Vite 8: Rolldown & Oxc)

Dahulu, bundler klasik seperti Webpack harus mem-bundle seluruh ratusan berkas kode Anda menjadi satu berkas raksasa terlebih dahulu hanya untuk menyalakan server development lokal. Akibatnya waktu startup melambat drastis seiring membesarnya codebase. **[Vite](../../05-lampiran/glosarium.md#vite)** mengubah pendekatan ini dengan memisahkan dua mode eksekusi secara fundamental:

```mermaid
flowchart LR
    subgraph DEV["Mode Development (pnpm run dev)"]
        SRC1["File src/*.ts"] --> OXCD["Oxc strip TS on-demand"]
        OXCD --> ESMB["Browser muat Native ESM + HMR"]
    end
    subgraph PROD["Mode Production (pnpm run build)"]
        SRC2["File src/*.ts dan CSS"] --> ROLL["Rolldown + Oxc (Rust)"]
        ROLL --> DIST["Folder dist/: chunk kecil + hash aset + minify"]
    end
```

1. **Saat development (`vite`):** Vite tidak mem-bundle kode aplikasi Anda sama sekali! Node.js hanya mengonversi sintaks dependensi pihak ketiga satu kali (pre-bundling), sedangkan setiap berkas sumber aplikasi disajikan langsung sesuai permintaan layar browser lewat protokol native [ES Modules](../../05-lampiran/glosarium.md#esm). Mengubah satu file UI langsung mendorong modul tunggal tersebut ke browser via WebSocket dalam hitungan milidetik (**Hot Module Replacement / HMR**) tanpa me-refresh halaman maupun menghapus state form yang sedang diisi.
2. **Saat production (`vite build`):** Memuat ratusan modul kecil satu per satu di jaringan internet publik memicu overhead HTTP tinggi, sehingga Vite memaketkannya menjadi bundel teroptimasi ke folder `dist/` lengkap dengan hashing nama berkas (`index-B4x9k.js`) untuk caching jangka panjang CDN. Hingga Vite generasi ke-7, tugas development dan production terbagi antara dua mesin terpisah (**[esbuild](../../05-lampiran/glosarium.md#esbuild)** berbasis Go di mode dev dan **Rollup** berbasis JavaScript di mode build), yang sesekali menimbulkan perbedaan perilaku halus antara dev dan production. Sejak **Vite 8**, keseluruhan pipeline resmi disatukan di atas dua fondasi Rust berperforma native: **[Rolldown](../../05-lampiran/glosarium.md#rolldown)** sebagai bundler terpadu (menggantikan Rollup sekaligus pre-bundling esbuild) dan **[Oxc](../../05-lampiran/glosarium.md#oxc)** sebagai parser, transpiler, serta minifier tercepat di ekosistem saat ini.

Konfigurasi Vite 8 mencerminkan penyatuan ini melalui `build.rolldownOptions` (pengganti modern dari `build.rollupOptions`), seperti tampak pada `kode/vite.config.ts`:

```typescript
// File: vite.config.ts
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'baseline-widely-available',
    rolldownOptions: {
      output: {
        minify: {
          compress: {
            dropConsole: false,
          },
        },
      },
    },
  },
});
```

Perhatikan pula nilai default target build di Vite 8: `'baseline-widely-available'`, yang memfokuskan kompilasi agar ringkas bagi browser modern yang sudah stabil mendukung fitur Web Platform terkini.

### Tree-shaking, code splitting, dan env variable build-time vs runtime

Menyatukan modul menjadi aset siap kirim membuka dua teknik optimasi paling vital bagi ukuran bundle frontend:

1. **[Tree-shaking](../../05-lampiran/glosarium.md#tree-shaking):** Berkat struktur `import` dan `export` statis milik ES Modules, Rolldown menganalisis graf ketergantungan dari titik masuk `main.ts` lalu membuang seluruh fungsi, kelas, maupun konstanta ekspor yang tidak pernah dipakai oleh aplikasi Anda (dead code elimination). Sebagai syarat agar library eksternal ikut ter-tree-shake agresif, pengarang paket menandai `"sideEffects": false` di `package.json` untuk memberi tahu bundler bahwa mengimpor file hanya untuk mengekstrak satu helper tidak memicu efek samping global saat diabaikan.
2. **[Code splitting](../../05-lampiran/glosarium.md#code-splitting):** Bahkan kode yang memang dipakai tidak selalu dibutuhkan pada detik pertama halaman dibuka! Fitur berat seperti modal ekspor PDF atau dasbor grafik kuartalan sebaiknya diimpor secara malas menggunakan sintaks standar **`import('./heavy-report.ts')`**. Ketika Rolldown melihat panggilan dynamic `import()`, ia memisahkan berkas tersebut beserta dependensinya menjadi berkas `.js` chunk tersendiri yang baru diunduh browser saat pengguna benar-benar menekan tombol pemicunya.

Pada `kode/src/math-utils.ts` dan `kode/src/heavy-report.ts`, kedua mekanisme ini dapat dibuktikan secara terukur sesudah `vite build`:

```typescript
// File: src/math-utils.ts
export interface CartLineItem {
  readonly name: string;
  readonly unitPriceIdr: number;
  readonly qty: number;
}

export const UNUSED_LEGACY_MARKUP_SENTINEL = 'SENTINEL_TREE_SHAKEN_OUT_F12';

export function computeUnusedLegacyTax(amountIdr: number): number {
  return amountIdr + 999_999;
}

export function calculateSubtotalIdr(items: readonly CartLineItem[]): number {
  let total = 0;
  for (const item of items) {
    if (!Number.isInteger(item.unitPriceIdr) || item.unitPriceIdr < 0) {
      throw new RangeError(`Harga ${item.name} wajib bilangan bulat >= 0.`);
    }
    if (!Number.isInteger(item.qty) || item.qty < 0) {
      throw new RangeError(`Jumlah ${item.name} wajib bilangan bulat >= 0.`);
    }
    total += item.unitPriceIdr * item.qty;
  }
  return total;
}

export function formatIdr(amountIdr: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amountIdr);
}
```

Aspek ketiga yang wajib dipahami saat proses build adalah perbedaan **build-time environment variable** versus **runtime config**:

- Di aplikasi SPA Vite, semua variabel lingkungan berawalan **`VITE_`** (`import.meta.env.VITE_API_BASE_URL`) disuntikkan **pada saat kompilasi `vite build`**, artinya teks nilainya ditanam mati (inlined) langsung ke berkas `.js` hasil akhir dan **terbaca publik siapa saja** melalui tab Network atau Source DevTools.
- Variabel rahasia tanpa awalan `VITE_` (seperti kunci privat API atau string koneksi database backend) sengaja disaring Vite agar tidak pernah lolos ke browser. Apabila satu image Docker yang sama ingin di-deploy ke lingkungan staging dan production dengan URL API berbeda tanpa meng-compile ulang bundel, konfigurasi harus dimuat secara runtime lewat endpoint JSON `/config.json` atau disisipkan oleh server host (dibahas mendalam di Fase DevOps).

### Code quality otomatis: Biome vs ESLint/Prettier + pre-commit check

Menjaga konsistensi gaya serta mencegah jebakan bug logika di tim beranggotakan banyak engineer membutuhkan dua alat terpisah atau satu alat terpadu:

- **Formatter (seperti Prettier):** Bertugas semata-mata mengatur estetika kode—lebar baris, spasi indentasi, tanda kutip tunggal atau ganda, serta trailing comma—secara otomatis saat file disimpan.
- **Linter (seperti ESLint 10):** Menganalisis struktur sintaksis (AST) kode untuk menangkap potensi bug seperti variabel tak terpakai, hook React dengan dependensi terlewat, penggunaan `any` liar, atau akses DOM tidak aman. Di ekosistem klasik, menggabungkan ESLint dan Prettier membutuhkan konfigurasi plugin penengah seperti `eslint-config-prettier` agar aturan gaya keduanya tidak saling bertabrakan.
- **[Biome](../../05-lampiran/glosarium.md#biome) 2:** Alternatif modern berbasis Rust yang menggabungkan tugas formatter, linter, sekaligus import organizer dalam satu biner super cepat dan satu file `biome.json` (`files.includes`, `formatter`, `linter.rules.preset`). Perhatikan perbedaan kapan memakai masing-masing: untuk proyek fondasi maupun React/Vite standar, Biome 2 sangat efisien dan cepat dijalankan sebagai skrip pre-commit; sedangkan pada proyek Next.js dan Angular yang mengandalkan plugin aturan spesifik framework sangat dalam (`eslint-config-next` dan `angular-eslint`), ekosistem ESLint 10 + Prettier tetap menjadi pilihan utama.

```typescript
// File: src/env-config.ts
export interface PublicClientConfig {
  readonly appName: string;
  readonly apiBaseUrl: string;
}

const SENSITIVE_ENV_NAME =
  /(SECRET|PRIVATE|PASSWORD|API_KEY|TOKEN|SERVICE_ROLE|DATABASE_URL|SIGNING_KEY)/i;

export function assertPublicEnvSafe(envRecord: Readonly<Record<string, unknown>>): void {
  for (const key of Object.keys(envRecord)) {
    if (key.startsWith('VITE_') && SENSITIVE_ENV_NAME.test(key)) {
      throw new Error(
        `Bahaya keamanan build: variabel rahasia "${key}" diawali VITE_ sehingga akan masuk ke bundle browser.`,
      );
    }
  }
}

export function readPublicConfig(envRecord: Readonly<Record<string, unknown>>): PublicClientConfig {
  assertPublicEnvSafe(envRecord);

  const rawName = envRecord.VITE_APP_NAME;
  const rawUrl = envRecord.VITE_API_BASE_URL;

  const appName =
    typeof rawName === 'string' && rawName.trim().length > 0
      ? rawName.trim()
      : 'Frontend Handbook F12';
  const apiBaseUrl =
    typeof rawUrl === 'string' && rawUrl.trim().length > 0
      ? rawUrl.trim()
      : 'https://api.example.com';

  return { appName, apiBaseUrl };
}
```

## Praktik

Pada direktori `kode/` modul F12 tersedia proyek Vite 8 + TypeScript 7 + Biome 2 lengkap yang memungkinkan Anda memicu HMR di mode dev sekaligus memverifikasi hasil output `vite build` menggunakan automated test.

### Langkah 1 · Amati dynamic `import()` dan pemisahan chunk di `src/main.ts` & `src/heavy-report.ts`

Bandingkan pengimporan statis di bagian atas `kode/src/main.ts` dengan pengimporan malas saat tombol diklik:

```typescript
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
```

Dan perhatikan modul terpisah di `kode/src/heavy-report.ts` yang otomatis dipaketkan Rolldown menjadi chunk asinkron tersendiri:

```typescript
// File: src/heavy-report.ts
import { type CartLineItem, calculateSubtotalIdr, formatIdr } from './math-utils.ts';

export const HEAVY_REPORT_CHUNK_MARKER = 'CHUNK_HEAVY_REPORT_F12';

export function generateQuarterlySummary(items: readonly CartLineItem[]): string {
  const subtotal = calculateSubtotalIdr(items);
  return `[${HEAVY_REPORT_CHUNK_MARKER}] Total ${items.length} baris: ${formatIdr(subtotal)}`;
}
```

### Langkah 2 · Pasang dependensi, jalankan dev server, lalu build ke `dist/`

```powershell
Set-Location .\00-fondasi\F12-tooling-modern-nodejs-pnpm-bundler-vite-dan-linter\kode
pnpm install
pnpm run dev
```

Buka tab DevTools Network di browser, lalu klik tombol **Muat Modul Laporan (Code Splitting)** dan amati munculnya request jaringan baru khusus untuk memuat berkas `heavy-report` pada detik klik tersebut. Setelah menghentikan dev server (`Ctrl+C`), jalankan pemeriksaan linting, typecheck, dan production build:

```powershell
pnpm run typecheck
pnpm run lint
pnpm run build
```

Amati output terminal Vite 8 yang mencetak daftar chunk hasil kompilasi Rolldown di folder `dist/assets/`.

### Langkah 3 · Jalankan automated test dan skrip verifikasi modul F12

```powershell
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: suite `test/tooling.test.ts` memverifikasi langsung melalui API build Vite 8 bahwa `UNUSED_LEGACY_MARKUP_SENTINEL` benar-benar hilang dari seluruh berkas `.js` keluaran sementara `CHUNK_HEAVY_REPORT_F12` berada di berkas chunk terpisah dari skrip entry utama, dan seluruh `solusi/latihan-1..4` lulus hingga tercetak:

```text
SEMUA LULUS (7/7 pemeriksaan Modul F12).
```

## Konvensi & best practice production

- **Commit `pnpm-lock.yaml` ke Git dan selalu pakai `pnpm install --frozen-lockfile` di CI:** Memakai `--frozen-lockfile` memastikan server CI menolak build seketika apabila seorang developer menyunting `package.json` tanpa memperbarui lockfile secara sinkron.
- **Jangan pernah menyimpan folder `node_modules/` atau `dist/` ke Git:** Keduanya bersifat turunan mesin yang dapat direkonstruksi ulang dan wajib tercatat di `.gitignore`. Sebaliknya, `.env.example` yang hanya berisi placeholder non-rahasia wajib di-commit sebagai kontrak dokumentasi tim.
- **Selalu bedakan `dependencies` vs `devDependencies` secara disiplin:** Paket yang hanya dipakai saat kompilasi, bundling, atau pengujian (`vite`, `typescript`, `@biomejs/biome`, `vitest`, `@types/node`) diletakkan di `devDependencies` supaya citra container atau dependensi library tidak menanggung beban tak perlu.
- **Gabungkan empat gerbang kualitas lokal dan CI:** Jalankan `typecheck` (`tsc --noEmit`), `lint` (`biome check .` atau `eslint`), `test`, dan `build` secara berurutan (bisa diotomasi sebelum commit memakai Git hook ringan atau sebagai PR check wajib di GitHub Actions).
- **Waspadai side effect tingkat modul di library atau utilitas bersama:** Mengakses `window.addEventListener(...)` langsung di tingkat teratas (top-level) berkas utilitas dapat menggagalkan tree-shaking meskipun fungsi di dalamnya tidak diimpor komponen mana pun.

> [!IMPORTANT]
> **Di production:** setiap variabel lingkungan yang diawali **`VITE_`** (atau `NEXT_PUBLIC_` di Next.js) di-embed sebagai string polos di dalam berkas JavaScript publik hasil build! Jangan pernah menaruh API secret, signing key JWT, password database, atau token admin ke dalam `VITE_*`, sekalipun file `.env.local` Anda sudah dimasukkan ke `.gitignore`. Tempatkan kunci rahasia mutlak di server backend atau layer BFF yang hanya mengeksekusi kode di sisi server.

## Kesalahan umum (anti-pattern)

### 1. Menaruh rahasia di variabel `VITE_*` & menyalahkan bundler saat kunci bocor

Banyak pengembang pemula menambahkan awalan `VITE_` begitu saja karena Vite mengembalikan `undefined` saat membaca `import.meta.env.PAYMENT_SECRET_KEY`:

```typescript
// File: src/env-config.ts (salah)
// Pseudo-code, tidak untuk dijalankan
const paymentGatewayHeader = {
  // Begitu diberi awalan VITE_, nilai asli tertanam di dist/assets/index-*.js untuk dilihat siapa saja!
  Authorization: `Bearer ${import.meta.env.VITE_PAYMENT_GATEWAY_SECRET_KEY}`,
};
```

Akibatnya: setiap pengguna internet cukup membuka tab Sources atau mengambil berkas JS hasil deploy untuk membaca kunci privat merchant dan mengeksploitasi API pembayaran atas nama akun Anda.

Perbaikannya: validasi secara programatik di layer konfigurasi klien agar variabel berpola rahasia dengan awalan `VITE_` selalu melempar error sebelum masuk ke kode aplikasi:

```typescript
// File: src/env-config.ts (benar)
const SENSITIVE_ENV_NAME =
  /(SECRET|PRIVATE|PASSWORD|API_KEY|TOKEN|SERVICE_ROLE|DATABASE_URL|SIGNING_KEY)/i;

export function assertPublicEnvSafe(envRecord: Readonly<Record<string, unknown>>): void {
  for (const key of Object.keys(envRecord)) {
    if (key.startsWith('VITE_') && SENSITIVE_ENV_NAME.test(key)) {
      throw new Error(
        `Bahaya keamanan build: variabel rahasia "${key}" diawali VITE_ sehingga akan masuk ke bundle browser.`,
      );
    }
  }
}
```

> [!WARNING]
> **Jebakan:** menyetel `process.env` atau mengubah file `.env` di container server statis (seperti Nginx) sesudah proses `vite build` selesai tidak akan pernah mengubah nilai `import.meta.env.VITE_*`! Nilai tersebut sudah dibekukan statis saat build; untuk mengganti URL API per lingkungan deploy dari satu artifact build yang sama, baca konfigurasi dari file JSON runtime atau endpoint server saat startup.

### 2. Mengandalkan sintaks v1 pada `biome.json` (`ignore`) atau mengimpor barrel file besar dengan side effect

Menggunakan konfigurasi kedaluwarsa atau membungkus seluruh komponen berat dalam satu barrel file `index.ts` merusak alur lint maupun code splitting:

```text
# Pseudo-code, tidak untuk dijalankan (skema Biome v1 kedaluwarsa)
{
  "files": {
    "ignore": ["dist", "node_modules"]
  }
}
```

Akibatnya: CLI Biome 2 menolak opsi usang atau ikut memindai ribuan baris berkas di `dist/` sehingga pemeriksaan lambat dan penuh error palsu, sementara barrel file tanpa dynamic import memaksa Vite memuat halaman berat meski user hanya membuka beranda.

Perbaikannya: pakai `files.includes` dengan prefiks negasi force-ignore (`!!**/dist` dan `!!**/node_modules` agar scanner tidak mengindeks folder turunan) serta `linter.rules.preset` pada `kode/biome.json`:

```json
{
  "$schema": "https://biomejs.dev/schemas/2.6.10/schema.json",
  "files": {
    "includes": ["**", "!!**/dist", "!!**/node_modules", "!!**/.vite"]
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 100
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single"
    }
  },
  "linter": {
    "enabled": true,
    "rules": {
      "preset": "recommended"
    }
  }
}
```

Pastikan pula modul berat dimuat memakai dynamic `import()` pada titik batas fitur, bukan digabung di satu barrel file.

## Di dunia nyata

- **Platform consumer e-commerce (NusaMarket):** Tim memisahkan kode modul penulisan ulasan foto serta halaman invoice PDF ke chunk lazy via dynamic `import()`, memangkas ukuran JavaScript awal halaman katalog produk dari ratusan kilobyte hingga muat di bawah anggaran performa mobile.
- **Portal perbankan internal (FinCore):** Penggunaan pnpm dengan `--frozen-lockfile` serta pemblokiran phantom dependency mencegah tim modul kliring tanpa sengaja mengimpor paket utilitas tanggal usang yang kebetulan dipakai oleh komponen tabel internal.
- **Konsol operasional SaaS (AntreRapi):** Memasang pemeriksaan otomatis `tsc --noEmit` bersama `biome check .` pada hook pra-PR berhasil memangkas konflik gaya kode dan mencegah variabel pengujian rahasia berawalan `VITE_` lolos ke branch `main`.

## Latihan

Setiap latihan di bawah dilengkapi implementasi referensi dan automated test pada `solusi/latihan-1` hingga `solusi/latihan-4`. Selesaikan secara mandiri terlebih dahulu sebelum memeriksa kunci jawaban.

1. **[Dasar] Auditor `package.json` & Detektor Phantom Dependency (`solusi/latihan-1`)**: tulis fungsi `extractPackageName` dan `auditPackageManifest` untuk menemukan skrip atau impor paket eksternal yang tidak tercatat di `package.json`, sekaligus memeringatkan jika tool build seperti `vite` atau `typescript` keliru ditaruh di `dependencies` produksi.
   - *Kriteria selesai:* test `solusi/latihan-1` mengabaikan specifier lokal (`./...`) dan modul bawaan Node (`node:...`), namun menangkap phantom dependency seperti `lodash/debounce` atau `@scope/ui/button`.
2. **[Menengah] Parser & Auditor Variabel Lingkungan `VITE_*` (`solusi/latihan-2`)**: implementasikan `detectLeakedViteSecrets` dan `parseClientEnv` yang menolak variabel `VITE_*SECRET*` / `VITE_*PASSWORD*` namun tetap meloloskan rahasia sisi server yang tidak diawali `VITE_`.
   - *Kriteria selesai:* seluruh skenario validasi URL origin dan pemblokiran secret bocor lulus di `solusi/latihan-2`.
3. **[Menengah] Verifikasi Nyata Code Splitting & Tree-Shaking di Vite 8 (`solusi/latihan-3`)**: susun proyek Vite 8 minimal dengan dynamic `import('./feature-chunk.ts')` dan ekspor kode mati di `src/dead-module.ts`, lalu uji hasil `vite.build()` untuk membuktikan terciptanya minimal dua berkas chunk `.js` terpisah dan hilangnya kode mati dari output bundel.
   - *Kriteria selesai:* `tsc --noEmit`, `vite build`, dan `node --test` di `solusi/latihan-3` lulus seluruhnya tanpa menyisakan artefak `DEAD_CODE_MARKER`.
4. **[Tantangan] Konfigurasi & Auditor Skema Biome 2 (`solusi/latihan-4`)**: siapkan proyek berkonfigurasi `biome.json` v2 beserta fungsi `auditBiomeConfig` yang memverifikasi keabsahan `$schema`, pola negasi folder di `files.includes`, aktivasi formatter `space`, serta aturan `linter.rules.preset`.
   - *Kriteria selesai:* proyek `solusi/latihan-4` sekaligus lulus `biome check .`, `tsc --noEmit`, dan suite `node --test`.

## Ringkasan

- Gunakan **Node.js 26 LTS** sebagai runtime tool lokal/CI serta **pnpm 10** dengan `pnpm-lock.yaml` (`--frozen-lockfile`) untuk menjamin build deterministik dan bebas phantom dependency.
- Vite memisahkan dev server berbasis native ES Modules + HMR yang instan dari bundler production terpadu **Vite 8** berbasis **Rolldown** dan **Oxc** (`build.rolldownOptions`).
- Manfaatkan **tree-shaking** (ESM statis tanpa side effect) dan **code splitting** (`import()` dinamis) untuk menjaga ukuran unduhan awal browser tetap ramping.
- Jangan pernah menaruh kredensial rahasia ke variabel berawalan `VITE_*` karena seluruh nilainya ditanam langsung ke bundel JavaScript publik saat build time.
- Otomatiskan penjagaan kualitas dengan menggabungkan typecheck (`tsc --noEmit`), linter + formatter (**Biome 2** atau **ESLint 10 + Prettier**), build check, dan automated test pada setiap PR.

## Referensi resmi

- [Vite Official Guide · Getting Started, Building for Production & Env Variables](https://vite.dev/guide/)
- [Vite 8 Announcement · Rolldown & Oxc Unified Toolchain](https://vite.dev/blog/announcing-vite8)
- [pnpm Official Documentation · Motivation, Symlinked `node_modules` & CLI](https://pnpm.io/motivation)
- [Biome Official Documentation · Getting Started & Configuration Reference](https://biomejs.dev/guides/getting-started/)
- [Node.js Official Documentation · Command-line & Package Management](https://nodejs.org/api/esm.html)

---

← [F11 · TypeScript 2: generics, utility/mapped types & discriminated union](../F11-typescript-2-generics-utility-mapped-types-dan-discriminated-union/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F13 · Dasar testing web: Vitest & DOM testing](../F13-dasar-testing-web-vitest-dan-dom-testing/README.md) →
