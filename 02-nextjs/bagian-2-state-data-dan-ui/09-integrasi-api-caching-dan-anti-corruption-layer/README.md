# Modul 09 · Integrasi API, Caching & Anti-Corruption Layer

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami Data Access Layer (`server-only`) dan Route Handlers / Server Actions pada Bagian I.

Integrasi API eksternal di aplikasi produksi jarang sesederhana memanggil `fetch()` lalu langsung me-render JSON ke komponen UI. Modul ini memandu Anda membangun batas integrasi yang tahan perubahan menggunakan Next.js 16.5 [Cache Components](../../../05-lampiran/glosarium.md#cache-components), [Anti-Corruption Layer (ACL)](../../../05-lampiran/glosarium.md#acl) berbasis Zod 4 di modul `server-only`, Route Handler [BFF](../../../05-lampiran/glosarium.md#bff) berformat RFC 9457, serta hidrasi pulau interaktif [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) tanpa waterfall ganda.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi caching eksplisit di Next.js 16.5 menggunakan `cacheComponents: true`, direktif `"use cache"`, `cacheLife`, dan `cacheTag` untuk memisahkan shell katalog ter-cache dari data dinamis.
2. Membedakan perilaku dan konteks penggunaan `updateTag(tag)` di dalam Server Action dengan `revalidateTag(tag, profile)` dua argumen pada webhook atau revalidasi latar belakang.
3. Membangun Anti-Corruption Layer (ACL) di sisi server (`"server-only"`) dengan skema Zod 4 yang memvalidasi kontrak vendor `snake_case`, memastikan nominal Rupiah berbentuk integer positif (`BR-02`), dan memangkas field internal sensitif seperti `supplier_cost_idr` (`BR-04`).
4. Merancang Route Handler sebagai Backend-for-Frontend (BFF) tipis yang mengembalikan error terstruktur sesuai standar [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details) (`application/problem+json`).
5. Menghubungkan hasil cache Server Component sebagai `initialData` ke Client island TanStack Query 5 untuk mencegah request waterfall ganda dan menguji seluruh lapisan tersebut dengan Vitest 5.
6. Memigrasikan pola caching lama dari Pages Router (`getStaticProps` `revalidate`) maupun App Router v13–14 (`fetch` implisit dengan opsi `next: { revalidate, tags }`) menuju model Cache Components modern.

---

## Konsep

### Masalah yang diselesaikan

Pada platform e-commerce dan editorial consumer seperti **NusaMarket** (`nusamarket.test`), halaman katalog SEO-critical, artikel ulasan produk, hingga ringkasan keranjang berkomunikasi dengan beberapa layanan upstream: API gudang pemasok, layanan harga promo, inventori real-time, serta gateway QRIS sandbox. Masing-masing berevolusi mengikuti tim backend yang terpisah, memakai penamaan tidak seragam, dan sering menyertakan field internal yang tidak boleh sampai ke browser.

Tanpa lapisan isolasi di perbatasan server, muncul tiga masalah besar:

1. **Kebocoran kontrak dan data sensitif.** API gudang `vendor.nusamarket.test` mengirim `unit_price_idr` beserta `supplier_cost_idr` (harga modal pemasok). Jika payload mentah langsung diteruskan dari Server Component ke Client Component, `supplier_cost_idr` ikut masuk ke payload RSC/HTML dan mudah dibaca di DevTools meskipun tidak ditampilkan di layar—melanggar aturan `BR-04`.
2. **Ketidakjelasan caching.** Pada App Router v13–14, `fetch()` di-cache secara implisit di sebagian kondisi dan dilewati di kondisi lain. Akibatnya, katalog yang seharusnya cepat justru lambat, atau stok flash sale habis tetap tampil lama. Pola tersebut juga tidak membantu ketika data berasal dari ORM atau SDK non-`fetch`.
3. **Error tidak seragam dan waterfall ganda.** Sebagian endpoint membalas `{ error: "..." }`, sebagian `{ message: "..." }`, bahkan HTML stack trace saat gangguan. Di browser, pulau TanStack Query yang tidak diberi `initialData` dari server menembakkan request duplikat tepat setelah hidrasi.

Modul ini menyelesaikan ketiganya melalui satu alur eksplisit: respons eksternal berhenti di modul `server-only`, di-parse dan dipangkas oleh ACL Zod 4, disimpan lewat Cache Components ber-tag jelas, disajikan sebagai HTML streaming maupun BFF RFC 9457, lalu dioper ke Client island sebagai data awal yang segar.

### Model Cache Components eksplisit di Next.js 16

Next.js 16.5 membalik default caching versi 13–14 menjadi **explicit opt-in** melalui `cacheComponents: true` di `next.config.ts`. Semua pembacaan data dan rendering komponen dinamis tidak di-cache secara default kecuali Anda menambahkan direktif `'use cache'` pada batas file, fungsi async, atau komponen yang aman dipakai ulang lintas request.

Pendekatan ini menghadirkan tiga keunggulan utama. Pertama, `'use cache'` **agnostic terhadap sumber data**: berlaku identik untuk `fetch()`, query database lewat ORM, maupun pembacaan konfigurasi lokal. Kedua, argumen fungsi otomatis menjadi bagian dari cache key setelah di-serialize sehingga pemanggilan dengan parameter berbeda tidak saling menimpa. Ketiga, batas antara shell ter-cache (katalog, metadata produk) dan area dinamis (keranjang, stok real-time) terlihat jelas lewat kombinasi `<Suspense>` dan `'use cache'`.

```mermaid
flowchart LR
    Vendor["API Vendor (snake_case dan harga modal)"] -->|"Zod 4 ACL"| DAL["DAL server-only + use cache"]
    DAL -->|"cacheTag('nusamarket-catalog')"| RSC["Server Component (Suspense)"]
    DAL -->|"cacheTag('nusamarket-catalog')"| BFF["Route Handler BFF (/api/v1/catalog)"]
    RSC -->|"initialData (DTO publik)"| Island["QueryCatalogIsland (TanStack Query)"]
    Island -->|"background refetch"| BFF
    BFF -->|"error validasi / upstream"| Problem["RFC 9457 (application/problem+json)"]
    Action["Server Action Mutasi"] -->|"updateTag('nusamarket-catalog')"| DAL
    Webhook["Webhook Gudang"] -->|"revalidateTag('nusamarket-catalog', 'max')"| DAL
```

Siklus hidup entri cache dikendalikan oleh dua API dari `next/cache`:

- `cacheLife(profile)` mengatur umur `stale` (router client), `revalidate` (refresh latar belakang server), dan `expire` (batas keras). Anda dapat memakai profil bawaan (`'minutes'`, `'hours'`, `'max'`) atau objek detik kustom `{ stale, revalidate, expire }`.
- `cacheTag(...tags)` melabeli entri cache untuk invalidasi presisi. Memisahkan `'nusamarket-catalog'` dari `'nusamarket-editorial'` mencegah pembaruan stok produk menghapus cache ratusan artikel ulasan.

Karena hasil `'use cache'` di-serialize lintas pengguna, jangan membaca `cookies()` atau `headers()` langsung di dalam tubuh fungsi `'use cache'` biasa. Ekstrak nilai primitif non-sensitif (misalnya `tierSlug`) di Server Component luar, lalu oper sebagai argumen ke fungsi ter-cache.

### Strategi invalidasi: `updateTag` vs `revalidateTag`

Tidak semua perubahan data menuntut konsistensi yang sama. Next.js 16.5 memisahkan dua primitif invalidasi di `next/cache` agar niat arsitektur tertulis tegas:

| Primitif | Konteks | Argumen | Perilaku | Kasus NusaMarket |
|---|---|---|---|---|
| `updateTag(tag)` | Server Action | 1 (`tag`) | Read-your-own-writes seketika | Admin mengubah harga atau kurator menerbitkan ulasan |
| `revalidateTag(tag, profile)` | Route Handler webhook / latar belakang | 2 (`tag`, `profile` mis. `'max'`) | Stale-while-revalidate aman | Webhook `gudang.nusamarket.test` mengirim pembaruan stok massal |

Ketika merchandiser mengubah harga *Kopi Arabika Gayo 250g* melalui Server Action, memakai `updateTag('nusamarket-catalog')` memastikan render berikutnya langsung menampilkan harga baru sehingga pengguna tidak mengira penyimpanan gagal. Sebaliknya, saat webhook gudang mengirim puluhan event per menit ketika promo, `revalidateTag('nusamarket-catalog', 'max')` mencegah *cache stampede* dengan tetap melayani respons lama ber-latency rendah sembari merefresh di latar belakang. Di Next.js 16.5+, argumen kedua pada `revalidateTag` **wajib** menurut kontrak tipe TypeScript.

### Anti-Corruption Layer (ACL) dengan `server-only` dan Zod 4

**Anti-Corruption Layer (ACL)** mengisolasi model domain frontend dari konvensi penamaan dan kelemahan skema API eksternal. Meletakkannya di modul bertanda `import 'server-only'` memberikan empat jaminan:

1. **Proteksi bundle compile-time:** mengimpor modul runtime ACL dari Client Component langsung menggagalkan build Next.js.
2. **Validasi runtime di perbatasan:** `z.object(...)` dari Zod 4 menangkap penyimpangan kontrak (misalnya harga string atau pecahan `85000.5`) tepat saat respons tiba.
3. **Normalisasi tipe & mata uang (`BR-02`):** field `snake_case` vendor dipetakan ke `camelCase` domain, dan harga Rupiah dijaga sebagai integer positif untuk diformat hanya di UI via `Intl.NumberFormat('id-ID', ...)`.
4. **Whitelist eksplisit (`BR-04`):** jangan memakai `{ ...parsed }` lalu `delete`. Membentuk objek `PublicCatalogItem` baru menjamin field rahasia seperti `supplier_cost_idr` maupun kolom internal baru dari vendor tidak pernah lolos ke browser.

```ts
import { z } from 'zod';

const PriceSchema = z.number().int().positive();
const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amountIdr: number): string {
  return rupiahFormatter.format(PriceSchema.parse(amountIdr));
}
```

Di Client Component, gunakan `import type` untuk tipe publik seperti `PublicCatalogItem` agar kontrak tetap satu sumber kebenaran tanpa melanggar batas eksekusi `server-only`.

### Backend-for-Frontend (BFF) dan standar RFC 9457 Problem Details

Walaupun Server Component memanggil DAL langsung saat render awal, interaksi dinamis di browser (filter kategori, refetch tombol, pencarian) tetap memerlukan endpoint HTTP internal. **Route Handler** App Router berperan sebagai **BFF tipis** untuk menyembunyikan token vendor, menghindari kerumitan CORS, memanfaatkan Cache Components yang sama dengan Server Component, serta menyeragamkan kontrak error.

Seluruh error BFF di modul ini mengikuti **RFC 9457 Problem Details** (`Content-Type: application/problem+json`) dengan lima properti inti: `type` (URI stabil identifikasi error), `title` (ringkasan singkat), `status` (kode HTTP yang sinkron dengan header), `detail` (penjelasan kontekstual kejadian ini), dan `instance` (path endpoint pemicu). Dengan standar ini, wrapper `fetch` di sisi client cukup memeriksa header `application/problem+json` untuk menampilkan pesan terstruktur tanpa menebak format error ad-hoc.

### Integrasi server cache dengan TanStack Query di Client Island

Server Component + `'use cache'` sudah memadai untuk halaman baca-banyak tanpa refetch browser. **TanStack Query 5** tetap bernilai pada Client island interaktif yang butuh tombol muat ulang, deduplikasi beberapa widget dengan key identik, atau `refetchOnWindowFocus`.

Agar tidak memicu *double fetching waterfall* tepat setelah hidrasi SSR, terapkan dua langkah: teruskan hasil server cache lewat prop `initialData`, lalu selaraskan `staleTime` (misalnya `60_000` ms) agar data dari SSR dianggap segar selama satu menit sebelum di-refetch di latar belakang. Selalu buat `QueryClient` di dalam lazy initializer `useState(() => new QueryClient())`, bukan singleton global level modul, untuk mencegah kebocoran cache memori lintas request di Node.js SSR.

### Legacy Bridge Note

Migrasi dari **Pages Router** (`pages/`) atau **App Router v13–14** ke Next.js 16.5 tidak menuntut *rewrite* sekaligus. Pada Pages Router, ISR memakai `getStaticProps` dengan `revalidate: 60` (atau `getServerSideProps` + `swr`/polling `setInterval` di client, `next/head`, dan CSS modules legacy). Pada App Router v13–14, tim memakai opsi `fetch(url, { next: { revalidate: 60, tags: ['catalog'] } })` dan `revalidateTag('catalog')` satu argumen.

| Pola Legacy | Padanan Modern Next.js 16.5 | Alasan |
|---|---|---|
| `getStaticProps` `revalidate: 60` | `'use cache'` + `cacheLife({ stale: 60, revalidate: 60, expire: 600 })` | Cache pindah ke level fungsi/komponen agar selaras `<Suspense>` |
| `getStaticProps` `revalidate: false` | `'use cache'` + `cacheLife('max')` | Tahan lama namun tetap bisa di-invalidate via tag |
| `fetch(url, { next: { tags: ['catalog'] } })` | `'use cache'` + `cacheTag('catalog')` | Agnostic terhadap ORM maupun SDK non-`fetch` |
| `revalidateTag('catalog')` (1 argumen) | `updateTag('catalog')` atau `revalidateTag('catalog', 'max')` | Membedakan mutasi langsung vs webhook latar belakang |
| `getServerSideProps` + `setInterval` polling | Server Component (`initialData`) + TanStack Query (`staleTime`) | Menghapus waterfall awal dan polling manual |

Mulailah migrasi bertahap dari bawah: pindahkan pemetaan DTO ke ACL `server-only` ber-Zod 4, baru bungkus pembacaan data dengan `'use cache'` dan `cacheTag`.

---

## Praktik

Pada bagian praktik ini, kita menelusuri seluruh berkas nyata di direktori `./kode/` secara berurutan dari konfigurasi Next.js hingga suite pengujian Vitest 5. Setiap blok kode di bawah dikutip persis sesuai isi berkas aslinya agar Anda dapat memverifikasi dan menjalankannya langsung di lingkungan lokal.

### Langkah 1 · Mengaktifkan Cache Components di `next.config.ts`

Langkah pertama adalah mengaktifkan model caching eksplisit di root proyek Next.js. Tanpa properti `cacheComponents: true`, compiler Next.js 16 tidak akan mengaktifkan semantik Cache Components untuk direktif `'use cache'`. Kita juga menyertakan `reactStrictMode: true` agar React 19.3 membantu mendeteksi efek samping tidak murni lebih awal selama development.

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  cacheComponents: true,
};

