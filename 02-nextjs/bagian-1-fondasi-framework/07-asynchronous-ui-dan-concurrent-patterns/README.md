# Modul 07 · Asynchronous UI & Concurrent Patterns

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
> **Prasyarat:** Memahami Server/Client composition dan Server Actions pada Modul 01–06.

Modul ini membahas cara Next.js 16.5 (App Router) dan React 19.3 mengalirkan UI secara bertahap tanpa menahan pengguna oleh request data yang lambat. Anda akan merancang `<Suspense>` bertingkat, memutus request waterfall dengan `Promise.all`, meneruskan `Promise` Server ke Client via `use()`, serta menjaga interaksi tetap responsif memakai concurrent patterns.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan [Streaming SSR / Suspense](../../../05-lampiran/glosarium.md#streaming-ssr), chunked HTTP transfer, dan dampak pemisahan data kritis vs sekunder terhadap TTFB serta LCP.
2. Membedakan eksekusi sekuensial (waterfall), paralel (`Promise.all`), dan parsial (`Promise.allSettled`) beserta implikasi error dan latensi di Server Component.
3. Membuat boundary `<Suspense>` bertingkat bersama `loading.tsx` dan `error.tsx` agar satu sumber lambat atau gagal tidak menjatuhkan seluruh halaman.
4. Mengonfigurasi streaming `Promise` dari Server ke Client Component dan membukanya lewat [use() API](../../../05-lampiran/glosarium.md#use-api) tanpa `useEffect`.
5. Menggunakan `startTransition`, `useTransition`, dan `useDeferredValue` untuk menjaga responsivitas interaksi client.
6. Menguji komponen asinkron berbasis `Promise` dan `use()` di Vitest 5, serta memigrasikan `getServerSideProps` blocking ke streaming App Router.

## Konsep

### Masalah yang diselesaikan

Pada SSR tradisional, server harus menyelesaikan seluruh pengambilan data sebelum mengirim satu byte HTML pertama. Bayangkan halaman utama NusaMarket di `www.nusamarket.test` yang memuat empat data: produk unggulan (60 ms), tajuk editorial (40 ms), stok gudang regional (180 ms), dan ulasan pelanggan (450 ms). Pemanggilan berurutan dengan `await` memaksa pengguna menunggu layar kosong selama 730 ms. Bahkan bila diparalelkan seluruhnya, respons awal tetap tertahan pada 450 ms walau data produk sudah siap di 60 ms.

Latensi awal tersebut memperburuk [TTFB](../../../05-lampiran/glosarium.md#ttfb) dan [LCP](../../../05-lampiran/glosarium.md#lcp), terutama pada jaringan mobile yang fluktuatif. Sebaliknya, memindahkan semua fetch ke `useEffect` di browser menghasilkan HTML awal kosong bagi SEO dan memicu waterfall baru: HTML → JavaScript → mount → barulah API ulasan dipanggil.

Asynchronous UI dan concurrent patterns di Next.js 16.5 dan React 19.3 menyelesaikan masalah ini melalui tiga lapis: parallel fetching menghapus jeda berantai di server, Streaming SSR mengirim shell cepat lalu mengalirkan bagian lambat per chunk, dan concurrent rendering di [React Fiber](../../../05-lampiran/glosarium.md#fiber) menjaga interaksi client tetap lancar.

### Request waterfall vs parallel fetching dengan Promise combinator

Request waterfall muncul ketika operasi asinkron independen dijalankan berurutan akibat penempatan `await` terlalu dini. Setiap `await` menghentikan eksekusi fungsi `async` hingga `Promise` tersebut selesai, sehingga request kedua bahkan belum terkirim sebelum request pertama kembali.

Dengan [Promise combinator](../../../05-lampiran/glosarium.md#promise-combinator), kita memisahkan **waktu memulai request** dari **waktu menunggu hasil**. Memanggil `loadProducts()` dan `loadHeadline()` tanpa `await` di depannya langsung memicu keduanya bersamaan, lalu `Promise.all` menunggu hingga durasi operasi terlama (`max(T1, T2)`), bukan penjumlahan (`T1 + T2`).

```ts
// Waterfall: total ±100 ms karena request kedua menunggu request pertama selesai
const products = await loadProducts(); // 60 ms
const headline = await loadHeadline(); // 40 ms

// Paralel: total ±60 ms karena keduanya dimulai bersamaan
const [parallelProducts, parallelHeadline] = await Promise.all([
  loadProducts(),
  loadHeadline(),
]);
```

Pilih `Promise.all` untuk data kritis yang wajib ada karena sifatnya *fail-fast*: satu reject langsung menggagalkan seluruh hasil. Untuk data sekunder seperti promo opsional atau rekomendasi, gunakan `Promise.allSettled` agar kegagalan satu layanan tidak memutus halaman. Tentu saja *data dependency* nyata (misalnya mengambil `merchantId` sebelum profil toko) tetap harus berurutan, tetapi sisa request independen wajib dipicu sedini mungkin. Di TypeScript 7 strict, `Promise.all` menjaga tuple type secara presisi tanpa casting manual.

### Mental model Streaming SSR dan `<Suspense>` bertingkat

Next.js App Router mengirim respons SSR melalui *chunked transfer encoding*. Begitu shell luar bebas dari `await` yang menggantung, React langsung men-stream HTML awal. Setiap `<Suspense fallback={...}>` yang anaknya masih *pending* mengirim markup fallback sebagai placeholder sementara saudara-saudaranya tetap di-render.

Ketika `Promise` di dalam `<Suspense>` selesai, server men-stream elemen `<template>` tersembunyi berisi HTML jadi beserta skrip kecil bawaan React untuk menukar placeholder di DOM secara instan. Payload RSC Flight ikut di-flush sehingga browser dapat meng-hydrate subtree tersebut tanpa fetch ulang.

```mermaid
flowchart LR
    A["Request GET / (Next.js Server)"] --> B["fetchHomeOverviewParallel (Promise.all)"]
    B --> C["Shell HTML + Katalog + Tajuk (Chunk 1)"]
    A --> D["loadReviews() (Promise dimulai awal)"]
    D --> E["Suspense Fallback (Dikirim di Chunk 1)"]
    D --> F["Promise Selesai (Chunk 2)"]
    F --> G["ReviewsStream di-swap ke DOM via React.use()"]
```

Karena `loadReviews()` dimulai tanpa `await`, blok `<main>` dan katalog sudah tiba pada chunk pertama bersama fallback ulasan. Saat `reviewsPromise` selesai, chunk kedua langsung menggantikan fallback tersebut.

Penempatan boundary menentukan kecepatan persepsi. File `loading.tsx` hanya membungkus seluruh `page.tsx`—bagus untuk navigasi antar-rute, namun kurang granular untuk halaman berisi kombinasi data cepat dan lambat. Pisahkan `<Suspense>` bertingkat per widget independen (stok, ulasan, rekomendasi) agar tiap bagian tampil begitu siap.

> [!NOTE]
> Beri tinggi minimum yang realistis pada skeleton fallback agar [CLS](../../../05-lampiran/glosarium.md#cls) tetap `<= 0.1` saat chunk asli masuk.

Pasangkan juga `<Suspense>` fitur sekunder dengan [Error boundary](../../../05-lampiran/glosarium.md#error-boundary) lokal supaya reject pada layanan ulasan tidak memicu `error.tsx` seluruh halaman dan tidak menghalangi pengguna berbelanja.

### Meneruskan `Promise` Server ke Client Component dengan `React.use()`

React 19 memperkenalkan [use() API](../../../05-lampiran/glosarium.md#use-api) sebagai jalan tengah antara `await` blocking di server dan `useEffect` di client: Server Component memulai operasi asinkron tanpa `await`, lalu meneruskan objek `Promise` langsung sebagai prop ke [Client component](../../../05-lampiran/glosarium.md#client-component).

Protokol serialisasi RSC Flight mendukung `Promise` secara native. Server menulis referensi slot stream, lalu ketika resolusi selesai di chunk berikutnya, `Promise` bayangan di browser otomatis di-resolve dengan nilai yang sudah di-serialize server. Syaratnya, nilai resolusi harus serializable (objek biasa, array, primitif, `Date`, `Map`, `Set` — bukan fungsi atau koneksi database).

Aturan inti pemanggilan `use(promise)` di Client Component:

1. Boleh dipanggil secara kondisional (`if`) atau di dalam perulangan, tidak dibatasi aturan top-level hook klasik.
2. Saat `Promise` *pending*, `use()` menangguhkan render ke `<Suspense>` terdekat; saat *reject*, error diteruskan ke `<ErrorBoundary>` atau `error.tsx`.
3. Jangan membuat `Promise` baru di dalam tubuh render client (misalnya `use(fetch(...))`), karena setiap re-render memicu suspensi tanpa akhir. Referensi `Promise` wajib stabil dari server atau cache eksternal.

Pola ini cocok ketika data streaming membutuhkan interaktivitas client (sortir ulasan, filter rating) tanpa menulis `useEffect` atau state `isLoading` manual.

### Peran `loading.tsx`, `error.tsx`, dan kontrak file konvensi App Router

Di dalam sebuah segmen folder App Router, Next.js menyusun hierarki komponen pembungkus secara otomatis berdasarkan file konvensi yang Anda buat. Memahami susunan lapisan ini mencegah banyak kebingungan saat menentukan di mana batas `<Suspense>` dan penanganan error bekerja.

```mermaid
flowchart TD
    L["layout.tsx"] --> T["template.tsx (opsional)"]
    T --> E["error.tsx (ErrorBoundary)"]
    E --> S["loading.tsx (Suspense Boundary)"]
    S --> NF["not-found.tsx"]
    NF --> P["page.tsx (Server Component)"]
    P --> NS["Suspense lokal (Widget Ul/Stok)"]
```

Dari diagram tersebut, karena `layout.tsx` berada di luar `error.tsx`, error di layout segmen yang sama tidak tertangkap oleh `error.tsx` lokal. Sementara itu, `loading.tsx` cocok untuk transisi navigasi antar-rute, sedangkan `<Suspense>` lokal mengatur aliran bertahap di dalam satu halaman.

Kebiasaan membungkus data dinamis dengan `<Suspense>` sempit juga menyiapkan aplikasi untuk [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr) dan Cache Components di Next.js 16.5: shell statis dikirim seketika dari CDN lalu slot dinamis dialirkan dalam satu HTTP response.

### Concurrent patterns di sisi client: `useTransition`, `useDeferredValue`, dan `<Suspense>`

Streaming menyelesaikan pemuatan awal, tetapi pasca-[Hydration](../../../05-lampiran/glosarium.md#hydration) browser tetap wajib memenuhi target [INP](../../../05-lampiran/glosarium.md#inp) `<= 200 ms`. Tanpa [Concurrency / Concurrent rendering](../../../05-lampiran/glosarium.md#concurrency), pembaruan mahal seperti memfilter 2.000 kartu katalog dapat mengunci main thread dan membuat ketikan terasa macet.

React Fiber memisahkan *urgent updates* (ketikan, klik) dari *non-urgent transitions* (filter daftar, ganti tab):

- **`useTransition()`:** Mengembalikan `[isPending, startTransition]`. Pada React 19, `startTransition` menerima fungsi `async` sehingga `isPending` otomatis `true` hingga commit selesai. Bila pengguna mengeklik tab baru selagi tab lama masih di-render, React membatalkan render lama dan memprioritaskan interaksi terbaru.
- **`useDeferredValue(value)`:** Berguna saat Anda tidak mengendalikan setter state induk. Nilai hasil boleh tertinggal sejenak agar input tetap instan, lalu daftar berat diperbarui halus tanpa kedip fallback kasar.

| Skenario pada NusaMarket | Alat yang tepat | Alasan arsitektural |
|---|---|---|
| Mengambil katalog & tajuk editorial sekaligus di server | `Promise.all` | Keduanya independen dan sama-sama kritis untuk tampilan atas lipatan |
| Mengalirkan ulasan pelanggan yang lambat di bawah katalog | `<Suspense>` + `React.use()` | Shell katalog tampil instan tanpa menunggu endpoint ulasan selesai |
| Mengambil promo & rekomendasi yang boleh gagal sebagian | `Promise.allSettled` | Kegagalan satu layanan sekunder tidak memutus render seluruh halaman |
| Menangani perpindahan rute antar-halaman katalog | `loading.tsx` | Memberi umpan balik skeleton seketika selama transisi segmen App Router |
| Filter pencarian/tab kategori yang berat di sisi client | `useTransition` / `useDeferredValue` | Menjaga input keyboard responsif (INP `<= 200 ms`) di atas daftar panjang |

Pembagian tugas antara server streaming (`Promise.all`, `<Suspense>`, `use()`) dan client concurrency (`useTransition`, `useDeferredValue`) mencegah optimasi yang salah sasaran.

### Legacy Bridge Note

Pada Pages Router (`pages/`), `getServerSideProps` bersifat *all-or-nothing* dan blocking: semua API harus selesai sebelum HTML pertama dikirim. Pola `getInitialProps` mencampur eksekusi server dan client sehingga rawan kebocoran logika server, sementara `getStaticProps` memaksa revalidasi satu halaman penuh walau hanya satu widget yang dinamis.

Untuk migrasi bertahap, pisahkan setiap query menjadi `aboveTheFoldAwait` (kritis untuk shell & SEO) dan `streamedSuspense` (sekunder seperti ulasan atau rekomendasi), seperti pada `solusi/latihan-4/src/streaming-bridge.ts`.

| Artefak Pages Router (legacy) | Pengganti di Next.js 16.5 App Router | Catatan migrasi penting |
|---|---|---|
| `pages/produk/[slug].tsx` + `getServerSideProps` | `app/produk/[slug]/page.tsx` + `Promise.all` + `<Suspense>` | `await` hanya data kritis di atas lipatan; alirkan ulasan dan rekomendasi via `<Suspense>` |
| `getStaticProps` + `revalidate` satu halaman penuh | Server Component + `Cache Components` (`"use cache"`) + `<Suspense>` | Shell statis dapat di-cache sementara blok stok real-time tetap dinamis |
| `getInitialProps` | Dihapus; gunakan Server Component + Data Access Layer | Hindari mencampur eksekusi server/client dalam satu fungsi data loader |
| `middleware.ts` | `proxy.ts` (konvensi Next.js 16) | Gunakan untuk redirect, rewrite, atau header ringan; jangan taruh fetch berat |
| `pages/api/*` | Route Handlers (`app/api/*/route.ts`) | Mengikuti Web Standard `Request`/`Response` dan mendukung `ReadableStream` untuk SSE/streaming |

Saat memindahkan satu rute dari `pages/` ke `app/`, Anda tetap bisa mempertahankan rute Pages Router lain yang belum sempat dimigrasikan karena Next.js mendukung koeksistensi kedua folder selama masa transisi. Gunakan strategi *strangler fig* per rute, prioritaskan halaman bernilai SEO dan trafik tertinggi terlebih dahulu seperti katalog utama dan halaman detail produk, dan pantau perubahan TTFB serta LCP sebelum dan sesudah pemisahan query kritis vs sekunder.

## Praktik

Pada bagian praktik ini kita membedah proyek referensi di folder `./kode/` (`nusamarket-m07-streaming-suspense`) yang menggunakan Next.js `16.5.1`, React `19.3.1`, TypeScript `7.0.2` strict, dan Vitest `5.1.2`. Setiap file kode yang ditampilkan berikut diambil apa adanya dari direktori `./kode/` sehingga Anda dapat menyandingkannya langsung di editor.

### Langkah 1 · Memahami konfigurasi proyek dan root layout

Sebelum menyusun komponen streaming, pastikan konfigurasi dasar proyek mendukung strict mode React dan lingkungan test DOM yang akurat. Pada `kode/next.config.ts`, kita mengaktifkan `reactStrictMode: true` agar potensi efek samping render yang tidak murni—termasuk pembuatan `Promise` yang tidak stabil atau masalah hydration—terdeteksi sejak masa development.

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

Untuk pengujian komponen yang memakai `<Suspense>` dan `React.use()`, Vitest membutuhkan lingkungan DOM yang mendukung siklus render React 19 secara penuh. File `kode/vitest.config.ts` memakai `jsdom` bersama `@vitejs/plugin-react` dan menyaring semua file uji di bawah `test/**/*.test.{ts,tsx}`.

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

Root layout pada `kode/src/app/layout.tsx` adalah Server Component murni yang menetapkan bahasa dokumen (`lang="id"`) dan metadata dasar halaman NusaMarket tanpa memuat JavaScript interaktif tambahan ke shell utama.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'NusaMarket — Streaming SSR, Suspense & React use()',
  description: 'Parallel fetching dan streaming Promise dari Server ke Client',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

### Langkah 2 · Membangun loader paralel di `src/lib/parallel-fetch.ts`

Kita memisahkan logika koordinasi data ke modul khusus `kode/src/lib/parallel-fetch.ts` alih-alih menumpuk seluruh orkestrasi langsung di dalam komponen halaman. Pendekatan ini memiliki dua keuntungan konkret: pertama, fungsi `fetchHomeOverviewParallel` dapat diuji secara unit tanpa harus me-render komponen React atau mem-bootstrap server Next.js; kedua, tipe kembalian `CatalogAndEditorial` memakai modifier `readonly` untuk mendorong immutability sejak lapisan data.

```ts
// File: src/lib/parallel-fetch.ts
export interface CatalogAndEditorial {
  readonly products: readonly string[];
  readonly editorialHeadline: string;
}

export async function fetchHomeOverviewParallel(
  loadProducts: () => Promise<readonly string[]>,
  loadHeadline: () => Promise<string>,
): Promise<CatalogAndEditorial> {
  const [products, editorialHeadline] = await Promise.all([loadProducts(), loadHeadline()]);
  return { products, editorialHeadline };
}
```

Perhatikan bagaimana parameter fungsi berupa *thunk* asinkron `() => Promise<...>`, bukan nilai hasil yang sudah di-`await`. Saat `Promise.all([loadProducts(), loadHeadline()])` dieksekusi, kedua fungsi tersebut langsung dipanggil dalam tick yang sama sehingga kedua operasi I/O mulai berjalan secara konkuren. Apabila salah satu fungsi membutuhkan 120 ms dan lainnya 80 ms, fungsi ini selesai dalam kisaran 120 ms, bukan 200 ms. Pola injeksi loader melalui parameter ini juga memudahkan kita mengganti sumber data saat pengujian atau saat mengintegrasikan repository database dan HTTP client di production.

### Langkah 3 · Membuka `Promise` dari server di Client Component `reviews-stream.tsx`

Sekarang kita lihat sisi penerima stream di `kode/src/components/reviews-stream.tsx`. Baris pertama wajib mendeklarasikan direktif `'use client';` karena komponen ini berjalan di batas client untuk membaca `Promise` melalui `use()` sekaligus siap menerima interaktivitas pengguna apabila kelak ditambahkan fitur filter rating atau tombol suka.

```tsx
// File: src/components/reviews-stream.tsx
'use client';

import { use } from 'react';

export interface ProductReview {
  readonly id: string;
  readonly author: string;
  readonly comment: string;
}

export function ReviewsStream({
  reviewsPromise,
}: {
  reviewsPromise: Promise<readonly ProductReview[]>;
}) {
  const reviews = use(reviewsPromise);

  return (
    <ul data-testid="streamed-reviews">
      {reviews.map((r) => (
        <li key={r.id}>
          <strong>{r.author}:</strong> {r.comment}
        </li>
      ))}
    </ul>
  );
}
```

Ada beberapa detail penting yang perlu Anda perhatikan pada komponen ringkas ini. Pertama, `ReviewsStream` sama sekali tidak memakai `useState`, `useEffect`, ataupun cabang kondisional `if (isLoading)` manual. Tanggung jawab tampilan fallback sepenuhnya diserahkan ke boundary `<Suspense>` yang membungkusnya di komponen induk. Kedua, seluruh properti `ProductReview` bersifat `readonly` dan hanya berisi tipe primitif string sehingga terjamin aman melewati serialisasi RSC Flight dari server ke browser. Ketiga, ketika `reviewsPromise` masih *pending*, pemanggilan `use(reviewsPromise)` menangguhkan rendering komponen dan memberi sinyal ke React untuk menampilkan fallback. Begitu `Promise` tuntas, React melanjutkan render dan mengganti fallback menjadi daftar `<ul>` berpenanda `data-testid="streamed-reviews"`.

### Langkah 4 · Mengorkestrasi shell paralel dan streaming di `src/app/page.tsx`

Seluruh potongan arsitektur tadi bertemu di `kode/src/app/page.tsx`. Komponen `HomePage` adalah `async` Server Component default di App Router yang membedakan perlakuan antara data kritis (katalog dan tajuk editorial) serta data sekunder (ulasan pelanggan).

```tsx
// File: src/app/page.tsx
import { Suspense } from 'react';
import { ReviewsStream, type ProductReview } from '../components/reviews-stream';
import { fetchHomeOverviewParallel } from '../lib/parallel-fetch';

async function loadReviews(): Promise<readonly ProductReview[]> {
  return [{ id: 'REV-1', author: 'Siti', comment: 'Aroma Kopi Gayo sangat kuat!' }];
}

export default async function HomePage() {
  const overview = await fetchHomeOverviewParallel(
    async () => ['Kopi Arabika Gayo', 'Tenun Ikat Sikka'],
    async () => 'Kurasi Nusantara Edisi Desember',
  );
  const reviewsPromise = loadReviews();

  return (
    <main>
      <h1>NusaMarket · {overview.editorialHeadline}</h1>
      <ul data-testid="overview-products">
        {overview.products.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>

      <Suspense fallback={<p>Memuat ulasan pelanggan...</p>}>
        <ReviewsStream reviewsPromise={reviewsPromise} />
      </Suspense>
    </main>
  );
}
```

Amati satu detail halus yang sering terlewat oleh developer pemula: pada kode di atas, `reviewsPromise = loadReviews()` diletakkan *setelah* `await fetchHomeOverviewParallel(...)`. Pada contoh lokal yang memakai nilai statis instan, urutannya hampir tidak berpengaruh. Namun pada aplikasi production di mana `fetchHomeOverviewParallel` membutuhkan waktu 80 ms dan `loadReviews()` membutuhkan 450 ms ke layanan eksternal, memulai `const reviewsPromise = loadReviews()` **sebelum** baris `await` pertama akan menghemat tambahan 80 ms lagi karena request ulasan ikut berjalan di latar belakang selama server menyiapkan shell katalog! Ini adalah teknik optimasi *kick off early, await late* yang menjadi standar emas di Next.js App Router.

Sementara itu, pastikan Anda tidak meletakkan `await` di depan `loadReviews()` jika tujuannya memang mengalirkan ulasan secara terpisah. Begitu `await` dipasang di depan `loadReviews()`, fungsi `HomePage` akan berhenti dan menahan pengiriman `<main>` serta `<h1>` hingga ulasan selesai — menghancurkan seluruh manfaat `<Suspense>` yang sudah Anda pasang.

### Langkah 5 · Menguji parallel fetch dan `React.use()` dengan Vitest

Menguji komponen React 19 yang menggunakan `use()` memerlukan pembungkus `<Suspense>` dan `act(async () => ...)` agar Testing Library menunggu penyelesaian microtask `Promise` sebelum melakukan assertion terhadap DOM hasil akhir. Lihat implementasi nyata pada `kode/test/streaming-suspense.test.tsx`.

```tsx
// File: test/streaming-suspense.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ReviewsStream } from '../src/components/reviews-stream';
import { fetchHomeOverviewParallel } from '../src/lib/parallel-fetch';

afterEach(() => {
  cleanup();
});

describe('Modul 07 Next.js — Streaming SSR, Parallel Fetch & React use()', () => {
  it('mengeksekusi fetch produk dan editorial secara paralel dengan Promise.all', async () => {
    const res = await fetchHomeOverviewParallel(
      async () => ['Kopi Gayo'],
      async () => 'Kurasi Terbaik',
    );
    expect(res).toEqual({
      products: ['Kopi Gayo'],
      editorialHeadline: 'Kurasi Terbaik',
    });
  });

  it('membuka Promise dari Server di Client Component menggunakan React 19 use() di dalam Suspense', async () => {
    const reviewsPromise = Promise.resolve([
      { id: 'R1', author: 'Budi', comment: 'Pengiriman cepat.' },
    ]);

    await act(async () => {
      render(
        <Suspense fallback={<p>Loading...</p>}>
          <ReviewsStream reviewsPromise={reviewsPromise} />
        </Suspense>,
      );
    });

    expect(screen.getByTestId('streamed-reviews').textContent).toContain('Pengiriman cepat.');
  });
});
```

Mengapa `afterEach(() => { cleanup(); })` dipasang secara eksplisit? Pada konfigurasi Vitest tanpa flag `globals: true`, Testing Library tidak selalu mendaftarkan cleanup otomatis antar-kasus uji, sehingga node DOM dari test sebelumnya bisa mencemari pencarian `screen.getByTestId(...)` pada test berikutnya. Untuk skenario yang lebih maju di proyek Anda, Anda juga dapat membuat *deferred Promise* manual (menyimpan fungsi `resolve` di luar constructor) guna memverifikasi bahwa teks fallback `<p>Loading...</p>` benar-benar tampil sebelum `resolve` dipanggil, lalu menghilang setelah `Promise` selesai.

### Menjalankan dan menguji

Jalankan rangkaian perintah berikut dari dalam direktori `kode/` pada PowerShell untuk memasang dependensi (bila belum tersedia), menjalankan unit serta component test, dan memverifikasi seluruh pemeriksaan otomatis modul termasuk `next build`, `tsc --noEmit`, dan keempat solusi latihan.

```powershell
Set-Location .\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan pada Vitest 5:

```text
> nusamarket-m07-streaming-suspense@1.0.0 test
> vitest run

 RUN  v5.1.2

 ✓ test/streaming-suspense.test.tsx (2 tests) 36ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
```

Keluaran akhir `pwsh -NoProfile -File .\uji.ps1` yang diharapkan apabila seluruh pemeriksaan modul lulus:

```text
=== Menguji Modul 07 Next.js · Asynchronous UI & Concurrent Patterns ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Streaming Suspense, Promise.all & React use() terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 07 Next.js).
```

## Konvensi & best practice production

Menerapkan streaming dan concurrent patterns di aplikasi production memerlukan disiplin desain agar manfaat performa tidak berubah menjadi bug halus seperti *unhandled rejection*, *layout shift*, atau *request storm* ke backend. Gunakan pedoman berikut sebagai standar review PR pada proyek Next.js 16.5 Anda:

> [!IMPORTANT]
> **Di production:** Mulai fetch independen sedini mungkin dengan `Promise.all` atau buat `Promise`-nya sebelum `await` pertama, agar latensi total sama dengan query terlama, bukan penjumlahan semua query. Selain itu, selalu pasangkan setiap `<Suspense>` data sekunder dengan error boundary lokal dan timeout/pembatalan via `AbortSignal` supaya satu layanan lambat atau down tidak menahan seluruh halaman.

1. **Pisahkan budget data kritis vs sekunder secara terukur.** Tetapkan kesepakatan bersama tim produk dan SEO mengenai elemen apa saja yang wajib ada pada respons HTML chunk pertama (biasanya judul, harga dasar, stok utama, dan metadata Open Graph). Elemen lain seperti ulasan pelanggan, rekomendasi personal, badge promo tambahan, atau riwayat dilihat terakhir harus masuk ke boundary `<Suspense>` masing-masing agar tidak menambah TTFB halaman.
2. **Gunakan `Promise.allSettled` untuk data opsional yang dapat diturunkan (graceful degradation).** Jika layanan rekomendasi di `recs.nusamarket.test` mengalami lonjakan latensi atau mengembalikan status `503`, jangan sampai halaman detail produk gagal di-render. Dengan `Promise.allSettled` atau `<ErrorBoundary>` per widget, fitur utama tetap berjalan normal dan hanya slot rekomendasi yang disembunyikan atau diganti daftar cadangan.
3. **Berikan timeout eksplisit menggunakan `AbortSignal.timeout()`.** Di lingkungan Node.js 26 LTS, `fetch(url, { signal: AbortSignal.timeout(3000) })` memastikan request yang menggantung tidak mengunci slot stream HTTP selama puluhan detik. Tanpa batas waktu, satu query backend yang macet dapat menguras koneksi HTTP server Next.js secara perlahan.
4. **Rancang skeleton fallback berdimensi stabil untuk melindungi CLS.** Pastikan tinggi dan lebar skeleton mencerminkan proporsi konten akhir—misalnya tinggi baris kartu produk dan jumlah baris teks ulasan yang realistis—serta hindari teks fallback pendek yang melompat drastis menjadi kartu besar saat chunk streaming tiba.
5. **Jaga payload `Promise` tetap kecil dan serializable.** Saat meneruskan `Promise` dari Server Component ke Client Component untuk dibaca via `use()`, petakan (map) DTO mentah di server terlebih dahulu (Data Access Layer) agar hanya field yang benar-benar dibutuhkan UI yang dikirim ke browser. Selain menghemat bandwidth, pemetaan ini mencegah kebocoran data sensitif seperti email internal, alamat lengkap, atau flag backend.
6. **Gunakan `cache()` per-request untuk deduplikasi query lintas komponen.** Apabila header, sidebar, dan widget ulasan sama-sama memanggil fungsi pembaca sesi atau profil merchant dalam satu siklus render SSR, bungkus fungsi loader tersebut dengan `React.cache()` agar query ke database atau API backend hanya dieksekusi sekali per request.

Untuk memantau efektivitas strategi streaming Anda di lapangan, kombinasikan pengamatan waterfall di DevTools Network (periksa selisih waktu *Waiting for server response / TTFB* terhadap waktu selesainya respons dokumen) dengan data [RUM](../../../05-lampiran/glosarium.md#rum) untuk persentil ke-75 metrik TTFB, LCP, INP, dan CLS. Target yang sehat untuk katalog e-commerce umumnya TTFB `< 400 ms`, LCP `<= 2.500 ms`, INP `<= 200 ms`, dan CLS `<= 0.1`.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membungkus seluruh halaman hanya dengan `loading.tsx` tanpa `<Suspense>` bertingkat membuat satu query ulasan yang lambat menahan seluruh konten katalog yang sebenarnya sudah siap.

Berikut empat anti-pattern yang paling sering muncul saat tim mulai mengadopsi Streaming SSR, `Promise.all`, dan `React.use()`.

### 1. Request waterfall terselubung oleh `await` berurutan

Salah — memulai fetch kedua dan `reviewsPromise` baru setelah fetch pertama selesai:

```tsx
// Anti-pattern: setiap await menghentikan langkah berikutnya
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await fetchProduct(slug);     // 120 ms
  const promo = await fetchActivePromo();       // 90 ms (menunggu product!)
  const reviews = await fetchReviews(slug);     // 450 ms (memblokir seluruh halaman!)

  return (
    <main>
      <h1>{product.name}</h1>
      <p>{promo.label}</p>
      <ReviewsList items={reviews} />
    </main>
  );
}
```

Akibatnya: total waktu sebelum byte HTML pertama dikirim mencapai `120 + 90 + 450 = 660 ms`, padahal `promo` tidak bergantung pada `product` dan `reviews` berada di bawah lipatan layar.

Benar — picu semua request independen sedini mungkin, `await` hanya data kritis dengan `Promise.all`, dan alirkan `reviewsPromise` melalui `<Suspense>`:

```tsx
// Perbaikan: parallel fetch untuk data kritis + streaming untuk ulasan
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const reviewsPromise = fetchReviews(slug); // dimulai langsung tanpa await!
  const [product, promo] = await Promise.all([
    fetchProduct(slug),
    fetchActivePromo(),
  ]);

  return (
    <main>
      <h1>{product.name}</h1>
      <p>{promo.label}</p>
      <Suspense fallback={<p>Memuat ulasan pelanggan...</p>}>
        <ReviewsStream reviewsPromise={reviewsPromise} />
      </Suspense>
    </main>
  );
}
```

### 2. Membuat `Promise` baru di dalam render Client Component saat memakai `use()`

Salah — memanggil fungsi pembuat `Promise` langsung di dalam tubuh komponen Client:

```tsx
'use client';

import { use } from 'react';

// Anti-pattern: setiap render membuat Promise baru!
export function BrokenReviews({ productId }: { productId: string }) {
  const reviews = use(fetch(`/api/reviews?productId=${productId}`).then((r) => r.json()));
  return <ul>{reviews.map((r: { id: string; comment: string }) => <li key={r.id}>{r.comment}</li>)}</ul>;
}
```

Akibatnya: saat `Promise` selesai dan React me-render ulang `BrokenReviews`, baris `fetch(...)` dieksekusi kembali sehingga menghasilkan objek `Promise` baru yang masih *pending*. Komponen kembali suspend tanpa akhir dan menghujani server dengan request tak terbatas.

Benar — buat `Promise` di Server Component (atau simpan di cache/state yang stabil di luar render) lalu teruskan referensi yang sama ke Client Component:

```tsx
'use client';

import { use } from 'react';

export function SafeReviews({ reviewsPromise }: { reviewsPromise: Promise<readonly { id: string; comment: string }[]> }) {
  const reviews = use(reviewsPromise);
  return <ul>{reviews.map((r) => <li key={r.id}>{r.comment}</li>)}</ul>;
}
```

### 3. Mengabaikan error boundary pada subtree `<Suspense>` sekunder

Salah — membungkus ulasan yang berasal dari layanan pihak ketiga hanya dengan `<Suspense>` tanpa error boundary lokal:

```tsx
// Anti-pattern: jika loadReviews() reject, error merambat ke atas dan merusak seluruh halaman
<main>
  <ProductSummary product={product} />
  <Suspense fallback={<p>Memuat ulasan...</p>}>
    <ReviewsStream reviewsPromise={reviewsPromise} />
  </Suspense>
</main>
```

Akibatnya: bila layanan ulasan mengembalikan HTTP `500` atau timeout, pengguna sama sekali tidak bisa melihat foto produk, harga, maupun tombol beli karena error meledak hingga `error.tsx` level rute.

Benar — bungkus `<Suspense>` fitur sekunder dengan komponen error boundary lokal (misalnya `ErrorBoundary` dari `react-error-boundary` atau boundary khusus berbasis class React) dan berikan tampilan degradasi yang sopan:

```tsx
<main>
  <ProductSummary product={product} />
  <WidgetErrorBoundary fallback={<p>Ulasan sementara belum tersedia.</p>}>
    <Suspense fallback={<p>Memuat ulasan...</p>}>
      <ReviewsStream reviewsPromise={reviewsPromise} />
    </Suspense>
  </WidgetErrorBoundary>
</main>
```

### 4. Menggunakan `Promise.all` saat ada layanan sekunder yang rawan gagal

Salah — mencampur data produk kritis dengan data promo opsional dan kupon loyalitas di dalam satu `Promise.all`:

```ts
// Anti-pattern: promo error ikut menggagalkan pemuatan produk utama
const [product, optionalPromo, loyaltyPoints] = await Promise.all([
  fetchProduct(slug),
  fetchFlashPromo(slug),
  fetchLoyaltyPoints(userId),
]);
```

Akibatnya: ketika endpoint flash promo sedang sibuk di jam kampanye besar, `Promise.all` langsung reject secara *fail-fast* sehingga pengunjung tidak bisa mengakses halaman produk maupun melakukan checkout.

Benar — pisahkan pemanggilan kritis dan gunakan `Promise.allSettled` untuk pengayaan data opsional:

```ts
const product = await fetchProduct(slug);
const [promoResult, loyaltyResult] = await Promise.allSettled([
  fetchFlashPromo(slug),
  fetchLoyaltyPoints(userId),
]);

const optionalPromo = promoResult.status === 'fulfilled' ? promoResult.value : null;
const loyaltyPoints = loyaltyResult.status === 'fulfilled' ? loyaltyResult.value : null;
```

Selain itu, selalu waspadai potensi *unhandled rejection* ketika Anda membuat `Promise` lebih awal (`const reviewsPromise = loadReviews()`) lalu sempat melakukan early return (misalnya `notFound()` atau `redirect()`) sebelum `<ReviewsStream>` sempat di-render. Di production, pasang penanganan error di dalam fungsi loader atau bungkus `.catch()` terkontrol apabila halaman memiliki cabang keluar dini.

## Di dunia nyata

Pada platform e-commerce dan editorial seperti NusaMarket (`www.nusamarket.test`), lonjakan trafik hampir selalu tidak merata di setiap layanan backend. Misalnya saat kampanye gajian bulanan, layanan katalog statis dan CDN gambar (`cdn.nusamarket.test`) mampu merespons dalam hitungan puluhan milidetik, sementara layanan stok gudang regional (`inventory.nusamarket.test`) dan agregator ulasan pelanggan (`reviews.nusamarket.test`) mengalami antrean hingga ratusan milidetik.

Arsitektur halaman detail produk yang matang memanfaatkan pemisahan kecepatan tersebut sebagai keunggulan kompetitif:

- **Chunk pertama (kritis, target TTFB `< 300 ms`):** Header navigasi, gambar utama produk, judul, deskripsi ringkas SEO, serta harga dasar dalam integer Rupiah yang diformat memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` (contoh: `149000` ditampilkan sebagai `Rp 149.000`). Semua data ini berasal dari cache bersama atau paralelisasi `Promise.all`.
- **Chunk kedua (stok dan promo aktif, target `< 600 ms`):** Badge ketersediaan stok per gudang (`StockPromiseBadge` memakai `React.use()`) dan label promo aktif yang dialirkan lewat `<Suspense>` tersendiri di sebelah tombol tambah ke keranjang.
- **Chunk ketiga (ulasan & artikel editorial terkait):** Daftar ulasan terverifikasi beserta tautan artikel review dari `editorial.nusamarket.test` yang tidak mendesak untuk pembacaan harga awal, dibungkus `<Suspense>` sekaligus error boundary lokal agar gangguan pada layanan ulasan tidak pernah menghalangi pembeli menuju checkout QRIS sandbox (`checkout.nusamarket.test`).

Di sisi client, setelah halaman selesai di-hydrate, halaman katalog memakai `useTransition` ketika pengguna menekan filter kategori (misalnya Kopi, Tenun, atau Keramik) dan `useDeferredValue` pada kotak pencarian cepat. Dengan begitu, mengetik `"arabika gayo"` terasa seketika di kolom input sementara grid ratusan kartu produk di bawahnya diperbarui tanpa membuat keyboard terasa tersendat pada perangkat mobile kelas menengah.

Strategi serupa juga sangat efektif pada tim editorial NusaMarket yang memublikasikan artikel review produk. Isi artikel utama di-stream bersama kartu ringkasan produk yang ditautkan (`Promise.all`), sedangkan widget harga terbaru dan komentar pembaca di bagian bawah artikel dialirkan belakangan. Pendekatan ini menjaga pembaca tetap nyaman membaca artikel sejak detik pertama sekaligus memastikan harga yang tampil selalu segar tanpa harus menonaktifkan cache untuk seluruh halaman artikel.

## Latihan

Seluruh latihan di bawah ini dilengkapi referensi solusi dan suite test Vitest di folder `./solusi/`. Usahakan merancang implementasi dan menulis test Anda sendiri terlebih dahulu sebelum membandingkannya dengan solusi yang tersedia.

1. **[Dasar] Parallel Fetching Bebas Waterfall** — Implementasikan fungsi `loadProductAndPromoParallel(fetchProduct, fetchPromo)` yang menerima dua fungsi asinkron dan menjalankannya secara paralel dengan `Promise.all` agar keduanya langsung dimulai dalam urutan `'start-1'`, `'start-2'` sebelum hasil digabung menjadi `{ product, promo }`. Lihat referensi di [solusi/latihan-1/](solusi/latihan-1/README.md) dan implementasinya di `solusi/latihan-1/src/parallel-loader.ts`.
   - *Kriteria selesai:* Kedua fungsi request dimulai bersamaan sebelum ada yang selesai (diverifikasi urutan pencatatan `order` sama dengan `['start-1', 'start-2']`) serta test pada `solusi/latihan-1/test/parallel-loader.test.ts` lulus lewat `pnpm test` dan `pnpm run typecheck`.

2. **[Dasar] Penempatan Nested `<Suspense>` Boundary** — Buat fungsi `identifySlowSuspenseSections(sections, thresholdMs = 150)` bertipe TypeScript strict (`SectionTiming` dengan properti `readonly`) untuk menyaring daftar bagian halaman yang memiliki perkiraan latensi `expectedMs >= thresholdMs` sehingga layak diisolasi dalam `<Suspense>` terpisah. Lihat referensi di [solusi/latihan-2/](solusi/latihan-2/README.md) dan `solusi/latihan-2/src/suspense-plan.ts`.
   - *Kriteria selesai:* Bagian cepat di bawah ambang batas tidak ikut tersaring (misalnya `hero` 20 ms dikecualikan, sementara `recommendations` 320 ms dan `reviews` 450 ms terpilih) serta seluruh test di `solusi/latihan-2/test/suspense-plan.test.ts` lulus tanpa error TypeScript.

3. **[Menengah] Membuka Promise Server via `React.use()`** — Bangun Client Component `StockPromiseBadge` yang menerima prop `stockPromise: Promise<number>`, membukanya dengan `use(stockPromise)` di dalam `<Suspense>`, dan menampilkan elemen berpenanda `data-testid="stock-count"` dengan teks `Stok: <angka>`. Lihat referensi di [solusi/latihan-3/](solusi/latihan-3/README.md) dan `solusi/latihan-3/src/use-promise-badge.tsx`.
   - *Kriteria selesai:* Fallback `<Suspense>` tampil saat `stockPromise` masih pending, kemudian elemen `data-testid="stock-count"` menampilkan `Stok: 14` setelah `Promise.resolve(14)` selesai; terverifikasi oleh `pnpm test` di `solusi/latihan-3/test/use-promise-badge.test.tsx`.

4. **[Menengah] Migrasi `getServerSideProps` Blocking ke Streaming Shells** — Implementasikan fungsi `splitBlockingQueries(queries)` untuk memetakan daftar query Pages Router bertanda `critical: boolean` menjadi objek `{ aboveTheFoldAwait, streamedSuspense }` sebagai rancangan migrasi ke Next.js App Router. Lihat referensi di [solusi/latihan-4/](solusi/latihan-4/README.md) dan `solusi/latihan-4/src/streaming-bridge.ts`.
   - *Kriteria selesai:* Query kritis (`critical: true`) masuk ke `aboveTheFoldAwait`, query sekunder (`critical: false`) masuk ke `streamedSuspense`, dan test pada `solusi/latihan-4/test/streaming-bridge.test.ts` lulus bersama `tsc --noEmit`.

5. **[Tantangan] Isolasi Timeout & Error Boundary untuk Stream Ulasan** — Kembangkan variasi lokal dari proyek `kode/` yang menambahkan timeout berbasis `AbortSignal.timeout(2000)` pada fungsi pemuat ulasan, menyertakan error boundary lokal di sekitar `<Suspense>` pada `src/app/page.tsx`, serta menambahkan skenario uji *deferred Promise* di Vitest yang memastikan teks fallback terlihat lebih dulu sebelum `Promise` di-resolve dan tampilan fallback error muncul ketika `Promise` di-reject. (Latihan pengayaan mandiri — kerjakan di salinan eksperimen Anda tanpa mengubah isi `kode/` maupun `solusi/`.)
   - *Kriteria selesai:* Test baru memverifikasi tiga status secara deterministik: *pending* menampilkan fallback `<Suspense>`, *fulfilled* menampilkan ulasan dengan `ReviewsStream`, dan *rejected* menampilkan pesan degradasi lokal tanpa menjatuhkan bagian `overview-products`.

## Ringkasan

- Request waterfall muncul ketika operasi asinkron independen diberi `await` berurutan; gunakan `Promise.all` (untuk data kritis) atau `Promise.allSettled` (untuk data opsional) dan picu `Promise` sedini mungkin.
- Streaming SSR memanfaatkan chunked HTTP transfer agar shell halaman (header, judul, katalog utama) segera tampil di browser sementara subtree lambat di dalam `<Suspense>` menyusul dalam chunk berikutnya.
- File konvensi `loading.tsx` berguna sebagai boundary `<Suspense>` level rute untuk transisi navigasi, tetapi halaman kompleks tetap memerlukan `<Suspense>` bertingkat per widget independen.
- Pola meneruskan `Promise` dari Server Component ke Client Component lalu membukanya via `React.use()` menghilangkan kebutuhan `useEffect` dan waterfall tambahan dari browser, selama nilai resolusi `Promise` bersifat serializable dan `Promise` tidak dibuat ulang di dalam render client.
- Selalu pasangkan `<Suspense>` data sekunder dengan error boundary lokal (`error.tsx` atau komponen boundary per widget) serta batas timeout `AbortSignal.timeout()` agar kegagalan parsial tidak merusak seluruh halaman.
- Gunakan concurrent patterns client (`useTransition` dan `useDeferredValue`) untuk menjaga INP `<= 200 ms` pada interaksi berat seperti pencarian dan filter katalog setelah hydration.
- Saat bermigrasi dari Pages Router (`getServerSideProps`), pisahkan query kritis (`aboveTheFoldAwait`) dari query sekunder (`streamedSuspense`) guna memangkas TTFB dan mempercepat LCP secara terukur.

## Referensi resmi

- [Next.js Docs — Streaming & Suspense](https://nextjs.org/docs/app/getting-started/linking-and-navigating#streaming)
- [Next.js Docs — Fetching Data (Parallel vs Sequential & Streaming)](https://nextjs.org/docs/app/getting-started/fetching-data)
- [React Docs — `use`](https://react.dev/reference/react/use)
- [React Docs — `<Suspense>`](https://react.dev/reference/react/Suspense)
- [React Docs — `useTransition`](https://react.dev/reference/react/useTransition)
- [MDN Web Docs — `Promise.all()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all)
- [Vitest Docs — Guide](https://vitest.dev/guide/)

## Checkpoint capstone

- [x] Halaman katalog dan detail produk menggunakan `<Suspense>` + `loading.tsx` bertahap tanpa waterfall pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).
- [ ] Seluruh query sekunder (ulasan pelanggan, artikel editorial terkait, dan ketersediaan stok gudang) telah dipisahkan dari blok `await` kritis serta dilindungi error boundary lokal pada halaman detail produk NusaMarket.
- [ ] Pengujian Vitest untuk komponen streaming berbasis `React.use()` lulus bersama `tsc --noEmit` dan `pwsh -NoProfile -File .\uji.ps1`.

---

← [Modul 06 · Forms & Validasi Kompleks](../06-forms-dan-validasi-kompleks/README.md) · [Bagian II · State, Data & UI](../../bagian-2-state-data-dan-ui/README.md) →
