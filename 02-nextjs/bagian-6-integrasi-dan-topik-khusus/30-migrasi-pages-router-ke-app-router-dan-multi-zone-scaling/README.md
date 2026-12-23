# Modul 30 · Migrasi Pages Router → App Router & Multi-Zone Scaling

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±4 jam  
> **Prasyarat:** Memahami seluruh fondasi App Router, [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones), dan [Cache-Control](../../../05-lampiran/glosarium.md#cache-control).

Modul ini membahas strategi migrasi bertahap dari Pages Router (`pages/`) ke [App Router](../../../05-lampiran/glosarium.md#app-router) (`app/`) secara berdampingan tanpa menghentikan trafik produksi, pemetaan pola data fetching lama ke [Server Component](../../../05-lampiran/glosarium.md#server-component) dan Cache Components, serta penskalaan organisasi besar melalui [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones) dengan pemantauan CDN cache hit ratio. Di akhir modul, Anda akan meninjau modul perencanaan migrasi di `kode/` dan menyelesaikan empat latihan yang menjaga keamanan transisi lintas zona pada NusaMarket (`*.nusamarket.test`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang strategi migrasi bertahap (incremental adoption) antara direktori `pages/` dan `app/` dalam satu repositori Next.js 16.5 tanpa menimbulkan konflik resolusi rute maupun downtime produksi.
2. Memetakan artefak Pages Router (`_document.tsx`, `_app.tsx`, `getServerSideProps`, `getStaticProps`, `getStaticPaths`, dan `next/router`) ke padanan modern di App Router (`layout.tsx`, async Server Component, `"use cache"`, `generateStaticParams()`, dan `next/navigation`) beserta konsekuensi runtime-nya.
3. Mengonfigurasi batas arsitektur [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones) dengan `rewrites`, `assetPrefix`, serta cookie sesi lintas subdomain agar tim katalog, editorial, dan checkout dapat melakukan deploy secara independen.
4. Mengukur, menafsirkan, dan mengoptimalkan CDN cache hit ratio agar shell halaman dan aset statis tidak membanjiri origin server saat trafik promo meningkat.
5. Men-debug masalah transisi umum seperti hard navigation antar-router, bentrokan path `/_next/static/*`, kehilangan sesi cookie, dan jebakan `middleware.ts` legacy saat bermigrasi ke konvensi `proxy.ts`.
6. Menguji helper audit konflik rute, pemeta data fetcher, kalkulator cache hit ratio, dan pembangun header cookie menggunakan Vitest 5 secara deterministik.

---

## Konsep

### Masalah yang diselesaikan

Aplikasi Next.js yang sudah beroperasi bertahun-tahun di produksi hampir tidak pernah bisa ditulis ulang sekaligus (big-bang rewrite). Pada platform e-commerce dan editorial seperti NusaMarket, direktori `pages/` menyimpan ratusan halaman katalog, promo musiman, artikel ulasan, bantuan, dan akun pelanggan yang menghasilkan konversi harian. Menghentikan fitur produk selama berbulan-bulan demi memindahkan seluruh `pages/` ke `app/` sangat mahal dan berisiko: satu kesalahan pada caching, header SEO, atau sesi login bisa memutus checkout QRIS atau menurunkan peringkat mesin pencari.

Saat organisasi tumbuh, muncul tekanan kedua bahkan setelah semua rute pindah ke App Router. Satu repositori tunggal untuk tim katalog, editorial, checkout, dan merchant membuat build melambat, antrean deploy padat, dan risiko regresi lintas tim meningkat. Perubahan kecil pada artikel tidak seharusnya memicu risiko crash pada alur checkout.

Karena itu, kita menggabungkan dua pola komplementer: **koeksistensi bertahap `pages/` dan `app/`** dalam satu aplikasi untuk migrasi rute demi rute, serta **[Strangler Fig pattern](../../../05-lampiran/glosarium.md#strangler-fig) dan [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones)** agar tiap domain di-deploy otonom di bawah `nusamarket.test`.

### Koeksistensi direktori pages/ dan app/ beserta aturan resolusi rute

Next.js mengizinkan `pages/` dan `app/` (atau `src/pages/` dan `src/app/`) hidup berdampingan dengan satu syarat mutlak: **dua berkas tidak boleh menyelesaikan URL path yang identik**. Jika `pages/products.tsx` dan `app/products/page.tsx` sama-sama aktif, `next build` langsung gagal agar server tidak menghadapi ambiguitas routing di produksi.

Konflik tidak selalu tampak dari nama file mentah. `pages/products/index.tsx` dan `pages/products.tsx` sama-sama memetakan `/products`, begitu pula `app/(marketing)/products/page.tsx` karena route group tidak membentuk segmen URL. Karena itu, audit otomatis di CI harus menormalkan kedua daftar rute dan memastikan irisannya selalu kosong sebelum build berjalan.

```mermaid
flowchart LR
    A["Trafik Masuk (nusamarket.test)"] --> B{"Pemeriksa Rute (Router Check)"}
    B -->|"Rute lama: /legacy/*, /promo/*"| C["pages/ (Pages Router)"]
    B -->|"Rute baru: /products/*, /articles/*"| D["app/ (App Router)"]
    C -.->|"Cookie Sesi (Domain=.nusamarket.test)"| D
    D -.->|"Navigasi Lintas Router (Hard Navigation)"| C
```

Selama kedua router hidup bersama, perhatikan tiga konsekuensi internalnya:

1. **Isolasi pohon React:** `pages/` dibungkus `_document.tsx` dan `_app.tsx`, sedangkan `app/` dibungkus `app/layout.tsx` dan nested layout. State React in-memory (Context/Zustand di `_app.tsx`) tidak dibagikan ke rute `app/`.
2. **Hard navigation di batas router:** navigasi dari `pages/promo.tsx` ke `app/products/[slug]/page.tsx` memicu reload dokumen penuh karena format payload berbeda (`__NEXT_DATA__` JSON vs RSC Flight payload).
3. **Pengelompokan migrasi mengurangi gesekan UX:** pindahkan klaster halaman yang sering dikunjungi berurutan (misalnya kategori dan detail produk) dalam satu gelombang agar pengguna jarang melompat bolak-balik antar-router.

### Pemetaan arsitektur data fetching: dari _app/_document & getServerSideProps ke RSC

Migrasi ke App Router bukan sekadar memindahkan folder, melainkan mengubah batas server dan browser. Di Pages Router, halaman adalah satu bundle browser besar yang menerima `pageProps` dari `getServerSideProps` atau `getStaticProps`. Di [App Router](../../../05-lampiran/glosarium.md#app-router), [Server Component](../../../05-lampiran/glosarium.md#server-component) menjadi default berbasis [RSC](../../../05-lampiran/glosarium.md#rsc): kode server memanggil [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) (`server-only`) tanpa masuk ke bundle browser, sementara interaktivitas diisolasi pada [Client component](../../../05-lampiran/glosarium.md#client-component) bertanda `"use client"`.

| Pola Pages Router Lama | Padanan App Router Modern | Alasan Arsitektur |
| :--- | :--- | :--- |
| `_document.tsx` | `app/layout.tsx` (`<html>`, `<body>`) | Satu pintu untuk bahasa, `next/font`, dan landmark global. |
| `_app.tsx` | `app/layout.tsx` + Client Provider tipis | Layout induk tetap Server Component agar bundle client ramping. |
| `getServerSideProps` | Async Server Component + `cookies()` / `headers()` / `connection()` di `<Suspense>` | Data dinamis per request tidak memblokir shell HTML lewat [Streaming SSR / Suspense](../../../05-lampiran/glosarium.md#streaming-ssr). |
| `getStaticProps` | Async Server Component + `"use cache"` + `cacheLife()` / `cacheTag()` | Caching Next.js 16 bersifat opt-in per fungsi/komponen melalui [Cache Components](../../../05-lampiran/glosarium.md#cache-components). |
| `getStaticPaths` | `generateStaticParams()` | Daftar slug untuk pre-rendering build-time atau generasi on-demand. |
| `next/head` / `next-seo` | Export `metadata` / `generateMetadata()` | Deduplikasi dan render tag SEO/OpenGraph terpusat di server. |
| `next/router` (`useRouter`) | `next/navigation` | Memisahkan `usePathname`, `useSearchParams`, dan aksi navigasi imperatif. |
| `pages/api/*.ts` | `app/api/**/route.ts` ([Route Handler](../../../05-lampiran/glosarium.md#route-handler)) | Web Standard `Request`/`Response` untuk webhook, SSE, dan [BFF](../../../05-lampiran/glosarium.md#bff). |

Saat memindahkan `getServerSideProps`, jangan menyalin blok `Promise.all` lambat ke satu `await` di atas `page.tsx`, karena [TTFB](../../../05-lampiran/glosarium.md#ttfb) dan [LCP](../../../05-lampiran/glosarium.md#lcp) akan tetap lambat. Pisahkan data stabil dengan `"use cache"` dan bungkus data dinamis (stok, harga promo personal, keranjang) dalam `<Suspense>` untuk mendapatkan manfaat [PPR](../../../05-lampiran/glosarium.md#ppr).

Contoh ringkas pergeseran dari `getStaticProps` ke Server Component ber-cache pada detail produk NusaMarket:

```tsx
// Sebelum (Pages Router lama — pages/products/[slug].tsx)
import type { GetStaticPaths, GetStaticProps } from 'next';

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: [{ params: { slug: 'kopi-gayo-arabika' } }],
  fallback: 'blocking',
});

export const getStaticProps: GetStaticProps = async ({ params }) => {
  const slug = String(params?.slug ?? '');
  const product = await fetchProductLegacy(slug);
  return {
    props: { product },
    revalidate: 300,
  };
};

// Sesudah (App Router Next.js 16 — app/products/[slug]/page.tsx)
import { cacheLife, cacheTag } from 'next/cache';

async function getProduct(slug: string) {
  'use cache';
  cacheLife('minutes');
  cacheTag(`product:${slug}`);
  return fetchProductFromDal(slug);
}

export async function generateStaticParams() {
  return [{ slug: 'kopi-gayo-arabika' }];
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProduct(slug);
  const priceLabel = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(product.priceIdr);

  return (
    <article>
      <h1>{product.name}</h1>
      <p>{priceLabel}</p>
    </article>
  );
}
```

Perhatikan tiga hal krusial pada contoh di atas: `params` adalah `Promise` yang wajib di-`await` di Next.js 16, harga `priceIdr` selalu disimpan sebagai integer rupiah tanpa floating-point lalu diformat dengan `Intl.NumberFormat('id-ID', ...)`, dan pembatalan cache nantinya cukup dilakukan secara terarah lewat `revalidateTag('product:kopi-gayo-arabika')` atau `updateTag(...)` dari handler admin tanpa mem-build ulang seluruh katalog.

### Pergeseran model caching, navigasi, dan routing hook

Di Pages Router, status statis ([SSG](../../../05-lampiran/glosarium.md#ssg)), [ISR](../../../05-lampiran/glosarium.md#isr), atau dinamis ([SSR](../../../05-lampiran/glosarium.md#ssr)) ditetapkan di level halaman utuh; satu badge keranjang dinamis sering memaksa seluruh katalog memakai `getServerSideProps`. Di App Router Next.js 16 dengan [Cache Components](../../../05-lampiran/glosarium.md#cache-components), caching bergeser ke level fungsi/komponen melalui `"use cache"`, sementara pemanggilan `cookies()`, `headers()`, atau `connection()` cukup dibungkus `<Suspense>` agar shell halaman tetap dapat di-prerender.

Migrasi `next/router` ke `next/navigation` juga mempertegas kontrak hook client:

- `usePathname()` hanya mengembalikan path tanpa query string.
- `useSearchParams()` membaca query string, tetapi wajib dibungkus `<Suspense>` pada rute statis.
- `useRouter()` menyediakan `push`, `replace`, `refresh`, `back`, dan `forward` tanpa `router.events`; `router.refresh()` menyegarkan Server Component tanpa membuang state Client Component lokal.

Karena itu, komponen navbar bersama selama masa transisi sebaiknya menerima prop sederhana (`activePath`, `cartCount`) dan tidak mengimpor `next/router` secara langsung di pohon `app/`.

### Pola Strangler Fig dan arsitektur Next.js Multi-Zones

Saat jumlah squad bertambah, satu aplikasi Next.js besar menimbulkan friksi build dan deploy. [Strangler Fig pattern](../../../05-lampiran/glosarium.md#strangler-fig) dan [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones) memisahkan aplikasi **pada batas rute/URL**, berbeda dari [Micro-Frontends](../../../05-lampiran/glosarium.md#micro-frontends) runtime Module Federation yang menyatukan banyak bundle di satu halaman. Setiap zona punya build dan jadwal deploy sendiri, disatukan di bawah `https://nusamarket.test` lewat `rewrites` atau reverse proxy.

```mermaid
flowchart TB
    U["Pengguna Browser"] --> CDN["CDN / Edge Proxy (Cache-Control)"]
    CDN --> Z0["Zona Utama (nusamarket.test)"]
    Z0 -->|"/* (Katalog & Beranda)"| APP0["App Storefront (app/)"]
    Z0 -->|"Rewrite /editorial/*"| Z1["Zona Editorial (editorial.nusamarket.test)"]
    Z0 -->|"Rewrite /checkout/*"| Z2["Zona Checkout (checkout.nusamarket.test)"]
    Z1 --> A1["Aset Unik (assetPrefix: /editorial-static)"]
    Z2 --> A2["Aset Unik (assetPrefix: /checkout-static)"]
    Z0 -.->|"Cookie Sesi (Domain=.nusamarket.test)"| Z1
    Z1 -.->|"Cookie Sesi (Domain=.nusamarket.test)"| Z2
```

| Dimensi | Monolit App Router (1 Zona) | Multi-Zones |
| :--- | :--- | :--- |
| Navigasi antar-fitur | Soft navigation via RSC payload | Hard navigation di batas zona |
| Kecepatan build & deploy | Melambat seiring ukuran repo | Terisolasi per tim/domain |
| Blast radius bug | Global dependency berdampak luas | Insiden editorial tidak memutus checkout |
| Kompleksitas operasional | Rendah (1 pipeline & config) | Tinggi (koordinasi `assetPrefix`, shell parity, proxy) |

Jangan memecah ke Multi-Zones terlalu dini pada tim kecil. Gunakan [Monorepo](../../../05-lampiran/glosarium.md#monorepo) selama batas tim dan waktu build masih sehat; adopsi Multi-Zones ketika domain (seperti `/editorial` dan `/checkout`) stabil dan biaya koordinasi sudah melampaui beban operasional Multi-Zones.

Agar chunk `/_next/static/*` tidak bentrok, zona sekunder wajib menetapkan `assetPrefix` unik dan zona utama meneruskan path tersebut lewat `rewrites`:

```ts
// Ilustrasi next.config.ts di zona sekunder (editorial)
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  assetPrefix: '/editorial-static',
};

export default nextConfig;
```

```ts
// Ilustrasi next.config.ts di zona utama (storefront)
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async rewrites() {
    const editorialOrigin = 'https://editorial.nusamarket.test';
    const checkoutOrigin = 'https://checkout.nusamarket.test';

    return [
      {
        source: '/editorial',
        destination: `${editorialOrigin}/editorial`,
      },
      {
        source: '/editorial/:path*',
        destination: `${editorialOrigin}/editorial/:path*`,
      },
      {
        source: '/editorial-static/_next/:path*',
        destination: `${editorialOrigin}/editorial-static/_next/:path*`,
      },
      {
        source: '/checkout',
        destination: `${checkoutOrigin}/checkout`,
      },
      {
        source: '/checkout/:path*',
        destination: `${checkoutOrigin}/checkout/:path*`,
      },
      {
        source: '/checkout-static/_next/:path*',
        destination: `${checkoutOrigin}/checkout-static/_next/:path*`,
      },
    ];
  },
};

export default nextConfig;
```

Dengan aturan tersebut, permintaan HTML maupun chunk JavaScript/CSS milik zona editorial tidak pernah tertukar dengan chunk milik storefront atau checkout, bahkan ketika keduanya di-deploy pada waktu yang berbeda dan menghasilkan hash file berbeda.

### Konsistensi sesi cookie lintas zona dan batas navigasi keras

Baik dalam koeksistensi `pages/` ↔ `app/` maupun antar-zona `*.nusamarket.test`, `localStorage` tidak cocok untuk sesi karena terisolasi per origin dan rawan [XSS](../../../05-lampiran/glosarium.md#xss). Gunakan [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) pada parent domain dengan atribut lengkap:

- `Domain=.nusamarket.test` dan `Path=/` agar seluruh zona terpercaya menerima sesi yang sama.
- `HttpOnly` agar `document.cookie` tidak dapat membaca token.
- [SameSite=Lax](../../../05-lampiran/glosarium.md#samesite-cookie) untuk meredam [CSRF](../../../05-lampiran/glosarium.md#csrf) sambil mengizinkan navigasi GET normal.
- `Secure` agar cookie hanya dikirim lewat HTTPS.

Jangan memakai `.nusamarket.test` pada subdomain pihak ketiga yang tidak dikelola penuh. Sesuai [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), isi cookie wajib berupa opaque session ID—bukan PII (nama, email, NIK)—dan identitas di-resolve di server via [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer).

### Mengukur efisiensi origin lewat CDN cache hit ratio dan Cache-Control

Setiap zona tambahan menambah cluster origin yang mengonsumsi CPU dan koneksi database. Bila [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) keliru atau `assetPrefix` tidak ter-cache, trafik promo akan membanjiri semua origin. Pantau **CDN Cache Hit Ratio**:

$$\text{Cache Hit Ratio} = \frac{\text{hits}}{\text{hits} + \text{misses}} \times 100\%$$

Jika total request `0`, kembalikan `0` agar tidak menghasilkan `NaN` di dashboard SLO. Pisahkan metrik menjadi tiga segmen agar aset immutable tidak menyamarkan regresi HTML:

1. **Aset statis (`/_next/static/*`):** target `>= 99%` (`public, max-age=31536000, immutable`).
2. **Katalog & editorial publik:** target `>= 85–95%` (`"use cache"`, `s-maxage`, `stale-while-revalidate`, [ETag](../../../05-lampiran/glosarium.md#etag), [Vary header](../../../05-lampiran/glosarium.md#vary-header)).
3. **Checkout & akun (`/checkout/*`, `/api/orders/*`):** wajar `0%` (`private, no-store`).

### Strategi rollout bertahap, observability, dan rollback

Urutkan migrasi dari risiko terendah ke transaksi paling kritis: (1) artikel dan halaman daun statis, (2) katalog dan detail produk SEO-critical sambil membandingkan [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) ([LCP](../../../05-lampiran/glosarium.md#lcp), `INP`, `CLS`), (3) rute terautentikasi non-finansial sambil menguji cookie dan [hydration](../../../05-lampiran/glosarium.md#hydration), lalu (4) keranjang dan checkout QRIS sandbox. Pantau error rate 4xx/5xx, latensi p95, dan hit ratio selama 24 jam melewati puncak `19:00–22:00 Asia/Jakarta` di setiap gelombang agar rollback cukup mengembalikan rewrite atau rute tunggal tersebut.

### Legacy Bridge Note

Saat memigrasikan codebase legacy Pages Router, tangani lima jembatan ini secara eksplisit:

- **Koeksistensi `pages/` ↔ `app/`:** perpindahan antar-router memicu hard navigation. Jaga tinggi header/footer tetap identik dan bagikan cookie sesi di `.nusamarket.test` (`HttpOnly`, `SameSite=Lax`, `Secure`).
- **`next-seo` / `next/head` manual → Metadata API:** `next/head` tidak berlaku di `app/`; ganti dengan `metadata`/`generateMetadata()` sambil menjaga konsistensi URL kanonis di kedua router.
- **`middleware.ts` → `proxy.ts`:** di Next.js 16, [Proxy (`proxy.ts`)](../../../05-lampiran/glosarium.md#proxy-nextjs) menggantikan `middleware.ts` untuk redirect optimistik, rewrite zona, dan CSP nonce—tanpa query DB berat. Ulangi otorisasi di DAL dan [Server Actions](../../../05-lampiran/glosarium.md#server-actions).
- **API proxy lama di `getServerSideProps` → DAL & Route Handler:** hindari loopback HTTP ke `/api/proxy/*` sendiri dari server; panggil modul `server-only` di DAL langsung dari Server Component dan sisakan `route.ts` untuk webhook, SSE, atau BFF client.
- **Koneksi DB tanpa singleton pool:** saat `pages/` dan `app/` mengakses PostgreSQL bersamaan, simpan `new Pool()` pada singleton `globalThis` agar HMR dev dan runtime serverless tidak kehabisan koneksi (`too many connections`).

---

## Praktik

Pada bagian praktik ini, kita menelusuri implementasi nyata di direktori `./kode/` yang memodelkan empat pondasi perencanaan migrasi NusaMarket: audit konflik rute `pages/` vs `app/`, pemetaan data fetcher legacy ke padanan App Router, kalkulasi CDN cache hit ratio yang aman, serta perutean target Multi-Zones. Kita juga melihat bagaimana hasilnya diuji dengan Vitest 5 dan diverifikasi penuh oleh skrip `uji.ps1`.

### Langkah 1 · Memeriksa konfigurasi proyek, dependensi, dan build

Sebelum menyentuh kode logika, periksa versi stack dan skrip verifikasi di `./kode/`. Proyek lab ini menggunakan baseline Next.js 16.5.1, React 19.3.1, TypeScript 7.0.2 strict, dan Vitest 5.1.2 dengan module type ESM.

**File:** `kode/package.json`

```json
{
  "name": "nusamarket-m30-pages-to-app-migration",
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

Konfigurasi Next.js dan Vitest dibuat ramping agar build Turbopack dan test runner bekerja cepat dengan alias path `@/*` yang konsisten terhadap `tsconfig.json`.

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

```ts
// File: vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
```

### Langkah 2 · Membangun utilitas perencanaan migrasi dan Multi-Zones

Seluruh logika inti modul ini berada di dalam satu berkas TypeScript murni tanpa efek samping agar mudah dipanggil dari halaman Server Component, skrip pre-build CI, maupun unit test [Vitest](../../../05-lampiran/glosarium.md#vitest).

```ts
// File: src/lib/migration-planner.ts

export function auditPagesToAppRoute(
  pagesRoutes: string[],
  appRoutes: string[]
): { ok: boolean; conflicts: string[] } {
  const appSet = new Set(appRoutes);
  const conflicts = pagesRoutes.filter((route) => appSet.has(route));
  return { ok: conflicts.length === 0, conflicts };
}

export function mapLegacyDataFetcher(
  fetcher: 'getServerSideProps' | 'getStaticProps' | 'getStaticPaths'
): string {
  switch (fetcher) {
    case 'getServerSideProps':
      return 'Async Server Component + cookies()/headers()/connection() di <Suspense>';
    case 'getStaticProps':
      return 'Async Server Component + "use cache" + cacheLife()';
    case 'getStaticPaths':
      return 'generateStaticParams()';
  }
}

export function computeCdnCacheHitRatio(hits: number, misses: number): number {
  const total = hits + misses;
  if (total <= 0) return 0;
  return Math.round((hits / total) * 10000) / 100;
}

export function resolveMultiZoneTarget(pathname: string): string {
  if (pathname.startsWith('/editorial')) return 'https://editorial.nusamarket.test';
  if (pathname.startsWith('/checkout')) return 'https://checkout.nusamarket.test';
  return 'https://nusamarket.test';
}
```

Perhatikan keputusan desain kecil namun penting di balik keempat fungsi tersebut:

- `auditPagesToAppRoute` memakai `Set` untuk pencarian `O(1)` sehingga tetap cepat meskipun daftar rute `pages/` dan `app/` membengkak hingga ribuan halaman.
- `mapLegacyDataFetcher` memakai union literal ketat pada parameter `fetcher` dan `switch` yang exhaustive—compiler TypeScript 7 akan langsung memperingatkan bila ada kasus baru yang lupa dipetakan.
- `computeCdnCacheHitRatio` menjaga pembagian aman (`if (total <= 0) return 0`) dan membulatkan hasil hingga dua angka di belakang koma (`Math.round((hits / total) * 10000) / 100`) agar ramah ditampilkan pada kartu metrik SLO maupun assertion unit test.
- `resolveMultiZoneTarget` memisahkan dua zona domain yang paling masuk akal untuk di-deploy independen pada NusaMarket (`/editorial` dan `/checkout`) sementara seluruh path katalog lainnya tetap jatuh ke zona utama `https://nusamarket.test`.

### Langkah 3 · Merender ringkasan cache hit ratio di App Router

Di `src/app/`, kita melihat bentuk minimal App Router modern tanpa `_document.tsx` atau `_app.tsx`. `layout.tsx` memegang metadata SEO tingkat root serta elemen `<html lang="id">` dan `<body>`, sementara `page.tsx` adalah Server Component murni yang menghitung dan me-render metrik CDN cache hit ratio langsung di server tanpa mengirim fungsi helper ke bundle JavaScript browser.

```tsx
// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 30 Migrasi Pages → App Router',
  description: 'Audit konflik rute, pemetaan data fetcher, dan Multi-Zone scaling',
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
import { computeCdnCacheHitRatio } from '@/lib/migration-planner';

export default function HomePage() {
  const hitRatio = computeCdnCacheHitRatio(940, 60);
  return (
    <main>
      <h1>NusaMarket Migrasi Pages → App Router &amp; Multi-Zones</h1>
      <p>CDN Cache Hit Ratio: {hitRatio}%</p>
    </main>
  );
}
```

Karena tidak ada direktif `"use client"`, seluruh halaman `/` ini dapat diprerender statis pada waktu `next build` dan disajikan langsung dari edge cache dengan ukuran Client JS minimal.

### Langkah 4 · Menulis unit test skenario migrasi dan perutean zona

Selanjutnya, berkas pengujian di `test/pages-to-app-migration.test.ts` memvalidasi tiga kontrak utama: ketiadaan maupun keberadaan konflik rute, kebenaran string pemetaan data fetcher, serta akurasi kalkulasi cache hit ratio dan resolusi target zona.

```ts
// File: test/pages-to-app-migration.test.ts
import { describe, expect, it } from 'vitest';
import {
  auditPagesToAppRoute,
  computeCdnCacheHitRatio,
  mapLegacyDataFetcher,
  resolveMultiZoneTarget,
} from '../src/lib/migration-planner';

describe('Modul 30 — Migrasi Pages Router → App Router & Multi-Zones', () => {
  it('mendeteksi konflik rute antara pages/ dan app/', () => {
    expect(auditPagesToAppRoute(['/legacy', '/promo'], ['/products'])).toEqual({
      ok: true,
      conflicts: [],
    });
    expect(auditPagesToAppRoute(['/products'], ['/products'])).toEqual({
      ok: false,
      conflicts: ['/products'],
    });
  });

  it('memetakan data fetcher lama ke padanan App Router', () => {
    expect(mapLegacyDataFetcher('getServerSideProps')).toContain('Server Component');
    expect(mapLegacyDataFetcher('getStaticProps')).toContain('use cache');
    expect(mapLegacyDataFetcher('getStaticPaths')).toBe('generateStaticParams()');
  });

  it('menghitung CDN cache hit ratio dan merutekan Multi-Zones', () => {
    expect(computeCdnCacheHitRatio(950, 50)).toBe(95);
    expect(computeCdnCacheHitRatio(0, 0)).toBe(0);
    expect(resolveMultiZoneTarget('/editorial/kopi')).toBe(
      'https://editorial.nusamarket.test'
    );
  });
});
```

### Langkah 5 · Memperluas implementasi ke kebutuhan production NusaMarket

Dalam proyek nyata di luar lab minimal `./kode/`, fungsi murni pada `migration-planner.ts` biasanya tidak berhenti di unit test, melainkan diintegrasikan ke dua titik operasional penting:

1. **Pre-build gate di CI:** sebuah skrip Node.js memindai direktori `src/pages/` dan `src/app/`, menormalkan file route group dan dynamic segment, lalu memanggil `auditPagesToAppRoute`. Bila `ok` bernilai `false`, pipeline berhenti dalam hitungan milidetik—jauh lebih cepat daripada menunggu Turbopack gagal setelah kompilasi panjang.
2. **Router zona yang aware trailing slash dan query string:** saat memanggil `resolveMultiZoneTarget` di balik edge proxy atau `proxy.ts`, kita juga perlu mengawal kasus seperti `/editorial-promo` agar tidak salah diarahkan ke zona `/editorial`. Solusinya adalah memeriksa batas segmen (`pathname === '/editorial' || pathname.startsWith('/editorial/')`) bukan sekadar `startsWith('/editorial')`.

### Menjalankan dan menguji

Masuk ke folder `kode/` lalu jalankan instalasi, unit test, serta skrip verifikasi menyeluruh `uji.ps1` (yang juga memeriksa `next build`, `tsc --noEmit`, seluruh `solusi/latihan-1..4`, header `File:`, encoding tanpa BOM/NUL, dan keberadaan `pnpm-lock.yaml`).

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/30-migrasi-pages-router-ke-app-router-dan-multi-zone-scaling/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 30 Next.js · Migrasi Pages Router → App Router & Multi-Zones ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
▲ Next.js 16.5.1 (Turbopack)
✓ Compiled successfully
Route (app)
┌ ○ /
└ ○ /_not-found
○  (Static)  prerendered as static content
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Audit migrasi Pages → App Router & Multi-Zones terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 30 Next.js).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Migrasikan rute dari daun yang paling terisolasi (misalnya halaman artikel atau detail produk publik) terlebih dahulu, pantau error rate 4xx/5xx, latensi origin, serta cache hit ratio CDN selama minimal 24 jam melewati puncak trafik harian, baru lanjutkan ke rute terautentikasi dan transaksi checkout kritis.

Selain urutan rollout, terapkan standar operasional berikut ketika tim menjalankan koeksistensi `pages/` ↔ `app/` atau Multi-Zones di skala produksi:

- **Pertahankan kesetaraan shell visual dan design tokens:** terbitkan header, footer, token warna, dan tipografi dari paket bersama di [monorepo](../../../05-lampiran/glosarium.md#monorepo) (misalnya `@nusamarket/ui`) dengan versi semver yang terkelola. Pastikan tinggi navbar identik antara rute `pages/`, `app/`, dan zona sekunder agar hard navigation tidak menimbulkan lonjakan CLS yang mengganggu.
- **Standarkan `assetPrefix` untuk setiap zona sekunder:** jangan pernah membiarkan dua zona menyajikan chunk statis di `/_next/static/` tanpa prefix unik atau domain aset CDN terpisah. Sertakan pengecekan otomatis di smoke test Playwright setelah deploy untuk memastikan tidak ada aset JS/CSS yang mengembalikan `404`.
- **Gunakan boundary batas segmen saat mencocokkan path zona:** gunakan pola `/editorial` atau `/editorial/:path*` alih-alih pencocokan string substring longgar yang berisiko menangkap rute seperti `/editorial-guidelines` di zona yang salah.
- **Disiplin header `Cache-Control` per segmen:** aset statis immutable ber-hash diberi `public, max-age=31536000, immutable`; halaman publik ber-cache memakai kombinasi `"use cache"`/`s-maxage` + `stale-while-revalidate`; sedangkan rute checkout dan akun pengguna wajib memakai `private, no-store` agar respons sensitif tidak pernah tersimpan di CDN bersama.
- **Terapkan cookie sesi aman dan ramping:** gunakan satu cookie opaque session ID dengan `Domain=.nusamarket.test; Path=/; HttpOnly; SameSite=Lax; Secure`. Jangan pernah menyimpan data pribadi (email, nomor telepon, NIK) dalam payload cookie atau query string URL.
- **Pindahkan kontrak redirect dan keamanan dari `middleware.ts` ke `proxy.ts`:** simpan hanya tugas ringan (redirect optimistik, rewrite zona, injeksi header CSP nonce) di `proxy.ts`, lalu selalu ulangi verifikasi sesi serta otorisasi peran di dalam Data Access Layer dan Server Action.
- **Jaga singleton pool koneksi database:** selama masa transisi ketika rute `pages/api/*` dan `app/` mengakses PostgreSQL secara bersamaan, pastikan keduanya mengimpor satu helper koneksi singleton (`globalThis`) dari lapisan DAL bersama agar jumlah koneksi tidak meledak saat HMR development maupun cold start/scale-out serverless.
- **Simpan timestamp dalam UTC ISO-8601 dan uang dalam integer IDR:** saat meneruskan data transaksi antar-zona (misalnya dari keranjang storefront ke halaman checkout QRIS), gunakan timestamp UTC ISO-8601 (misalnya `2026-12-23T04:30:00Z`) dan baru format ke `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura` di layer tampilan. Seluruh nominal disimpan sebagai integer rupiah dan diformat melalui `Intl.NumberFormat('id-ID', ...)`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengaktifkan rute yang sama di `pages/products.tsx` dan `app/products/page.tsx` sekaligus akan menyebabkan build error konflik rute di Next.js. Selalu hapus atau pindahkan berkas `pages/` dalam commit yang sama segera setelah padanan `app/` siap, dan jaga validasi `auditPagesToAppRoute` aktif di CI.

### 1. Rute ganda di direktori `pages/` dan `app/`

Kesalahan klasik saat dua tim bekerja paralel adalah satu tim membuat `app/products/page.tsx` tanpa menghapus `pages/products.tsx` (atau `pages/products/index.tsx`) yang lama.

```text
# Salah: kedua file menyelesaikan URL /products
src/pages/products/index.tsx
src/app/products/page.tsx
```

**Akibatnya:** `next build` langsung gagal dengan konflik rute duplikat dan memblokir seluruh pipeline rilis meskipun halaman lain tidak berubah. Lebih buruk lagi, jika tim hanya menguji lokal pada cabang fitur sebelum rebase dengan `main`, konflik baru ketahuan saat penggabungan menjelang jadwal deploy.

```text
# Benar: hapus file pages/ lama dalam PR yang sama saat app/ menggantikannya
# Dihapus: src/pages/products/index.tsx
# Aktif:   src/app/products/page.tsx
```

Jalankan fungsi `auditPagesToAppRoute` pada skrip pre-build CI untuk mendeteksi potensi tabrakan path secara instan sebelum kompilasi Next.js dimulai.

### 2. Memakai `next/router` atau `next/head` di dalam App Router

Ketika developer memindahkan komponen kartu produk atau header dari `pages/` ke `app/`, sering kali impor lama terbawa tanpa disadari.

```tsx
// Salah: memakai next/head dan next/router di dalam app/products/page.tsx
import Head from 'next/head';
import { useRouter } from 'next/router';

export default function ProductPage() {
  const router = useRouter(); // Error runtime: NextRouter was not mounted
  return (
    <>
      <Head><title>Produk · {router.query.slug}</title></Head>
      <h1>Detail Produk</h1>
    </>
  );
}
```

**Akibatnya:** runtime melempar error `NextRouter was not mounted` ketika komponen dieksekusi di App Router, atau tag SEO di dalam `next/head` tidak di-render ke `<head>` HTML sehingga halaman produk kehilangan `title`, `canonical`, dan OpenGraph di mesin pencari.

```tsx
// Benar: export generateMetadata di Server Component + gunakan next/navigation di Client island
import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `Produk ${slug} · NusaMarket`,
    alternates: { canonical: `https://nusamarket.test/products/${slug}` },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <h1>Detail Produk: {slug}</h1>;
}
```

### 3. Melupakan `assetPrefix` pada zona sekunder Multi-Zones

Saat tim editorial baru memisahkan aplikasinya ke `editorial.nusamarket.test` lalu meneruskannya ke `nusamarket.test/editorial` melalui `rewrites`, pengembang kerap lupa mengisolasi path aset statis `/_next/static/*`.

```ts
// Salah: zona editorial tanpa assetPrefix
const nextConfig = {
  reactStrictMode: true,
};
export default nextConfig;
```

**Akibatnya:** HTML yang dikembalikan dari `/editorial` meminta script `/_next/static/chunks/app-editorial-abc.js`. Request tersebut masuk ke zona utama (`nusamarket.test`) yang tidak memiliki file chunk milik zona editorial, menghasilkan error `404 Not Found` sehingga halaman artikel kehilangan interaktivitas, font, atau CSS.

```ts
// Benar: beri assetPrefix unik dan tambahkan rewrite untuk aset tersebut di zona utama
const nextConfig = {
  reactStrictMode: true,
  assetPrefix: '/editorial-static',
};
export default nextConfig;
```

### 4. Menerbitkan cookie sesi lintas zona tanpa flag keamanan atau memakainya di `middleware.ts` untuk query DB berat

Kesalahan ini berbahaya dari sisi keamanan sekaligus performa. Sebagian tim menyalin helper cookie sederhana tanpa `HttpOnly`, `SameSite`, dan `Secure`, atau menaruh pengecekan query database langsung di file `middleware.ts` legacy saat melakukan migrasi.

```ts
// Salah: cookie tanpa proteksi dan validasi tanpa domain terkelola
export function buildInsecureCookie(token: string): string {
  return `nusamarket_session=${token}; Path=/`;
}
```

**Akibatnya:** pengguna otomatis ter-logout saat berpindah dari `nusamarket.test` ke `checkout.nusamarket.test` karena cookie host-only tidak dikirim ke subdomain. Selain itu, ketiadaan `HttpOnly` membuat token sesi mudah dibaca script XSS, ketiadaan `Secure` berisiko membocorkan token di jaringan non-HTTPS, dan ketiadaan `SameSite=Lax` memperlebar celah [CSRF](../../../05-lampiran/glosarium.md#csrf).

```ts
// Benar: cakupan parent domain bersama + flag keamanan lengkap
export function buildSharedSessionCookieHeader(
  token: string,
  domain = '.nusamarket.test'
): string {
  return `nusamarket_session=${token}; Domain=${domain}; Path=/; HttpOnly; SameSite=Lax; Secure`;
}
```

Pastikan pula `proxy.ts` hanya memeriksa keberadaan token secara optimistik untuk redirect cepat, sementara verifikasi tanda tangan/database sesi dilakukan di lapisan Data Access Layer setiap rute.

---

## Di dunia nyata

Bayangkan skenario tipikal pada platform consumer e-commerce dan editorial seperti NusaMarket yang dikelola **PT Nusa Niaga Digital** (perusahaan fiktif untuk studi kasus capstone). Selama tiga tahun pertama, seluruh situs berjalan di atas satu aplikasi Pages Router besar dengan lebih dari seratus rute: katalog produk lokal kurasi, halaman kampanye musiman, majalah ulasan editorial, keranjang belanja, dan checkout QRIS sandbox.

Saat tim mulai menargetkan perbaikan [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) menjelang puncak trafik promo akhir tahun, dua masalah muncul bersamaan. Pertama, halaman kategori dan ulasan produk menggunakan `getServerSideProps` demi menampilkan badge keranjang dan status promo personal, sehingga CDN cache hit ratio halaman HTML hanya berkisar di angka rendah dan memaksa origin server ditingkatkan berulang kali saat lonjakan trafik malam (`19:00–22:00 Asia/Jakarta`). Kedua, tim editorial ingin merilis artikel ulasan baru tiga kali sehari sementara tim checkout menerapkan pembekuan rilis (code freeze) ketat menjelang periode kampanye untuk menjaga stabilitas transaksi QRIS bernilai ratusan juta hingga miliaran rupiah per hari.

Solusi pragmatis yang diterapkan tim tersebut berjalan bertahap dalam tiga kuartal tanpa menghentikan penjualan harian:

1. **Kuartal 1 (Koeksistensi & Gelombang Editorial):** Tim memindahkan halaman artikel dan panduan belanja terlebih dahulu dari `pages/articles/` ke `app/articles/`, menggantikan `next-seo` manual dengan `generateMetadata()`, dan mengaktifkan `"use cache"` plus `cacheTag` untuk konten artikel. Pipeline CI menambahkan gate audit konflik rute `auditPagesToAppRoute` agar tidak ada PR yang menabrak path `pages/` aktif.
2. **Kuartal 2 (Katalog SEO-Critical & Isolasi Cache):** Halaman katalog dan detail produk berpindah ke App Router dengan pemisahan tegas antara shell publik ter-cache dan pulau stok/keranjang dinamis di dalam `<Suspense>`. Tim memantau pemisahan metrik CDN cache hit ratio per segmen rute dan memastikan harga selalu dihitung dalam integer rupiah (`Rp185.000` diformat lewat `Intl.NumberFormat('id-ID', ...)`), serta waktu tayang flash sale disimpan dalam UTC ISO-8601 sebelum diformat ke `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`.
3. **Kuartal 3 (Multi-Zones Scaling):** Ketika deployment artikel harian mulai terlalu sering memicu antrean CI storefront, tim memisahkan `/editorial` ke zona `editorial.nusamarket.test` dengan `assetPrefix: '/editorial-static'` dan `/checkout` ke zona `checkout.nusamarket.test`. Sesi pengguna disatukan melalui cookie `HttpOnly`, `SameSite=Lax`, `Secure` pada `Domain=.nusamarket.test`. Setiap zona kini memiliki dashboard cache hit ratio, rollback independen, dan SLO sendiri tanpa mengganggu konversi checkout harian.

Pola evolusi bertahap seperti ini adalah standar industri pada tim engineering matang: migrasi teknologi tidak diperlakukan sebagai proyek berhenti-berproduksi, melainkan sebagai investasi arsitektur terukur yang langsung membuktikan dampaknya pada kecepatan situs, biaya origin server, dan otonomi tim.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan implementasi referensinya tersedia sebagai proyek mandiri di [`solusi/`](solusi/). Kerjakan satu per satu sebelum memeriksa kunci jawaban, lalu verifikasi masing-masing dengan `pnpm test` di dalam folder solusi atau lewat `pwsh -NoProfile -File .\uji.ps1` dari `kode/`.

### 1. Audit Konflik & Kesiapan Migrasi Rute `[Dasar]`

Buat fungsi `auditPagesToAppRoute(pagesRoutes, appRoutes)` di `src/route-conflict.ts` (referensi: `solusi/latihan-1/src/route-conflict.ts`, pengujian: `solusi/latihan-1/test/route-conflict.test.ts`). Fungsi menerima dua array string rute dan mengembalikan objek `{ ok: boolean; conflicts: string[] }` yang mendeteksi path identik antara `pages/` dan `app/`.

- *Kriteria selesai:* `auditPagesToAppRoute(['/promo'], ['/products'])` mengembalikan `{ ok: true, conflicts: [] }`, `auditPagesToAppRoute(['/products'], ['/products'])` mengembalikan `{ ok: false, conflicts: ['/products'] }`, serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-1/`.

### 2. Pemeta Data Fetcher Lama `[Dasar]`

Buat fungsi `mapLegacyDataFetcher(fetcher)` di `src/fetcher-mapper.ts` (referensi: `solusi/latihan-2/src/fetcher-mapper.ts`, pengujian: `solusi/latihan-2/test/fetcher-mapper.test.ts`). Fungsi menerima salah satu dari `'getServerSideProps' | 'getStaticProps' | 'getStaticPaths'` dan mengembalikan padanan App Router yang sesuai (`Async Server Component + Suspense`, `Async Server Component + "use cache"`, atau `generateStaticParams()`).

- *Kriteria selesai:* hasil pemetaan `'getServerSideProps'` memuat kata `Suspense`, `'getStaticProps'` memuat `use cache`, `'getStaticPaths'` bernilai persis `'generateStaticParams()'`, serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-2/`.

### 3. Kalkulator CDN Cache Hit Ratio `[Menengah]`

Buat fungsi `computeCdnCacheHitRatio(hits, misses)` di `src/cache-hit-ratio.ts` (referensi: `solusi/latihan-3/src/cache-hit-ratio.ts`, pengujian: `solusi/latihan-3/test/cache-hit-ratio.test.ts`). Fungsi menghitung persentase `(hits / (hits + misses)) * 100` yang dibulatkan hingga dua angka desimal dan tetap aman ketika total request bernilai nol atau negatif.

- *Kriteria selesai:* `computeCdnCacheHitRatio(900, 100)` mengembalikan `90`, `computeCdnCacheHitRatio(0, 0)` mengembalikan `0` (bukan `NaN`), hasil rasio pecahan dibulatkan tepat dua desimal, serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-3/`.

### 4. Pembangun Header Cookie Sesi Lintas Zona `[Tantangan]`

Buat fungsi `buildSharedSessionCookieHeader(token, domain = '.nusamarket.test')` di `src/shared-cookie.ts` (referensi: `solusi/latihan-4/src/shared-cookie.ts`, pengujian: `solusi/latihan-4/test/shared-cookie.test.ts`). Fungsi menyusun string header `Set-Cookie` bernama `nusamarket_session` yang menyertakan cakupan domain lintas zona dan seluruh atribut keamanan standar produksi.

- *Kriteria selesai:* untuk input `'tok-123'`, output mengandung `nusamarket_session=tok-123`, `Domain=.nusamarket.test`, `Path=/`, `HttpOnly`, `SameSite=Lax`, dan `Secure`, parameter `domain` kustom dapat menimpa nilai default, serta `pnpm run typecheck && pnpm test` lulus di `solusi/latihan-4/`.

---

## Ringkasan

- Migrasi `pages/` → `app/` berjalan bertahap selama tidak ada konflik URL; audit otomatis `auditPagesToAppRoute` di CI mencegah kegagalan build dari cabang paralel.
- Data fetching bergeser dari level halaman (`getServerSideProps`, `getStaticProps`, `getStaticPaths`, `_app`/`_document`) ke level komponen (`layout.tsx`, Server Component, `"use cache"`, `<Suspense>`, `generateStaticParams()`).
- Hard navigation terjadi di batas `pages/` ↔ `app/` maupun antar-zona; jaga paritas header/footer dan bagikan cookie sesi `HttpOnly`, `SameSite=Lax`, `Secure` pada `Domain=.nusamarket.test`.
- [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones) memakai `rewrites` dan `assetPrefix` unik agar aset `/_next/static/*` tidak bentrok dan deploy antar-tim independen.
- CDN cache hit ratio dipantau terpisah per segmen (aset immutable, HTML publik, rute privat `no-store`) untuk melindungi origin server dari lonjakan trafik.
- Legacy bridge diselesaikan terarah: Metadata API menggantikan `next/head`/`next-seo`, `proxy.ts` menggantikan `middleware.ts`, DAL menggantikan API proxy loopback, dan pool database dibuat singleton.

---

## Referensi resmi

- [Next.js Docs: Migrating from Pages to App Router](https://nextjs.org/docs/app/guides/migrating/app-router-migration)
- [Next.js Docs: Multi-Zones](https://nextjs.org/docs/app/guides/multi-zones)
- [Next.js Docs: Proxy File Convention (`proxy.ts`)](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [Next.js Docs: `use cache` Directive & Cache Components](https://nextjs.org/docs/app/api-reference/directives/use-cache)
- [MDN Web Docs: `Set-Cookie` HTTP Header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)
- [MDN Web Docs: `Cache-Control` HTTP Header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)

---

## Checkpoint capstone

- [x] Kesiapan migrasi bertahap, pemisahan domain antar-zona, dan integrasi akhir seluruh milestone M1–M5 tervalidasi pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).
- [ ] (Opsional mandiri) Tambahkan skrip pre-build pemindai `src/pages/` dan `src/app/` ke pipeline CI lokal Anda agar `auditPagesToAppRoute` berjalan otomatis setiap kali Anda membuka pull request.

---

**Navigasi:** [← Modul 29: Technical SEO, OpenGraph Dinamis, Sitemap & Proxy Lanjutan](../29-technical-seo-opengraph-dinamis-sitemap-dan-proxy-lanjutan/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Silabus](../../../SILABUS.md)