export default nextConfig;
```

Perubahan ini menjadi kontrak global bagi seluruh aplikasi di `./kode/`: setiap pembacaan data dinamis dianggap tidak di-cache kecuali kita menandainya secara eksplisit.

### Langkah 2 · Membangun ACL `server-only` dengan Zod 4

Berikutnya kita membangun lapisan pertahanan terdepan untuk data eksternal di `./kode/src/server/upstream-acl.ts`. Baris pertama `import 'server-only'` memastikan berkas ini tidak pernah bisa ikut ter-bundle ke JavaScript client. Skema `VendorProductSchema` memvalidasi payload mentah `snake_case` dari API vendor termasuk aturan integer positif pada `unit_price_idr` (`BR-02`).

```ts
// File: src/server/upstream-acl.ts
import 'server-only';
import { z } from 'zod';

const VendorProductSchema = z.object({
  product_id: z.string().min(1),
  product_name: z.string().min(1),
  category_slug: z.enum(['kopi', 'kriya', 'kuliner']),
  unit_price_idr: z.number().int().positive(),
  supplier_cost_idr: z.number().int().nonnegative(),
});

export interface PublicCatalogItem {
  readonly id: string;
  readonly name: string;
  readonly category: 'kopi' | 'kriya' | 'kuliner';
  readonly priceIdr: number;
}

