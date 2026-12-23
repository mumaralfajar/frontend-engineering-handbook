# Modul 20 · Monorepo, Shared Design System & Tooling

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami FSD boundaries, Tailwind CSS 4.3, dan Clean Architecture pada Modul 10, 18, dan 19.

Modul ini memandu Anda merancang arsitektur [monorepo](../../../05-lampiran/glosarium.md#monorepo) berbasis pnpm workspaces dan Turborepo untuk berbagi kontrak validasi Zod 4 serta komponen design system lintas aplikasi Next.js 16 (App Router) secara deterministik. Kita akan membedah mekanisme `transpilePackages`, grafik dependensi tugas build, isolasi batas Server/Client Component, hingga migrasi dari distribusi tarball legacy menuju protokol `workspace:*`.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** struktur [monorepo](../../../05-lampiran/glosarium.md#monorepo) menggunakan pnpm workspaces dan Turborepo untuk mengelola aplikasi Next.js 16 (`apps/*`) serta paket internal (`packages/*`) dengan satu `pnpm-lock.yaml` sebagai sumber kebenaran tunggal.
2. **Membedakan** strategi paket internal Just-in-Time (JIT), Compiled, dan Published beserta implikasinya terhadap `transpilePackages`, kompilasi Turbopack, batas `exports`, dan waktu build di CI.
3. **Mengonfigurasi** `transpilePackages` pada `next.config.ts`, direktif `@source` Tailwind CSS v4 lintas paket, serta `tsconfig.json` ketat di bawah TypeScript 7.0 sesuai kebutuhan runtime masing-masing paket.
4. **Menganalisis** urutan eksekusi dan perilaku caching grafik dependensi tugas (`dependsOn: ["^build"]`) di `turbo.json`, termasuk membedakan Local Cache dengan Remote Caching di pipeline CI/CD.
5. **Memigrasi** mekanisme distribusi paket legacy (`npm pack` tarball `file:*.tgz` dan `npm link`) menjadi protokol `workspace:*` serta mengaudit kelengkapan konfigurasi lintas paket secara otomatis dengan Vitest 5.

## Konsep

### Masalah yang diselesaikan

Pada tahap awal pertumbuhan produk seperti NusaMarket (`storefront.nusamarket.test`), satu aplikasi Next.js yang berisi katalog SEO-critical, artikel review, keranjang belanja, dan checkout QRIS sandbox masih mudah dirawat. Masalah muncul saat bisnis bercabang: tim merchant membutuhkan portal stok (`merchant.nusamarket.test`), tim editorial membutuhkan CMS review (`editorial.nusamarket.test`), sementara storefront publik mengejar performa Core Web Vitals ketat.

Jika setiap aplikasi dipisah ke repository berbeda (polyrepo) tanpa infrastruktur monorepo, gesekan operasional meningkat cepat. Contoh paling nyata adalah `PublicProductSchema` dari [Zod](../../../05-lampiran/glosarium.md#zod) dan aturan bisnis `BR-02` tentang harga integer Rupiah. Menyalin skema dan helper format harga ke tiga repository memaksa setiap perubahan—seperti penolakan desimal atau field diskon—dikirim lewat tiga pull request terpisah. Selama masa transisi, storefront bisa menolak angka desimal sementara portal merchant masih menyimpan float.

Pola serupa merusak konsistensi UI dan [design tokens](../../../05-lampiran/glosarium.md#design-tokens). Menyalin `PriceTag` atau badge promo memicu penyimpangan visual dalam beberapa sprint; sebaliknya, merilis paket ke registry npm privat untuk tiap perubahan spasi membuat siklus umpan balik pengembang melambat.

Monorepo menyatukan seluruh aplikasi dan paket bersama ke satu repository Git, satu grafik dependensi, dan satu siklus pull request atomik. Saat aturan `BR-02` berubah di `packages/contracts`, TypeScript 7 dan Vitest 5 langsung memverifikasi dampaknya di `packages/ui` sekaligus `apps/storefront` sebelum di-merge—menghilangkan risiko ketidakcocokan versi kontrak (version skew). Namun, menyatukan kode tanpa disiplin tooling hanya menghasilkan monolith repo lama yang lambat dan saling mengunci; di sinilah pnpm workspaces, Turborepo, dan arsitektur paket Next.js 16 menjadi fondasi utama.

### Arsitektur workspace pnpm dan isolasi dependensi

Pemilihan package manager adalah keputusan arsitektural yang menentukan reproduktibilitas build dan keamanan batas modul. npm klasik dan Yarn awal memakai hoisting datar (flat `node_modules`) yang membuka celah phantom dependency: sebuah paket dapat meng-import library yang tidak tertulis di `package.json` miliknya hanya karena ikut terpasang oleh paket tetangga. Kode tampak normal di lokal tetapi gagal saat di-deploy dalam container terpisah.

pnpm menutup celah ini lewat content-addressable store global dan `node_modules` berbasis symlink ketat di tiap workspace. Versi paket disimpan satu kali secara fisik lalu di-hardlink ke store virtual `.pnpm`, sehingga `apps/storefront` hanya dapat mengakses dependensi eksplisitnya sendiri. Disiplin ini selaras dengan batas [Feature-Sliced Design (FSD)](../../../05-lampiran/glosarium.md#fsd) pada Modul 18.

Untuk paket internal, protokol `workspace:*` menautkan `node_modules/@nusamarket/ui` langsung ke direktori `packages/ui` tanpa salinan tarball. Saat kelak dipublikasikan via `pnpm publish`, pnpm otomatis mengganti `workspace:*` menjadi versi SemVer konkret (misalnya `1.0.0`). Satu `pnpm-lock.yaml` di akar mengunci versi `react`, `zod`, dan `typescript` di seluruh mesin developer maupun runner CI.

Struktur folder standar monorepo Next.js memisahkan unit yang bisa di-deploy dari unit yang dikonsumsi ulang:

```text
kode/
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── package.json
├── turbo.json
├── apps/
│   └── storefront/        # @nusamarket/storefront (Next.js 16, deployable)
└── packages/
    ├── contracts/         # @nusamarket/contracts (Zod 4 + formatIdr)
    └── ui/                # @nusamarket/ui (komponen Server-compatible)
```

Prinsip penting dari tata letak ini adalah arah dependensi yang selalu mengalir satu arah ke bawah: `apps/*` boleh bergantung pada `packages/*`, dan paket UI seperti `packages/ui` boleh bergantung pada paket fondasi murni seperti `packages/contracts`. Sebaliknya, `packages/contracts` tidak boleh bergantung pada `packages/ui`, dan tidak satu pun paket di `packages/*` boleh meng-import kode dari `apps/*`. Bila arah dependensi ini dilanggar, akan muncul [circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) yang melumpuhkan kompilator, merusak urutan build, dan membuat caching menjadi tidak mungkin.

```mermaid
flowchart BT
    Contracts["packages/contracts (@nusamarket/contracts: Zod 4 + formatIdr)"] --> UI["packages/ui (@nusamarket/ui: PriceTag)"]
    Contracts --> Storefront["apps/storefront (Next.js 16 + transpilePackages)"]
    UI --> Storefront
```

### Grafik tugas Turborepo (DAG), topological ordering, dan caching

Ketika monorepo berkembang dari tiga paket menjadi belasan aplikasi dan puluhan paket internal, menjalankan perintah `pnpm -r run build` secara berurutan atau paralel naif mulai menunjukkan keterbatasannya. Turborepo memandang monorepo sebagai Directed Acyclic Graph (DAG)—sebuah grafik berarah tanpa siklus—di mana setiap node adalah pasangan paket dan nama tugas (misalnya `@nusamarket/contracts#build` atau `@nusamarket/storefront#build`).

Notasi paling krusial di dalam `turbo.json` adalah tanda caret (`^`) pada properti `dependsOn`. Mari kita bedakan dua bentuk yang sering tertukar:

- `"dependsOn": ["^build"]` berarti tugas `build` pada sebuah paket harus menunggu tugas `build` pada seluruh dependensi internalnya selesai terlebih dahulu. Untuk `@nusamarket/storefront`, Turborepo otomatis menjadwalkan `@nusamarket/contracts#build` lebih dulu, lalu `@nusamarket/ui#build`, barulah `@nusamarket/storefront#build`.
- `"dependsOn": ["build"]` (tanpa caret) berarti tugas pada sebuah paket menunggu tugas `build` pada paket itu sendiri selesai terlebih dahulu—misalnya `test` internal paket membutuhkan artefak `build` miliknya sendiri sebelum berjalan.

```mermaid
flowchart LR
    CBuild["contracts#build"] --> UBuild["ui#build"]
    CBuild --> SBuild["storefront#build"]
    UBuild --> SBuild
    CBuild --> CTest["contracts#test"]
    UBuild --> UTest["ui#test"]
    UBuild --> STest["storefront#test"]
```

Alasan utama Turborepo jauh lebih cepat daripada script rekursif biasa adalah mekanisme content-aware caching. Sebelum menjalankan sebuah tugas, Turborepo menghitung hash deterministik dari beberapa input: isi berkas sumber paket tersebut, hash dari seluruh tugas dependensi di hulunya, konfigurasi `turbo.json`, versi lockfile, serta environment variable yang relevan. Jika nilai hash tersebut sudah pernah dieksekusi sebelumnya, Turborepo tidak menjalankan ulang kompilator atau test runner—ia langsung memulihkan output artefak (seperti folder `.next/**` atau `dist/**`) dan memutar ulang log terminal dalam hitungan milidetik (`FULL TURBO`).

Perhatikan detail penting pada konfigurasi `outputs` untuk Next.js di `turbo.json`:

```json
{
  "outputs": [".next/**", "!.next/cache/**", "dist/**"]
}
```

Eksklusi `!.next/cache/**` sangat vital secara operasional. Folder `.next/cache` menyimpan cache inkremental internal Turbopack/Next.js serta optimasi gambar yang mudah membengkak ratusan megabyte dan berubah karena timestamp lokal. Memasukkannya ke arsip cache Turborepo hanya memperlambat unggah/unduh Remote Cache di CI tanpa manfaat bagi artefak produksi.

Di lokal, cache disimpan di `.turbo/` (Local Cache). Di CI/CD yang memakai ephemeral container, Remote Caching memungkinkan hasil hash dari runner sebelumnya dipakai ulang oleh runner PR berikutnya. Jika tim hanya mengedit teks di `apps/storefront`, maka `contracts#build` dan `ui#build` langsung mengalami cache hit.

### Pola paket internal: Just-in-Time (JIT), Compiled, dan Published

Sebelum menentukan apakah `packages/ui` harus menulis hasil kompilasi ke `dist/` atau langsung mengekspor `./src/index.tsx`, Anda perlu membandingkan tiga arsitektur paket internal di ekosistem TypeScript dan Next.js 16. Setiap pola membawa trade-off antara kenyamanan developer (DX), kecepatan CI, dan kompatibilitas konsumen.

| Aspek | Just-in-Time (JIT) | Compiled Packages | Published Packages |
|---|---|---|---|
| Entrypoint `exports` | `./src/index.ts` atau `./src/index.tsx` | `./dist/index.js` & `./dist/index.d.ts` | `./dist/*` + SemVer di registry |
| Pre-build | Tidak wajib emit (`tsc --noEmit`) | Wajib emit (`tsc`/`tsup`/`unbuild`) | Wajib emit + pipeline changeset |
| Next.js 16 | Wajib `transpilePackages` | Umumnya tidak wajib | Seperti dependency npm biasa |
| DX lokal | Instan tanpa watcher | Perlu build/watch | Lambat di luar workspace |
| Cocok untuk | Monorepo internal Next.js/Turbopack | Library lintas bundler (Node/Vite/Next.js) | Repo eksternal / publik |

Modul 20 memakai pola **Just-in-Time (JIT)**: `"exports"` di `packages/contracts` menunjuk `./src/index.ts` dan di `packages/ui` menunjuk `./src/index.tsx`. Script `build` keduanya cukup menjalankan `tsc --noEmit` untuk validasi tipe tanpa menghasilkan `dist/`. Next.js 16 (Turbopack) mengompilasi sumber mentah tersebut langsung berkat `transpilePackages: ['@nusamarket/contracts', '@nusamarket/ui']` di `next.config.ts`.

Pindah ke **Compiled Packages** ketika paket mulai dikonsumsi runtime tanpa transpiler JSX/TS (misalnya worker Node.js produksi), atau saat puluhan aplikasi konsumen membuat kompilasi ulang sumber mentah memperlambat `next build`. Pola **Published Packages** baru relevan bila ada konsumen di luar monorepo yang membutuhkan rilis SemVer terpisah.

### Shared design system di era React Server Components

Di React 19.3 dan Next.js 16 App Router, design system bersama wajib menghormati batas [Server Component](../../../05-lampiran/glosarium.md#server-component) dan [Client Component](../../../05-lampiran/glosarium.md#client-component) dalam arsitektur [RSC](../../../05-lampiran/glosarium.md#rsc). Komponen presentasional `@nusamarket/ui` seperti `PriceTag` atau layout editorial tidak memakai hook klien ataupun `"use client"`, sehingga tetap Server-compatible dan tidak menambah JavaScript browser.

Hindari menaruh `"use client"` di [barrel file](../../../05-lampiran/glosarium.md#barrel-file) `packages/ui/src/index.tsx` karena satu direktif tersebut memaksa semua komponen statis ikut menjadi Client boundary dan menggerus [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget). Terapkan tiga aturan: letakkan `"use client"` hanya di berkas komponen daun interaktif, pakai subpath `exports` granular (misalnya `"./price-tag"`), dan tambahkan `"sideEffects": false` agar [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) tetap optimal.

Di sisi styling, [Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) v4 mengabaikan path di luar root aplikasi secara default. Daftarkan `@source` di `globals.css` aplikasi konsumen agar utilitas di `packages/ui/src` terdeteksi saat build:

```css
/* Contoh CSS aplikasi Next.js dengan Tailwind CSS v4 di monorepo */
@import "tailwindcss";
@source "../../packages/ui/src";
```

Satukan pula [design tokens](../../../05-lampiran/glosarium.md#design-tokens) semantik (misalnya warna brand atau tipografi `tabular-nums`) di satu berkas CSS token bersama agar perubahan identitas visual merambat seragam ke seluruh aplikasi.

### Strategi konfigurasi TypeScript, testing, dan tata kelola kontrak

Di bawah TypeScript 7.0 dengan mode ketat (`"strict": true`), tidak semua paket di monorepo memiliki lingkungan eksekusi yang sama. Kesalahan umum tim pemula adalah menyalin satu `tsconfig.json` berbasis DOM ke semua paket. Jika `packages/contracts` diberi `"lib": ["DOM", "ES2023"]`, seorang engineer bisa tanpa sengaja memanggil `window` atau `document` di dalam validator skema atau helper `formatIdr`—fungsi yang seharusnya murni dan aman dijalankan di Server Component, Route Handler, worker Node.js, maupun browser.

Dalam struktur Modul 20, setiap paket memiliki profil `tsconfig.json` sesuai batas runtime-nya:

- `packages/contracts/tsconfig.json`: hanya menyertakan `"lib": ["ES2023"]` tanpa `DOM` dan tanpa `jsx`. Kontrak bisnis, skema Zod 4, dan formatter uang dijamin 100% agnostik platform.
- `packages/ui/tsconfig.json`: menyertakan `"lib": ["DOM", "DOM.Iterable", "ES2023"]` serta `"jsx": "react-jsx"`, karena komponen UI menghasilkan elemen React dan berpotensi menyentuh tipe event DOM.
- `apps/storefront/tsconfig.json`: menambahkan plugin `{"name": "next"}`, `"isolatedModules": true`, `"incremental": true`, `"resolveJsonModule": true`, dan mencakup `.next/types/**/*.ts` serta `.next/dev/types/**/*.ts` agar typed routes dan validasi props Server Component Next.js 16 berjalan mulus.

Ketiga paket juga memakai `"module": "ESNext"` dan `"moduleResolution": "Bundler"`, yang sesuai dengan resolusi modern Turbopack, Next.js 16, dan Vitest 5. Untuk proyek yang kelak menggunakan paket Compiled atau skema `tsconfig.base.json` bersama, Anda dapat mengekstrak opsi umum (`strict`, `skipLibCheck`, `target`, `moduleResolution`) ke paket konfigurasi internal `@nusamarket/typescript-config` agar pembaruan aturan compiler di seluruh monorepo hanya perlu diubah di satu tempat.

Pada lapisan pengujian, Vitest 5 dijalankan di level masing-masing paket sesuai lingkungannya: `@nusamarket/contracts` dan `@nusamarket/ui` saat ini berjalan cepat di lingkungan default Node tanpa beban `jsdom`, sedangkan `apps/storefront` mengonfigurasi `environment: 'jsdom'` beserta `@vitejs/plugin-react` di `vitest.config.ts` untuk me-render `HomePage` dengan `@testing-library/react`. Pemisahan ini menjaga durasi eksekusi unit test kontrak dan utilitas tetap di bawah satu detik.

Khusus untuk pemformatan uang Rupiah (`BR-02`), kode di `packages/contracts/src/index.ts` memvalidasi `Number.isInteger(amount)` sebelum memformat angka. Di produksi, Anda disarankan memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` (atau membuat instance formatter tunggal di luar fungsi agar tidak diinisialisasi berulang pada loop tabel produk besar) untuk konsistensi simbol, locale server Node.js/browser, dan spasi non-breaking standar internasional.

### Legacy Bridge Note

Banyak tim enterprise di Indonesia tidak memulai proyek baru dari monorepo yang rapi. Di repositori lama, aplikasi storefront berbasis **Pages Router (`pages/`)** dan folder `components/` campur aduk (tanpa pemisahan Server/Client) sering hidup di satu repository terpisah dari portal admin atau CMS editorial. Ketika tim mencoba berbagi kode antar repository tanpa tooling monorepo, muncul dua pola distribusi sementara yang sangat rapuh:

1. **Tarball lokal manual (`npm pack` -> `file:../nusamarket-ui.tgz`)**: Seorang developer mengemas paket UI menjadi berkas `.tgz`, menyalin atau mengarahkannya lewat path relatif, lalu me-commit lockfile yang bergantung pada lokasi direktori mesin tertentu. Ketika tim lain meng-clone repo di path berbeda atau mengubah kode UI di branch baru, tarball tersebut langsung basi (stale) dan lockfile penuh checksum yang bertentangan di CI.
2. **Symlink global (`npm link`)**: Developer mendaftarkan paket secara global di mesin lokal agar perubahan langsung terlihat. Sayangnya, symlink global sangat mudah putus saat berpindah versi Node.js, menghapus `node_modules`, atau berpindah branch Git. Selain itu, `npm link` kerap menyebabkan isu **duplicate React instance**—aplikasi dan paket UI memuat dua salinan `react` berbeda sehingga memicu error `Invalid hook call` saat runtime.

Migrasi dari pola legacy tersebut menuju monorepo pnpm + Turborepo sebaiknya dilakukan secara bertahap menggunakan prinsip Strangler Fig (yang diperdalam pada Modul 21):

- Tahap pertama: audit seluruh `package.json` aplikasi lama untuk mendeteksi dependensi `file:` atau `link:` (seperti yang Anda implementasikan pada Latihan 4) serta kumpulkan duplikasi skema kontrak dan komponen dasar.
- Tahap kedua: bentuk workspace akar dengan `pnpm-workspace.yaml` dan satu `pnpm-lock.yaml`, lalu pindahkan modul paling stabil—biasanya `@nusamarket/contracts` (tanpa ketergantungan DOM/React)—sebagai paket pertama dengan protokol `workspace:*`.
- Tahap ketiga: pindahkan komponen UI presentasional Server-compatible ke `@nusamarket/ui`. Untuk aplikasi legacy Pages Router yang belum selesai dimigrasi ke App Router, komponen bersama dapat tetap dikonsumsi lewat `transpilePackages` yang sama atau di-build menjadi paket Compiled selama masa transisi.
- Tahap keempat: tambahkan `turbo.json` dan pipeline CI yang mengaktifkan cache serta menolak kembalinya protokol `file:`/`link:` lewat skrip audit otomatis.

Dengan jalur jembatan ini, tim tidak perlu menghentikan rilis fitur berminggu-minggu demi migrasi "big bang", sembari menutup utang teknis monolith repo lama selangkah demi selangkah.

## Praktik

Seluruh berkas pada bagian ini diambil langsung dari direktori [`kode/`](kode/README.md). Kita akan menelusuri empat lapisan utama secara berurutan: akar workspace, paket kontrak domain, paket UI bersama, dan aplikasi konsumen Next.js 16.

### Langkah 1 · Menyiapkan akar workspace dan orkestrasi Turborepo

Akar monorepo mendefinisikan batas paket yang dikelola oleh pnpm serta kontrak eksekusi tugas bagi Turborepo. Pertama, berkas `pnpm-workspace.yaml` memberi tahu pnpm agar memperlakukan setiap subfolder langsung di bawah `apps/` dan `packages/` sebagai paket workspace yang saling terhubung.

```yaml
# File: pnpm-workspace.yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

Selanjutnya, berkas `turbo.json` mendefinisikan grafik dependensi tugas (DAG) beserta artefak cache yang dikelola oleh Turborepo. Perhatikan aturan `dependsOn: ["^build"]` pada `build` dan `test`, serta eksklusi `!.next/cache/**` pada `outputs`.

```json
// File: turbo.json
{
  "$schema": "https://turborepo.org/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "!.next/cache/**", "dist/**"]
    },
    "typecheck": {
      "dependsOn": ["^typecheck"]
    },
    "test": {
      "dependsOn": ["^build"]
    }
  }
}
```

Berkas `package.json` di akar monorepo menandai proyek sebagai `private: true` agar tidak sengaja terpublikasi ke npm registry dan menyertakan `turbo` sebagai `devDependencies`. Perhatikan bahwa script akar saat ini memakai `pnpm -r run ...` sebagai orkestrasi baseline tanpa ketergantungan wajib pada daemon cache saat evaluasi offline; Anda juga dapat menjalankan Turborepo secara langsung dengan `pnpm exec turbo run build` ketika ingin memanfaatkan hashing dan caching DAG.

```json
// File: package.json
{
  "name": "nusamarket-m20-monorepo",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "pnpm -r run build",
    "typecheck": "pnpm -r run typecheck",
    "test": "pnpm -r run test"
  },
  "devDependencies": {
    "turbo": "2.11.15"
  }
}
```

### Langkah 2 · Membangun paket kontrak domain @nusamarket/contracts

Paket `@nusamarket/contracts` berada di dasar grafik dependensi. Paket ini tidak memiliki ketergantungan terhadap React, Next.js, ataupun DOM, sehingga dapat dipakai ulang secara aman di Server Component, Route Handler, worker, maupun test suite. Pola JIT diterapkan lewat `"exports": { ".": "./src/index.ts" }`.

```json
// File: packages/contracts/package.json
{
  "name": "@nusamarket/contracts",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "build": "tsc --noEmit",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "zod": "4.6.7"
  },
  "devDependencies": {
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

Konfigurasi TypeScript untuk paket ini sengaja membatasi `lib` hanya pada `ES2023` agar tidak ada kode DOM yang menyusup ke lapisan kontrak bisnis.

```json
// File: packages/contracts/tsconfig.json
{
  "compilerOptions": {
    "target": "ES2023",
    "lib": ["ES2023"],
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "module": "ESNext",
    "moduleResolution": "Bundler"
  },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

Implementasi `src/index.ts` memusatkan validasi `PublicProductSchema` menggunakan Zod 4 serta aturan `BR-02` pada `formatIdr` yang menolak angka non-integer dengan `RangeError`. (Untuk produksi berskala besar dengan banyak pemanggilan dalam satu render tabel, Anda dapat menggunakan instance tunggal `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar lebih konsisten di berbagai versi ICU runtime.)

```ts
// File: packages/contracts/src/index.ts
import { z } from 'zod';

export const PublicProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  priceIdr: z.number().int().positive(),
});

export type PublicProduct = z.infer<typeof PublicProductSchema>;

export function formatIdr(amount: number): string {
  if (!Number.isInteger(amount)) {
    throw new RangeError('Nominal IDR wajib integer (BR-02).');
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}
```

Unit test dengan Vitest 5 memastikan parsing skema produk dan pemformatan Rupiah berjalan sesuai kontrak.

```ts
// File: packages/contracts/test/contracts.test.ts
import { describe, expect, it } from 'vitest';
import { formatIdr, PublicProductSchema } from '../src/index';

describe('@nusamarket/contracts', () => {
  it('memvalidasi skema produk dan memformat integer IDR', () => {
    const parsed = PublicProductSchema.parse({
      id: 'NM-101',
      name: 'Kopi Gayo',
      priceIdr: 85000,
    });
    expect(parsed.priceIdr).toBe(85000);
    expect(formatIdr(85000)).toContain('85.000');
  });
});
```

### Langkah 3 · Merancang shared UI Server-compatible @nusamarket/ui

Paket `@nusamarket/ui` berada satu tingkat di atas `@nusamarket/contracts` dan menggunakan protokol `"workspace:*"` agar selalu terhubung ke kode kontrak terbaru di repository ini. Perhatikan bahwa `exports` langsung menunjuk ke `./src/index.tsx` sehingga tidak ada langkah build tarball tambahan.

```json
// File: packages/ui/package.json
{
  "name": "@nusamarket/ui",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.tsx"
  },
  "scripts": {
    "build": "tsc --noEmit",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@nusamarket/contracts": "workspace:*",
    "react": "19.3.1"
  },
  "devDependencies": {
    "@types/react": "19.3.4",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

Konfigurasi TypeScript di paket UI menambahkan `DOM`, `DOM.Iterable`, serta `"jsx": "react-jsx"` tanpa memerlukan `next` plugin, menjaga paket UI tetap dapat dipakai di luar Next.js bila dibutuhkan.

```json
// File: packages/ui/tsconfig.json
{
  "compilerOptions": {
    "target": "ES2023",
    "lib": ["DOM", "DOM.Iterable", "ES2023"],
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx"
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "test/**/*.ts", "test/**/*.tsx"]
}
```

Komponen `PriceTag` sengaja ditulis tanpa direktif `"use client"`. Dengan demikian ia menjadi Server-compatible dan aman di-render langsung di Server Component Next.js 16 tanpa menambah ukuran bundle JavaScript browser.

```tsx
// File: packages/ui/src/index.tsx
import { formatIdr, type PublicProduct } from '@nusamarket/contracts';

export function PriceTag({ product }: { product: PublicProduct }) {
  return (
    <div data-testid="shared-price-tag">
      <strong>{product.name}</strong> — <span>{formatIdr(product.priceIdr)}</span>
    </div>
  );
}
```

Test cepat memastikan simbol `PriceTag` diekspor dengan benar sebagai fungsi komponen.

```ts
// File: packages/ui/test/ui.test.ts
import { describe, expect, it } from 'vitest';
import { PriceTag } from '../src/index';

describe('@nusamarket/ui', () => {
  it('mengekspor komponen PriceTag Server-compatible', () => {
    expect(typeof PriceTag).toBe('function');
  });
});
```

### Langkah 4 · Mengintegrasikan aplikasi konsumen apps/storefront (Next.js 16)

Di lapisan aplikasi, `@nusamarket/storefront` mendeklarasikan kedua paket internal menggunakan `"workspace:*"` dan memanfaatkan Next.js 16.5.1 (Turbopack) bersama React 19.3.1.

```json
// File: apps/storefront/package.json
{
  "name": "@nusamarket/storefront",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@nusamarket/contracts": "workspace:*",
    "@nusamarket/ui": "workspace:*",
    "next": "16.5.1",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@types/node": "22.15.3",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.3.0",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

Kunci integrasi paket JIT pada Next.js terletak pada properti `transpilePackages` di `next.config.ts`. Daftar tersebut memerintahkan bundler Next.js mengompilasi berkas `.ts` dan `.tsx` mentah dari `@nusamarket/contracts` dan `@nusamarket/ui` secara langsung.

```ts
// File: apps/storefront/next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@nusamarket/contracts', '@nusamarket/ui'],
};

export default nextConfig;
```

Konfigurasi TypeScript aplikasi storefront mengaktifkan plugin `next`, `isolatedModules`, `incremental`, serta mencakup tipe route yang dihasilkan otomatis di `.next/types/**/*.ts`.

```json
// File: apps/storefront/tsconfig.json
{
  "compilerOptions": {
    "target": "ES2023",
    "lib": [
      "DOM",
      "DOM.Iterable",
      "ES2023"
    ],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ]
  },
  "include": [
    "next-env.d.ts",
    "src/**/*.ts",
    "src/**/*.tsx",
    "test/**/*.ts",
    "test/**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts"
  ],
  "exclude": [
    "node_modules"
  ]
}
```

Untuk keperluan pengujian komponen React di `apps/storefront`, berkas `vitest.config.ts` mengaktifkan `@vitejs/plugin-react` dan lingkungan `jsdom`.

```ts
// File: apps/storefront/vitest.config.ts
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

Root layout menetapkan bahasa dokumen Indonesia (`lang="id"`) dan metadata halaman.

```tsx
// File: apps/storefront/src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 20 Next.js — Monorepo Storefront',
  description: 'Next.js 16 transpilePackages dengan @nusamarket/ui dan @nusamarket/contracts',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

Halaman utama `src/app/page.tsx` berjalan sebagai Server Component murni yang memvalidasi data produk lewat `PublicProductSchema.parse` lalu meneruskannya ke komponen bersama `PriceTag`.

```tsx
// File: apps/storefront/src/app/page.tsx
import { PublicProductSchema } from '@nusamarket/contracts';
import { PriceTag } from '@nusamarket/ui';

export default function HomePage() {
  const product = PublicProductSchema.parse({
    id: 'NM-101',
    name: 'Kopi Arabika Gayo 250g',
    priceIdr: 85000,
  });

  return (
    <main>
      <h1>NusaMarket · Turborepo Monorepo (M20)</h1>
      <PriceTag product={product} />
    </main>
  );
}
```

Akhirnya, pengujian integrasi `test/storefront.test.tsx` memverifikasi bahwa rantai `@nusamarket/contracts` → `@nusamarket/ui` → `@nusamarket/storefront` ter-render dengan benar dan menampilkan nominal `85.000`.

```tsx
// File: apps/storefront/test/storefront.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import HomePage from '../src/app/page';

afterEach(() => cleanup());

describe('@nusamarket/storefront', () => {
  it('mengonsumsi @nusamarket/contracts dan @nusamarket/ui di halaman Next.js', () => {
    render(<HomePage />);
    expect(screen.getByTestId('shared-price-tag').textContent).toContain('85.000');
  });
});
```

### Langkah 5 · Menjaga integritas lintas paket dengan skrip uji.ps1

Repositori modul ini menyertakan [`kode/uji.ps1`](kode/uji.ps1) sebagai gerbang verifikasi otomatis tujuh tahap. Skrip tersebut memeriksa versi minimum runtime (Node.js >= 26 dan pnpm >= 10), menjalankan `build`, `typecheck`, dan `test` di seluruh workspace `kode/`, memvalidasi keempat solusi di `solusi/latihan-1..4`, memastikan seluruh berkas kode memiliki header `File:` yang cocok dengan path relatifnya, menolak UTF-8 BOM maupun byte NUL, memverifikasi keberadaan seluruh `pnpm-lock.yaml`, serta memastikan konfigurasi `turbo.json`, `pnpm-workspace.yaml`, dan `transpilePackages` tersedia. Pola skrip audit seperti ini sangat efektif dijadikan contoh quality gate awal di pipeline CI sebelum melangkah ke build container Docker.

### Menjalankan dan menguji

Masuk ke folder `kode/` lalu jalankan instalasi lockfile terkunci, build, typecheck, test, atau jalankan skrip verifikasi menyeluruh `uji.ps1`:

```powershell
Set-Location .\kode
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 20 Next.js · Monorepo, Shared Design System & Tooling ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
...
apps/storefront build: ▲ Next.js 16.5.1 (Turbopack)
apps/storefront build: ✓ Compiled successfully in 497ms
apps/storefront build: Route (app)
apps/storefront build: ┌ ○ /
apps/storefront build: └ ○ /_not-found
apps/storefront build: ○  (Static)  prerendered as static content
apps/storefront build: Done
...
LULUS  [2/7] kode/ (pnpm -r build, typecheck & test)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Monorepo pnpm-workspace, Turborepo & transpilePackages terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 20 Next.js).
```

Anda juga dapat mencoba orkestrasi Turborepo secara langsung dari dalam folder `kode/` dengan `pnpm exec turbo run build typecheck test` untuk mengamati cache hit lokal `.turbo/` saat perintah dijalankan ulang tanpa mengubah berkas apa pun.

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Aktifkan Turbo Remote Caching di pipeline CI/CD serta batasi cakupan environment variable pada `turbo.json` (`env` / `globalEnv`) agar perubahan pada satu aplikasi tidak memaksa runner membangun ulang paket internal yang tidak tersentuh, sekaligus mencegah nilai rahasia produksi membatalkan atau membocorkan kunci cache.

Selain Remote Caching, terapkan konvensi operasional berikut saat monorepo Next.js dipakai lintas banyak tim:

- **Gunakan `pnpm install --frozen-lockfile` di CI dan Docker:** Jangan biarkan runner mengubah `pnpm-lock.yaml` secara diam-diam. Untuk deployment container produksi Next.js dengan `output: "standalone"` (yang akan diperdalam pada Bagian V), gunakan `turbo prune @nusamarket/storefront --docker` guna memangkas hanya subgraph paket yang dibutuhkan oleh storefront sehingga layer Docker tetap kecil dan cache instalasi tidak mudah gugur oleh perubahan di aplikasi lain.
- **Pisahkan klasifikasi environment variable di `turbo.json`:** Daftarkan variabel build-time publik (`NEXT_PUBLIC_*`) secara eksplisit di kunci `env` tiap tugas agar perbedaan environment staging (`staging.nusamarket.test`) dan produksi (`nusamarket.test`) tidak pernah saling menimpa cache. Jangan pernah membakar secret runtime server (kunci API QRIS atau DSN database) ke dalam environment build.
- **Atur `CODEOWNERS` dan batas paket dengan ketat:** Petakan kepemilikan direktori di GitHub/GitLab—misalnya `packages/ui/` dimiliki tim Design System Platform, `packages/contracts/` membutuhkan persetujuan tim Platform/Backend dan Frontend Lead, sementara `apps/storefront/` dimiliki skuad consumer storefront. Pendekatan ini menjaga kecepatan kolaborasi tanpa mengorbankan kualitas API publik.
- **Gunakan `Intl.NumberFormat('id-ID', ...)` untuk format mata uang produksi:** Bungkus formatter integer Rupiah (`BR-02`) dalam modul bersama di `@nusamarket/contracts` dengan pengecekan `Number.isInteger` agar seluruh aplikasi tidak pernah menyimpang antara pembulatan float, format desimal `,00`, dan pemisah ribuan titik.
- **Pertahankan kompatibilitas Server-first dan subpath `exports`:** Setiap komponen baru di `@nusamarket/ui` diasumsikan Server-compatible kecuali dinyatakan sebaliknya dengan `"use client"` di file komponen daun. Hindari barrel file monolitik dan daftarkan subpath spesifik di `package.json` serta `"sideEffects": false` agar [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) tetap optimal.
- **Kunci versi `react` dan `typescript` bersama:** Perbedaan minor/patch antara `react` di `packages/ui` dan `apps/storefront` dapat memicu konflik tipe JSX atau duplikasi runtime saat bundling. Catat versi tunggal di katalog workspace (`pnpm` catalogs) atau audit rutin di CI.
- **Dokumentasikan keputusan arsitektur sebagai [ADR](../../../05-lampiran/glosarium.md#adr):** Catat alasan pemilihan pola JIT vs Compiled, strategi versi paket, serta batas kepemilikan di folder `docs/adr/` agar engineer baru memahami trade-off historis tanpa menebak.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengabaikan `transpilePackages` ketika meng-import komponen JSX mentah dari `packages/ui/src/index.tsx` menyebabkan kegagalan kompilasi (`Module parse failed: Unexpected token` atau error resolusi sintaks TypeScript/JSX lintas batas paket) saat menjalankan `next build` maupun `next dev`.

Berikut empat anti-pattern paling sering terjadi saat tim membangun monorepo Next.js pertama mereka, lengkap dengan konsekuensi dan perbaikannya:

### 1. Lupa mendaftarkan paket JIT ke `transpilePackages`

**Kode salah** (`apps/storefront/next.config.ts` tidak mencantumkan `@nusamarket/contracts` atau `@nusamarket/ui`):

```ts
// ❌ Salah: paket internal JIT (.ts/.tsx) tidak didaftarkan
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

**Akibatnya:** Next.js menganggap paket di dalam `node_modules/@nusamarket/*` sudah terkompilasi sebagai JavaScript standar. Saat menemukan sintaks TypeScript atau JSX mentah di `./src/index.tsx`, build gagal atau memicu ketidakcocokan transformasi antar lingkungan.

**Kode benar:** Daftarkan seluruh dependensi internal JIT `@nusamarket/*` ke `transpilePackages` dan pasang pemeriksaan otomatis di CI (lihat Latihan 1).

```ts
// ✅ Benar: seluruh paket internal JIT didaftarkan eksplisit
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@nusamarket/contracts', '@nusamarket/ui'],
};

export default nextConfig;
```

### 2. Menaruh `"use client"` di barrel file `packages/ui/src/index.tsx`

**Kode salah:**

```tsx
// ❌ Salah: satu direktif mencemari seluruh komponen yang diekspor ulang
'use client';

export { PriceTag } from './price-tag';         // Padahal murni statis!
export { EditorialCard } from './editorial-card'; // Padahal Server-compatible!
export { AddToCartButton } from './cart-button'; // Hanya ini yang butuh browser
```

**Akibatnya:** Next.js 16 memperlakukan seluruh ekspor dari `@nusamarket/ui` sebagai Client boundary. Akibatnya, kode komponen yang sebelumnya murni di-render di server ikut di-bundle, di-download, dan di-hydrate di browser pengunjung, memperburuk ukuran JavaScript dan metrik INP/LCP halaman katalog.

**Kode benar:** Hapus `'use client'` dari barrel file dan tempatkan hanya di berkas komponen interaktif daun (`cart-button.tsx`), atau sediakan subpath `exports` terpisah di `package.json`.

```tsx
// ✅ Benar: barrel file netral, direktif hanya di komponen interaktif
// packages/ui/src/index.tsx
export { PriceTag } from './price-tag';
export { EditorialCard } from './editorial-card';
export { AddToCartButton } from './cart-button'; // 'use client' ada di dalam cart-button.tsx
```

### 3. Mengabaikan direktif `@source` Tailwind CSS v4 untuk paket workspace

**Kode salah** (`apps/storefront/src/app/globals.css` hanya meng-import Tailwind tanpa menunjuk lokasi sumber `@nusamarket/ui`):

```css
/* ❌ Salah: utilitas CSS yang hanya ada di packages/ui tidak dipindai */
@import "tailwindcss";
```

**Akibatnya:** `next build` dan `tsc --noEmit` tetap lulus 100%, tetapi semua class Tailwind yang hanya digunakan di `packages/ui/src` (misalnya `tabular-nums`, warna badge diskon, atau padding khusus kartu harga) hilang dari bundle CSS akhir di browser. Regresi visual ini sering baru ketahuan oleh QA atau pengguna akhir di staging.

**Kode benar:** Deklarasikan `@source` eksplisit untuk setiap paket UI yang mengandung class Tailwind (lihat Latihan 3).

```css
/* ✅ Benar: pindai paket UI workspace secara eksplisit */
@import "tailwindcss";
@source "../../packages/ui/src";
```

### 4. Mempertahankan dependensi `file:*.tgz` atau `link:` di dalam monorepo

**Kode salah** (`apps/storefront/package.json`):

```json
{
  "dependencies": {
    "@nusamarket/ui": "file:../artifacts/nusamarket-ui-1.0.0.tgz",
    "@nusamarket/contracts": "link:../../packages/contracts"
  }
}
```

**Akibatnya:** Versi tarball lokal cepat usang saat engineer mengubah kode di `packages/contracts`, menyulitkan code review karena diff biner `.tgz` tidak terbaca, serta `link:` rawan merusak resolusi peer dependency React dan lockfile lintas sistem operasi (Windows vs Linux CI).

**Kode benar:** Selalu gunakan `"workspace:*"` untuk paket internal di monorepo (lihat Latihan 4).

```json
{
  "dependencies": {
    "@nusamarket/ui": "workspace:*",
    "@nusamarket/contracts": "workspace:*"
  }
}
```

## Di dunia nyata

Bayangkan skenario kampanye promo musiman di **NusaMarket** (`nusamarket.test`) yang melibatkan tiga skuad berbeda: skuad Storefront mengelola `apps/storefront` (`storefront.nusamarket.test`) untuk katalog SEO-critical dan checkout QRIS sandbox; skuad Merchant mengelola `apps/merchant` (`merchant.nusamarket.test`) untuk pembaruan harga serta stok gudang; sedangkan skuad Editorial menjalankan `apps/editorial` (`editorial.nusamarket.test`) yang menyematkan kartu produk interaktif di dalam artikel ulasan.

Sebelum mengadopsi monorepo, tim produk pernah meminta penambahan aturan diskon flash sale baru yang tetap harus mematuhi `BR-02` (integer Rupiah tanpa angka desimal) sekaligus menandai harga coret dengan tipografi `tabular-nums`. Pada struktur polyrepo lama, skuad Backend mengubah respons API, skuad Storefront memperbarui skema Zod mereka dalam 2 hari, skuad Merchant baru merilis pembaruan seminggu kemudian, dan skuad Editorial sempat melewatkan perubahan format harga sehingga artikel ulasan menampilkan nominal dengan tanda koma desimal. Lebih parah lagi, build CI untuk tiap repo menghabiskan waktu 6–9 menit setiap PR karena seluruh paket desain harus diunduh dan di-build ulang dari nol.

Setelah seluruh aplikasi disatukan dalam monorepo pnpm + Turborepo dengan `@nusamarket/contracts` dan `@nusamarket/ui` sebagai paket internal bersama, perubahan yang sama dieksekusi lewat **satu pull request terkoordinasi**:

1. Engineer memperbarui `PublicProductSchema` dan `formatIdr` di `packages/contracts`, lalu menambah unit test Vitest yang memvalidasi batas integer.
2. Engineer memperbarui komponen Server-compatible `PriceTag` di `packages/ui` tanpa menyentuh direktif `"use client"`, dan memverifikasi styling token bersama lintas tema.
3. CI menjalankan tugas berdasarkan grafik DAG Turborepo dengan Remote Caching. Jika sebuah PR di hari berikutnya hanya memperbaiki ejaan artikel pada `apps/editorial`, tugas `contracts#build`, `ui#build`, `storefront#build`, dan `merchant#build` dilewati lewat cache hit—waktu CI turun drastis dari belasan menit menjadi hitungan detik.
4. Tim Platform memasang skrip audit ringan (mirip empat latihan pada modul ini) sebagai required status check sebelum merge: tidak ada paket `@nusamarket/*` baru yang boleh tertinggal dari `transpilePackages`, tidak ada direktif `@source` Tailwind v4 yang hilang, dan tidak ada protokol legacy `file:` atau `link:` yang boleh masuk kembali ke `package.json`.

Pendekatan ini bukan hanya tentang kecepatan mesin CI; ia menciptakan feedback loop yang aman bagi banyak tim yang bekerja paralel pada satu ekosistem produk.

## Latihan

Seluruh latihan memiliki solusi referensi dan unit test Vitest 5 di dalam subfolder `solusi/latihan-1/` hingga `solusi/latihan-4/`. Kerjakan sendiri terlebih dahulu sebelum membandingkan implementasi Anda dengan solusi.

1. **[Dasar] Latihan 1 · Validator `transpilePackages` ([`solusi/latihan-1`](solusi/latihan-1/README.md))**  
   Buat fungsi `findMissingTranspilePackages(deps, transpilePackages)` pada `src/transpile-check.ts` yang menyaring seluruh dependensi internal berawalan `@nusamarket/` lalu mengembalikan daftar paket yang belum terdaftar di `transpilePackages` pada `next.config.ts`.
   - *Kriteria selesai:* Memanggil `findMissingTranspilePackages(['@nusamarket/ui', '@nusamarket/contracts'], ['@nusamarket/ui'])` mengembalikan `['@nusamarket/contracts']`; `pnpm run typecheck && pnpm test` di `solusi/latihan-1` lulus tanpa error.

2. **[Tantangan] Latihan 2 · Perencana Grafik Tugas Turborepo ([`solusi/latihan-2`](solusi/latihan-2/README.md))**  
   Implementasikan fungsi `sortTurboBuildOrder(graph)` pada `src/turbo-dag.ts` untuk melakukan pengurutan topologis berbasis DFS atas peta dependensi paket (`contracts` → `ui` → `storefront`) sesuai aturan `^build`. Sebagai pengembangan opsional mandiri, pikirkan bagaimana Anda mendeteksi siklus (circular dependency) agar fungsi tidak mengalami stack overflow jika ada graf yang rusak.
   - *Kriteria selesai:* Pada grafik `{ storefront: ['ui', 'contracts'], ui: ['contracts'], contracts: [] }`, indeks `'contracts'` selalu lebih kecil dari `'ui'`, dan indeks `'ui'` selalu lebih kecil dari `'storefront'`; `pnpm run typecheck && pnpm test` di `solusi/latihan-2` lulus.

3. **[Dasar] Latihan 3 · Generator `@source` Tailwind CSS v4 Monorepo ([`solusi/latihan-3`](solusi/latihan-3/README.md))**  
   Buat helper `buildTailwindSourceDirectives(packagePaths)` pada `src/tailwind-source.ts` yang menghasilkan baris direktif `@source "<path>";` dipisahkan baris baru untuk setiap paket UI workspace yang perlu dipindai oleh Tailwind CSS v4.
   - *Kriteria selesai:* Input `['../../packages/ui/src']` menghasilkan tepat `'@source "../../packages/ui/src";'`; input banyak path menghasilkan satu baris direktif per path; `pnpm run typecheck && pnpm test` di `solusi/latihan-3` lulus.

4. **[Menengah] Latihan 4 · Auditor Tarball & `npm link` Legacy ([`solusi/latihan-4`](solusi/latihan-4/README.md))**  
   Tulis fungsi `findLegacyTarballOrLinkDeps(deps)` pada `src/legacy-tarball-audit.ts` untuk mengaudit objek `dependencies` pada `package.json` dan menandai setiap paket yang memakai protokol `file:` (seperti `file:../ui.tgz`) atau `link:`, sembari meloloskan `workspace:*` dan versi SemVer standar.
   - *Kriteria selesai:* Pada objek `{ '@nusamarket/ui': 'file:../ui.tgz', '@nusamarket/contracts': 'workspace:*' }`, fungsi mengembalikan `['@nusamarket/ui']`; `pnpm run typecheck && pnpm test` di `solusi/latihan-4` lulus.

## Ringkasan

- **Satu sumber kebenaran atomik:** Monorepo menyatukan aplikasi (`apps/*`) dan paket bersama (`packages/*`) dengan satu `pnpm-lock.yaml`, sehingga perubahan kontrak domain (`@nusamarket/contracts`) dan UI (`@nusamarket/ui`) diverifikasi dalam satu PR tanpa version skew.
- **Isolasi ketat pnpm:** Node-linker berbasis symlink ketat dan content-addressable store mencegah phantom dependency, sedangkan protokol `workspace:*` menautkan paket internal secara deterministik dan siap dikonversi ke SemVer saat rilis.
- **Orkestrasi DAG Turborepo:** Aturan `dependsOn: ["^build"]` menjamin urutan build topologis (`contracts` → `ui` → `storefront`), sementara content hashing serta eksklusi `!.next/cache/**` menjaga ukuran dan kecepatan Local maupun Remote Cache.
- **Pola JIT vs Compiled:** Modul ini menerapkan pola Just-in-Time (ekspor langsung `./src/index.ts(x)`) yang dipadukan dengan `transpilePackages` di `next.config.ts` untuk DX instan; beralih ke Compiled atau Published Packages saat ada konsumen non-Next.js atau skala aplikasi sangat besar.
- **Batas RSC di shared design system:** Hindari meletakkan `"use client"` di barrel file root `@nusamarket/ui`; jaga komponen seperti `PriceTag` tetap Server-compatible, pisahkan file komponen interaktif daun, dan pakai `@source` agar Tailwind CSS v4 memindai paket workspace.
- **Konfigurasi per runtime:** Paket kontrak bisnis murni (`@nusamarket/contracts`) wajib bebas `DOM` di `tsconfig.json` agar tetap aman di semua lingkungan, dan validasi uang integer Rupiah (`BR-02`) sebaiknya dipusatkan menggunakan `Intl.NumberFormat('id-ID', ...)`.
- **Migrasi bertahap dari legacy:** Ganti `npm pack` (`file:*.tgz`) dan `npm link` ke `workspace:*` secara bertahap lewat audit otomatis (seperti Latihan 4) tanpa menghentikan ritme rilis tim.

## Referensi resmi

- [Next.js Docs · `transpilePackages`](https://nextjs.org/docs/app/api-reference/config/next-config-js/transpilePackages) — konfigurasi transpilation paket workspace internal dan eksternal di App Router.
- [Turborepo Docs · Configuring Tasks & Caching](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks) — penjelasan DAG, sintaks `^build`, `outputs`, serta Remote Caching.
- [pnpm Docs · Workspaces & `workspace:` Protocol](https://pnpm.io/workspaces) — isolasi symlink ketat, `pnpm-workspace.yaml`, dan aturan resolusi protokol `workspace:*`.
- [Tailwind CSS v4 Docs · Detecting Classes (`@source`)](https://tailwindcss.com/docs/detecting-classes-in-source-files) — cara memindai utilitas CSS lintas paket monorepo menggunakan direktif `@source`.
- [React Docs · Server Components & `'use client'`](https://react.dev/reference/rsc/use-client) — batas eksekusi Server vs Client Component saat membangun paket UI bersama.
- [Zod v4 Documentation](https://zod.dev/) — validasi skema runtime TypeScript-first untuk kontrak lintas aplikasi.

## Checkpoint capstone

- [x] Paket bersama (`@nusamarket/ui`, `@nusamarket/contracts`) dikonsumsi di dalam Turborepo memakai `transpilePackages` dan `pnpm-workspace.yaml` pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).
- [ ] Seluruh aplikasi konsumen masa depan (`apps/merchant`, `apps/editorial`) mengikuti aturan `@source` Tailwind v4, bebas protokol `file:`/`link:`, dan memisahkan barrel file agar komponen Server-compatible tidak tercemar `"use client"`.

---

← [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [21 · Micro-frontends & migrasi legacy (Strangler Fig)](../21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) →
