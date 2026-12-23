# Modul 04 · Dependency Sharing & Code Reuse

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam  
> **Prasyarat:** Memahami Server Component vs Client Component (Modul 01–03).

Modul ini membedah cara berbagi dependency, logika akses data, dan state UI secara aman di arsitektur Next.js 16 App Router tanpa mengorbankan keamanan server maupun ukuran client bundle. Anda akan mempelajari isolasi modul dengan `server-only`, penyaringan DTO publik di [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer), deduplikasi query per HTTP request memakai `React.cache()`, serta penempatan Context Provider pada subtree Client agar SSR halaman tetap utuh.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan mengapa batas eksekusi Server Component dan Client Component mengubah cara kita berbagi modul, state, dan kredensial di Next.js 16 App Router dibanding aplikasi SPA tradisional.
2. Mengonfigurasi isolasi modul sensitif dengan paket `server-only` serta merancang mapper DTO publik agar kolom internal seperti `supplierCostIdr` tidak pernah bocor ke payload RSC (`BR-04`).
3. Membedakan cakupan hidup memoization per HTTP request dengan `React.cache()` dari caching lintas request (seperti Cache Components `"use cache"`), sekaligus mengimplementasikan deduplikasi query agar `layout.tsx`, `generateMetadata`, dan `page.tsx` tidak memanggil database berulang kali.
4. Membuat Context Provider bertanda `'use client'` memakai pola slot `{children}` untuk menjaga komponen anak tetap di-render di server sementara daun interaktif tetap dapat mengonsumsi context.
5. Mengonfigurasi alias `server-only` di `vitest.config.ts` dan menguji fungsi DAL serta Context Provider menggunakan Vitest 5 dan Testing Library tanpa melemahkan proteksi build produksi Next.js.
6. Memigrasi pola prop drilling hasil `getServerSideProps` di Pages Router legacy menuju pemanggilan DAL terpusat yang ter-deduplikasi.

---

## Konsep

### Masalah yang diselesaikan

Pada SPA React klasik, seluruh kode berjalan di satu runtime: browser. Mengimpor `fetchProducts()` dari `src/lib/api.ts` atau membungkus `<App />` dengan `<CartProvider>` tidak menimbulkan risiko kebocoran kredensial server maupun hilangnya SSR.