export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly instance: string;
}

export function mapVendorCatalogToPublic(rawList: readonly unknown[]): readonly PublicCatalogItem[] {
  return rawList.map((raw) => {
    const parsed = VendorProductSchema.parse(raw);
    return {
      id: parsed.product_id,
      name: parsed.product_name,
      category: parsed.category_slug,
      priceIdr: parsed.unit_price_idr,
    };
  });
}

export function createProblemDetails(params: ProblemDetails): ProblemDetails {
  return params;
}
```

Perhatikan bagaimana `mapVendorCatalogToPublic` menerima `readonly unknown[]`, bukan `any[]`. Setelah `VendorProductSchema.parse(raw)` berhasil, fungsi secara eksplisit membangun objek `PublicCatalogItem` baru yang hanya memuat empat field publik. Properti `supplier_cost_idr` divalidasi di batas masuk agar anomali upstream tetap terdeteksi, tetapi **sengaja tidak pernah dipetakan** ke objek keluaran (`BR-04`). Di file yang sama kita mendefinisikan interface `ProblemDetails` dan helper `createProblemDetails` agar seluruh BFF memakai struktur RFC 9457 yang seragam.

### Langkah 3 · Membungkus DAL dengan `'use cache'`, `cacheLife`, dan `cacheTag`

Setelah ACL siap, kita membuat fungsi pembacaan katalog ter-cache di `./kode/src/server/cached-catalog.ts`. Di lingkungan belajar ini data upstream disimulasikan lewat `MOCK_VENDOR_RESPONSE` agar pengujian berjalan deterministik tanpa ketergantungan jaringan eksternal, tetapi alurnya identik dengan pemanggilan API vendor nyata di `vendor.nusamarket.test`.

```ts
// File: src/server/cached-catalog.ts
import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { mapVendorCatalogToPublic, type PublicCatalogItem } from './upstream-acl';

