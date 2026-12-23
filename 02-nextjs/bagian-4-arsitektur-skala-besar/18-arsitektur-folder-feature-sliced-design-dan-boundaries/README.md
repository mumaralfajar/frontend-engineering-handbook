# Modul 18 · Arsitektur Folder, Feature-Sliced Design & Boundaries

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami batas Server/Client Component, DAL (`server-only`), dan piramida test pada Bagian I–III.

Modul ini membahas cara menata basis kode Next.js 16.5 ([App Router](../../../05-lampiran/glosarium.md#app-router)) berskala besar menggunakan adaptasi [Feature-Sliced Design (FSD)](../../../05-lampiran/glosarium.md#fsd), disiplin Public API, serta pemisahan tegas antara [Server Component](../../../05-lampiran/glosarium.md#server-component), [Client Component](../../../05-lampiran/glosarium.md#client-component), dan Data Access Layer (`server-only`). Fokus utamanya bukan sekadar kerapian pohon direktori, melainkan mencegah regresi arsitektur, kebocoran kode server ke bundle browser, dan perlambatan kolaborasi tim melalui penegakan batas (boundary) otomatis di CI.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** struktur direktori Next.js App Router berlapis yang menjaga `src/app/` tetap tipis sebagai routing shell sementara logika bisnis, domain, dan akses data terisolasi di `src/features/`, `src/entities/`, `src/shared/`, dan `src/server/dal/`.
2. **Menerapkan** disiplin Public API (`index.ts`) menggunakan named export eksplisit untuk menjaga [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) sekaligus menghindari jebakan [barrel file](../../../05-lampiran/glosarium.md#barrel-file) campuran Server/Client.
3. **Membedakan** boundary arsitektur vertikal (arah import antar-lapisan FSD) dari boundary eksekusi horizontal (isolasi runtime `server-only` terhadap `"use client"` di [RSC](../../../05-lampiran/glosarium.md#rsc)).
4. **Mengonfigurasi** skrip pemeriksaan statis otomatis (`scripts/check-boundaries.mjs`) agar pelanggaran arah ketergantungan gagal lebih awal di lingkungan lokal maupun pipeline CI.
5. **Menguji** kontrak isolasi lapisan, perlindungan field internal di Data Access Layer (DAL), dan audit barrel file menggunakan Vitest 5 pada modul dan latihan terstruktur.
6. **Merencanakan** migrasi bertahap dari folder warisan seperti `pages/`, `components/` datar, dan `utils/` monolitik campuran Server/Client menuju arsitektur berbasis boundary yang terukur.

---

## Konsep

### Masalah yang diselesaikan

Hampir setiap aplikasi Next.js bermula dengan struktur datar: `app/` untuk halaman, `components/` untuk UI, dan `utils/` untuk fungsi pembantu. Pada proyek kecil dengan beberapa engineer, pengelompokan teknis (*grouping by file type*) terasa praktis.

Masalah muncul ketika produk tumbuh seperti NusaMarket—platform e-commerce dan editorial consumer dengan katalog SEO-critical (`www.nusamarket.test`), artikel review (`editorial.nusamarket.test`), keranjang belanja, hingga checkout QRIS sandbox (`checkout.nusamarket.test`). Saat beberapa squad bekerja paralel di repositori yang sama, struktur datar memicu empat kerusakan sistemik:

1. **File rute membengkak (*fat routes*).** `src/app/produk/page.tsx` menumpuk validasi query parameter, pemanggilan API internal, transformasi DTO, kalkulasi diskon Rupiah, dan state filter UI sekaligus.
2. **Ketergantungan silang (*spaghetti imports*).** Komponen saling meng-import detail internal tanpa batas sehingga muncul [circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) dan perubahan kecil merusak rute lain.
3. **Batas Server dan Client kabur.** Satu import keliru dari `utils/helpers.ts` yang menyentuh `cookies()` atau SDK database menarik modul server ke graf `"use client"`—memicu error build atau membocorkan field sensitif seperti `supplierCostIdr` ke payload RSC browser.
4. **Konflik kepemilikan kode.** Ratusan file di `components/` dan `utils/` menyulitkan penetapan pemilik sah dan memperlambat review PR.

Adaptasi **Feature-Sliced Design (FSD)** dan **boundary runtime Next.js** menyelesaikan masalah ini dengan satu mental model: kelompokkan kode berdasarkan **domain bisnis dan konteks eksekusi**, lalu kunci hubungan antar-kelompok dengan aturan import searah yang diverifikasi mesin.

### Mental model: dua sumbu boundary di Next.js App Router

Pada SPA murni, seluruh kode berjalan di browser sehingga arsitektur cukup mengatur satu hierarki bisnis. Di Next.js 16.5 dengan React 19.3, kode berjalan di dua dunia runtime berbeda: server (akses secret, cookie HTTP-only, database) dan client (browser dengan data publik terserialisasi). Karena itu, NusaMarket menegakkan **dua sumbu boundary orthogonal**:

- **Sumbu vertikal (hierarki domain FSD):** lapisan tingkat tinggi (`app/`, `features/`) boleh meng-import lapisan stabil di bawahnya (`entities/`, `shared/`), tetapi arah sebaliknya dilarang.
- **Sumbu horizontal (isolasi runtime Server/Client):** memisahkan `src/server/dal/` bertanda `import 'server-only'` dari domain murni universal dan komponen `"use client"`.

```mermaid
flowchart TD
    App["src/app/ (Routing Shell: layout.tsx, page.tsx)"] --> Features["src/features/ (Alur fitur bisnis & UI)"]
    App --> DAL["src/server/dal/ (server-only Data Access Layer)"]
    App --> Entities["src/entities/ (Model domain & formatter murni)"]
    Features --> Entities
    Features --> Shared["src/shared/ (Aturan lintas fitur & utilitas umum)"]
    DAL --> Entities
    Entities --> Shared
```

`src/server/dal/` diletakkan berdampingan dengan `src/features/`, bukan di bawah `src/entities/`. Dengan demikian `src/entities/` tetap murni tanpa I/O maupun ketergantungan Node.js atau `window`, sehingga aman di-import oleh Server Component, DAL, maupun Client Component.

### Menjaga `src/app/` tetap tipis sebagai routing shell

Folder `src/app/` sebaiknya berperan murni sebagai **lapisan komposisi dan routing**: mendefinisikan segmen URL, `layout.tsx`, `loading.tsx`, `error.tsx`, `metadata`/`generateMetadata`, memanggil DAL, lalu merangkai fitur dan batas `<Suspense>`.

Ada dua alasan praktis mengapa rute harus tipis. Pertama, **kecepatan unit test**: logika filter atau diskon yang ditaruh di `page.tsx` memaksa Anda menyiapkan mock `next/headers` atau React renderer; bila diekstrak ke `src/features/`, Vitest 5 mengujinya dalam milidetik di environment `node`. Kedua, **stabilitas kontrak URL**: tim SEO dapat memindahkan `/promo/kopi` ke `/koleksi/kopi-pilihan` hanya dengan memindahkan shell ringkas tanpa menyentuh logika fitur atau DAL.

| Lapisan | Peran utama | Contoh di NusaMarket | Boleh meng-import | Dilarang meng-import |
|---|---|---|---|---|
| `src/app/` | Routing shell, layout, metadata, orkestrasi RSC | `layout.tsx`, `page.tsx` | `features/`, `entities/`, `shared/`, `server/dal/` | Internal non-Public-API slice lain |
| `src/server/dal/` | Akses data server, proyeksi DTO publik | `catalog-dal.ts` (`server-only`) | `entities/`, `shared/`, SDK server | Komponen `"use client"`, `app/` |
| `src/features/` | Alur interaksi bisnis & aksi pengguna | `catalog-filter/`, `qris-checkout/` | `entities/`, `shared/` | `app/`, internal slice `features/` lain, `server/dal/` dari `"use client"` |
| `src/entities/` | Model domain murni, invarian, formatter | `product/model.ts` | `shared/`, internal slice sendiri | `features/`, `app/`, `server/dal/` |
| `src/shared/` | Infrastruktur lintas domain | `boundary-rules.ts` | Library standar & helper murni | `entities/`, `features/`, `app/`, `server/dal/` |

Untuk aplikasi sangat besar, Anda bisa menambah lapisan `widgets/` atau `views/` (hindari nama `src/pages/` karena Next.js mengenalinya sebagai Pages Router warisan). Namun bagi mayoritas tim, empat lapisan utama plus `src/server/dal/` sudah sangat memadai tanpa birokrasi folder berlebih.

### Aturan arah ketergantungan dan isolasi antar-slice

Di dalam `src/features/` dan `src/entities/`, kode dipecah menjadi **slice** per konsep bisnis (`entities/product/`, `features/catalog-filter/`). Dua aturan utama menjaganya tetap sehat:

1. **Arah vertikal monoton menurun:** dengan peringkat `app = 3`, `features = 2`, `entities = 1`, `shared = 0`, import hanya valid bila `rank(from) >= rank(to)` (dan sesama lapisan hanya di dalam slice yang sama).
2. **Isolasi antar-slice sejajar:** `features/cart-actions/` dilarang meng-import internal `features/catalog-filter/`. Bila dua fitur membutuhkan kontrak bersama, turunkan model murninya ke `src/entities/` atau `src/shared/`, atau komposisikan keduanya dari atas di `src/app/`. Terapkan *rule of two*: jangan buru-buru memindahkan helper lokal ke `src/shared/` sebelum dipakai minimal dua slice agar `shared/` tidak kembali menjadi tempat sampah.

### Disiplin Public API (`index.ts`) dan trade-off barrel file

Setiap slice mengekspos satu pintu masuk resmi `index.ts` (**Public API**). Konsumen luar meng-import dari `'../entities/product'`, bukan `'../entities/product/model'`, sehingga internal slice bebas di-refactor tanpa memutus konsumen.

Namun, hindari **barrel file** `export *` berlapis. Di Next.js 16.5, `export *` menimbulkan tiga risiko nyata:

1. **Pencampuran boundary Server/Client:** mengekspor modul `server-only` bersamaan dengan komponen `"use client"` dalam satu `index.ts` memicu kegagalan build ketika file Client hanya mengambil satu tipe.
2. **Kerusakan tree-shaking & cold-start lambat:** `export *` yang membawa modul ber-side-effect menghambat eliminasi dead code dan memperberat graf transformasi dev server serta Vitest.
3. **Circular dependency terselubung:** file internal slice yang meng-import saudaranya lewat `../index.ts` menciptakan siklus `index.ts -> a.ts -> index.ts`.

Gunakan named export eksplisit dengan penanda `type` agar aman terhadap `isolatedModules: true` di TypeScript 7.0:

```ts
// Ilustrasi: Public API tipis dan aman di-tree-shake
export { formatIdr, type ProductEntity } from './model';
```

### Isolasi data sensitif di `src/server/dal/` dan boundary RSC

Di RSC, risiko keamanan utama bukan hanya injection di API, melainkan kebocoran data melewati batas serialisasi Server ke Client. Tabel produk NusaMarket menyimpan `supplierCostIdr` untuk perhitungan margin internal; jika objek mentah dioper ke komponen `"use client"`, React akan menserialisasinya ke HTML/RSC payload yang terbaca dari DevTools.

Gunakan pertahanan berlapis (*defense in depth*):

1. **Tripwire bundler (`import 'server-only'`):** menggagalkan `next build` bila modul DAL masuk ke graf Client bundle.
2. **Proyeksi DTO eksplisit:** fungsi DAL membangun objek baru yang membuang field internal (`supplierCostIdr`). Pola mapper serupa juga dikenal sebagai [ACL (Anti-Corruption Layer)](../../../05-lampiran/glosarium.md#acl) saat mengisolasi skema backend eksternal.
3. **Pemeriksa boundary statis (`scripts/check-boundaries.mjs`):** menangkap pelanggaran arah import maupun `"use client"` → `server/dal/` lebih cepat sebelum build berjalan.

Di Vitest 5, paket `server-only` asli melempar error di luar kondisi bundler `react-server`, sehingga `vitest.config.ts` mengarahkannya ke stub kosong `test/server-only-mock.ts`.

### Penegakan otomatis di pipeline pengembangan

Aturan arsitektur yang hanya tertulis di wiki cepat dilanggar saat tenggat rilis mendekat. Karena itu, verifikasi boundary dijalankan di tiga titik *shift-left*: lokal (`pnpm run lint:boundaries`), pre-commit hook, dan CI gate wajib bersama `tsc --noEmit`, `vitest run`, serta `next build`. Modul ini menggunakan skrip Node.js ringan bebas dependensi agar transparan; di proyek besar, tingkatkan dengan ESLint `eslint-plugin-boundaries` atau `dependency-cruiser`.

### Legacy Bridge Note

Untuk repositori warisan yang masih memakai **Pages Router (`pages/`)**, folder `components/` datar tanpa pemisahan Server/Client, `utils/` campuran, atau monolith dan multi-zone tanpa batas jelas, gunakan pola **Strangler Fig** secara bertahap:

```mermaid
flowchart LR
    Legacy["Legacy utils/helpers.ts (campuran)"] --> Pure["Helper murni tanpa I/O -> src/entities/ atau src/shared/"]
    Legacy --> Server["Akses cookie, DB, secret -> src/server/dal/ (server-only)"]
    Legacy --> Client["DOM, window, state UI -> src/features/ (use client)"]
    Pages["Legacy pages/ & components/ datar"] --> Shell["Migrasi rute per fitur ke src/app/ tipis"]
```

- **Pecah `utils/helpers.ts` monolitik:** arahkan fungsi murni ke `src/entities/` atau `src/shared/`, akses `cookies()`/DB/secret ke `src/server/dal/` (`server-only`), dan manipulasi DOM/`window` ke `src/features/` (`"use client"`). Biarkan file lama sementara sebagai adapter deprecated sambil memblokir import baru ke sana.
- **Koeksistensi `pages/` dan `app/`:** ekstrak logika domain terlebih dahulu ke `src/entities/` dan `src/features/`, lalu pindahkan rute satu per satu ke `src/app/`—dimulai dari katalog SEO-critical, sedangkan rute admin lama dipindahkan terakhir.
- **Baseline/ratchet untuk `components/` datar:** catat pelanggaran lama pada allowlist yang hanya boleh menyusut tiap sprint, sementara setiap file baru wajib 100% lulus boundary check.
- **Multi-zone tanpa batas jelas:** perlakukan tiap zona (`www.nusamarket.test`, `editorial.nusamarket.test`) sebagai routing shell tipis yang mengonsumsi kontrak domain terversi, bukan saling meng-import file internal lintas zona.

---

## Praktik

Pada bagian praktik ini, kita menelusuri seluruh file nyata di direktori `./kode/` untuk melihat bagaimana lapisan `src/app/`, `src/features/`, `src/entities/`, `src/shared/`, dan `src/server/dal/` saling terhubung, bagaimana `scripts/check-boundaries.mjs` mengawasi aturan import, dan bagaimana Vitest 5 memverifikasi isolasi data serta aturan boundary secara cepat.

### Langkah 1 · Menyiapkan manifest skrip dan konfigurasi TypeScript/Vitest

Langkah pertama adalah memeriksa `./kode/package.json` untuk melihat toolchain yang dipakai: Next.js 16.5.1, React 19.3.1, TypeScript 7.0.2, Vitest 5.1.2, serta paket `server-only`. Perhatikan skrip `lint:boundaries` yang terpisah dari `typecheck` dan `build` agar pemeriksaan arsitektur dapat dijalankan sangat cepat sebagai gerbang pertama di CI.

```json
// File: package.json
{
  "name": "nusamarket-m18-fsd-boundaries",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint:boundaries": "node scripts/check-boundaries.mjs",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "next": "16.5.1",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "server-only": "0.0.1"
  },
  "devDependencies": {
    "@types/node": "22.15.3",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

Selanjutnya, perhatikan konfigurasi Vitest dan stub `server-only`. Karena `src/server/dal/catalog-dal.ts` memuat `import 'server-only';`, pengujian unit di luar bundler `react-server` memerlukan alias agar modul tersebut tidak menggagalkan eksekusi test di lingkungan Node.js.

```ts
// File: vitest.config.ts
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      'server-only': fileURLToPath(new URL('./test/server-only-mock.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

```ts
// File: test/server-only-mock.ts
export {};
```

Mengapa stub `server-only-mock.ts` hanya berisi `export {};`? Karena tujuan `server-only` adalah memberi error saat **bundling Client**, bukan menjalankan logika runtime. Dengan alias khusus di `vitest.config.ts`, konfigurasi produksi `next.config.ts` tetap bersih dan tripwire `server-only` tetap aktif saat `next build` dijalankan.

### Langkah 2 · Mendefinisikan entity domain murni dan Public API

Lapisan `src/entities/product/` menyimpan representasi domain publik produk NusaMarket beserta formatter harga Rupiah berbasis integer. Perhatikan bahwa file model ini tidak melakukan I/O, tidak meng-import React, dan tidak bergantung pada lapisan di atasnya (`features/`, `app/`, atau `server/dal/`).

```ts
// File: src/entities/product/model.ts
export interface ProductEntity {
  readonly id: string;
  readonly name: string;
  readonly category: 'kopi' | 'kriya' | 'kuliner';
  readonly priceIdr: number;
}

export function formatIdr(amount: number): string {
  if (!Number.isInteger(amount)) {
    throw new RangeError('Nominal IDR wajib integer (BR-02).');
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}
```

Validasi `Number.isInteger(amount)` mencegah bug pembulatan floating-point pada nominal transaksi Rupiah—sebuah invarian domain penting sebelum uang masuk ke alur keranjang maupun checkout QRIS sandbox. (Catatan production: pada aplikasi dengan ribuan render kartu produk per halaman, Anda juga dapat memakai instance `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` yang di-cache di level modul untuk performa dan konsistensi format locale yang optimal.)

Selanjutnya, `index.ts` di folder yang sama berperan sebagai pintu masuk resmi (Public API) dengan named export eksplisit:

```ts
// File: src/entities/product/index.ts
export { formatIdr, type ProductEntity } from './model';
```

Tidak ada `export *` di sini. Hanya simbol `formatIdr` dan tipe `ProductEntity` yang boleh diakses dari luar slice `product`.

### Langkah 3 · Mengisolasi logika fitur di `src/features/catalog-filter/`

Lapisan `src/features/` menampung alur bisnis spesifik pengguna—dalam demo ini, penyaringan katalog produk berdasarkan kategori. Perhatikan bahwa `filter-products.ts` hanya meng-import tipe `ProductEntity` dari Public API `'../../entities/product'`, bukan langsung dari `'../../entities/product/model'`.

```ts
// File: src/features/catalog-filter/filter-products.ts
import type { ProductEntity } from '../../entities/product';

export function filterProductsByCategory(
  products: readonly ProductEntity[],
  category?: string,
): readonly ProductEntity[] {
  const normalized = category?.trim().toLowerCase();
  if (!normalized || normalized === 'semua') return products;
  return products.filter((p) => p.category === normalized);
}
```

Dan sama seperti entity, slice fitur ini mengekspos satu kontrak publik eksplisit lewat `index.ts`:

```ts
// File: src/features/catalog-filter/index.ts
export { filterProductsByCategory } from './filter-products';
```

Dengan isolasi ini, jika suatu hari squad Catalog menambahkan logika normalisasi sinonim kategori (misalnya memetakan `"minuman"` ke `"kopi"` atau mengintegrasikan filter rentang harga), seluruh perubahan dan unit test cukup terjadi di dalam `src/features/catalog-filter/` tanpa menyentuh `src/app/page.tsx` maupun `src/server/dal/`.

### Langkah 4 · Melindungi data internal melalui `src/server/dal/catalog-dal.ts`

Inilah batas keamanan runtime server kita. Baris pertama file meng-import `'server-only'` agar tidak pernah terbawa ke Client bundle. Di dalamnya, tipe internal `InternalProductRow` memperluas `ProductEntity` dengan properti sensitif `supplierCostIdr`. Fungsi `listPublicProductsFromDal()` wajib melakukan proyeksi objek baru sehingga properti rahasia tersebut benar-benar hilang sebelum data meninggalkan lapisan server.

```ts
// File: src/server/dal/catalog-dal.ts
import 'server-only';
import type { ProductEntity } from '../../entities/product';

interface InternalProductRow extends ProductEntity {
  readonly supplierCostIdr: number;
}

const ROWS: readonly InternalProductRow[] = [
  { id: 'NM-101', name: 'Kopi Arabika Gayo 250g', category: 'kopi', priceIdr: 85000, supplierCostIdr: 52000 },
  { id: 'NM-102', name: 'Tenun Ikat Sikka Kurasi', category: 'kriya', priceIdr: 420000, supplierCostIdr: 295000 },
];

export async function listPublicProductsFromDal(): Promise<readonly ProductEntity[]> {
  return ROWS.map(({ id, name, category, priceIdr }) => ({
    id,
    name,
    category,
    priceIdr,
  }));
}
```

Perhatikan betapa pentingnya destructuring eksplisit `({ id, name, category, priceIdr }) => ({ id, name, category, priceIdr })`. Di TypeScript, sekadar memberi anotasi return type `Promise<readonly ProductEntity[]>` **tidak** membuang properti ekstra saat runtime jika Anda mengembalikan referensi objek asli `ROWS` begitu saja! Karena sifat structural typing TypeScript, properti `supplierCostIdr` tetap ikut terserialisasi ke HTML/RSC payload apabila tidak di-map secara eksplisit.

### Langkah 5 · Menjaga `src/app/` tetap tipis

Dengan seluruh kontrak entity, fitur, dan DAL siap, berkas `src/app/layout.tsx` dan `src/app/page.tsx` menjadi sangat ringkas dan deklaratif—murni berperan sebagai routing shell dan kompositor Server Component.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 18 Next.js — FSD & Boundaries',
  description: 'App Router shell tipis dengan lapisan features, entities, dan server/dal',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

```tsx
// File: src/app/page.tsx
import { formatIdr } from '../entities/product';
import { filterProductsByCategory } from '../features/catalog-filter';
import { listPublicProductsFromDal } from '../server/dal/catalog-dal';

export default async function HomePage() {
  const allProducts = await listPublicProductsFromDal();
  const visible = filterProductsByCategory(allProducts, 'semua');

  return (
    <main>
      <h1>NusaMarket · FSD & Boundaries (M18)</h1>
      <ul>
        {visible.map((p) => (
          <li key={p.id}>
            {p.name} — {formatIdr(p.priceIdr)}
          </li>
        ))}
      </ul>
    </main>
  );
}
```

Perhatikan bahwa `page.tsx` meng-import `formatIdr` dan `filterProductsByCategory` melalui Public API folder (`'../entities/product'` dan `'../features/catalog-filter'`), sementara pemanggilan data dilakukan lewat `src/server/dal/catalog-dal` karena `HomePage` adalah Server Component. Tidak ada logika filter manual, tidak ada validasi integer di dalam JSX, dan tidak ada query data mentah.

### Langkah 6 · Menegakkan boundary lewat kode dan skrip CI

Pada repositori ini terdapat dua berkas pemeriksa boundary yang saling melengkapi: modul TypeScript `src/shared/boundary-rules.ts` yang dapat langsung di-unit-test oleh Vitest, dan skrip CLI Node.js `scripts/check-boundaries.mjs` yang memindai seluruh pohon `src/` pada tahap lint CI.

```ts
// File: src/shared/boundary-rules.ts
export function checkBoundaryViolation(relPath: string, content: string): string[] {
  const normalized = relPath.replace(/\\/g, '/');
  const violations: string[] = [];
  const isClient = /^['"]use client['"]/m.test(content);

  if (normalized.startsWith('src/entities/') && /from\s+['"][^'"]*features\//.test(content)) {
    violations.push(`${normalized}: entities/ dilarang meng-import features/.`);
  }
  if (isClient && /from\s+['"][^'"]*server\/dal\//.test(content)) {
    violations.push(`${normalized}: file 'use client' dilarang meng-import server/dal/.`);
  }
  return violations;
}
```

```js
// File: scripts/check-boundaries.mjs
import fs from 'node:fs';
import path from 'node:path';

export function checkBoundaryViolation(relPath, content) {
  const normalized = relPath.replace(/\\/g, '/');
  const violations = [];
  const isClient = /^['"]use client['"]/m.test(content);

  if (normalized.startsWith('src/entities/') && /from\s+['"][^'"]*features\//.test(content)) {
    violations.push(`${normalized}: entities/ dilarang meng-import features/.`);
  }
  if (isClient && /from\s+['"][^'"]*server\/dal\//.test(content)) {
    violations.push(`${normalized}: file 'use client' dilarang meng-import server/dal/.`);
  }
  return violations;
}

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const root = process.cwd();
  const srcFiles = walk(path.join(root, 'src'));
  const allViolations = [];
  for (const abs of srcFiles) {
    const rel = path.relative(root, abs);
    const content = fs.readFileSync(abs, 'utf8');
    allViolations.push(...checkBoundaryViolation(rel, content));
  }
  if (allViolations.length > 0) {
    console.error(allViolations.join('\n'));
    process.exit(1);
  }
  console.log(`Boundary check lulus (${srcFiles.length} berkas src/ bersih).`);
}
```

Pada kondisi normal ketika tidak ada pelanggaran, skrip keluar dengan status kode `0` dan mencetak jumlah file `src/` yang lolos audit. Begitu satu file melanggar—misalnya `src/entities/product/model.ts` mencoba meng-import dari `features/` atau komponen `"use client"` meng-import dari `server/dal/`—skrip mencetak pesan pelanggaran ke `stderr` dan keluar dengan status kode `1` sehingga pipeline CI langsung berhenti.

Perhatikan satu catatan desain penting untuk skala produksi: implementasi demo di atas memakai regex untuk kejelasan pembelajaran dan kesederhanaan tanpa dependensi tambahan, namun ia menduplikasi fungsi `checkBoundaryViolation` di dua file serta belum menganalisis AST (misalnya komentar yang kebetulan memuat string `from '...features/'`, dynamic `import()`, atau import transitif lewat barrel file). Di proyek produksi besar, konsolidasikan satu aturan tunggal berbasis AST (misalnya TypeScript Compiler API, ESLint `eslint-plugin-boundaries`, atau `dependency-cruiser`).

### Langkah 7 · Menguji kontrak boundary dan proyeksi DAL dengan Vitest 5

Langkah terakhir di `./kode/` adalah membaca `test/fsd-boundaries.test.ts`. Test pertama memverifikasi integrasi vertikal antara DAL dan fitur filter sekaligus memastikan field sensitif `supplierCostIdr` tidak bocor ke objek hasil. Test kedua memastikan fungsi detektor menangkap pelanggaran `entities -> features` serta `"use client" -> server/dal`.

```ts
// File: test/fsd-boundaries.test.ts
import { describe, expect, it } from 'vitest';
import { filterProductsByCategory } from '../src/features/catalog-filter';
import { listPublicProductsFromDal } from '../src/server/dal/catalog-dal';
import { checkBoundaryViolation } from '../src/shared/boundary-rules';

describe('Modul 18 Next.js — FSD & App Router Boundaries', () => {
  it('menghubungkan DAL server-only dan feature filter tanpa membocorkan supplierCostIdr', async () => {
    const items = await listPublicProductsFromDal();
    const kopi = filterProductsByCategory(items, 'kopi');
    expect(kopi.length).toBe(1);
    expect('supplierCostIdr' in (kopi[0] as unknown as Record<string, unknown>)).toBe(false);
  });

  it('mendeteksi pelanggaran import entities -> features dan client -> server/dal', () => {
    expect(
      checkBoundaryViolation(
        'src/entities/product/model.ts',
        "import { x } from '../../features/catalog-filter';",
      ).length,
    ).toBe(1);

    expect(
      checkBoundaryViolation(
        'src/features/catalog-filter/ui.tsx',
        "'use client';\nimport { x } from '../../server/dal/catalog-dal';",
      ).length,
    ).toBe(1);
  });
});
```

### Menjalankan dan menguji

Pastikan Node.js versi 26 atau lebih baru serta pnpm versi 10 atau lebih baru sudah terpasang. Masuk ke folder `kode/` lalu jalankan rangkaian verifikasi berikut melalui PowerShell:

```powershell
cd 02-nextjs\bagian-4-arsitektur-skala-besar\18-arsitektur-folder-feature-sliced-design-dan-boundaries\kode
pnpm install --frozen-lockfile
pnpm run lint:boundaries
pnpm run build
pnpm run typecheck
pnpm test
```

Keluaran yang diharapkan dari `pnpm run lint:boundaries` dan `pnpm test`:

```text
> nusamarket-m18-fsd-boundaries@1.0.0 lint:boundaries ...
> node scripts/check-boundaries.mjs

Boundary check lulus (8 berkas src/ bersih).

> nusamarket-m18-fsd-boundaries@1.0.0 test ...
> vitest run

 RUN  v5.1.2 ...

 ✓ test/fsd-boundaries.test.ts (2 tests) 6ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  11:41:56
   Duration  439ms (transform 66%, import 25%, worker 6%, tests 3%)
```

Untuk memverifikasi keseluruhan modul secara otomatis—termasuk `kode/`, keempat subfolder `solusi/latihan-1` hingga `solusi/latihan-4`, konsistensi header `File:`, bebas BOM/NUL, kelengkapan `pnpm-lock.yaml`, serta struktur folder FSD—jalankan skrip `uji.ps1` dari dalam folder `kode/`:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan ketika seluruh pemeriksaan lulus:

```text
=== Menguji Modul 18 Next.js · FSD & Boundaries ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
LULUS  [2/7] kode/ (lint:boundaries, next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] FSD entities/features/server/dal & boundary check terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 18 Next.js).
```

---

## Konvensi & best practice production

Pada repositori skala enterprise dengan banyak squad dan siklus rilis harian, konvensi arsitektur harus jelas, minim kasus khusus, dan didukung alat otomatis:

1. **Pola penamaan konsisten dan kebab-case.** Gunakan huruf kecil `kebab-case` untuk folder slice (`catalog-filter/`, `checkout-qris/`, `editorial-review/`) dan nama file utilitas/model, serta `PascalCase` hanya untuk komponen React bila tim memilih konvensi tersebut. Hindari nama folder ambigu seperti `helpers/`, `misc/`, `common/`, atau `manager/`.
2. **Satu pintu masuk Public API tanpa wildcard.** Setiap slice di `src/entities/` dan `src/features/` wajib memiliki `index.ts` berisi named export eksplisit (`export { ... } from './...'`) dan menandai tipe dengan `type`. Terapkan aturan ESLint atau audit statis untuk menolak `export * from`. Untuk komponen internal slice yang berada di folder yang sama, **jangan** meng-import lewat `../index.ts` guna mencegah circular dependency.
3. **Pemisahan jalur masuk server vs client.** Bila sebuah slice memang memerlukan helper server sekaligus komponen UI interaktif, pisahkan pintu masuknya secara tegas (misalnya `src/server/dal/<domain>-dal.ts` bertanda `import 'server-only'` untuk kode server, sedangkan `src/entities/<domain>/index.ts` hanya mengekspor kode murni universal). Alternatif lain di paket internal monorepo adalah memakai field `exports` pada `package.json` dengan sub-path eksplisit (`./server`, `./client`, `./types`).
4. **Alias path TypeScript yang selaras dengan lapisan.** Definisikan path alias di `tsconfig.json` (`@/app/*`, `@/features/*`, `@/entities/*`, `@/shared/*`, `@/server/*`) agar import lintas lapisan tidak berubah menjadi deretan `../../../../` yang rapuh saat file dipindah. Ingat bahwa aturan boundary harus memeriksa baik import relatif maupun alias `@/`.
5. **Integrasi alat analisis AST di CI.** Naikkan skrip regex ringan menjadi alat berbasis AST seperti `eslint-plugin-boundaries`, `@nx/enforce-module-boundaries` (bila memakai Nx), atau `dependency-cruiser`. Aktifkan deteksi circular dependency transitif sehingga tidak ada siklus tersembunyi `A -> B -> C -> A`.
6. **Governance berbasis `CODEOWNERS` dan ADR.** Pasangkan direktori lapisan dengan file `.github/CODEOWNERS`—misalnya `src/server/dal/` dan `src/shared/` memerlukan review dari tech lead atau platform guild, sedangkan `src/features/checkout-qris/` dimiliki penuh oleh squad Checkout. Setiap keputusan menambah lapisan baru (seperti memperkenalkan `src/widgets/`) atau mengecualikan aturan boundary wajib didokumentasikan dalam [ADR (Architecture Decision Record)](../../../05-lampiran/glosarium.md#adr).
7. **Invarian domain dan format mata uang.** Di NusaMarket, semua nominal harga, ongkos kirim, diskon, dan pajak disimpan serta dihitung sebagai integer Rupiah. Saat memformat untuk tampilan di `src/entities/` atau `src/shared/`, gunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` di tingkat modul sehingga konsisten di server SSR maupun hydration browser tanpa mismatch locale.
8. **Pantau metrik kesehatan arsitektur secara berkala.** Ukur jumlah pelanggaran boundary allowlist (harus turun menuju nol), jumlah circular dependency (target `0`), ukuran First Load JS per rute SEO-critical, dan rasio file di `src/app/` yang melebihi ambang batas baris (misalnya `page.tsx` di atas 120 baris menjadi sinyal bahwa ada logika bisnis yang perlu diekstrak ke `src/features/`).

> [!IMPORTANT]
> **Di production:** Jalankan pemeriksaan boundary (`pnpm run lint:boundaries` atau aturan ESLint `eslint-plugin-boundaries` berbasis AST) berdampingan dengan `tsc --noEmit` di pre-commit hook dan CI sebagai branch protection wajib agar pelanggaran arah ketergantungan maupun kebocoran import `server/dal` dari file `"use client"` langsung gagal sebelum Pull Request direview. Jangan pernah membiarkan `next build` menjadi satu-satunya garis pertahanan, karena proyeksi field sensitif (`supplierCostIdr`) dan coupling lintas fitur tidak akan menggagalkan build secara otomatis.

---

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan arsitektur yang paling sering terjadi pada proyek Next.js App Router saat tim mencoba merapikan folder tanpa disiplin boundary yang utuh.

### 1. Barrel file `export *` yang mencampur `"server-only"` dan `"use client"`

Sebuah tim ingin membuat pengalaman import "serba satu pintu" untuk domain produk dengan menaruh seluruh ekspor di `src/entities/product/index.ts`.

**Kode salah:**

```ts
// Ilustrasi: anti-pattern barrel campuran runtime
export * from './model';
export * from './catalog-dal'; // memuat import 'server-only'
export * from './wishlist-button'; // memuat 'use client'
```

**Akibatnya:** Ketika komponen Client di fitur keranjang hanya melakukan `import type { ProductEntity } from '@/entities/product'`, atau meng-import fungsi kecil `formatIdr`, resolver bundler tetap memeriksa seluruh isi barrel file. Hal ini memicu error build *You're importing a component that needs server-only*, merusak tree-shaking, dan dalam skenario tanpa `server-only` berisiko menyeret kode backend beserta dependensinya ke JavaScript browser.

**Kode benar:**

```ts
// Ilustrasi: pisahkan pintu masuk murni/universal dari DAL server-only
// File: src/entities/product/index.ts
export { formatIdr, type ProductEntity } from './model';

// File: src/server/dal/catalog-dal.ts (di-import hanya oleh Server Component / Route Handler)
import 'server-only';
export { listPublicProductsFromDal } from './queries';
```

> [!WARNING]
> **Jebakan:** Jangan pernah mengekspor ulang fungsi `"server-only"` dan komponen `"use client"` dari satu `index.ts` yang sama—baik secara langsung maupun melalui `export *` bertingkat. Pisahkan selalu pintu masuk `src/server/dal/` dari Public API slice UI maupun domain murni.

### 2. Import terbalik `entities/` → `features/` dan coupling silang antar-fitur

Ketika squad terburu-buru menambahkan label promo di `ProductEntity`, seorang developer meng-import fungsi hitung promo dari slice `features/promo-campaign/` ke dalam `entities/product/model.ts`.

**Kode salah:**

```ts
// Ilustrasi: src/entities/product/model.ts melanggar arah FSD
import { applyFlashSale } from '../../features/promo-campaign/flash-sale';

export function getDisplayPrice(priceIdr: number): number {
  return applyFlashSale(priceIdr);
}
```

**Akibatnya:** Lapisan domain dasar (`entities/product`) kini terikat pada fitur kampanye sementara yang berubah setiap minggu. Saat `features/promo-campaign` juga meng-import tipe `ProductEntity` dari `entities/product`, terciptalah circular dependency. Menguji model produk atau memakainya di layanan editorial (`editorial.nusamarket.test`) kini ikut menyeret logika flash sale yang tidak relevan.

**Kode benar:**

```ts
// Ilustrasi: jaga entities murni dan komposisikan fitur di lapisan atas
// src/entities/product/model.ts tetap tidak tahu-menahu soal flash sale
// src/app/katalog/page.tsx merangkai entity + fitur promo
import { formatIdr } from '@/entities/product';
import { applyFlashSale } from '@/features/promo-campaign';
import { listPublicProductsFromDal } from '@/server/dal/catalog-dal';

export async function KatalogPage() {
  const products = await listPublicProductsFromDal();
  return products.map((item) => ({
    ...item,
    labelHarga: formatIdr(applyFlashSale(item.priceIdr)),
  }));
}
```

### 3. Mengembalikan baris database mentah dari DAL ke RSC/Client Component

Engineer sering mengandalkan TypeScript structural typing dan berasumsi memberi return type `Promise<ProductEntity[]>` sudah cukup untuk menyembunyikan kolom sensitif.

**Kode salah:**

```ts
// Ilustrasi: TypeScript lolos compile, tetapi field internal tetap bocor di runtime
import 'server-only';
import type { ProductEntity } from '../../entities/product';

export async function listPublicProductsFromDal(): Promise<readonly ProductEntity[]> {
  const rows = await db.product.findMany(); // memuat supplierCostIdr dan internalNotes
  return rows;
}
```

**Akibatnya:** Meskipun IDE tidak menampilkan `supplierCostIdr` pada autocomplete konsumen, objek JavaScript saat runtime tetap menyimpan properti tersebut. Begitu objek ini dioper sebagai props ke komponen `"use client"`, React akan menserialisasi seluruh properti termasuk harga modal supplier ke HTML respons SSR dan payload RSC yang bisa dibaca siapa saja di browser.

**Kode benar:**

```ts
// Ilustrasi: lakukan proyeksi DTO eksplisit (allowlist field publik)
import 'server-only';
import type { ProductEntity } from '../../entities/product';

export async function listPublicProductsFromDal(): Promise<readonly ProductEntity[]> {
  const rows = await db.product.findMany();
  return rows.map(({ id, name, category, priceIdr }) => ({
    id,
    name,
    category,
    priceIdr,
  }));
}
```

### 4. `page.tsx` gemuk (*fat route*) dengan campuran validasi, akses DB, dan UI interaktif

Pada proyek lama yang baru pindah ke App Router, banyak engineer menaruh seluruh kode halaman—dari parsing `searchParams`, akses API backend, format mata uang, hingga state keranjang—dalam satu file `src/app/katalog/page.tsx` sepanjang ratusan baris.

**Kode salah:**

```tsx
// Ilustrasi: seluruh lapisan dilebur ke satu file rute
export default async function KatalogPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const params = await searchParams;
  const res = await fetch('https://api.nusamarket.test/internal/products', {
    headers: { 'x-internal-key': process.env.INTERNAL_KEY ?? '' },
  });
  const raw = await res.json();
  const filtered = params.cat
    ? raw.filter((p: any) => p.category === params.cat.trim().toLowerCase())
    : raw;

  return (
    <main>
      {filtered.map((p: any) => (
        <div key={p.id}>{p.name} - Rp {p.priceIdr}</div>
      ))}
    </main>
  );
}
```

**Akibatnya:** Kredensial `INTERNAL_KEY` tersebar di halaman, tanpa proyeksi DTO, logika filter sulit di-unit-test tanpa me-render `page.tsx`, dan rawan copy-paste lintas rute.

**Kode benar:** Pisahkan tanggung jawab seperti pada `./kode/src/app/page.tsx`—ambil data melalui `listPublicProductsFromDal()` di `src/server/dal/`, proses penyaringan melalui `filterProductsByCategory()` di `src/features/catalog-filter/`, format nominal dengan `formatIdr()` di `src/entities/product/`, dan biarkan `page.tsx` fokus merangkai UI dan batas `<Suspense>`.

---

## Di dunia nyata

Bayangkan skenario pertumbuhan **NusaMarket** dalam satu tahun operasional. Platform ini mengelola dua jalur lalu lintas utama di domain fiktif `*.nusamarket.test`: etalase e-commerce SEO-critical (`www.nusamarket.test`) yang menampilkan ribuan produk kopi, kriya, dan kuliner Nusantara, serta kanal artikel review (`editorial.nusamarket.test`) yang mengarahkan pembaca langsung ke halaman checkout QRIS sandbox (`checkout.nusamarket.test`).

Pada kuartal pertama, ketika tim masih terdiri dari 5 engineer, seluruh aplikasi berjalan mulus dalam struktur klasik `src/app/`, `src/components/`, dan `src/utils/helpers.ts`. Memasuki kuartal kedua, perusahaan berkembang menjadi empat squad paralel: Squad Catalog & Discovery, Squad Editorial & Review, Squad Cart & Checkout, serta Squad Platform Architecture. Tanpa batas modul tegas, tanda-tanda kemacetan mulai terasa setiap minggu:

- **Friksi PR harian:** `src/utils/helpers.ts` telah membengkak menjadi lebih dari 1.400 baris berisi campuran pemformatan Rupiah, utilitas `cookies()` untuk sesi keranjang, dan helper `window.scrollTo` untuk navigasi artikel. Hampir setiap PR mengalami merge conflict di file yang sama.
- **Kegagalan build menjelang kampanye:** saat Squad Editorial meng-import helper kecil `formatReadTime` dari barrel `src/components/index.ts`, bundler tiba-tiba gagal di pipeline rilis karena ada satu file baru di barrel tersebut yang meng-import utilitas server-side pembacaan header otorisasi.
- **Hampir terjadi insiden keamanan data:** dalam audit pra-rilis, tim menemukan bahwa objek produk yang di-fetch langsung oleh `page.tsx` ikut mengirim field internal margin supplier ke komponen kartu ulasan `"use client"` sehingga terlihat di HTML awal halaman produk.

Menanggapi situasi tersebut, Squad Platform Architecture memfasilitasi migrasi arsitektur selama dua kuartal tanpa menghentikan rilis fitur:

1. **Minggu 1–2 (Penetapan kontrak & pagar otomatis):** menulis ADR singkat mengenai hierarki empat lapisan (`app` → `features` → `entities` → `shared`) ditambah `src/server/dal/`, memasang skrip pemeriksaan boundary di CI dengan mode *allowlist baseline* (hanya memblokir pelanggaran baru, tidak memaksa perbaikan ratusan file lama sekaligus).
2. **Minggu 3–6 (Pembersihan `utils/` dan isolasi DAL):** memecah `utils/helpers.ts` menjadi tiga tujuan (`src/entities/`, `src/server/dal/` bertanda `server-only`, dan `src/features/`), serta menutup semua endpoint produk dengan proyeksi DTO eksplisit yang diuji otomatis oleh Vitest agar field seperti `supplierCostIdr` tidak pernah lolos.
3. **Kuartal berikutnya (Konsolidasi slice & disiplin Public API):** memindahkan logika dari `page.tsx` yang gemuk ke slice `src/features/catalog-filter/`, `src/features/cart-actions/`, dan `src/features/qris-checkout/`, lalu mengganti seluruh `export *` pada `index.ts` menjadi named export eksplisit.

**Trade-off yang harus diterima secara sadar:** arsitektur berlapis menuntut lebih banyak file kecil dan sedikit usaha ekstra saat membuat fitur baru (membuat folder slice dan `index.ts`). Pada prototipe sekali pakai atau aplikasi internal berumur pendek dengan dua halaman, FSD lengkap justru menjadi *over-engineering*. Namun bagi platform multi-squad berumur panjang seperti NusaMarket, investasi awal ini terbayar melalui penurunan konflik merge lintas tim, penghapusan kegagalan build akibat kebocoran import Server/Client, serta pengujian logika bisnis yang tetap cepat dalam milidetik tanpa perlu mengangkat seluruh aplikasi Next.js.

---

## Latihan

Keempat latihan berikut terhubung langsung dengan subfolder verifikasi di `./solusi/latihan-1` hingga `./solusi/latihan-4`. Kerjakan masing-masing implementasi secara mandiri sebelum membandingkan dengan solusi referensi.

1. **`[Dasar]` Latihan 1 — Validator Arah Ketergantungan FSD (`solusi/latihan-1`)**  
   Implementasikan fungsi `isAllowedLayerImport(from, to)` pada `src/fsd-order.ts` untuk memodelkan urutan ketergantungan `app` → `features` → `entities` → `shared` dengan peringkat numerik (`app: 3`, `features: 2`, `entities: 1`, `shared: 0`). Pastikan import menurun dan sejajar diizinkan sementara import terbalik (misalnya `entities` → `features`) ditolak.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1` lulus (`test/fsd-order.test.ts` mengonfirmasi `isAllowedLayerImport('features', 'entities') === true` dan `isAllowedLayerImport('entities', 'features') === false`). Untuk tantangan tambahan, coba perluas di salinan lokal Anda agar juga memvalidasi larangan import silang antar-slice `features/a` → `features/b`.

2. **`[Dasar]` Latihan 2 — Detektor Pelanggaran Boundary Server/Client (`solusi/latihan-2`)**  
   Buat fungsi `hasClientToDalLeak(source)` pada `src/server-client-guard.ts` yang menerima string isi kode sumber TypeScript/TSX dan mengembalikan `true` apabila berkas tersebut memiliki direktif `'use client'` atau `"use client"` sekaligus meng-import jalur `server/dal`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2` lulus (`test/server-client-guard.test.ts` memverifikasi bahwa file dengan `'use client'` dan import `../../server/dal/x` mengembalikan `true`, sedangkan file Server Component tanpa direktif `'use client'` mengembalikan `false`).

3. **`[Menengah]` Latihan 3 — Auditor Barrel File Lintas Boundary (`solusi/latihan-3`)**  
   Implementasikan fungsi `hasWildcardReexport(indexContent)` pada `src/barrel-audit.ts` yang mendeteksi pola `export * from` berisiko pada barrel file `index.ts` namun tetap menerima named export eksplisit seperti `export { formatIdr } from './model';`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3` lulus (`test/barrel-audit.test.ts` memastikan `export * from './dal';` bernilai `true` dan `export { formatIdr } from './model';` bernilai `false`). Pastikan ekspresi reguler tidak salah menandai perkalian aritmatika atau komentar yang kebetulan memuat tanda bintang.

4. **`[Tantangan]` Latihan 4 — Klasifikasi Migrasi `utils/` Monolitik (`solusi/latihan-4`)**  
   Tulis fungsi `classifyLegacyUtilSymbol(uses)` pada `src/utils-splitter.ts` untuk memetakan setiap jenis dependensi simbol dari `utils/helpers.ts` warisan (`'cookies-or-db'`, `'pure-domain'`, atau `'window-dom'`) secara exhaustiveness-checked ke target lapisan arsitektur yang tepat (`'src/server/dal'`, `'src/entities'`, atau `'src/features'`).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4` lulus (`test/utils-splitter.test.ts` membuktikan ketiga kategori terpetakan masing-masing ke `src/server/dal`, `src/entities`, dan `src/features`), dan sebagai latihan lanjutan terapkan pemetaan tersebut pada satu file utilitas legacy di proyek Anda lengkap dengan test proyeksi DTO serta pengecekan `pnpm run lint:boundaries`.

Jalankan seluruh verifikasi otomatis modul dan keempat solusi dari dalam folder `kode/` dengan PowerShell:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

---

## Ringkasan

- Arsitektur Next.js App Router berskala besar menuntut **dua sumbu boundary sekaligus**: hierarki vertikal FSD (`app` → `features` → `entities` → `shared`) dan isolasi runtime horizontal (`server-only` DAL vs kode universal murni vs `"use client"`).
- Menjaga `src/app/` tetap tipis sebagai routing shell memudahkan perubahan URL, memisahkan metadata/layout dari logika bisnis, dan mempercepat unit test di `src/features/` serta `src/entities/`.
- Setiap slice mengekspos **Public API (`index.ts`)** menggunakan named export eksplisit (`export { ..., type ... }`); hindari barrel file `export *` yang berisiko merusak tree-shaking, memicu circular dependency, atau menarik kode `server-only` ke graf Client bundle.
- `src/server/dal/` wajib dilindungi `import 'server-only';` **sekaligus** melakukan proyeksi DTO eksplisit agar properti internal seperti `supplierCostIdr` tidak bocor melewati batas serialisasi RSC ke browser.
- Kesepakatan arsitektur tidak cukup ditulis di dokumen; tegakkan secara otomatis lewat `scripts/check-boundaries.mjs` (dan di production melalui tool berbasis AST seperti `eslint-plugin-boundaries` atau `dependency-cruiser`) di pre-commit hook dan CI.
- Dalam pengujian unit Vitest 5, gunakan alias `server-only` ke stub kosong (`test/server-only-mock.ts`) agar tripwire bundler tetap utuh saat `next build` namun DAL tetap mudah diuji di lingkungan Node.js.
- Untuk proyek warisan (`pages/`, `components/` datar, atau `utils/helpers.ts` campuran), gunakan migrasi bertahap berbasis Strangler Fig dan allowlist ratchet—pecah simbol murni ke `entities/`, akses I/O sensitif ke `server/dal/`, dan logika DOM ke `features/`.

---

## Referensi resmi

- [Feature-Sliced Design — Documentation & Layer Specification](https://feature-sliced.design/docs/get-started/overview) — Spesifikasi resmi lapisan, slice, Public API, dan aturan isolasi arah ketergantungan FSD.
- [Next.js Docs — App Router Project Structure & Server/Client Composition Patterns](https://nextjs.org/docs/app/getting-started/project-structure) — Panduan resmi penataan direktori App Router, kolokasi, serta pemisahan modul `server-only` dan Data Access Layer.
- [Next.js Docs — Data Security Guide](https://nextjs.org/docs/app/guides/data-security) — Rekomendasi resmi arsitektur DAL, proyeksi DTO, dan perlindungan data sensitif pada React Server Components.
- [React Docs — `'use client'` Directive](https://react.dev/reference/rsc/use-client) — Dokumentasi batas eksekusi modul Client Component dalam graf React Server Components.
- [Vitest Docs — Configuration & Resolve Alias](https://vitest.dev/config/) — Referensi konfigurasi alias modul seperti stub `server-only` untuk pengujian unit di lingkungan Node.js.

---

## Checkpoint capstone

- [x] Struktur kode memisahkan `app/` tipis dari `features/`, `entities/`, dan `server/dal/` dengan penegakan aturan import lintas boundary pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).
- [ ] Seluruh Public API `index.ts` di repositori capstone menggunakan named export eksplisit tanpa wildcard `export *` yang mencampur boundary Server/Client.
- [ ] Pemeriksaan boundary otomatis (`lint:boundaries`) dan unit test proyeksi DTO DAL telah terintegrasi sebagai syarat lulus pada pipeline CI sebelum merge ke branch utama.

---

← [17 · Error handling, observability & monitoring web](../../bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [19 · Design patterns & clean architecture di frontend](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) →
