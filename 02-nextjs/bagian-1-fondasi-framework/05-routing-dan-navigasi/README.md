# Modul 05 · Routing & Navigasi

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam  
> **Prasyarat:** Memahami struktur App Router dasar dan `searchParams` pada Modul 01–04.

Modul ini membedah arsitektur file-based routing pada Next.js 16.5 App Router — mulai dari hierarki konvensi segmen, mekanisme `async params` dan `searchParams`, route groups tanpa polusi URL, hingga strategi canonical URL (`BR-05`) pada domain NusaMarket. Anda juga akan meninjau jembatan migrasi konkret dari Pages Router legacy agar transisi kode produksi berlangsung aman tanpa merusak pengalaman pengguna maupun peringkat mesin pencari.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan cara kerja hierarki file-based routing pada [App Router](../../../05-lampiran/glosarium.md#app-router) beserta urutan pembungkusan `layout.tsx`, `error.tsx`, `loading.tsx`, `not-found.tsx`, dan `page.tsx`.
2. Mengonfigurasi dynamic segments (`[slug]`) dan route groups (`(editorial)`) untuk memisahkan domain katalog dan artikel editorial tanpa menambah segmen URL publik.
3. Mengimplementasikan pembacaan `async params` dan `searchParams` bertipe `Promise` di Next.js 16 lengkap dengan validasi slug dan pemanggilan `notFound()`.
4. Membuat fungsi pembersih canonical URL yang menghapus parameter pelacak seperti `utm_*`, `fbclid`, dan parameter pengurutan sementara sesuai aturan bisnis `BR-05`.
5. Membedakan arsitektur routing Pages Router (`pages/`, `getServerSideProps`, `getStaticProps`, `getInitialProps`, `middleware.ts`, `pages/api/`, dan `next/router`) dengan padanan modern di `src/app/` dan `next/navigation`.
6. Menguji halaman Server Component asinkron dan utilitas routing menggunakan Vitest 5 serta React Testing Library tanpa bergantung pada browser penuh.

## Konsep

### Masalah yang diselesaikan

Pada aplikasi single-page tradisional, definisi routing sering tersebar di satu file konfigurasi besar yang memetakan string URL ke komponen. Ketika fitur e-commerce seperti NusaMarket tumbuh — mencakup katalog SEO-critical, artikel review editorial, keranjang, dan checkout QRIS sandbox — pola terpusat tersebut memicu tiga masalah. Sulit mengisolasi batas pemuatan (`loading`) dan kegagalan (`error`) per sub-fitur; layout navigasi kerap ter-remount sehingga state client serta posisi scroll hilang; dan batas [code splitting](../../../05-lampiran/glosarium.md#code-splitting) antara data server dan bundle client harus diatur manual.

App Router mengatasi ini dengan [file-based routing](../../../05-lampiran/glosarium.md#file-based-routing) yang menyatukan struktur URL, hierarki React Server Components ([RSC](../../../05-lampiran/glosarium.md#rsc)), `<Suspense>`, serta Error Boundary langsung di dalam pohon `src/app/`. Setiap folder menjadi segmen rute, sedangkan nama file khusus menentukan peran komponen pada segmen tersebut. Engineer baru dapat memetakan seluruh rute `nusamarket.test`, layout persisten, dan boundary kegagalan hanya dari struktur direktori. Pola ini sekaligus menertibkan duplikasi URL SEO akibat parameter pelacak seperti `utm_source` atau `fbclid` dan parameter tampilan sementara `sort=price-asc` yang kerap memecah otoritas indeks mesin pencari.

### Mental model hierarki file-based routing dan RSC payload

Pada arsitektur [SSR](../../../05-lampiran/glosarium.md#ssr) tradisional berbasis halaman, setiap klik tautan meminta dokumen HTML baru, membuang DOM lama, lalu mengeksekusi ulang JavaScript dari nol. Pada App Router, pemuatan awal tetap mengirim HTML lengkap dari server demi [LCP](../../../05-lampiran/glosarium.md#lcp) dan SEO, sedangkan navigasi berikutnya lewat `<Link>` berubah menjadi soft navigation yang hanya meminta RSC Payload untuk segmen yang berubah.

Saat pengguna berpindah dari `/products/kopi-gayo` menuju `/products/tenun-sikka`, `src/app/layout.tsx` tidak di-remount sehingga `<nav>` dan state pencarian tetap hidup. Browser cukup menerima payload RSC ter-serialisasi untuk segmen `products/[slug]` baru, lalu React memperbarui slot `children` secara presisi. Dengan begitu, navigasi terasa secepat SPA sambil mempertahankan keamanan eksekusi [Server Component](../../../05-lampiran/glosarium.md#server-component).

```mermaid
flowchart TD
    U["Pengguna klik Link /products/tenun-sikka"] --> R["Router Client Next.js"]
    R --> C{"Segmen berubah?"}
    C -->|"Root layout tetap"| L["Pertahankan src/app/layout.tsx"]
    C -->|"Dynamic slug baru"| F["Fetch RSC Payload dari server"]
    F --> S["Jalankan Server Component async params"]
    S --> D{"Produk ditemukan?"}
    D -->|"Ya"| P["Stream UI ke slot children"]
    D -->|"Tidak"| N["Aktifkan boundary not-found.tsx"]
    L --> P
```

Next.js juga memakai segment-level caching di client selama sesi pengguna. Tautan `<Link>` yang masuk viewport akan di-prefetch otomatis untuk segmen statis atau shell `loading.tsx`, sehingga perpindahan terasa instan sementara data dinamis tetap di-stream lewat [streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr).

### Konvensi file segmen: layout.tsx, loading.tsx, error.tsx, dan not-found.tsx

Keunggulan utama App Router terletak pada kontrak hierarki file di dalam setiap folder segmen rute. Anda tidak perlu membungkus setiap komponen `page.tsx` secara manual dengan `<Suspense>` atau `<ErrorBoundary>` karena Next.js menyusun struktur pohon React otomatis pada saat build dan runtime berdasarkan file khusus yang hadir di direktori tersebut.

```mermaid
flowchart LR
    A["layout.tsx (Shell persisten)"] --> B["error.tsx ('use client' Error Boundary)"]
    B --> C["loading.tsx (Suspense Fallback)"]
    C --> D["page.tsx / not-found.tsx"]
```

Memahami urutan pembungkusan ini menjelaskan hampir seluruh perilaku runtime yang sering membingungkan pemula:

| File konvensi | Eksekusi default | Peran internal React / HTTP | Pertahankan state lintas navigasi? |
|---|---|---|---|
| `layout.tsx` | Server Component | Shell antarmuka bersama yang membungkus `children` | Ya, tidak di-remount saat segmen anak berubah |
| `error.tsx` | Wajib `'use client'` | [Error boundary](../../../05-lampiran/glosarium.md#error-boundary) lokal untuk segmen dan anaknya | Tidak, me-reset sub-pohon saat `reset()` dipanggil |
| `loading.tsx` | Server Component | Boundary `<Suspense fallback={...}>` otomatis | Tidak, tampil sementara saat streaming berlangsung |
| `not-found.tsx` | Server Component | UI status 404 saat `notFound()` dipanggil | Tidak, menggantikan render `page.tsx` terkait |
| `page.tsx` | Server Component | Titik masuk leaf yang menjadikan rute dapat diakses publik | Tidak, selalu di-render ulang untuk segmen rute baru |

Dua konsekuensi penting muncul dari urutan tersebut. Pertama, karena `error.tsx` berada di dalam `layout.tsx`, kegagalan di `page.tsx` tidak merobohkan menu navigasi root; pengguna bisa menekan tombol coba lagi (`reset()`) atau berpindah rute. Sebaliknya, error di dalam `layout.tsx` sendiri hanya bisa ditangkap oleh `error.tsx` induk atau `global-error.tsx`. Kedua, `notFound()` menghentikan render secara terkontrol, menampilkan `not-found.tsx` terdekat dengan status HTTP `404` pada respons awal, atau menyisipkan tag `<meta name="robots" content="noindex" />` saat streaming agar halaman kosong tidak menjadi soft-404 di mesin pencari.

Bedakan juga peran `loading.tsx` dengan loading lokal. `loading.tsx` aktif saat transisi rute level segmen, sedangkan aksi kecil seperti menambah item ke keranjang sebaiknya memakai `<Suspense>` granular atau state pending di [Client component](../../../05-lampiran/glosarium.md#client-component) agar seluruh halaman tidak berkedip.

### Route groups dan organisasi arsitektur tanpa polusi URL

Di NusaMarket, ranah toko (`/products`, `/cart`, `/checkout`) dan konten editorial (`/articles`, `/guides`) memiliki kebutuhan tata letak berbeda. Menaruh artikel di `src/app/editorial/articles/[slug]/page.tsx` memang merapikan folder, tetapi merusak URL publik menjadi `/editorial/articles/panduan-seduh`.

Route groups menyelesaikan konflik tersebut: folder bertanda kurung seperti `src/app/(editorial)/articles/[slug]/page.tsx` dihapus seluruhnya dari URL akhir sehingga tetap melayani `/articles/[slug]`. Anda juga bisa menaruh `layout.tsx`, `loading.tsx`, dan `error.tsx` khusus di dalam `(editorial)/` atau `(checkout)/` agar layout checkout QRIS tetap minimal tanpa memengaruhi halaman artikel. Pastikan dua route group tidak menghasilkan URL akhir identik (misalnya sama-sama `/`), karena Next.js akan menggagalkan build akibat ambiguitas rute.

### Dynamic segments, async params, dan kontrak searchParams di Next.js 16

Konten NusaMarket seperti ribuan SKU produk dan ratusan artikel review tidak mungkin ditulis sebagai folder statis satu per satu. Untuk itu, App Router menyediakan dynamic segments dengan sintaks kurung siku seperti `[slug]`. Setiap segmen URL yang cocok — misalnya `kopi-gayo` pada `/products/kopi-gayo` atau `tenun-sikka` pada `/products/tenun-sikka` — diteruskan ke komponen halaman melalui properti `params`.

Di sinilah letak perubahan kontrak kritis yang wajib dipahami pada Next.js 15 dan 16. Pada versi App Router sebelumnya, `params` dan `searchParams` adalah objek sinkron biasa. Sejak Next.js 15 ke atas — dan ditegakkan sepenuhnya di Next.js 16.5 — keduanya berubah menjadi `Promise` asinkron (`params: Promise<{ slug: string }>` dan `searchParams: Promise<Record<string, string | string[] | undefined>>`). Mengapa perubahan besar ini dilakukan? Jawabannya terletak pada arsitektur rendering paralel, [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr), dan streaming. Dengan menjadikan akses data permintaan bersifat asinkron, runtime Next.js dapat mulai mengirim shell statis halaman ke browser lebih awal sebelum seluruh metadata permintaan selesai dievaluasi, sekaligus memaksa developer menyatakan titik suspensi (`await`) secara eksplisit di dalam kode TypeScript strict.

```tsx
// Contoh pola async params dan searchParams pada Server Component Next.js 16
interface CatalogPageProps {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ page?: string; sort?: string }>;
}

export default async function CatalogPage({ params, searchParams }: CatalogPageProps) {
  const { category } = await params;
  const { page = '1', sort = 'relevansi' } = await searchParams;

  return (
    <section>
      <h1>Kategori: {category}</h1>
      <p>Halaman {page} · Urutan: {sort}</p>
    </section>
  );
}
```

Perlu diperhatikan pula aspek keamanan saat membaca `slug` dari `params`. Nilai dari URL selalu merupakan input eksternal tidak tepercaya (untrusted input). Sebelum meneruskan `slug` ke pemanggilan [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) atau menyusun path file maupun request API internal, kita wajib memvalidasi formatnya — misalnya hanya mengizinkan huruf kecil, angka, dan tanda hubung (`/^[a-z0-9-]+$/`). Validasi ketat di gerbang masuk mencegah anomali seperti karakter ter-encode aneh, path traversal (`../etc/passwd`), atau lookup yang membebani backend dengan string acak tanpa batas. Apabila validasi gagal atau entitas tidak ditemukan, memanggil `notFound()` langsung memutus eksekusi secara aman.

### Navigasi deklaratif vs programatik dan canonical URL (BR-05)

Di App Router, terdapat dua pola navigasi utama yang masing-masing punya peran berbeda. Pertama adalah navigasi deklaratif menggunakan komponen `<Link href="...">` dari `next/link`. Ini harus menjadi pilihan default untuk hampir seluruh perpindahan halaman di NusaMarket — menu navigasi utama, kartu produk, tautan artikel editorial, hingga breadcrumb — karena `<Link>` menghasilkan tag HTML `<a href>` asli yang aksesibel bagi pengguna keyboard serta screen reader ([WCAG](../../../05-lampiran/glosarium.md#wcag)), mendukung pembukaan tab baru lewat klik tengah atau `Ctrl+Click`, dapat di-crawl mesin pencari, dan mengaktifkan prefetching otomatis.

Kedua adalah navigasi programatik menggunakan hook `useRouter()` dari `next/navigation` (hanya di dalam Client Component dengan direktif `'use client'`) atau fungsi `redirect()` dari `next/navigation` (di Server Component, Server Action, maupun Route Handler). Gunakan navigasi programatik hanya sebagai respons terhadap suatu aksi atau kondisi bisnis — misalnya mengarahkan pengguna ke halaman status QRIS setelah pembayaran selesai di-submit, atau mengirim pengguna belum login ke `/login`. Memakai `<div onClick={() => router.push(...)}>` untuk navigasi biasa adalah praktik buruk karena merusak aksesibilitas, menghilangkan dukungan prefetch, dan menyembunyikan struktur tautan dari crawler.

Di sisi SEO, navigasi e-commerce sangat erat kaitannya dengan pengelolaan canonical URL (`BR-05`). Pada domain `nusamarket.test`, pengunjung bisa datang ke `/products` dari berbagai kanal dengan query string yang berbeda-beda:

- `https://nusamarket.test/products?category=kopi&utm_source=instagram&utm_campaign=ramadan`
- `https://nusamarket.test/products?category=kopi&fbclid=IwAR0contoh123`
- `https://nusamarket.test/products?category=kopi&sort=price-asc`

Secara konten inti, ketiga URL tersebut menampilkan daftar produk kategori kopi yang sama persis. Jika tag `<link rel="canonical">` atau builder tautan berbagi tidak menormalisasi query string tersebut, mesin pencari dapat menganggapnya sebagai tiga halaman duplikat. Solusi arsitekturalnya adalah memisahkan parameter fungsional yang mengubah himpunan konten (seperti `category=kopi`) dari parameter sementara atau pelacak (`utm_*`, `fbclid`, dan `sort`). Selain itu, pengurutan kunci parameter secara alfabetis (`Object.keys(rawQuery).sort()`) memastikan bahwa `?category=kopi&brand=gayo` dan `?brand=gayo&category=kopi` selalu menghasilkan satu string canonical URL yang deterministik dan stabil.

### Legacy Bridge Note

Dalam praktik industri, hampir tidak ada proyek enterprise yang langsung lahir di atas Next.js 16 App Router. Banyak tim masih memelihara aplikasi produksi yang dibangun di atas Pages Router (`pages/`) dengan pola klasik yang sudah berjalan bertahun-tahun. Memahami pemetaan langsung antara arsitektur lama dan baru akan membantu Anda melakukan migrasi secara bertahap menggunakan pola [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig) — memindahkan satu segmen rute demi satu segmen rute di balik satu domain tanpa membekukan pengembangan fitur bisnis.

| Konsep / API Legacy (`pages/`) | Padanan Modern App Router (`src/app/`) | Dampak arsitektur utama |
|---|---|---|
| `pages/products/[slug].tsx` + `getServerSideProps` | `src/app/products/[slug]/page.tsx` (async Server Component) | Fetch data langsung di komponen server dengan `await params`, tanpa serialisasi prop penuh di `__NEXT_DATA__` |
| `getStaticProps` + `getStaticPaths` | Server Component + `generateStaticParams` / [Cache Components](../../../05-lampiran/glosarium.md#cache-components) | Caching menjadi lebih granular di level fungsi/komponen, bukan hanya satu halaman penuh |
| `pages/_app.tsx` & `pages/_document.tsx` | `src/app/layout.tsx` (Root Layout) | Shell HTML `<html>`/`<body>` dan layout bersama disatukan di satu Server Component persisten |
| `pages/_error.tsx` & `pages/404.tsx` | `error.tsx` (`'use client'`) & `not-found.tsx` | Error boundary dan status 404 dapat dipasang per segmen rute, bukan hanya global |
| `getInitialProps` | Dihapus; ganti dengan fetch server / DAL / `headers()` & `cookies()` | Mencegah pola antipattern yang mematikan optimasi statis di seluruh pohon rute |
| `middleware.ts` | [Proxy (`proxy.ts`)](../../../05-lampiran/glosarium.md#proxy-nextjs) | Intersepsi request di tepi jaringan untuk redirect optimistik, rewrite, dan header keamanan |
| `pages/api/*.ts` | [Route Handler](../../../05-lampiran/glosarium.md#route-handler) (`src/app/api/**/route.ts`) | Memakai Web Standard `Request` dan `Response`, mendukung streaming native tanpa helper Node.js khusus |
| `import { useRouter } from 'next/router'` | `import { useRouter, usePathname, useSearchParams } from 'next/navigation'` | Memisahkan akses navigasi App Router di Client Component; properti `router.query` diganti `useSearchParams()` / `await params` |

Hal paling krusial saat memigrasikan komponen interaktif dari `pages/` ke `src/app/` adalah perilaku `useRouter`. Pada Pages Router, satu hook `useRouter()` dari `next/router` menggabungkan navigasi, pathname, dan query parameter sekaligus, termasuk event `router.events.on('routeChangeStart', ...)`. Di App Router, import dari `next/router` tidak akan terpasang sama sekali dan langsung memicu crash runtime `NextRouter was not mounted`. Di `next/navigation`, API dipecah agar komponen hanya berlangganan bagian URL yang benar-benar dibutuhkannya: `useRouter()` untuk aksi navigasi (`push`, `replace`, `back`, `refresh`), `usePathname()` untuk membaca path aktif, dan `useSearchParams()` untuk query string di client. Jika komponen lama Anda membutuhkan `slug` dari dynamic segment `[slug]`, sebaiknya buka `const { slug } = await params;` di Server Component halaman lalu teruskan sebagai prop biasa atau gunakan `useParams()` di Client Component.

## Praktik

Pada bagian ini kita akan menelusuri implementasi referensi NusaMarket yang berada di folder [kode/](kode/README.md). Setiap potongan kode di bawah ini diambil secara persis dari file nyata pada proyek referensi sehingga Anda dapat membandingkannya langsung saat menjalankan pengujian maupun memodifikasi latihan.

### Langkah 1 · Meninjau struktur proyek dan konfigurasi baseline

Proyek ini mengunci Next.js 16.5.1, React 19.3.1, TypeScript 7.0.2 strict, dan Vitest 5.1.2 (`jsdom`). Berikut isi verbatim `kode/package.json`:

```json
{
  "name": "nusamarket-m05-app-router-nav",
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

Konfigurasi Next.js dan Vitest dibuat seminimal mungkin agar Anda dapat fokus pada perilaku inti App Router tanpa distraksi plugin tambahan. Mengaktifkan `reactStrictMode: true` membantu menangkap efek samping yang tidak murni sejak tahap development.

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

Perhatikan juga bahwa `kode/tsconfig.json` menggunakan `"strict": true`, `"moduleResolution": "bundler"`, dan menyertakan `.next/types/**/*.ts` agar tipe rute yang di-generate oleh Next.js ikut diverifikasi ketika Anda menjalankan `pnpm run typecheck`.

### Langkah 2 · Membangun root layout dan halaman beranda

Setiap aplikasi App Router wajib memiliki satu root layout di `src/app/layout.tsx` yang me-render elemen `<html>` dan `<body>`. Di sinilah kita mendefinisikan bahasa dokumen `lang="id"`, metadata dasar halaman untuk SEO, serta bar navigasi utama yang memakai `<Link>` dari `next/link` menuju halaman beranda, produk unggulan, dan artikel editorial.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'NusaMarket — Routing & Navigasi App Router',
  description: 'Dynamic segments, route groups, loading.tsx, error.tsx, not-found.tsx',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <nav aria-label="Navigasi utama">
          <Link href="/">Beranda</Link> | <Link href="/products/kopi-gayo">Kopi Gayo</Link> |{' '}
          <Link href="/articles/panduan-seduh">Editorial</Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
```

Perhatikan bahwa tautan ke artikel editorial memakai `href="/articles/panduan-seduh"` tanpa menyertakan `(editorial)`. Karena `(editorial)` adalah route group, URL publik yang diekspos ke pengguna dan mesin pencari tetap bersih. Sementara itu, atribut `aria-label="Navigasi utama"` memberi identitas semantik bagi pembaca layar agar mudah melompat antar-region halaman.

Halaman beranda (`src/app/page.tsx`) bertindak sebagai Server Component leaf sederhana yang me-render elemen `<main>` untuk konten utama.

```tsx
// File: src/app/page.tsx
export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Routing App Router Next.js 16</h1>
      <p>Pilih produk atau artikel editorial dari navigasi di atas.</p>
    </main>
  );
}
```

### Langkah 3 · Menambahkan boundary loading, error, dan not-found

Selanjutnya kita mendefinisikan tiga file konvensi perlindungan segmen di root `src/app/`. Saat rute anak sedang menunggu data asinkron, Next.js otomatis menampilkan `loading.tsx` dengan atribut aksesibilitas `role="status"` agar screen reader mengumumkan proses pemuatan.

```tsx
// File: src/app/loading.tsx
export default function GlobalLoading() {
  return <p role="status">Memuat halaman NusaMarket...</p>;
}
```

Jika terjadi kegagalan runtime tak terduga pada salah satu segmen anak, `error.tsx` menangkapnya sebagai Error Boundary lokal. Direktif `'use client'` wajib berada pada baris pertama setelah komentar header agar React dapat memasang state Error Boundary dan menangani event `onClick={reset}` di browser.

```tsx
// File: src/app/error.tsx
'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section role="alert">
      <h2>Terjadi kendala saat memuat rute</h2>
      <p>{error.message}</p>
      <button type="button" onClick={reset}>
        Coba Lagi
      </button>
    </section>
  );
}
```

Untuk kasus ketika pengguna mengunjungi URL yang tidak cocok atau ketika fungsi `notFound()` dipanggil dari dalam `page.tsx`, Next.js me-render `not-found.tsx` sambil mempertahankan shell navigasi utama dari `layout.tsx`.

```tsx
// File: src/app/not-found.tsx
export default function NotFoundPage() {
  return (
    <main>
      <h1>404 · Halaman NusaMarket Tidak Ditemukan</h1>
    </main>
  );
}
```

### Langkah 4 · Mengimplementasikan dynamic segments dan route group

Sekarang kita meninjau dua rute dinamis inti di proyek referensi: detail produk di [kode/src/app/products/[slug]/page.tsx](kode/src/app/products/[slug]/page.tsx) dan artikel editorial di `kode/src/app/(editorial)/articles/[slug]/page.tsx`. Keduanya merupakan async Server Component yang menerima `params` bertipe `Promise<{ slug: string }>`, membukanya dengan `await params`, lalu memanggil `notFound()` dari `next/navigation` jika entitas tidak tersedia.

```tsx
// File: src/app/products/[slug]/page.tsx
import { notFound } from 'next/navigation';

const PRODUCTS: Readonly<Record<string, { name: string; priceIdr: number }>> = {
  'kopi-gayo': { name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
  'tenun-sikka': { name: 'Tenun Ikat Sikka', priceIdr: 420000 },
};

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = PRODUCTS[slug];
  if (!product) {
    notFound();
  }

  return (
    <main>
      <h1 data-testid="product-title">{product.name}</h1>
      <p>Rp {product.priceIdr.toLocaleString('id-ID')}</p>
    </main>
  );
}
```

Perhatikan bagaimana harga produk disimpan sebagai integer Rupiah murni (`85000` dan `420000`), bukan angka desimal floating-point, lalu diformat ke format lokal Indonesia hanya saat di-render ke tampilan. Pada codebase produksi yang lebih besar, Anda disarankan memakai `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(product.priceIdr)` agar simbol mata uang dan pemisah ribuan konsisten di seluruh lingkungan Node.js maupun browser.

Pada sisi editorial, file `page.tsx` ditempatkan di dalam folder `(editorial)`. Struktur ini menjaga pemisahan ownership antara fitur toko dan konten bacaan sementara URL publik tetap `/articles/[slug]`.

```tsx
// File: src/app/(editorial)/articles/[slug]/page.tsx
import { notFound } from 'next/navigation';

const ARTICLES: Readonly<Record<string, { title: string; body: string }>> = {
  'panduan-seduh': {
    title: 'Panduan Seduh Kopi Arabika Gayo',
    body: 'Gunakan rasio 1:15 dengan air bersuhu 92°C.',
  },
};

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = ARTICLES[slug];
  if (!article) {
    notFound();
  }

  return (
    <article>
      <h1>{article.title}</h1>
      <p>{article.body}</p>
    </article>
  );
}
```

Perhatikan satu detail kecil yang sangat penting untuk TypeScript di kedua file di atas: peta objek `PRODUCTS` dan `ARTICLES` masih bisa ditingkatkan pada modul lanjutan dengan `Object.hasOwn(PRODUCTS, slug)` sebelum indexing dinamis agar kunci bawaan prototype seperti `toString` atau `constructor` tidak pernah lolos dari pengecekan `if (!product)`. Kita akan menyinggung mitigasi penuh mengenai validasi `slug` tersebut pada bagian kesalahan umum dan latihan kedua.

### Langkah 5 · Menjaga canonical URL bebas parameter duplikat

Untuk memenuhi aturan bisnis `BR-05` di NusaMarket, helper murni [kode/src/lib/route-utils.ts](kode/src/lib/route-utils.ts) bertanggung jawab merakit canonical URL yang bersih, deterministik, dan bebas parameter pelacak `utm_*` maupun parameter pengurutan sementara `sort`.

```ts
// File: src/lib/route-utils.ts
export function buildCanonicalUrl(
  baseUrl: string,
  pathname: string,
  rawQuery: Readonly<Record<string, string | undefined>>,
): string {
  const cleanOrigin = baseUrl.replace(/\/$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const params = new URLSearchParams();

  for (const key of Object.keys(rawQuery).sort()) {
    if (key.startsWith('utm_') || key === 'sort') continue;
    const value = rawQuery[key];
    if (value) params.set(key, value);
  }

  const qs = params.toString();
  return qs ? `${cleanOrigin}${cleanPath}?${qs}` : `${cleanOrigin}${cleanPath}`;
}
```

Ada tiga keputusan desain yang patut dicatat pada fungsi ini: normalisasi trailing slash pada `baseUrl`, memastikan `cleanPath` selalu diawali garis miring `/`, dan pengurutan kunci via `.sort()`. Dengan `URLSearchParams`, encoding nilai parameter otomatis aman mengikuti standar RFC sehingga karakter khusus atau spasi tidak merusak format URL akhir.

### Langkah 6 · Menulis pengujian unit dan komponen

Pengujian otomatis di `kode/test/routing.test.tsx` membuktikan bahwa baik fungsi murni `buildCanonicalUrl` maupun komponen Server Component asinkron dapat diuji secara cepat di Vitest 5 tanpa menyalakan server HTTP penuh. Karena `ProductDetailPage` dan `ArticleDetailPage` adalah fungsi `async` yang mengembalikan JSX, pengujian cukup melakukan `await` terhadap pemanggilannya dengan `params: Promise.resolve(...)` lalu meneruskan hasilnya ke `render()` dari React Testing Library.

```tsx
// File: test/routing.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ArticleDetailPage from '../src/app/(editorial)/articles/[slug]/page';
import ProductDetailPage from '../src/app/products/[slug]/page';
import { buildCanonicalUrl } from '../src/lib/route-utils';

afterEach(() => {
  cleanup();
});

describe('Modul 05 Next.js — App Router Dynamic Segments & Canonical URL', () => {
  it('menghapus parameter utm_* dan sort sementara untuk canonical URL BR-05', () => {
    const url = buildCanonicalUrl('https://nusamarket.test', '/products', {
      category: 'kopi',
      utm_source: 'instagram',
      sort: 'price-asc',
    });
    expect(url).toBe('https://nusamarket.test/products?category=kopi');
  });

  it('me-render halaman produk dan editorial dari async params Next.js 16', async () => {
    const productJsx = await ProductDetailPage({ params: Promise.resolve({ slug: 'kopi-gayo' }) });
    render(productJsx);
    expect(screen.getByTestId('product-title').textContent).toBe('Kopi Arabika Gayo 250g');

    cleanup();
    const articleJsx = await ArticleDetailPage({ params: Promise.resolve({ slug: 'panduan-seduh' }) });
    render(articleJsx);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Panduan Seduh');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut dari terminal PowerShell di dalam direktori `02-nextjs/bagian-1-fondasi-framework/05-routing-dan-navigasi/kode` untuk menginstal dependensi, memverifikasi pengujian unit/komponen, serta menjalankan skrip verifikasi modul lengkap (`uji.ps1`).

```powershell
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pnpm test` terlihat seperti berikut:

```text
> nusamarket-m05-app-router-nav@1.0.0 test .../kode
> vitest run

 RUN  v5.1.2 .../kode

 ✓ test/routing.test.tsx (2 tests) 87ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  07:37:30
   Duration  2.06s (environment 69%, import 21%, tests 5%, transform 5%)
```

Sementara itu, skrip `pwsh -NoProfile -File .\uji.ps1` menjalankan 7 tahap verifikasi otomatis — mencakup pemeriksaan versi Node.js (>= 26) dan pnpm (>= 10), `next build`, `tsc --noEmit`, dan `vitest run` di `kode/` maupun `solusi/latihan-1..4`, pemeriksaan header `File:`, serta pengecekan bebas UTF-8 BOM — hingga menampilkan ringkasan akhir:

```text
=== Menguji Modul 05 Next.js · Routing & Navigasi App Router ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] App Router dynamic params, route group & canonical URL terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 05 Next.js).
```

## Konvensi & best practice production

Pada lingkungan production seperti platform e-commerce NusaMarket yang melayani trafik SEO organik dan kampanye iklan berbayar secara bersamaan, kualitas routing ditentukan oleh kedisiplinan terhadap konsistensi URL, keamanan data, serta stabilitas pengalaman pengguna saat terjadi gangguan.

> [!IMPORTANT]
> **Di production:** Berkas `error.tsx` wajib diberi direktif `'use client'` karena menggunakan React Error Boundary dan menerima fungsi `reset()` untuk mencoba ulang segmen rute secara lokal tanpa me-reload seluruh halaman. Hindari menampilkan pesan error backend mentah seperti stack trace internal atau nama tabel kepada pengguna akhir; tampilkan pesan ramah dan catat properti `error.digest` ke sistem observabilitas untuk penelusuran insiden.

Pertama, terapkan prinsip pemisahan layout berdasarkan konteks bisnis. Jangan menaruh semua widget berat seperti skrip analitik editorial, modul chat layanan pelanggan, atau sinkronisasi keranjang ke dalam root `src/app/layout.tsx`. Dengan memakai route groups (`(shop)`, `(editorial)`, `(checkout)`), Anda memastikan halaman checkout QRIS tetap ringan, fokus, dan bebas dari beban JavaScript milik halaman artikel review. Layout yang ramping juga membantu menjaga metrik [CLS](../../../05-lampiran/glosarium.md#cls) dan [INP](../../../05-lampiran/glosarium.md#inp) tetap dalam ambang hijau Core Web Vitals.

Kedua, jaga disiplin keamanan parameter URL sesuai [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp). Query string dan path segment adalah bagian paling terbuka dari aplikasi web: keduanya tercatat otomatis di riwayat browser, log reverse proxy, header `Referer` pihak ketiga, hingga dashboard analitik. Oleh karena itu, jangan pernah meletakkan data pribadi sensitif seperti alamat email pelanggan, nomor telepon, NIK, atau token sesi di dalam URL (misalnya `/checkout?email=budi@contoh.test`). Gunakan identifier buram (opaque ID) yang tidak bermakna di luar sesi terautentikasi, dan selalu validasi ulang format `params.slug` sebelum dipakai pada lapisan data.

Ketiga, kendalikan perilaku prefetching `<Link>` secara bijak. Pada halaman katalog yang menampilkan 40 hingga 60 kartu produk sekaligus, membiarkan seluruh tautan melakukan prefetch data dinamis secara agresif dapat menyebabkan lonjakan permintaan ke server (request amplification) saat pengguna sekadar melakukan scroll cepat. Untuk rute katalog padat atau tautan sekunder seperti footer legal, pertimbangkan mengatur strategi prefetch yang proporsional (misalnya `prefetch={false}` untuk tautan jarang diklik atau halaman dinamis mahal), sementara navigasi utama dan CTA konversi penting tetap di-prefetch.

Keempat, selalu sertakan penanda aksesibilitas dan judul halaman yang unik. Setiap halaman `page.tsx` dinamis di production idealnya mengekspor `generateMetadata` untuk membangun `<title>`, `description`, dan `alternates.canonical` menggunakan helper canonical URL Anda. Dari sisi aksesibilitas keyboard, pastikan elemen navigasi dibungkus `<nav aria-label="...">` dan setiap halaman memiliki tepat satu heading `<h1>` yang deskriptif agar fokus otomatis App Router saat perpindahan rute diumumkan secara jelas oleh screen reader.

## Kesalahan umum (anti-pattern)

Saat baru berpindah dari React SPA atau Pages Router lama ke Next.js 16 App Router, ada beberapa pola salah yang sangat sering lolos dari inspeksi mata namun langsung memicu error runtime, penurunan performa, atau celah SEO serius di production.

### 1. Mengimpor `useRouter` dari `next/router` di dalam `src/app/`

Ini adalah jebakan paling sering terjadi ketika menyalin komponen navigasi lama dari direktori `pages/` atau dari artikel tutorial pra-App Router.

```tsx
// SALAH: Mengimpor router milik Pages Router di dalam App Router
'use client';
import { useRouter } from 'next/router';

export function BackToCatalogButton() {
  const router = useRouter();
  return <button onClick={() => router.push('/products')}>Kembali</button>;
}
```

**Akibatnya:** Saat komponen di-render di dalam pohon `src/app/`, Next.js melempar error runtime `NextRouter was not mounted` dan seluruh segmen halaman jatuh ke Error Boundary (atau crash bila tidak ada `error.tsx`).

```tsx
// BENAR: Mengimpor useRouter dari next/navigation di Client Component
'use client';
import { useRouter } from 'next/navigation';

export function BackToCatalogButton() {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.push('/products')}>
      Kembali
    </button>
  );
}
```

> [!WARNING]
> **Jebakan:** Mengimpor `useRouter` dari `next/router` di dalam `src/app/` akan melempar error runtime `NextRouter was not mounted`; gunakan `next/navigation` di Client Component. Selain itu, selalu gunakan `<Link>` dibanding `router.push()` untuk tautan navigasi biasa agar fitur aksesibilitas dan prefetching tetap berfungsi.

### 2. Mengakses `params` atau `searchParams` secara sinkron tanpa `await`

Developer yang terbiasa dengan Next.js 13–14 sering langsung melakukan destructuring pada argumen komponen `page.tsx` tanpa menunggu `Promise` selesai.

```tsx
// SALAH: Menganggap params sebagai objek sinkron di Next.js 16
export default function ProductPage({ params }: { params: { slug: string } }) {
  return <h1>Produk: {params.slug}</h1>;
}
```

**Akibatnya:** Pada TypeScript 7 strict dengan Next.js 16.5, proses typecheck (`tsc --noEmit`) dan `next build` langsung gagal karena `params` bertipe `Promise<{ slug: string }>`. Jika dipaksa dengan casting `as any`, `params.slug` bernilai `undefined` saat runtime sehingga seluruh halaman produk gagal menemukan data.

```tsx
// BENAR: Gunakan async function dan await params sebelum membaca slug
export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <h1>Produk: {slug}</h1>;
}
```

### 3. Melupakan direktif `'use client'` pada `error.tsx` atau memakai `try/catch` yang menelan `notFound()`

Ada dua kesalahan pasangan terkait penanganan kegagalan segmen. Pertama, menulis `error.tsx` tanpa `'use client'` sehingga React menolak menjadikannya Error Boundary. Kedua, membungkus pemanggilan `notFound()` di dalam blok `try/catch` generik.

```tsx
// SALAH: try/catch generik menangkap exception internal milik notFound()
import { notFound } from 'next/navigation';

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    if (slug !== 'panduan-seduh') {
      notFound();
    }
    return <h1>Artikel {slug}</h1>;
  } catch {
    return <p>Terjadi kesalahan tak terduga.</p>;
  }
}
```

**Akibatnya:** Karena `notFound()` (dan `redirect()`) bekerja dengan melempar error kontrol internal Next.js, blok `catch` yang terlalu luas ikut menelannya. Akibatnya halaman tidak pernah menghasilkan status HTTP `404` dan justru menampilkan teks error biasa (`200 OK` soft-404) yang sangat merugikan SEO.

```tsx
// BENAR: Panggil notFound() di luar blok try/catch fetch data
import { notFound } from 'next/navigation';

async function loadArticle(slug: string): Promise<{ title: string } | null> {
  return slug === 'panduan-seduh' ? { title: 'Panduan Seduh Kopi' } : null;
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await loadArticle(slug);
  if (!article) {
    notFound();
  }
  return <h1>{article.title}</h1>;
}
```

### 4. Membiarkan parameter pelacak masuk ke canonical URL atau lupa memvalidasi prototype key

Menggunakan `request.url` mentah atau langsung melakukan lookup `PRODUCTS[slug]` tanpa validasi pola string membuka dua masalah berbeda sekaligus: duplikasi SEO dan bug lookup prototype.

```tsx
// SALAH: URL canonical membawa utm_source dan slug tidak divalidasi
const canonical = `https://nusamarket.test/products?category=${query.category}&utm_source=${query.utm_source}`;
```

**Akibatnya:** Halaman katalog yang sama terindeks berkali-kali di mesin pencari akibat parameter iklan `utm_*` dan `fbclid`, sementara `slug` seperti `constructor` atau `../etc/passwd` lolos ke lookup objek maupun pemanggilan API internal.

```tsx
// BENAR: Bersihkan parameter via helper canonical dan validasi slug dengan regex
import { buildCanonicalUrl } from '@/lib/route-utils';

const SLUG_PATTERN = /^[a-z0-9-]+$/;

function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

const canonical = buildCanonicalUrl('https://nusamarket.test', '/products', {
  category: 'kopi',
  utm_source: 'instagram',
  sort: 'price-asc',
});
```

## Di dunia nyata

Pada platform consumer e-commerce seperti NusaMarket, arsitektur routing bukan sekadar urusan berpindah layar, melainkan fondasi langsung bagi konversi bisnis, keandalan SEO, dan keamanan transaksi. Mari kita lihat bagaimana seluruh konsep modul ini saling berpadu dalam skenario kerja nyata sehari-hari.

Bayangkan NusaMarket sedang menjalankan kampanye peluncuran koleksi kopi musiman di Instagram dan newsletter email. Tim marketing membagikan tautan `https://nusamarket.test/products?category=kopi&utm_source=instagram&utm_medium=story&fbclid=demo987` ke ribuan pengguna ponsel. Di waktu bersamaan, pembaca lain menavigasi dari artikel ulasan editorial di `/articles/panduan-seduh` menuju halaman detail produk `/products/kopi-gayo`. Tanpa `buildCanonicalUrl`, laporan Search Console dalam beberapa minggu akan dipenuhi peringatan duplicate URL karena setiap kombinasi parameter kampanye dan filter urutan (`sort=price-asc`, `sort=terlaris`) dihitung sebagai URL terpisah. Dengan canonical URL terpusat (`BR-05`), mesin pencari selalu mengonsolidasikan sinyal peringkat ke satu URL kanonis `https://nusamarket.test/products?category=kopi`.

Di sisi pengalaman pengguna, banyak pengunjung dari media sosial membuka NusaMarket lewat koneksi seluler yang tidak stabil. Hierarki segmen `layout.tsx` → `error.tsx` → `loading.tsx` → `page.tsx` menjaga persepsi kecepatan aplikasi: shell navigasi dan logo NusaMarket tetap tampil stabil, `loading.tsx` segera muncul selama streaming RSC berjalan, dan apabila endpoint harga produk sempat timeout pada satu segmen, tombol "Coba Lagi" di `error.tsx` memungkinkan pengguna memuat ulang konten tersebut tanpa kehilangan konteks navigasi ke artikel editorial atau keranjang belanja. Sementara itu, tim yang mengelola alur checkout QRIS sandbox menempatkan rutenya pada route group tersendiri seperti `(checkout)/checkout/page.tsx` agar dapat memakai layout fokus tanpa sidebar promo, sekaligus menampilkan nominal akhir yang selalu dihitung dalam integer Rupiah lalu diformat via `Intl.NumberFormat('id-ID', ...)`.

Terakhir, bayangkan skenario perusahaan yang masih memiliki modul transaksi lama di Pages Router (`pages/legacy-orders/`). Alih-alih menghentikan rilis produk selama berbulan-bulan untuk rewrite total, tim dapat memelihara folder `src/app/` dan `pages/` secara berdampingan sementara waktu di Next.js. Rute-rute SEO kritis seperti `/products/[slug]` dan `/articles/[slug]` diprioritaskan pindah lebih dulu ke App Router agar langsung memperoleh manfaat Server Components dan streaming SSR, sedangkan halaman internal yang jarang berubah dipindahkan bertahap sambil mengganti `next/router` menjadi `next/navigation` dan `middleware.ts` menjadi `proxy.ts`.

## Latihan

Kerjakan empat latihan berikut secara berurutan untuk memantapkan seluruh konsep routing dan navigasi Next.js 16. Setiap latihan memiliki folder solusi terpisah lengkap dengan pengujian Vitest otomatis yang ikut diverifikasi oleh skrip `kode/uji.ps1`.

1. **[Dasar] Canonical URL Bebas Parameter Pelacak** — Implementasikan fungsi `stripTrackingParams(urlString: string): string` menggunakan Web Standard `URL` dan `URLSearchParams` yang menghapus semua parameter berawalan `utm_` serta parameter `fbclid` sambil mempertahankan parameter fungsional katalog seperti `category`. Perhatikan bahwa Anda harus menyalin daftar kunci (`[...url.searchParams.keys()]`) sebelum memodifikasi `searchParams` di dalam loop agar tidak ada parameter yang terlewat saat iterasi. Solusi referensi: [solusi/latihan-1/](solusi/latihan-1/README.md).
   - *Kriteria selesai:* `stripTrackingParams('https://nusamarket.test/products?category=kopi&utm_source=ig&fbclid=123')` mengembalikan tepat `'https://nusamarket.test/products?category=kopi'`, serta seluruh test di `solusi/latihan-1` lulus dengan `pnpm test` dan `pnpm run typecheck`.

2. **[Dasar] Validasi `async params` Next.js 16** — Buat fungsi asinkron `resolveSlugOrNull(paramsPromise: Promise<{ slug?: string }>): Promise<string | null>` yang menunggu `Promise` parameter rute, lalu memvalidasi bahwa nilai `slug` terisi dan hanya terdiri dari huruf kecil, angka, serta tanda hubung (`/^[a-z0-9-]+$/`) guna mencegah input tidak valid maupun serangan path traversal. Solusi referensi: [solusi/latihan-2/](solusi/latihan-2/README.md).
   - *Kriteria selesai:* Slug valid seperti `'kopi-gayo'` dikembalikan utuh, sedangkan input berbahaya seperti `'../etc/passwd'` atau `undefined` mengembalikan `null`, dan seluruh test di `solusi/latihan-2` lulus tanpa error TypeScript.

3. **[Menengah] Pemetaan Route Groups `(editorial)`** — Tulis helper `resolveUrlFromAppPath(appFilePath: string): string` yang mengubah path file internal App Router menjadi URL publik akhir dengan membuang semua segmen folder yang dibungkus tanda kurung seperti `(editorial)` atau `(shop)` serta menghapus akhiran `/page.tsx`. Pastikan kasus root file mengembalikan `'/'`. Solusi referensi: [solusi/latihan-3/](solusi/latihan-3/README.md).
   - *Kriteria selesai:* Input `'/(editorial)/articles/[slug]/page.tsx'` menghasilkan `'/articles/[slug]'`, dan seluruh test di `solusi/latihan-3` lulus saat dijalankan melalui `pnpm test`.

4. **[Tantangan] Migrasi `next/router` ke `next/navigation`** — Implementasikan fungsi `mapPagesRouterImportToAppRouter(importSource: string): string` sebagai utilitas awal codemod migrasi yang memetakan string import `'next/router'` milik Pages Router menjadi `'next/navigation'` milik App Router tanpa mengubah sumber import lain (misalnya `'next/link'` atau `'react'`). Setelah berhasil, kembangkan pikiran Anda dengan memetakan hook apa saja yang perlu dipecah secara manual saat bertemu kode produksi nyata (`usePathname`, `useSearchParams`, `useParams`). Solusi referensi: [solusi/latihan-4/](solusi/latihan-4/README.md).
   - *Kriteria selesai:* Input `'next/router'` mengembalikan `'next/navigation'`, sumber import lain tetap tidak berubah, serta `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4` lulus sepenuhnya.

## Ringkasan

- App Router menerapkan file-based routing berbasis folder dengan hierarki pembungkusan otomatis: `layout.tsx` membungkus `error.tsx`, yang membungkus `loading.tsx` (`<Suspense>`), lalu `page.tsx` atau `not-found.tsx`.
- Navigasi `<Link>` menjalankan soft navigation dengan RSC Payload sehingga shell `layout.tsx` tetap hidup lintas perpindahan rute tanpa menghilangkan state maupun memicu remount penuh.
- Route groups seperti `(editorial)` memungkinkan pemisahan arsitektur dan layout antar-tim tanpa menambahkan segmen apa pun ke dalam URL publik.
- Di Next.js 16, `params` dan `searchParams` bertipe `Promise` asinkron sehingga wajib di-`await`, divalidasi formatnya (misalnya `/^[a-z0-9-]+$/`), dan dipasangkan dengan `notFound()` di luar `try/catch` generik.
- Berkas `error.tsx` wajib diberi direktif `'use client'` agar dapat bekerja sebagai React Error Boundary sekaligus menyediakan aksi pemulihan lokal `reset()`.
- Canonical URL wajib disaring dari parameter pelacak (`utm_*`, `fbclid`) dan parameter pengurutan sementara (`sort`) demi mencegah duplikasi indeks SEO (`BR-05`), dan URL tidak boleh pernah memuat PII sesuai UU PDP.
- Saat bermigrasi dari Pages Router lama, ganti import `next/router` menjadi `next/navigation`, `getServerSideProps` menjadi async Server Component, `middleware.ts` menjadi `proxy.ts`, serta `pages/api/` menjadi Route Handlers (`route.ts`).

## Referensi resmi

- [Next.js Docs — Layouts and Pages](https://nextjs.org/docs/app/getting-started/layouts-and-pages)
- [Next.js Docs — Dynamic Routes & `async params`](https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes)
- [Next.js Docs — Error Handling (`error.tsx`)](https://nextjs.org/docs/app/getting-started/error-handling)
- [Next.js Docs — `notFound`](https://nextjs.org/docs/app/api-reference/functions/not-found)
- [Next.js Docs — `useRouter` (`next/navigation`)](https://nextjs.org/docs/app/api-reference/functions/use-router)
- [MDN Web Docs — `URLSearchParams`](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)

## Checkpoint capstone

- [x] Dynamic routes `/products`, `/articles/[slug]`, serta canonical URL bebas parameter duplikat (`BR-05`) disiapkan pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).
- [ ] Perluas penggunaan `buildCanonicalUrl` ke dalam ekspor `generateMetadata` pada seluruh halaman katalog dan detail produk agar tag `<link rel="canonical">` ter-render otomatis di HTML server.
- [ ] Terapkan validasi `resolveSlugOrNull` sebelum pemanggilan Data Access Layer pada seluruh dynamic route katalog, ulasan editorial, serta status pesanan di `*.nusamarket.test`.

---

← [Modul 04 · Dependency Sharing & Code Reuse](../04-dependency-sharing-dan-code-reuse/README.md) · [Modul 06 · Forms & Validasi Kompleks](../06-forms-dan-validasi-kompleks/README.md) →