const MOCK_VENDOR_RESPONSE = [
  {
    product_id: 'NM-101',
    product_name: 'Kopi Arabika Gayo 250g',
    category_slug: 'kopi',
    unit_price_idr: 85000,
    supplier_cost_idr: 52000,
  },
  {
    product_id: 'NM-102',
    product_name: 'Tenun Ikat Sikka Kurasi',
    category_slug: 'kriya',
    unit_price_idr: 420000,
    supplier_cost_idr: 295000,
  },
] as const;

export async function getCachedPublicCatalog(): Promise<readonly PublicCatalogItem[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('nusamarket-catalog');

  return mapVendorCatalogToPublic(MOCK_VENDOR_RESPONSE);
}
```

Tiga hal kunci terjadi di dalam `getCachedPublicCatalog()`. Pertama, direktif `'use cache'` berada di baris paling atas tubuh fungsi async. Kedua, `cacheLife('minutes')` mengatur siklus kesegaran katalog pada rentang menit sehingga cocok untuk etalase produk consumer. Ketiga, `cacheTag('nusamarket-catalog')` mendaftarkan tag eksplisit yang dapat kita targetkan kapan saja saat ada pembaruan harga atau stok. Yang disimpan di cache adalah keluaran ACL (`PublicCatalogItem`), bukan respons mentah vendor, sehingga bahkan lapisan cache sendiri bebas dari `supplier_cost_idr`.

### Langkah 4 · Menyiapkan Server Actions untuk invalidasi tag

Selanjutnya kita menyiapkan dua fungsi invalidasi di `./kode/src/app/actions.ts` yang memperlihatkan perbedaan kontrak antara `updateTag` dan `revalidateTag` di Next.js 16.5.

```ts
// File: src/app/actions.ts
'use server';

import { revalidateTag, updateTag } from 'next/cache';

export async function refreshCatalogImmediatelyAction(): Promise<{ ok: true }> {
  updateTag('nusamarket-catalog');
  return { ok: true };
}

export async function scheduleCatalogRevalidation(): Promise<{ ok: true }> {
  revalidateTag('nusamarket-catalog', 'max');
  return { ok: true };
}
```

Fungsi `refreshCatalogImmediatelyAction` memakai `updateTag('nusamarket-catalog')` satu argumen karena dimaksudkan untuk mutasi langsung oleh pengguna yang membutuhkan konsistensi *read-your-own-writes*. Sebaliknya, `scheduleCatalogRevalidation` memanggil `revalidateTag('nusamarket-catalog', 'max')` dua argumen agar sesuai dengan tanda tangan tipe ketat Next.js 16.5 dan memicu stale-while-revalidate aman untuk pembaruan latar belakang.

### Langkah 5 · Menyajikan Route Handler BFF berformat RFC 9457

Kini kita membuka endpoint HTTP internal di `./kode/src/app/api/v1/catalog/route.ts`. Endpoint ini menerima query parameter opsional `?category=...`, memvalidasinya terhadap daftar kategori yang diizinkan (`ALLOWED_CATEGORIES`), dan mengembalikan respons `application/problem+json` bila input tidak valid.

```ts
// File: src/app/api/v1/catalog/route.ts
import { NextResponse } from 'next/server';
import { getCachedPublicCatalog } from '../../../../server/cached-catalog';
import { createProblemDetails } from '../../../../server/upstream-acl';

const ALLOWED_CATEGORIES = new Set(['semua', 'kopi', 'kriya', 'kuliner']);

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const category = (searchParams.get('category') ?? 'semua').trim().toLowerCase();

  if (!ALLOWED_CATEGORIES.has(category)) {
    const problem = createProblemDetails({
      type: 'https://nusamarket.test/problems/invalid-category',
      title: 'Kategori katalog tidak valid',
      status: 400,
      detail: `Kategori '${category}' tidak dikenali. Gunakan semua, kopi, kriya, atau kuliner.`,
      instance: '/api/v1/catalog',
    });
    return new Response(JSON.stringify(problem), {
      status: 400,
      headers: { 'Content-Type': 'application/problem+json' },
    });
  }

  const allItems = await getCachedPublicCatalog();
  const filtered =
    category === 'semua' ? allItems : allItems.filter((item) => item.category === category);

  return NextResponse.json({ items: filtered });
}
```

Perhatikan bahwa Route Handler ini tetap sangat tipis. Ia tidak melakukan validasi skema vendor, tidak menyimpan logika penghapusan `supplier_cost_idr`, dan tidak memiliki logika cache sendiri. Semua tanggung jawab tersebut didelegasikan ke `getCachedPublicCatalog()`, sehingga jalur Server Component dan jalur HTTP BFF selalu memproduksi bentuk DTO publik yang konsisten.

### Langkah 6 · Menghubungkan Server Component ke Client Island TanStack Query

Sekarang kita merangkai sisi presentasi melalui dua berkas: Client island `./kode/src/components/query-catalog-island.tsx` dan halaman Server Component `./kode/src/app/page.tsx`. Perhatikan cara `query-catalog-island.tsx` memakai `import type` untuk `PublicCatalogItem` sehingga batas `server-only` tetap terjaga.

```tsx
// File: src/components/query-catalog-island.tsx
'use client';

import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { PublicCatalogItem } from '../server/upstream-acl';

function CatalogListInner({
  initialData,
}: {
  initialData: readonly PublicCatalogItem[];
}) {
  const { data } = useQuery({
    queryKey: ['nusamarket-catalog'],
    queryFn: async () => {
      const res = await fetch('/api/v1/catalog');
      const json = (await res.json()) as { items: PublicCatalogItem[] };
      return json.items;
    },
    initialData: [...initialData],
    staleTime: 60_000,
  });

  return (
    <ul data-testid="acl-catalog-list">
      {data.map((item) => (
        <li key={item.id}>
          {item.name} — Rp {item.priceIdr.toLocaleString('id-ID')}
        </li>
      ))}
    </ul>
  );
}