Arsitektur [RSC](../../../05-lampiran/glosarium.md#rsc) di [App Router](../../../05-lampiran/glosarium.md#app-router) membalik asumsi tersebut. Satu proyek Next.js memuat dua runtime dalam satu graf modul TypeScript: server Node.js (dengan akses database, secret, dan kredensial payment gateway) dan browser yang sepenuhnya publik. Pergeseran ini melahirkan empat masalah nyata pada NusaMarket (`nusamarket.test`):

1. **Kebocoran lintas boundary.** Satu baris `import` dari komponen `'use client'` ke utilitas server dapat menarik logika privat ke client bundle atau menggagalkan kompilasi. Lebih berbahaya lagi, [Server Component](../../../05-lampiran/glosarium.md#server-component) dapat secara tidak sengaja mengirim row database utuh—termasuk harga modal supplier (`supplierCostIdr`)—sebagai props ke [Client component](../../../05-lampiran/glosarium.md#client-component) sehingga ikut terserialisasi di payload RSC.
2. **Duplikasi query akibat kolokasi data.** App Router mendorong pengambilan data langsung di komponen yang membutuhkannya. Tanpa deduplikasi per request, `layout.tsx`, `generateMetadata`, dan `page.tsx` akan mengeksekusi query yang identik berulang kali dalam satu kunjungan halaman.
3. **Polusi `'use client'` pada pohon layout.** Karena `createContext` dan `useState` hanya berjalan di boundary Client, menaruh `'use client'` di `RootLayout` akan menarik komponen yang diimpor langsung ke client bundle dan mematikan metadata/query Server.
4. **Gesekan pengujian otomatis.** Paket `server-only` sengaja melempar error di luar kondisi ekspor `react-server`. Tanpa konfigurasi alias di Vitest 5, pengujian unit DAL gagal sebelum assertion dijalankan—menggoda pengembang menghapus `import 'server-only';` yang justru menjadi pagar pengaman utama `next build`.

Intinya: **code reuse di App Router bukan sekadar mengurangi duplikasi baris, melainkan menjaga batas eksekusi (execution boundary) yang eksplisit.**

### Arsitektur batas modul: `"server-only"` dan Data Access Layer (DAL)

Di Next.js, lapisan tempat pengambilan data sensitif, verifikasi sesi, dan transformasi skema dipusatkan disebut [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) (DAL). Namun penamaan folder `src/server/` saja tidak melindungi apa pun karena bundler mengikuti graf `import`, bukan konvensi nama direktori.

Paket `server-only` menegakkan kontrak tersebut pada waktu kompilasi memakai *conditional exports* di `package.json`:

- Pada graf Server Component (kondisi `react-server`), `import 'server-only';` teresolusi ke modul kosong tanpa overhead runtime.
- Pada graf Client Component (tanpa `react-server`), impor tersebut teresolusi ke modul yang langsung melempar error saat build sehingga `next build` gagal seketika bila ada impor salah arah.

```mermaid
flowchart LR
    A["layout.tsx / page.tsx (Server Component)"] -->|"Panggil getPublicCatalogCached()"| B["product-dal.ts ('server-only' + React.cache)"]
    B -->|"Filter supplierCostIdr (BR-04)"| C["PublicProductDto[]"]
    C -->|"Props terserialisasi aman"| D["Client Component (Pulau Interaktif)"]
    D -.->|"Import langsung DITOLAK next build"| B
```

Aliran **data** berupa `PublicProductDto[]` yang sudah disaring boleh melewati batas menuju Client, tetapi aliran **dependency** (`import` langsung) dari Client ke `product-dal.ts` selalu ditolak. Untuk utilitas khusus browser (`window`, Web Storage) tersedia pasangan `client-only`, sedangkan helper murni seperti formatter `Intl.NumberFormat('id-ID', ...)` bersifat isomorphic sehingga aman di kedua sisi tanpa direktif.

### Kontrak DTO publik dan perlindungan kebocoran data RSC

Penanda `server-only` mencegah **kode** server masuk ke browser, bukan mencegah **nilai kembalian** fungsi ikut terkirim ke browser. Setiap prop dari Server Component ke Client Component diserialisasi ke HTML dan RSC payload yang dapat dibaca via tab Network. Sesuai aturan bisnis `BR-04` NusaMarket, data internal seperti `supplierCostIdr` atau margin vendor tidak boleh pernah ikut terserialisasi.

Mengapa mapper *allowlist* jauh lebih aman daripada *denylist* (`const { supplierCostIdr, ...safe } = row`)?

- **Denylist gagal terbuka (*fail-open*).** Ketika tim backend menambah kolom `vendorBankAccount`, kode destructuring lama otomatis meloloskannya ke browser tanpa error TypeScript.
- **Allowlist gagal aman (*fail-closed*).** Dengan memetakan field satu per satu ke tipe `PublicProductDto` sebagai [ACL](../../../05-lampiran/glosarium.md#acl) tipis, kolom database baru tidak pernah keluar ke browser sampai pengembang secara sadar mendaftarkannya.

```ts
// Ilustrasi: kontrak allowlist DTO + formatter integer Rupiah (BR-02)
export interface PublicCatalogCardDto {
  readonly id: string;
  readonly name: string;
  readonly retailPriceIdr: number;
}

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amountIdr: number): string {
  return idrFormatter.format(amountIdr);
}
```

Selain menjaga keamanan, DTO ramping mengecilkan payload RSC dan mempercepat [Hydration](../../../05-lampiran/glosarium.md#hydration). Bila banyak entitas memakai ID `string`, padukan DTO dengan [Branded type](../../../05-lampiran/glosarium.md#branded-type) (`ProductId` vs `OrderId`) agar salah argumen tertangkap TypeScript 7. Untuk proyek besar, Next.js juga mengenal API React Taint (`taintObjectReference`, `taintUniqueValue`) sebagai lapis tambahan, meski mapper allowlist tetap menjadi pertahanan utama yang paling deterministik.

### Deduplikasi per HTTP request dengan `React.cache()` vs caching lintas request

Di App Router, `layout.tsx`, `generateMetadata`, dan `page.tsx` kerap membutuhkan katalog yang sama. Tanpa deduplikasi, satu kunjungan ke `https://nusamarket.test/` bisa memicu beberapa query database identik.

`React.cache()` menyediakan [Memoization](../../../05-lampiran/glosarium.md#memoization) yang terikat pada **satu siklus HTTP request**. Saat `getPublicCatalogCached()` pertama kali dipanggil dalam request tersebut, React mengeksekusi loader dan menyimpan `Promise` hasilnya di penyimpanan terisolasi milik request itu (berbasis konteks asinkron Node.js). Pemanggilan berikutnya dengan argumen identik langsung menerima `Promise` atau hasil yang sama.

Hal penting yang perlu diperhatikan: `React.cache()` membandingkan argumen memakai `Object.is`. Argumen primitif (`'NM-101'`, angka) selalu menghasilkan cache hit bila nilainya sama, sedangkan objek literal baru (`{ category: 'kopi' }`) selalu menghasilkan referensi baru sehingga **cache selalu miss**. Pecahlah argumen menjadi nilai primitif yang stabil.

| Mekanisme | Cakupan hidup | Dipakai untuk | Catatan |
|---|---|---|---|
| `React.cache()` | Satu HTTP request | Deduplikasi fungsi DAL/ORM lintas `layout.tsx`, `generateMetadata`, dan `page.tsx` | Aman untuk data per-user dan query database non-`fetch` |
| Memoization `fetch()` | Satu HTTP request (`GET`/`HEAD`) | Deduplikasi panggilan HTTP eksternal identik | Tidak berlaku untuk SDK database langsung |
| [Cache Components](../../../05-lampiran/glosarium.md#cache-components) (`"use cache"`) | Lintas request & lintas pengguna | Shell katalog dan artikel editorial publik | Jangan men-cache data privat sesi tanpa kunci tepat |

`React.cache()` **bukan** cache lintas pengguna; pengunjung kedua tetap memicu satu eksekusi DAL kecuali dilapisi `"use cache"` (`cacheTag`), Redis, atau CDN. Mental model internalnya mirip `Map` yang dibuat baru pada setiap request:

```ts
// Ilustrasi mental model deduplikasi per request (bukan untuk disimpan global)
function withRequestScope<K, V>(loader: (key: K) => Promise<V>) {
  const perRequestStore = new Map<K, Promise<V>>();
  return (key: K): Promise<V> => {
    const cached = perRequestStore.get(key);
    if (cached) return cached;
    const pending = loader(key);
    perRequestStore.set(key, pending);
    return pending;
  };
}
```

Ketika dua komponen memanggil fungsi ini secara paralel lewat `Promise.all`, pemanggilan kedua langsung berbagi `Promise` yang sama sebelum query pertama selesai.

### Pembagian state UI lewat Context Provider pada subtree Client

State interaktif seperti jumlah item keranjang sementara atau preferensi mata uang tampilan perlu dibagikan lintas cabang komponen via `createContext` dan `useContext`. Karena API tersebut membutuhkan `'use client'`, banyak pemula khawatir menaruh `CartProvider` di `RootLayout` akan mengubah seluruh halaman menjadi Client Component.

Jawabannya **tidak**, bila Anda memakai pola slot `{children}` ([Dependency injection](../../../05-lampiran/glosarium.md#dependency-injection) lewat JSX):

1. `RootLayout` (`src/app/layout.tsx`) tetap Server Component tanpa `'use client'`.
2. `HomePage` diteruskan melalui prop `children`, bukan diimpor dari dalam `cart-provider.tsx`.
3. Karena batas Client mengikuti arah `import` modul, `HomePage` tetap dieksekusi di server dan memanggil `getPublicCatalogCached()`.
4. `CartProvider` hanya me-render slot `{children}` apa adanya sementara daun `CartBadgeButton` mengonsumsi state via `useContext`.

```mermaid
flowchart TB
    subgraph Server ["Lingkungan Server (tidak masuk JS bundle)"]
        RL["RootLayout (layout.tsx)"]
        HP["HomePage (page.tsx) - async Server Component"]
        DAL["product-dal.ts ('server-only')"]
        HP -->|"await getPublicCatalogCached()"| DAL
    end
    subgraph Client ["Boundary Client ('use client')"]
        CP["CartProvider (cart-provider.tsx)"]
        CB["CartBadgeButton (useContext)"]
    end
    RL -->|"Render & kirim slot children"| CP
    RL -.->|"Elemen RSC terserialisasi"| HP
    CP -->|"Menempatkan slot {children}"| HP
    HP -->|"Me-render daun interaktif"| CB
```

Batasi cakupan provider sedekat mungkin dengan fitur terkait. Provider khusus `/checkout` layak ditempatkan di `app/checkout/layout.tsx` agar halaman artikel editorial `/articles/[slug]` tidak mengunduh JavaScript yang tidak diperlukan.

### Berbagi kode utilitas murni, barrel file, dan kebersihan dependency

Saat repository membesar, jaga tiga kebiasaan berikut agar dependency tetap bersih:

1. **Pisahkan helper isomorphic dari kode spesifik runtime.** Jangan mencampur pemformat Rupiah dengan akses `window.location` atau `node:fs` dalam satu file.
2. **Hindari [Barrel file](../../../05-lampiran/glosarium.md#barrel-file) campuran.** File `index.ts` yang mengekspor ulang simbol `'server-only'` bersama `'use client'` memicu [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency), merusak [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking), dan rawan menggagalkan build lintas boundary.
3. **Pisahkan `dependencies` dan `devDependencies` secara disiplin.** Paket runtime (`server-only`, `next`, `react`) masuk `dependencies`; alat uji (`vitest`, `jsdom`, `typescript`) masuk `devDependencies`. Penggunaan pnpm 10+ mencegah *phantom dependency* secara default.

### Legacy Bridge Note

Untuk tim yang masih mengoperasikan **Pages Router** (`pages/`), berikut peta transisi menuju arsitektur App Router:

- **`getServerSideProps` / `getStaticProps` / `getInitialProps` → DAL ber-`React.cache()`:** Alih-alih mengambil seluruh data di puncak halaman lalu melakukan *prop drilling* lima lapis, ekstrak query ke `src/server/*-dal.ts` bertanda `'server-only'`. Selama migrasi, gunakan helper jembatan untuk mengekstrak ID produk dari props legacy (Latihan 4) agar komponen bersarang dapat memanggil DAL langsung.
- **`pages/api/*` internal → pemanggilan DAL langsung:** Hindari memanggil `fetch('http://localhost:3000/api/...')` dari Server Component ke server sendiri. Panggil fungsi DAL langsung; sisakan Route Handler (`route.ts`) di `app/api/` khusus untuk konsumen eksternal seperti webhook QRIS sandbox, BFF, dan streaming SSE.
- **`middleware.ts` → `proxy.ts` + otorisasi di DAL:** Konvensi Next.js 16 menggantikan `middleware.ts` dengan `proxy.ts` untuk redirect optimistik, rewrite, dan injeksi header keamanan seperti CSP nonce. Jangan jadikan `proxy.ts` satu-satunya penjaga otorisasi; verifikasi ulang sesi di setiap fungsi DAL.
- **`_app.tsx` global wrapper → Provider di `layout.tsx`:** Pindahkan hanya provider lintas rute ke `src/app/layout.tsx` dengan pola `{children}`, dan turunkan provider fitur spesifik ke layout segmen turunannya.

---

## Praktik

Pada bagian praktik ini, kita akan menelusuri implementasi nyata di direktori `./kode/` yang membangun katalog NusaMarket aman dengan isolasi `server-only`, deduplikasi `React.cache()`, serta `CartProvider` pada subtree Client. Seluruh cuplikan kode berikut diambil persis dari berkas nyata proyek referensi sehingga Anda dapat memverifikasinya langsung di editor.

### Langkah 1 · Memahami struktur proyek referensi dan `package.json`

Proyek di `./kode/` dibangun memakai baseline Next.js 16.5.1, React 19.3.1, TypeScript 7.0.2 (`strict: true`), dan Vitest 5.1.2. Perhatikan bagaimana `server-only` dipasang di `dependencies`, sementara alat uji berada di `devDependencies`:

```json
{
  "name": "nusamarket-m04-dal-cache-context",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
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
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.15",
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

Konfigurasi Next.js di `./kode/next.config.ts` dibuat ringkas dengan `reactStrictMode: true` agar potensi side effect ganda dan bug lifecycle cepat terdeteksi selama development:

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

### Langkah 2 · Membangun Data Access Layer dengan `"server-only"` dan `React.cache()`

Buka berkas `./kode/src/server/product-dal.ts`. Berkas ini memperagakan tiga konsep inti secara bersamaan: isolasi modul dengan `import 'server-only';`, pemetaan allowlist ke `PublicProductDto` yang membuang `supplierCostIdr` (`BR-04`), dan pembungkusan query memakai `cache(...)` dari `react`.

```ts
// File: src/server/product-dal.ts
import 'server-only';
import { cache } from 'react';

interface RawProductRow {
  readonly id: string;
  readonly name: string;
  readonly retailPriceIdr: number;
  readonly supplierCostIdr: number;
}

export interface PublicProductDto {
  readonly id: string;
  readonly name: string;
  readonly retailPriceIdr: number;
}

let dbQueryCounter = 0;

const RAW_ROWS: readonly RawProductRow[] = [
  { id: 'NM-101', name: 'Kopi Arabika Gayo 250g', retailPriceIdr: 85000, supplierCostIdr: 52000 },
  { id: 'NM-102', name: 'Tenun Ikat Sikka', retailPriceIdr: 420000, supplierCostIdr: 290000 },
];

export function resetDalQueryCount(): void {
  dbQueryCounter = 0;
}

export function getDalQueryCount(): number {
  return dbQueryCounter;
}

export const getPublicCatalogCached = cache(async (): Promise<readonly PublicProductDto[]> => {
  dbQueryCounter += 1;
  return RAW_ROWS.map(({ id, name, retailPriceIdr }) => ({
    id,
    name,
    retailPriceIdr,
  }));
});
```

Perhatikan beberapa keputusan desain penting di file ini:

- Baris `interface RawProductRow` **tidak diekspor** sehingga konsumen di luar DAL tidak bergantung pada bentuk baris mentah database maupun tergoda membaca `supplierCostIdr`.
- Sebaliknya, `PublicProductDto` diekspor dengan modifikator `readonly` pada seluruh properti agar konsumen tidak memutasi objek hasil cache secara tidak sengaja.
- Fungsi `getPublicCatalogCached` hanya memilih tiga field publik (`id`, `name`, `retailPriceIdr`). Anda juga melihat counter sederhana `dbQueryCounter` beserta helper `getDalQueryCount()` dan `resetDalQueryCount()` agar pengujian dapat memverifikasi berapa kali query sungguh dieksekusi.
- Perlu diperhatikan, pada `page.tsx` di Langkah 4 kita akan melihat contoh pemformatan harga integer Rupiah yang sederhana; pada aplikasi produksi penuh kita disarankan memusatkan pemformatan uang memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar konsisten di seluruh komponen NusaMarket.

### Langkah 3 · Mengisolasi `CartProvider` di boundary Client

Selanjutnya, periksa `./kode/src/components/cart-provider.tsx`. Direktif `'use client';` di baris pertama (tepat di bawah komentar header file yang memang diizinkan sebelum direktif oleh Next.js/ECMAScript) menandai bahwa seluruh ekspor di file ini membentuk pulau Client.

```tsx
// File: src/components/cart-provider.tsx
'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

interface CartContextValue {
  readonly itemCount: number;
  readonly addOne: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [itemCount, setItemCount] = useState<number>(0);

  return (
    <CartContext.Provider value={{ itemCount, addOne: () => setItemCount((c) => c + 1) }}>
      {children}
    </CartContext.Provider>
  );
}

export function CartBadgeButton() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('CartBadgeButton wajib berada di dalam CartProvider.');
  }
  return (
    <button type="button" onClick={ctx.addOne} data-testid="cart-btn">
      Keranjang ({ctx.itemCount})
    </button>
  );
}
```

Amati bagaimana `CartContext` diinisialisasi dengan `null` lalu divalidasi di dalam `CartBadgeButton`. Alih-alih memakai nilai default palsu yang diam-diam menyembunyikan bug lupa memasang provider, pengecekan `if (!ctx) throw new Error(...)` langsung gagal secara eksplisit saat development dan test, sekaligus mempersempit tipe TypeScript dari `CartContextValue | null` menjadi `CartContextValue`.

### Langkah 4 · Menyusun `RootLayout` dan halaman katalog Server Component

Sekarang lihat bagaimana `./kode/src/app/layout.tsx` merangkai `CartProvider` di sekeliling slot `{children}` sambil tetap menjaga dirinya sebagai Server Component (tidak ada `'use client'` di `layout.tsx`):

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CartProvider } from '../components/cart-provider';

export const metadata: Metadata = {
  title: 'NusaMarket — Data Access Layer, cache() & Context Subtree',
  description: 'Isolasi server-only dan React cache() di Next.js 16',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
```

Metadata statis `export const metadata` tetap berfungsi penuh karena `layout.tsx` adalah Server Component—fitur ini akan langsung gagal dikompilasi seandainya Anda menaruh `'use client'` di baris atas `layout.tsx`.

Sementara itu, `./kode/src/app/page.tsx` adalah `async` Server Component yang langsung memanggil `getPublicCatalogCached()`, me-render daftar produk aman sebagai HTML SSR, lalu menyisipkan daun interaktif `<CartBadgeButton />`:

```tsx
// File: src/app/page.tsx
import { CartBadgeButton } from '../components/cart-provider';
import { getPublicCatalogCached } from '../server/product-dal';

export default async function HomePage() {
  const products = await getPublicCatalogCached();

  return (
    <main>
      <h1>NusaMarket · DAL Aman &amp; React cache()</h1>
      <ul data-testid="dal-catalog">
        {products.map((p) => (
          <li key={p.id}>
            {p.name} — Rp {p.retailPriceIdr.toLocaleString('id-ID')}
          </li>
        ))}
      </ul>
      <CartBadgeButton />
    </main>
  );
}
```

Alur eksekusinya sangat bersih: browser menerima HTML `<ul>` yang sudah terisi *Kopi Arabika Gayo 250g* dan *Tenun Ikat Sikka* sejak respons byte pertama tanpa satu pun panggilan `fetch` client maupun kebocoran kolom `supplierCostIdr`. Pada saat bersamaan, tombol `CartBadgeButton` di-hydrate di browser dan terhubung ke `CartProvider` milik `RootLayout`.

### Langkah 5 · Menyiapkan alias `server-only` untuk Vitest

Jika Anda mencoba menguji `src/server/product-dal.ts` langsung di Vitest tanpa konfigurasi khusus, Vitest akan melempar error karena paket `server-only` tidak melihat kondisi resolusi `react-server`. Solusinya adalah membuat stub modul kosong di `./kode/test/server-only-mock.ts`:

```ts
// File: test/server-only-mock.ts
export {};
```

Lalu mendaftarkannya lewat `resolve.alias` di `./kode/vitest.config.ts`:

```ts
// File: vitest.config.ts
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'server-only': fileURLToPath(new URL('./test/server-only-mock.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

Alias ini **hanya berlaku ketika Vitest berjalan**. Ketika Anda menjalankan `pnpm run build` (`next build`), Next.js tetap membaca paket `server-only` asli dari `node_modules` dan menegakkan blokir impor dari Client Component secara ketat. Pendekatan ini memadukan kecepatan unit test lokal dengan ketegasan validasi boundary produksi.

### Langkah 6 · Menulis dan memeriksa pengujian otomatis

Buka `./kode/test/dal-cache-context.test.tsx`. File pengujian ini memastikan dua kontrak terpenting modul berjalan sesuai rancangan: `supplierCostIdr` tidak pernah muncul pada DTO publik hasil DAL, dan `CartProvider` tetap me-render slot `children` sambil mendukung interaksi klik pada `CartBadgeButton`.

```tsx
// File: test/dal-cache-context.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CartBadgeButton, CartProvider } from '../src/components/cart-provider';
import {
  getDalQueryCount,
  getPublicCatalogCached,
  resetDalQueryCount,
} from '../src/server/product-dal';

afterEach(() => {
  cleanup();
  resetDalQueryCount();
});

describe('Modul 04 Next.js — server-only DAL, React cache() & Context Subtree', () => {
  it('menyaring supplierCostIdr (BR-04) dari DTO publik DAL', async () => {
    const items = await getPublicCatalogCached();
    expect(items.length).toBe(2);
    expect('supplierCostIdr' in (items[0] as unknown as Record<string, unknown>)).toBe(false);
    expect(getDalQueryCount()).toBe(1);
  });

  it('mempertahankan fungsi Context CartProvider pada subtree Client tanpa memblokir children', async () => {
    const user = userEvent.setup();
    render(
      <CartProvider>
        <p data-testid="ssr-child">Katalog SSR</p>
        <CartBadgeButton />
      </CartProvider>,
    );

    expect(screen.getByTestId('ssr-child').textContent).toBe('Katalog SSR');
    await user.click(screen.getByTestId('cart-btn'));
    expect(screen.getByTestId('cart-btn').textContent).toBe('Keranjang (1)');
  });
});
```

Perhatikan pembersihan `resetDalQueryCount()` di dalam `afterEach()`. Karena `dbQueryCounter` adalah state level modul, meresetnya setiap selesai satu skenario uji menjaga test tetap terisolasi dan deterministik apa pun urutan eksekusinya.

### Menjalankan dan menguji

Masuk ke folder `./kode/` di PowerShell, pasang dependency jika belum tersedia, jalankan suite pengujian Vitest, lalu jalankan skrip verifikasi menyeluruh `uji.ps1` yang memeriksa `next build`, `tsc --noEmit`, seluruh test `kode/` serta `solusi/latihan-1..4`, header `File:`, dan kelengkapan berkas modul:

```powershell
cd kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan pada [Vitest](../../../05-lampiran/glosarium.md#vitest) 5:

```text
> nusamarket-m04-dal-cache-context@1.0.0 test
> vitest run

 RUN  v5.1.2 .../04-dependency-sharing-dan-code-reuse/kode

 ✓ test/dal-cache-context.test.tsx (2 tests) 105ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  07:37:30
   Duration  2.06s
```

Dan keluaran akhir `pwsh -NoProfile -File .\uji.ps1` yang diharapkan ketika ketujuh pemeriksaan lulus:

```text
=== Menguji Modul 04 Next.js · Dependency Sharing & Code Reuse ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] server-only DAL, React cache() & Context Subtree terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 04 Next.js).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengembalikan seluruh objek row ORM/database dari Server Component ke Client Component. Petakan selalu ke DTO publik yang membuang field sensitif seperti `supplierCostIdr` (`BR-04`), dan tandai setiap modul DAL dengan `import 'server-only';` agar batas keamanan ditegakkan oleh compiler saat `next build`.

Untuk menjaga arsitektur berbagi dependency tetap tahan uji saat tim dan trafik aplikasi NusaMarket berkembang, ikuti konvensi produksi berikut:

1. **Kelompokkan DAL per domain fitur, bukan per tabel mentah.** Pisahkan `src/server/product-dal.ts`, `src/server/article-dal.ts`, dan `src/server/order-dal.ts`. Setiap fungsi baca yang dipakai lintas layout/halaman dibungkus `React.cache()`, sementara fungsi mutasi harus dieksekusi lewat [Server Actions](../../../05-lampiran/glosarium.md#server-actions) atau Route Handler yang memvalidasi sesi ulang dan idempotency key (`BR-03`).
2. **Gunakan parameter primitif di fungsi `React.cache()`.** Hindari menaruh objek konfigurasi `{ filter, sort }` atau `Date` baru sebagai argumen karena `React.cache()` memakai perbandingan referensi `Object.is`. Parameter primitif seperti `(category: string, page: number)` menjamin deduplikasi bekerja stabil.
3. **Verifikasi sesi dan hak akses di dalam DAL, bukan hanya di `proxy.ts`.** Meskipun `proxy.ts` berguna untuk redirect cepat di tepi routing, DAL adalah pintu terakhir sebelum data sensitif (seperti riwayat checkout pengguna atau data internal `MERCHANT_ADMIN`) keluar dari database. Ini juga selaras dengan kewajiban minimisasi data pada [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).
4. **Rancang Context Provider yang ringan dan sempit cakupannya.** Di `CartProvider`, pisahkan objek value atau gunakan `useMemo` + `useCallback` ketika provider mulai menampung banyak properti dan sering mengalami re-render pada aplikasi nyata. Bila state klien tumbuh kompleks dan melibatkan pembaruan frekuensi tinggi, pertimbangkan store per-tree (misalnya Zustand yang diinstansiasi melalui Context per komponen tree agar aman SSR, bukan singleton module-level di server).
5. **Hindari `export *` pada barrel file campuran.** Jangan pernah menggabungkan modul `'server-only'` dan modul `'use client'` di dalam satu `index.ts`. Impor simbol langsung dari berkas spesifiknya untuk menjaga kecepatan kompilasi, menghindari [Circular dependency](../../../05-lampiran/glosarium.md#circular-dependency), dan memaksimalkan [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking).
6. **Pertahankan format harga integer Rupiah (`BR-02`).** Simpan dan olah seluruh nilai uang (`retailPriceIdr`, `supplierCostIdr`, `discountIdr`) sebagai bilangan bulat Rupiah di DAL maupun state keranjang. Lakukan pemformatan ke string tampilan hanya di lapisan UI memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.
7. **Uji kontrak DTO secara otomatis di CI.** Tambahkan assertion negatif seperti `expect('supplierCostIdr' in dto).toBe(false)` atau validasi skema Zod ketat (`.strict()`) pada pengujian unit DAL sehingga penambahan field rahasia baru di model database tidak bisa lolos tanpa disadari ke produksi.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengimpor modul bertanda `'server-only'` langsung di Vitest tanpa alias akan melempar error runtime; gunakan alias `test/server-only-mock.ts` pada `vitest.config.ts` agar uji unit DAL tetap berjalan sementara `next build` menegakkan proteksi asli. Jangan pernah menghapus `import 'server-only';` dari file DAL hanya supaya pengujian cepat hijau.

### 1. Mengembalikan row database mentah langsung dari DAL ke Client Component

Kesalahan paling berbahaya dalam berbagi kode akses data adalah melewatkan objek baris ORM apa adanya demi menghemat penulisan tipe DTO.

```ts
// Salah: mengembalikan row database mentah (bisa membocorkan kolom baru kapan saja)
export async function getProductsUnsafe() {
  const rows = await db.product.findMany();
  return rows; // Memuat supplierCostIdr, vendorNote, dan kolom internal lain!
}
```

**Akibatnya:** Meskipun `supplierCostIdr` tidak pernah di-render di JSX pada komponen Client, Next.js tetap menserialisasinya di dalam payload RSC HTML/JSON. Siapa pun yang membuka Inspect Element atau `curl` pada `https://nusamarket.test/` dapat membaca harga modal seluruh katalog (`BR-04`), merusak posisi tawar bisnis NusaMarket.

```ts
// Benar: mapping allowlist eksplisit ke PublicProductDto + guard 'server-only'
import 'server-only';
import { cache } from 'react';

export interface PublicProductDto {
  readonly id: string;
  readonly name: string;
  readonly retailPriceIdr: number;
}

export const getPublicProducts = cache(async (): Promise<readonly PublicProductDto[]> => {
  const rows = await db.product.findMany({
    select: { id: true, name: true, retailPriceIdr: true },
  });
  return rows.map(({ id, name, retailPriceIdr }) => ({ id, name, retailPriceIdr }));
});
```

### 2. Memakai `Map` global tingkat modul untuk caching data di server

Sebagian pengembang mencoba membuat versi manual `React.cache()` dengan menaruh `const cacheMap = new Map()` di luar fungsi pada file DAL server.

```ts
// Salah: cacheMap tingkat modul hidup terus lintas request dan lintas pengguna!
const userCartCache = new Map<string, CartDto>();

export async function getCartCached(key: string): Promise<CartDto> {
  if (userCartCache.has(key)) return userCartCache.get(key)!;
  const data = await fetchCartFromDb(key);
  userCartCache.set(key, data);
  return data;
}
```

**Akibatnya:** Di proses Node.js yang melayani banyak pengguna sekaligus, `userCartCache` akan menumpuk memori tanpa batas (*memory leak*) dan menyajikan data basi. Lebih fatal lagi, jika pengembang lupa memasukkan `userId` ke dalam kunci (misalnya memakai kunci `'current-cart'`), keranjang belanja Pengguna A akan tampil di layar Pengguna B!

```ts
// Benar: gunakan React.cache() yang otomatis dibersihkan per HTTP request
import 'server-only';
import { cache } from 'react';

export const getCartForUser = cache(async (userId: string): Promise<CartDto> => {
  return fetchCartFromDb(userId);
});
```

### 3. Menaruh `'use client'` di `layout.tsx` demi memakai `createContext`

Ketika baru mempelajari App Router dan melihat pesan error *"createContext only works in Client Components"*, godaan tercepat adalah menambahkan `'use client'` di baris teratas `src/app/layout.tsx`.

```tsx
// Salah: seluruh RootLayout menjadi Client Component
'use client';

import { createContext, useState, type ReactNode } from 'react';

const CartContext = createContext(0);

export default function RootLayout({ children }: { children: ReactNode }) {
  const [count] = useState(0);
  return (
    <html lang="id">
      <body>
        <CartContext.Provider value={count}>{children}</CartContext.Provider>
      </body>
    </html>
  );
}
```

**Akibatnya:** Anda langsung kehilangan kemampuan mengekspor `export const metadata` di `layout.tsx`, tidak bisa melakukan query Server Component langsung di layout, serta mencemari disiplin arsitektur Server-First karena setiap helper atau komponen UI yang diimpor di layout tersebut ditarik ke bundle browser.

```tsx
// Benar: isolasi Context di komponen terpisah, terima slot {children} di Server Layout
// src/components/cart-provider.tsx -> 'use client'
// src/app/layout.tsx -> tetap Server Component
import type { ReactNode } from 'react';
import { CartProvider } from '../components/cart-provider';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
```

### 4. Memberi objek literal baru sebagai argumen fungsi `React.cache()`

Kesalahan halus lain terjadi saat kita meneruskan objek filter langsung ke fungsi yang dibungkus `cache()`.

```ts
// Salah: setiap panggilan membentuk referensi objek baru -> cache selalu miss!
const headerProducts = await getCatalogByFilter({ category: 'kopi', limit: 4 });
const bodyProducts = await getCatalogByFilter({ category: 'kopi', limit: 4 });
```

**Akibatnya:** Meskipun isi kedua objek identik, perbandingan `Object.is(objA, objB)` bernilai `false`. Fungsi `getCatalogByFilter` tetap dieksekusi dua kali dalam satu request sehingga deduplikasi gagal secara diam-diam tanpa error.

```ts
// Benar: pecah menjadi argumen primitif agar Object.is menghasilkan cache hit
const headerProducts = await getCatalogByFilter('kopi', 4);
const bodyProducts = await getCatalogByFilter('kopi', 4);
```

---

## Di dunia nyata

Bayangkan tim engineering fiktif di balik **NusaMarket** (`nusamarket.test`) sedang mempersiapkan kampanye belanja tahunan. Platform ini memiliki tiga domain besar yang dikelola tim berbeda:

- **Tim Katalog** bertanggung jawab pada halaman daftar produk dan detail SKU yang kritis untuk SEO serta Core Web Vitals (LCP cepat, bundle browser ramping).
- **Tim Editorial** mengelola artikel review produk (`articles.nusamarket.test` atau rute `/articles/[slug]`) yang sering menyematkan widget kartu produk NusaMarket terbaru di tengah paragraf ulasan.
- **Tim Checkout & Transaksi** mengelola keranjang belanja lintas halaman, perhitungan diskon server-side (`BR-01`), dan alur pembayaran QRIS sandbox (`BR-03`).

Pada arsitektur awal ketika masih memakai Pages Router, setiap halaman yang ingin menampilkan widget produk harus mengambil ulang array `initialProducts` di `getServerSideProps` lalu menurunkannya melewati komponen `ArticleShell`, `ArticleBody`, dan `SidebarPromo`. Saat artikel menampilkan lima widget terkait di lokasi berbeda, perubahan satu kolom harga mengharuskan refactor di belasan file props. Selain itu, pernah terjadi insiden pra-rilis ketika objek produk dari backend memuat kolom `supplierCostIdr` dan margin promo vendor yang tidak sengaja ikut terbawa ke JSON `__NEXT_DATA__` di HTML publik.

Setelah bermigrasi ke pola modul ini di Next.js 16 App Router, ketiganya menyepakati kontrak bersama yang sederhana:

1. **Satu DAL domain bertanda `'server-only'`:** Tim Katalog mempublikasikan `getPublicCatalogCached()` dan `getProductBySlugCached(slug)` dari `src/server/product-dal.ts` yang hanya mengembalikan `PublicProductDto` (dengan integer Rupiah, tanpa `supplierCostIdr`). Tim Editorial langsung memanggil fungsi tersebut di dalam Server Component widget artikel tanpa *prop drilling* maupun khawatir memukul database lima kali—`React.cache()` mendeduplikasi semua panggilan dalam satu request.
2. **Satu provider keranjang ramping di boundary Client:** Tim Checkout menyediakan `CartProvider` dan `CartBadgeButton` di `src/components/cart-provider.tsx`. `RootLayout` membungkus slot `{children}` sehingga halaman katalog dan artikel editorial tetap di-render penuh di server untuk mesin pencari, sementara tombol tambah ke keranjang tetap terasa instan di browser.
3. **Pengujian kontrak otomatis sebelum rilis:** Setiap pull request ke branch utama menjalankan Vitest dengan alias `server-only` untuk memeriksa mapper DTO (`BR-04`) dan interaksi Context, diikuti `next build` penuh sebagai penjaga batas modul terakhir yang tidak bisa ditembus impor salah arah.

Dengan pendekatan ini, kecepatan pengembangan antar-tim meningkat drastis karena berbagi kode tidak lagi berarti berbagi risiko kebocoran data ataupun membengkakkan ukuran JavaScript pengguna.

---

## Latihan

Seluruh latihan di bawah memiliki berkas starter/solusi terverifikasi lengkap dengan test Vitest masing-masing di subfolder `./solusi/`. Kerjakan secara mandiri terlebih dahulu sebelum membandingkan dengan kode solusi.

1. **[Dasar] Penyaringan DTO Publik di Data Access Layer** — Implementasikan fungsi `toPublicProductDto(row: InternalVendorRow)` yang menerima baris internal vendor dan mengembalikan objek DTO publik tanpa properti `supplierCostIdr`. Pelajari penjelasannya di [solusi/latihan-1/README.md](solusi/latihan-1/README.md) serta verifikasi lewat `solusi/latihan-1/src/dal-dto.ts` dan `solusi/latihan-1/test/dal-dto.test.ts`.
   - *Kriteria selesai:* Hasil `toPublicProductDto` hanya berisi `{ id, title, priceIdr }`, pengecekan `'supplierCostIdr' in dto` bernilai `false`, dan perintah `pnpm run typecheck && pnpm test` di `solusi/latihan-1/` lulus seluruhnya.

2. **[Menengah] Deduplikasi Query Per HTTP Request** — Buat fungsi generik `createPerRequestMemo<K, V>(loader)` yang menyimpan `Promise` hasil eksekusi ke dalam `Map` lokal per scope request agar dua pemanggilan paralel (`Promise.all`) dengan kunci identik hanya menjalankan `loader` satu kali. Lihat pembahasan di [solusi/latihan-2/README.md](solusi/latihan-2/README.md), implementasi `solusi/latihan-2/src/request-memo.ts`, dan uji `solusi/latihan-2/test/request-memo.test.ts`.
   - *Kriteria selesai:* Pemanggilan paralel `Promise.all([getProduct('NM-1'), getProduct('NM-1')])` mengembalikan hasil yang sama dan `expect(dbCall).toHaveBeenCalledTimes(1)` lulus di `solusi/latihan-2/`.

3. **[Menengah] Context Provider pada Subtree Client Tanpa Memblokir SSR** — Bangun `CurrencyProvider` dan `CurrencyBadge` bertanda `'use client'` yang menerima `currency: 'IDR' | 'USD'` serta slot `children` sehingga teks anak tetap ter-render sementara daun `CurrencyBadge` membaca nilai dari context. Periksa [solusi/latihan-3/README.md](solusi/latihan-3/README.md), `solusi/latihan-3/src/subtree-provider.tsx`, dan `solusi/latihan-3/test/subtree-provider.test.tsx`.
   - *Kriteria selesai:* Komponen anak `data-testid="server-text"` menampilkan `Konten SSR`, `data-testid="currency-badge"` menampilkan `IDR`, dan `pnpm run typecheck && pnpm test` di `solusi/latihan-3/` lulus.

4. **[Tantangan] Migrasi Prop Drilling `getServerSideProps` ke DAL** — Tulis helper transisi `extractDalIdsFromLegacyProps` yang mengekstrak daftar ID produk secara aman dari props Pages Router legacy (`initialProducts?: readonly { id: string }[]`) termasuk menangani kasus properti bernilai `undefined` agar komponen Server bersarang dapat memanggil ulang fungsi DAL ter-cache. Rujuk [solusi/latihan-4/README.md](solusi/latihan-4/README.md), `solusi/latihan-4/src/dal-bridge.ts`, dan `solusi/latihan-4/test/dal-bridge.test.ts`.
   - *Kriteria selesai:* Input `{ initialProducts: [{ id: 'P-1' }] }` mengembalikan `['P-1']`, input `{}` mengembalikan array kosong `[]`, dan pengujian di `solusi/latihan-4/` lulus tanpa error tipe TypeScript 7.

---

## Ringkasan

- Di Next.js 16 App Router, berbagi kode selalu terkait batas eksekusi Server vs Client; impor modul sensitif dari Client Component harus digagalkan di build-time memakai `import 'server-only';`.
- Direktif `server-only` melindungi **kode**, bukan **nilai** yang dikembalikan ke browser; selalu terapkan mapper allowlist DTO eksplisit di Data Access Layer agar field internal seperti `supplierCostIdr` tidak bocor ke RSC payload (`BR-04`).
- `React.cache()` melakukan deduplikasi query dalam cakupan **satu HTTP request** menggunakan perbandingan `Object.is`—selalu kirim argumen primitif dan jangan pernah menggunakannya sebagai cache lintas pengguna.
- Simpan `Map` cache manual di luar scope request merupakan anti-pattern berbahaya yang memicu memory leak dan risiko kebocoran data antar-sesi; untuk caching lintas request publik, gunakan Cache Components (`"use cache"` dan `cacheTag`).
- Context React hanya bekerja di komponen `'use client'`, tetapi membungkus slot `{children}` dari Server Component `layout.tsx` tetap menjaga halaman anak di-render di server tanpa memperbesar JavaScript bundle.
- Hindari barrel file campuran yang mengekspor modul `'server-only'` dan `'use client'` bersamaan, serta jaga pemisahan `dependencies` dan `devDependencies` di `package.json`.
- Gunakan alias `server-only` di `vitest.config.ts` (`test/server-only-mock.ts`) agar unit test DAL berjalan cepat di Vitest sambil mempertahankan penegakan proteksi asli pada `next build`.
- Saat bermigrasi dari Pages Router (`getServerSideProps` / `pages/api/`), pindahkan pengambilan data ke DAL terpusat ber-`React.cache()` untuk menghilangkan prop drilling berlapis sekaligus menghindari panggilan HTTP internal ke server sendiri.

---

## Referensi resmi

- [Next.js Docs — Data Security Guide (`server-only` & Data Access Layer)](https://nextjs.org/docs/app/guides/data-security)
- [Next.js Docs — Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [React Docs — `cache` Reference](https://react.dev/reference/react/cache)
- [React Docs — `createContext` Reference](https://react.dev/reference/react/createContext)
- [Vitest Docs — Config Reference (`resolve.alias`)](https://vitest.dev/config/)
- [TypeScript Docs — Compiler Options Reference](https://www.typescriptlang.org/tsconfig/)

---

## Checkpoint capstone

- [x] Isolasi Data Access Layer dengan `"server-only"` dan penyaringan DTO publik (`BR-04`) disiapkan pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).
- [x] Deduplikasi pemanggilan katalog di Server Component memakai `React.cache()` dan isolasi Context Provider di boundary Client dengan slot `{children}` terverifikasi melalui suite pengujian unit dan `next build`.
- [ ] Lanjutkan integrasi URL filter `searchParams` dan Server Actions keranjang bervalidasi Zod 4 pada modul-modul akhir Bagian I sebelum menuntaskan seluruh acceptance criteria Milestone M1.

---

← [Modul 03 · Reactivity, Lifecycle & Side Effect](../03-reactivity-lifecycle-dan-side-effect/README.md) · [Modul 05 · Routing & Navigasi](../05-routing-dan-navigasi/README.md) →