export function QueryCatalogIsland({
  initialData,
}: {
  initialData: readonly PublicCatalogItem[];
}) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <CatalogListInner initialData={initialData} />
    </QueryClientProvider>
  );
}
```

Di dalam `page.tsx`, pembacaan data dilakukan di komponen async `CachedCatalogSection` yang dibungkus boundary `<Suspense>`. Struktur ini memastikan shell statis (`<h1>NusaMarket · Cache Components & ACL (M09)</h1>`) langsung dapat di-render dan di-stream ke browser sementara hasil katalog dimuat atau diambil dari Cache Components lalu diteruskan sebagai `initialData`.

```tsx
// File: src/app/page.tsx
import { Suspense } from 'react';
import { QueryCatalogIsland } from '../components/query-catalog-island';
import { getCachedPublicCatalog } from '../server/cached-catalog';

async function CachedCatalogSection() {
  const items = await getCachedPublicCatalog();
  return <QueryCatalogIsland initialData={items} />;
}

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Cache Components & ACL (M09)</h1>
      <Suspense fallback={<p>Memuat katalog...</p>}>
        <CachedCatalogSection />
      </Suspense>
    </main>
  );
}
```

Kombinasi `initialData: [...initialData]` dan `staleTime: 60_000` memastikan browser tidak mengirim request duplikat ke `/api/v1/catalog` tepat setelah hidrasi pertama, namun tetap siap me-refetch di latar belakang ketika data melewati umur kesegaran satu menit.

### Langkah 7 · Menguji ACL, Cache Tag, BFF RFC 9457, dan Island dengan Vitest 5

Menguji modul Next.js 16 yang bergantung pada `'server-only'` dan `'next/cache'` di luar runtime server membutuhkan alias mock ringan di `vitest.config.ts`. Berikut konfigurasi dan dua berkas mock kecil di `./kode/test/`:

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
      'next/cache': fileURLToPath(new URL('./test/next-cache-mock.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

```ts
// File: test/server-only-mock.ts
export {};
```

```ts
// File: test/next-cache-mock.ts
export const cacheEvents: string[] = [];

export function cacheLife(profile: string | Record<string, number>): void {
  cacheEvents.push(`life:${typeof profile === 'string' ? profile : 'custom'}`);
}

export function cacheTag(...tags: string[]): void {
  cacheEvents.push(`tag:${tags.join(',')}`);
}

export function updateTag(tag: string): void {
  cacheEvents.push(`update:${tag}`);
}

export function revalidateTag(tag: string, _profile: string | { expire?: number }): void {
  cacheEvents.push(`revalidate:${tag}`);
}
```

Dengan mock perekam `cacheEvents` tersebut, suite pengujian `./kode/test/cache-acl-bff.test.tsx` dapat memverifikasi empat kontrak inti secara cepat dan deterministik: pemangkasan `supplier_cost_idr` oleh ACL, pendaftaran `cacheTag` dan pemanggilan `updateTag`, respons RFC 9457 `application/problem+json` dari Route Handler, serta render awal `QueryCatalogIsland`.

```tsx
// File: test/cache-acl-bff.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { refreshCatalogImmediatelyAction } from '../src/app/actions';
import { GET } from '../src/app/api/v1/catalog/route';
import { QueryCatalogIsland } from '../src/components/query-catalog-island';
import { getCachedPublicCatalog } from '../src/server/cached-catalog';
import { mapVendorCatalogToPublic } from '../src/server/upstream-acl';
import { cacheEvents } from './next-cache-mock';

beforeEach(() => {
  cacheEvents.length = 0;
});

afterEach(() => {
  cleanup();
});

describe('Modul 09 Next.js — Cache Components, ACL & RFC 9457 BFF', () => {
  it('menerjemahkan DTO vendor lewat ACL Zod 4 dan memangkas supplier_cost_idr (BR-04)', () => {
    const mapped = mapVendorCatalogToPublic([
      {
        product_id: 'NM-101',
        product_name: 'Kopi Arabika Gayo 250g',
        category_slug: 'kopi',
        unit_price_idr: 85000,
        supplier_cost_idr: 52000,
      },
    ]);

    expect(mapped[0]).toEqual({
      id: 'NM-101',
      name: 'Kopi Arabika Gayo 250g',
      category: 'kopi',
      priceIdr: 85000,
    });
    expect('supplier_cost_idr' in (mapped[0] as unknown as Record<string, unknown>)).toBe(false);
  });

  it('mendaftarkan cacheTag dan memanggil updateTag pada Server Action', async () => {
    const items = await getCachedPublicCatalog();
    expect(items.length).toBe(2);
    expect(cacheEvents).toContain('tag:nusamarket-catalog');

    await refreshCatalogImmediatelyAction();
    expect(cacheEvents).toContain('update:nusamarket-catalog');
  });

  it('mengembalikan RFC 9457 application/problem+json pada parameter kategori tidak valid', async () => {
    const res = await GET(new Request('https://nusamarket.test/api/v1/catalog?category=invalid'));
    expect(res.status).toBe(400);
    expect(res.headers.get('Content-Type')).toBe('application/problem+json');
    const body = (await res.json()) as { status: number; title: string };
    expect(body.status).toBe(400);
    expect(body.title).toContain('tidak valid');
  });

  it('me-render QueryCatalogIsland memakai initialData dari Server Component tanpa waterfall', async () => {
    const items = await getCachedPublicCatalog();
    render(<QueryCatalogIsland initialData={items} />);
    expect(screen.getByTestId('acl-catalog-list').textContent).toContain('Kopi Arabika Gayo');
  });
});
```

### Menjalankan dan menguji

Buka PowerShell di folder modul `09-integrasi-api-caching-dan-anti-corruption-layer`, lalu jalankan instalasi dan test pada `./kode/` atau skrip verifikasi lengkap `uji.ps1`:

```powershell
Set-Location .\kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan pada `./kode/`:

```text
> nusamarket-m09-cache-components-acl@1.0.0 test
> vitest run

 ✓ test/cache-acl-bff.test.tsx (4 tests)

 Test Files  1 passed (1)
      Tests  4 passed (4)
```

Keluaran `pwsh -NoProfile -File .\uji.ps1` yang memverifikasi Node.js >= 26, build Next.js, typecheck TypeScript 7, seluruh solusi latihan, header `File:`, encoding UTF-8 tanpa BOM, lockfile, serta keberadaan Cache Components, ACL `server-only`, dan RFC 9457:

```text
=== Menguji Modul 09 Next.js · Integrasi API, Caching & ACL ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Cache Components, ACL server-only & RFC 9457 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 09 Next.js).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengembalikan stack trace, detail query ORM, atau pesan exception mentah dari vendor ke body respons BFF. Bungkus setiap kegagalan validasi, timeout jaringan, maupun gangguan upstream menjadi respons RFC 9457 `application/problem+json` dengan status HTTP yang tepat dan detail aman untuk publik, sementara rincian teknis internal hanya dicatat ke log terstruktur di sisi server.

Berikut konvensi arsitektur yang disarankan agar integrasi API, caching, dan ACL tetap rapi saat aplikasi berkembang melampaui beberapa fitur awal:

- **Satu arah dependensi DTO:** Biarkan `PublicCatalogItem` (atau domain DTO lain) menjadi satu-satunya tipe yang melintasi batas server ke client. Simpan skema Zod 4 mentah vendor (`VendorProductSchema`) tetap privat tanpa di-export dari modul `server-only` agar komponen UI tidak tergoda bergantung pada struktur upstream.
- **Standarisasi penamaan `cacheTag` dan query key factory:** Gunakan prefiks domain dan granularitas yang jelas (misalnya `nusamarket-catalog`, `nusamarket-product:${slug}`, `nusamarket-editorial`). Untuk sisi Client island TanStack Query, terapkan pola [query key factory](../../../05-lampiran/glosarium.md#query-key-factory) terpusat sehingga invalidasi dan pembersihan cache tidak rawan typo string.
- **Selaraskan `cacheLife` dengan [`staleTime` & `gcTime`](../../../05-lampiran/glosarium.md#staletime-gctime):** Bila fungsi DAL di server memakai `cacheLife('minutes')`, pastikan `staleTime` di pulau TanStack Query bernilai masuk akal (misalnya 30–60 detik) agar client tidak terlalu agresif me-refetch data yang di server sendiri baru diperbarui tiap beberapa menit.
- **Pasang batas timeout dan `AbortSignal` pada pemanggilan vendor nyata:** Ketika mengganti mock data dengan `fetch()` eksternal ke `vendor.nusamarket.test`, selalu sertakan `signal: AbortSignal.timeout(5000)` agar satu vendor yang lambat tidak menahan worker server sampai kehabisan koneksi.
- **Pisahkan logika bisnis mata uang dari formatting UI:** Simpan seluruh harga dan biaya pengiriman sebagai integer Rupiah (`BR-02`), validasi dengan `.int().positive()` atau `.int().nonnegative()` di ACL, dan lakukan formatting hanya saat hendak me-render teks ke pengguna lewat `Intl.NumberFormat('id-ID', ...)`.
- **Verifikasi kontrak error di automated test:** Setiap Route Handler BFF minimal memiliki satu test jalur sukses (`200`) dan satu test jalur gagal (`400`/`422`/`502`) yang menegaskan header `Content-Type: application/problem+json` serta kesesuaian field `status`, `type`, dan `title`.
- **Lindungi endpoint webhook invalidasi dengan signature:** Route Handler penerima webhook dari gudang atau layanan CMS yang memanggil `revalidateTag(tag, 'max')` wajib memverifikasi HMAC signature serta membatasi tag ke allowlist agar pihak eksternal tidak dapat memicu invalidasi cache massal secara sembarangan.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Di Next.js 16.5+, `revalidateTag(tag, profile)` **wajib menerima 2 argumen** (misalnya `revalidateTag('nusamarket-catalog', 'max')`). Memanggilnya dengan 1 argumen akan memicu galat tipe TypeScript. Gunakan `updateTag(tag)` (1 argumen) bila Anda menginginkan invalidasi *read-your-own-writes* seketika dari dalam Server Action.

### 1. Meneruskan payload mentah vendor langsung ke Client Component

Kesalahan klasik saat dikejar tenggat adalah memakai operator spread atau mengirim hasil JSON vendor tanpa pemetaan whitelist. Akibatnya field rahasia seperti `supplier_cost_idr` ikut ter-serialize ke dalam HTML/RSC payload dan dapat dilihat publik melalui tab Network atau inspect sumber halaman (`BR-04`).

```ts
// Salah: payload mentah dan field rahasia lolos ke client
export async function getCatalogBad() {
  const raw = await fetchVendorProducts();
  return raw; // masih membawa supplier_cost_idr dan format snake_case
}

// Benar: validasi Zod 4 dan whitelist properti publik di modul server-only
export function mapCatalogGood(rawList: readonly unknown[]): readonly PublicCatalogItem[] {
  return rawList.map((raw) => {
    const parsed = VendorProductSchema.parse(raw);
    return {
      id: parsed.product_id,
      name: parsed.product_name,
      category: parsed.category_slug,
      priceIdr: parsed.unit_price_idr,
    };
  });
}
```

### 2. Memakai `revalidateTag` 1 argumen di Next.js 16 atau salah memilih `updateTag` di webhook

Di proyek hasil migrasi dari App Router v13–14, banyak potongan kode lama memanggil `revalidateTag('nusamarket-catalog')` tanpa profil kedua. Di Next.js 16.5 hal ini gagal saat typecheck, sementara memanggil `updateTag` di Route Handler webhook akan gagal saat runtime karena `updateTag` hanya dirancang untuk Server Action.

```ts
// Salah: tanda tangan legacy 1 argumen pada revalidateTag
import { revalidateTag } from 'next/cache';

export async function POST() {
  revalidateTag('nusamarket-catalog');
  return Response.json({ ok: true });
}

// Benar: 2 argumen di webhook, updateTag hanya di Server Action
import { revalidateTag, updateTag } from 'next/cache';

export async function POST() {
  revalidateTag('nusamarket-catalog', 'max');
  return Response.json({ ok: true });
}

export async function saveProductAction() {
  'use server';
  updateTag('nusamarket-catalog');
}
```

### 3. Mengembalikan bentuk error ad-hoc atau exception mentah dari BFF

Mengembalikan `{ message: err.message }` atau membiarkan exception dari Zod/database meledak menjadi respons 500 HTML membuat Client island sulit membedakan kesalahan input pengguna dari gangguan server, sekaligus membuka informasi struktur internal.

```ts
// Salah: struktur tidak standar dan berisiko membocorkan detail internal
export async function GET_BAD() {
  try {
    return Response.json(await loadVendorData());
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 });
  }
}

// Benar: gunakan RFC 9457 application/problem+json
export function badCategoryResponse(category: string): Response {
  const problem = createProblemDetails({
    type: 'https://nusamarket.test/problems/invalid-category',
    title: 'Kategori katalog tidak valid',
    status: 400,
    detail: `Kategori '${category}' tidak dikenali. Gunakan semua, kopi, kriya, atau kuliner.`,
    instance: '/api/v1/catalog',
  });
  return new Response(JSON.stringify(problem), {
    status: 400,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}
```

### 4. Membuat `QueryClient` singleton di level modul atau melupakan `staleTime`

Mendeklarasikan `const queryClient = new QueryClient()` di luar komponen pada aplikasi App Router berisiko membocorkan cache memori antar pengguna selama proses SSR di server. Selain itu, mengirim `initialData` tanpa `staleTime` membuat TanStack Query langsung menganggap data tersebut usang (`staleTime` default adalah `0`) lalu menembakkan fetch ganda segera setelah hidrasi.

```tsx
// Salah: instance global berisiko bocor antar request SSR dan fetch ganda saat mount
const sharedClient = new QueryClient();

export function CatalogBad({ initialData }: { initialData: PublicCatalogItem[] }) {
  const { data } = useQuery({
    queryKey: ['nusamarket-catalog'],
    queryFn: fetchCatalog,
    initialData, // staleTime default 0 memicu refetch seketika
  });
  return <div>{data.length}</div>;
}

// Benar: QueryClient per pohon komponen lewat lazy useState dan staleTime selaras
export function CatalogGood({ initialData }: { initialData: readonly PublicCatalogItem[] }) {
  const [queryClient] = useState(() => new QueryClient());
  // di dalam child: useQuery({ queryKey: ['nusamarket-catalog'], queryFn, initialData: [...initialData], staleTime: 60_000 })
  return <QueryClientProvider client={queryClient}>...</QueryClientProvider>;
}
```

---

## Di dunia nyata

Bayangkan tim engineering **NusaMarket** (`nusamarket.test`) sedang mempersiapkan kampanye belanja bulanan yang menggabungkan tiga beban kerja sekaligus: halaman katalog SEO-critical yang menerima lonjakan trafik pencarian organik, artikel review editorial yang mengulas *Kopi Arabika Gayo* dan *Tenun Ikat Sikka*, serta alur keranjang dan checkout QRIS sandbox (`qris.nusamarket.test`). Pada kampanye sebelumnya, sistem masih mengandalkan arsitektur Pages Router dengan `getServerSideProps` di halaman katalog dan polling `setInterval` di sisi client untuk mengecek pembaruan harga. Hasilnya, setiap lonjakan pengunjung langsung memukul API gudang `vendor.nusamarket.test`, TTFB melonjak, dan perubahan satu format nama field dari tim pemasok sempat memutus halaman detail produk selama hampir satu jam.

Dengan arsitektur Modul 09, pemisahan batas tanggung jawab menjadi tegas dan tenang saat menghadapi trafik tinggi:

1. **Shell katalog dan artikel editorial** dibungkus `'use cache'` dengan `cacheLife('hours')` untuk artikel review serta `cacheLife('minutes')` dengan tag `nusamarket-catalog` untuk etalase produk. Ketika ratusan ribu pengunjung datang dari mesin pencari, HTML langsung tersaji dari cache tanpa mengganggu API gudang.
2. **Perubahan kontrak pemasok tertahan di ACL.** Saat vendor gudang mengganti field atau menambahkan kolom internal seperti `supplier_cost_idr` atau `warehouse_margin_tier`, hanya berkas `server-only` ACL yang perlu diperbarui. Seluruh komponen UI, halaman artikel, dan payload publik tetap terlindungi (`BR-04`).
3. **Alur invalidasi terbagi sesuai urgensi.** Tim merchandiser internal mengubah harga promo lewat dashboard berbasis Server Action yang memanggil `updateTag('nusamarket-catalog')` sehingga hasil edit langsung terlihat di layar mereka. Di saat bersamaan, webhook stok dari gudang memanggil `revalidateTag('nusamarket-catalog', 'max')` agar revalidasi berjalan bertahap di latar belakang tanpa *cache stampede*.
4. **Checkout QRIS sandbox tetap sepenuhnya dinamis.** Data keranjang, ketersediaan stok akhir, serta status pembayaran dari `qris.nusamarket.test` **tidak pernah** dimasukkan ke fungsi `'use cache'`. Area tersebut berada di luar batas `'use cache'` atau di-render di dalam `<Suspense>` dinamis dan BFF khusus yang selalu mengembalikan status error RFC 9457 (`422` saat stok tidak mencukupi atau `502` saat sandbox gateway timeout).

Pendekatan hibrida seperti inilah yang membuat Next.js 16 unggul di aplikasi produksi consumer: cepat dan hemat biaya infrastruktur untuk konten baca-banyak, namun tetap ketat dan konsisten untuk data sensitif serta transaksi.

---

## Latihan

Seluruh latihan di bawah memiliki referensi penyelesaian terpisah lengkap dengan unit test di subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan sendiri terlebih dahulu sebelum membandingkan implementasi Anda dengan solusi.

1. **[Dasar] Latihan 1 — ACL Mapper Zod 4 (`solusi/latihan-1`):**
   Buat modul `src/acl-mapper.ts` berisi fungsi `mapVendorProductToPublic(raw: unknown): CleanProductDto` yang memvalidasi objek vendor (`product_id`, `title_id`, `unit_price_idr`, `supplier_cost_idr`), menegakkan integer positif untuk nominal Rupiah (`BR-02`), dan membuang `supplier_cost_idr` dari output (`BR-04`).
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1` lulus; objek hasil tidak memiliki key `supplier_cost_idr`, memakai properti `id`, `title`, `priceIdr`, dan fungsi melempar error Zod bila diberi harga desimal seperti `85000.5`.

2. **[Dasar] Latihan 2 — RFC 9457 Problem Details Builder (`solusi/latihan-2`):**
   Implementasikan helper `buildProblemResponse(status, title, detail, instance): Response` di `src/problem-response.ts` yang membentuk body JSON standar RFC 9457 (`type` berbasis `https://nusamarket.test/problems/http-${status}`, `title`, `status`, `detail`, `instance`) dengan header `Content-Type: application/problem+json`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-2` lulus; memanggil `buildProblemResponse(422, 'Stok tidak mencukupi', 'Sisa stok 1 unit.', '/api/v1/checkout')` mengembalikan `res.status === 422`, header `application/problem+json`, serta properti JSON lengkap.

3. **[Menengah] Latihan 3 — Kebijakan Cache Tag & Invalidasi (`solusi/latihan-3`):**
   Buat utilitas `planTagInvalidation(tag, origin)` di `src/cache-invalidation-policy.ts` untuk memilih metode invalidasi Next.js 16 yang tepat berdasarkan asal event: `'server-action'` menghasilkan `updateTag` dengan 1 argumen, sedangkan `'webhook'` menghasilkan `revalidateTag` dengan 2 argumen `[tag, 'max']`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3` lulus; rencana untuk `'server-action'` mengembalikan `{ method: 'updateTag', args: ['nusamarket-catalog'] }` dan untuk `'webhook'` mengembalikan `{ method: 'revalidateTag', args: ['nusamarket-catalog', 'max'] }`.

4. **[Tantangan] Latihan 4 — Adapter Migrasi `getStaticProps` `revalidate` (`solusi/latihan-4`):**
   Buat fungsi `convertLegacyRevalidateToCacheLife(revalidate: number | false)` di `src/legacy-revalidate-bridge.ts` yang mengonversi opsi ISR Pages Router menjadi target `cacheLife` Next.js 16 (`{ profile: 'max' }` saat `false`, dan `{ stale, revalidate, expire }` ter-clamp minimal 1 detik dengan `stale` maksimum 300 serta `expire = safeSeconds * 10` saat angka).
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4` lulus; nilai `false` dipetakan ke `{ profile: 'max' }` dan nilai `60` dipetakan ke `{ stale: 60, revalidate: 60, expire: 600 }`, serta `pnpm run typecheck` lulus di seluruh folder `solusi/latihan-1..4`.

---

## Ringkasan

- Next.js 16.5 membalik default caching menjadi **eksplisit** lewat `cacheComponents: true` di `next.config.ts` dan direktif `'use cache'`, sehingga berlaku seragam untuk `fetch()`, ORM, maupun SDK eksternal.
- Pasangan `cacheLife(profile)` dan `cacheTag(tag)` memberi kendali penuh atas umur kesegaran data dan target invalidasi tanpa membuang cache seluruh rute.
- Gunakan `updateTag(tag)` (1 argumen) di dalam Server Action untuk *read-your-own-writes* seketika, dan gunakan `revalidateTag(tag, 'max')` (2 argumen) pada webhook atau revalidasi latar belakang agar terhindar dari *cache stampede*.
- Letakkan **Anti-Corruption Layer (ACL)** di modul `import 'server-only'` dengan skema Zod 4 yang memvalidasi nominal Rupiah integer positif (`BR-02`) dan membangun DTO publik secara whitelist agar field rahasia seperti `supplier_cost_idr` tidak pernah bocor (`BR-04`).
- Gunakan Route Handler sebagai **BFF tipis** yang meneruskan pembacaan ke DAL ter-cache dan membungkus seluruh error ke format standar **RFC 9457** (`application/problem+json`).
- Padukan Server Component dengan Client island **TanStack Query 5** melalui `initialData`, `staleTime` yang selaras, dan `QueryClient` per pohon komponen lewat lazy `useState` untuk menghindari waterfall ganda maupun kebocoran state SSR.
- Migrasi dari `getStaticProps` (`revalidate`) dan `fetch(..., { next: { revalidate, tags } })` dapat dilakukan bertahap dengan memindahkan logika cache ke fungsi DAL `'use cache'`.

---

## Referensi resmi

- [Next.js Docs — Cache Components & `"use cache"`](https://nextjs.org/docs/app/getting-started/caching-and-revalidating) — panduan resmi `cacheComponents`, `cacheLife`, `cacheTag`, `updateTag`, dan `revalidateTag` di Next.js App Router.
- [Next.js Docs — Route Handlers (`route.ts`)](https://nextjs.org/docs/app/building-your-application/routing/route-handlers) — kontrak `GET`/`POST`, `Request`, `NextResponse`, serta pola BFF di App Router.
- [TanStack Query v5 Docs — Advanced Server Rendering & Hydration](https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr) — praktik terbaik `initialData`, `staleTime`, dan isolasi `QueryClient` pada lingkungan SSR.
- [RFC 9457 — Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html) — spesifikasi resmi IETF untuk format respons error `application/problem+json`.
- [Zod Documentation](https://zod.dev/) — referensi skema validasi runtime TypeScript dan transformasi tipe aman di perbatasan server.
- [Vitest Documentation](https://vitest.dev/guide/) — konfigurasi alias modul, mock environment `jsdom`, dan penulisan unit test modern.

---

## Checkpoint capstone

- [x] Cache Components (`cacheComponents: true`, `"use cache"`, `cacheTag`, `updateTag`) memisahkan shell katalog ter-cache dari stok/keranjang dinamis serta menjaga DTO publik bebas `supplierCostIdr` (`BR-04`) pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).
- [ ] Route Handler BFF katalog dan endpoint terkait di proyek capstone Anda sudah mengembalikan format error RFC 9457 (`application/problem+json`) untuk seluruh kasus input tidak valid dan kegagalan upstream.
- [ ] Setiap Client island TanStack Query pada halaman katalog menerima `initialData` dari Server Component dengan `staleTime` yang selaras sehingga tab Network tidak menampilkan request duplikat saat halaman pertama kali dibuka.

---

← [08 · Client state & state machine](../08-client-state-dan-state-machine/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) →
