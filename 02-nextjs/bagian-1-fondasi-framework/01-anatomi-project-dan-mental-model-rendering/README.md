# Modul 01 · Anatomi Project & Mental Model Rendering

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam  
> **Prasyarat:** Memahami HTML/CSS, JavaScript/TypeScript dasar, dan konsep HTTP request/response dari `00-fondasi`.

Modul ini membedah anatomi proyek Next.js 16.5 berbasis [App Router](../../../05-lampiran/glosarium.md#app-router) dan membangun mental model Server-First dengan React 19.3. Anda akan menelusuri perjalanan satu request HTTP melewati `src/proxy.ts`, dieksekusi di dalam [Server Component](../../../05-lampiran/glosarium.md#server-component), menghasilkan HTML [SSR](../../../05-lampiran/glosarium.md#ssr) dan [RSC](../../../05-lampiran/glosarium.md#rsc) Payload, lalu di-hydrate secara selektif pada pulau interaktif [Client component](../../../05-lampiran/glosarium.md#client-component).

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan fungsi dan batas tanggung jawab setiap file utama dalam anatomi proyek Next.js 16.5 App Router (`next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `src/proxy.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/lib/catalog-summary.ts`, dan `src/components/interactive-badge.tsx`).
2. Membedakan lingkungan eksekusi, akses API/secret, aturan serialisasi props, dan dampak ukuran bundle antara [Server Component](../../../05-lampiran/glosarium.md#server-component) (default) dan [Client component](../../../05-lampiran/glosarium.md#client-component) (`'use client'`).
3. Menjelaskan siklus hidup request browser dari `src/proxy.ts` menuju eksekusi RSC, pengiriman HTML SSR beserta RSC Payload (Flight stream), hingga selective [hydration](../../../05-lampiran/glosarium.md#hydration) di React 19.3 serta perbedaan hard navigation dan soft navigation.
4. Mengonfigurasi `src/proxy.ts` sebagai gerbang jaringan ringan dengan `config.matcher` yang tepat untuk menyuntikkan header konteks seperti `x-nusamarket-region` tanpa menurunkan performa aset statis.
5. Menguji `proxy()`, `async` Server Component, dan pulau Client Component secara otomatis menggunakan Vitest 5 serta Testing Library pada lingkungan jsdom.
6. Membandingkan konvensi App Router modern dengan arsitektur Pages Router legacy (`pages/`, `_app.tsx`, `_document.tsx`, `getServerSideProps`, `getStaticProps`, `getInitialProps`, `middleware.ts`, dan `pages/api/`) untuk menyusun strategi migrasi bertahap.

## Konsep

### Masalah yang diselesaikan

Sebelum mempelajari konvensi file Next.js 16, kita perlu memahami alasan keberadaan arsitektur Server-First pada App Router.

Pada SPA tradisional berbasis [CSR](../../../05-lampiran/glosarium.md#csr), server mengirim HTML nyaris kosong berisi `<div id="root"></div>` dan tautan ke bundle JavaScript besar. Browser harus mengunduh, mem-parse, dan mengeksekusi bundle tersebut sebelum memanggil API data katalog atau artikel. Waterfall ini memperlama layar putih bagi pengguna seluler, memperburuk [LCP](../../../05-lampiran/glosarium.md#lcp), dan membuat crawler mesin pencari maupun bot pratinjau tautan WhatsApp gagal membaca metadata lengkap pada respons HTTP pertama.

Model client-first juga membawa beban efisiensi dan risiko keamanan. Library formatter, parser Markdown, dan transformasi data ikut ter-bundle ke browser meski hanya dipakai untuk tampilan baca-saja, sehingga main thread sibuk dan [INP](../../../05-lampiran/glosarium.md#inp) memburuk. Selain itu, batas antara kode privat (secret backend) dan UI publik mudah kabur.

Next.js 16 App Router bersama React 19.3 membalik default tersebut: **server menjadi lingkungan eksekusi utama**. Komponen dieksekusi di server dengan zero bundle cost dan hanya dikirim sebagai JavaScript ke browser bila membutuhkan interaktivitas nyata (state lokal, event DOM, atau Web API browser).

### Anatomi project Next.js 16 App Router

Proyek referensi NusaMarket di [`kode/`](kode/README.md) sengaja dirancang ramping tanpa dekorasi yang tidak perlu agar Anda dapat memetakan peran setiap file dengan jernih sejak hari pertama:

```text
kode/
├── next.config.ts
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── vitest.config.ts
├── uji.ps1
├── src/
│   ├── proxy.ts
│   ├── app/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   └── interactive-badge.tsx
│   └── lib/
│       └── catalog-summary.ts
└── test/
    └── mental-model.test.tsx
```

Menempatkan source code di bawah `src/` memisahkan kode aplikasi dari berkas operasional root (`Dockerfile`, konfigurasi CI, skrip, dan dokumentasi), sehingga cakupan `tsconfig.json` dan linter lebih tegas. Peran berkas utamanya adalah:

1. **`next.config.ts`**: Konfigurasi build dan runtime Next.js 16 bertipe `NextConfig` penuh agar opsi seperti `reactStrictMode` tervalidasi sejak di editor.
2. **`package.json` dan `pnpm-lock.yaml`**: Mengunci baseline Next.js 16.5.1, React 19.3.1, TypeScript 7.0.2, dan Vitest 5.1.2 agar dependensi identik di lokal maupun CI.
3. **`tsconfig.json`**: Mengaktifkan `strict: true`, `target: "ES2024"`, `moduleResolution: "bundler"`, dan plugin `"next"` untuk menangkap pelanggaran batas Server/Client saat mengetik.
4. **`src/proxy.ts`**: Batas jaringan resmi Next.js 16 (pengganti `middleware.ts`) yang berjalan sebelum routing untuk menyuntikkan header `x-nusamarket-region`, rewrite, atau redirect optimistik.
5. **`src/app/layout.tsx`**: Root layout berbasis [file-based routing](../../../05-lampiran/glosarium.md#file-based-routing) pembungkus `<html>` dan `<body>`, sekaligus pengekspor `metadata` SEO.
6. **`src/app/page.tsx`**: Entry point rute `/` sebagai `async` [Server Component](../../../05-lampiran/glosarium.md#server-component) yang bebas membaca data server langsung.
7. **`src/lib/catalog-summary.ts`**: Data katalog ringkas dan formatter Rupiah (`formatIdr`). Hanya di-import Server Component sehingga tidak masuk bundle browser.
8. **`src/components/interactive-badge.tsx`**: Komponen daun `'use client'` untuk `useState` dan event `onClick`.
9. **`test/mental-model.test.tsx`, `vitest.config.ts`, dan `uji.ps1`**: Verifikasi otomatis Vitest 5 dan Testing Library pada jsdom.

Pada modul lanjutan, `src/app/` akan berisi konvensi tambahan seperti `loading.tsx`, `error.tsx`, `not-found.tsx`, dan `route.ts` ([Route Handler](../../../05-lampiran/glosarium.md#route-handler)). Prinsipnya tetap: jaga `src/app/` tipis sebagai orkestrator rute dan letakkan aturan bisnis di `src/lib/`, `src/features/`, atau `src/server/dal/`.

### Mental model Server-First dan batas Server vs Client

Dalam App Router, pohon komponen React berjalan pada **dua lingkungan eksekusi**—Server dan Client—yang dihubungkan oleh satu **batas serialisasi**.

**Server Component** (default) hanya dieksekusi di server. Ia bebas membaca secret environment privat, filesystem, maupun API internal dengan **zero bundle cost** ke browser. Konsekuensinya, Server Component tidak dapat mengakses `window`/`document`, hook stateful (`useState`, `useEffect`), atau event handler DOM (`onClick`).

**Client Component** (`'use client'` di awal file) tetap di-prerender menjadi HTML SSR oleh server pada request pertama, lalu JavaScript-nya diunduh browser untuk [hydration](../../../05-lampiran/glosarium.md#hydration). Tiga aturan batas modul berikut wajib dipegang:

1. **`'use client'` adalah batas modul pada graf impor bundler.** Semua file yang di-import di dalam file `'use client'` otomatis ikut ditarik ke bundle browser meski tidak menulis `'use client'`.
2. **Props dari Server ke Client wajib serializable.** Hanya primitif, plain object, array, `Date`, atau `Promise` tertentu yang boleh melewati RSC Payload. Fungsi biasa dan instance class kustom akan gagal saat runtime.
3. **Komposisi lewat `children`.** Client Component tidak boleh meng-import Server Component langsung, tetapi boleh menerimanya sebagai slot JSX dari induk Server Component (misalnya `<InteractiveModal><ProductSpecsServer /></InteractiveModal>`), sehingga konten server tetap zero-JS.

> [!TIP]
> Selalu mulai sebagai Server Component. Dorong `'use client'` sejauh mungkin ke ujung daun pohon UI (tombol favorit, kontrol keranjang, pemilih varian) sambil membiarkan layout, teks SEO, dan harga Rupiah tetap di-render di server.

| Aspek | Server Component (Default) | Client Component (`'use client'`) | `src/proxy.ts` |
|---|---|---|---|
| Lokasi eksekusi utama | Server saja | Prerender SSR + hydration di browser | Gerbang jaringan sebelum routing/rendering |
| Masuk ke JS bundle browser? | Tidak (0 byte) | Ya (beserta seluruh impornya) | Tidak (0 byte) |
| Akses secret environment | Ya (disarankan lewat [DAL](../../../05-lampiran/glosarium.md#data-access-layer)) | Tidak (hanya `NEXT_PUBLIC_*`) | Terbatas; hindari query berat |
| Hook interaktif / DOM event | Tidak boleh | Boleh (`useState`, `onClick`) | Tidak berlaku |
| Serialisasi data keluar | Mengirim hasil render (JSX/RSC Payload) | Menerima props serializable dari server | Mengembalikan header/redirect/rewrite |
| Contoh di NusaMarket | `HomePage`, detail produk, artikel ulasan | `InteractiveBadge`, `WishlistCounter`, drawer keranjang | Header `x-nusamarket-region`, redirect optimistik, nonce [CSP](../../../05-lampiran/glosarium.md#csp) |

### Siklus hidup request, RSC Payload, dan selective hydration

Bagaimana satu URL Next.js bisa menyajikan HTML cepat untuk SEO sekaligus tetap berperilaku mulus seperti SPA saat berpindah halaman? Jawabannya terletak pada dua representasi output yang dihasilkan Next.js secara paralel dari satu kali eksekusi server: **HTML SSR** dan **RSC Payload** (format stream internal yang disebut React Flight).

```mermaid
flowchart LR
    A["Request Browser (GET /)"] --> B["src/proxy.ts (Header & Redirect)"]
    B --> C["Server Component (layout.tsx + page.tsx)"]
    C -->|"HTML SSR (LCP & SEO)"| D["Browser Render Awal"]
    C -->|"RSC Payload (Flight Stream)"| E["React Client Tree"]
    D --> F["Selective Hydration"]
    E --> F
    F --> G["Client Leaf ('use client')"]
```

Alur pada kunjungan pertama (**hard navigation**):

1. Request `GET /` melewati `src/proxy.ts`. Jika cocok dengan `config.matcher` (`_next/static`, `_next/image`, dan `favicon.ico` dilewati), `proxy()` membaca `x-region-override` (default `'ID-JKT'`) dan menyetel header `x-nusamarket-region`.
2. Router menjalankan `RootLayout` dan `HomePage` di server, memanggil `getFeaturedCatalog()` serta `formatIdr()`.
3. Server mengirim **HTML SSR** untuk tampilan awal instan ([TTFB](../../../05-lampiran/glosarium.md#ttfb) dan [LCP](../../../05-lampiran/glosarium.md#lcp) cepat) sekaligus **RSC Payload** berisi pohon UI ter-serialisasi serta referensi chunk JavaScript milik `InteractiveBadge` dan prop `initialLikes={12}`.
4. Browser menjalankan **selective hydration**: hanya daun `'use client'` yang dihidupkan dengan state dan listener `onClick`; markup katalog di sekitarnya tetap statis tanpa beban JS tambahan.

Saat pengguna berpindah rute via `<Link>` (**soft navigation**), browser hanya meminta RSC Payload segmen tujuan tanpa me-reload tab. State Client Component di root layout (seperti pencarian header atau drawer keranjang) tetap utuh.

```mermaid
sequenceDiagram
    participant Browser
    participant Proxy as "src/proxy.ts"
    participant Server as "Next.js Server (RSC)"
    participant Leaf as "Client Leaf (InteractiveBadge)"

    Browser->>Proxy: GET /
    Proxy->>Server: Lanjutkan request + header konteks
    Server->>Server: Eksekusi RootLayout dan HomePage
    Server-->>Browser: Stream HTML SSR + RSC Payload
    Browser->>Browser: Render HTML katalog awal seketika
    Browser->>Leaf: Unduh chunk JS khusus 'use client'
    Leaf->>Browser: Hydrate listener onClick dan state
```

Pada modul-modul selanjutnya, mekanisme stream Flight ini juga menjadi fondasi bagi [Streaming SSR / Suspense](../../../05-lampiran/glosarium.md#streaming-ssr) dan [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr): bagian statis halaman dapat dikirim instan sementara bagian dinamis (seperti sisa stok flash-sale) menyusul dalam koneksi HTTP yang sama. Selain itu, [code splitting](../../../05-lampiran/glosarium.md#code-splitting) bekerja otomatis per segmen rute sehingga pengunjung halaman artikel ulasan tidak pernah dipaksa mengunduh chunk JavaScript milik modul pembayaran QRIS.

### Peran `proxy.ts` sebagai batas jaringan sebelum rendering

Salah satu perubahan arsitektur paling mencolok di Next.js 16 adalah penggantian nama konvensi `middleware.ts` menjadi `src/proxy.ts` (dengan ekspor fungsi `proxy`). Perubahan nama ini disengaja untuk meluruskan ekspektasi pengembang. Istilah "middleware" di banyak ekosistem backend identik dengan pipeline berat yang menangani autentikasi database, parsing body, caching, hingga logging bisnis terpusat.

Nama **`proxy`** menegaskan posisi yang lebih akurat: **lapisan jaringan ringan (network boundary)** yang berdiri di depan router sebelum rendering berlangsung. Tugas yang ideal diletakkan di `src/proxy.ts` mencakup:

- Membaca header request atau cookie ringan lalu menyuntikkan header konteks seperti `x-nusamarket-region` atau cryptographic nonce [CSP](../../../05-lampiran/glosarium.md#csp).
- Melakukan redirect optimistik (misalnya mengarahkan pengunjung tanpa cookie sesi dari `/checkout` ke `/login`, atau memilih prefix bahasa berdasarkan `Accept-Language`).
- Menangani rewrite URL internal untuk eksperimen fitur atau migrasi bertahap rute legacy menggunakan pola [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig).

Sebaliknya, hindari melakukan query database, fetch API eksternal yang lambat, atau logika cache aplikasi di dalam `src/proxy.ts` karena setiap milidetik keterlambatan di lapisan ini akan memperbesar TTFB di seluruh rute yang cocok dengan `matcher`. Lebih penting lagi, jangan pernah menjadikan redirect di `proxy.ts` sebagai satu-satunya benteng otorisasi. Celah konfigurasi `matcher` atau pemanggilan langsung ke endpoint [Server Actions](../../../05-lampiran/glosarium.md#server-actions) dapat melewati cek di lapisan jaringan. Terapkan prinsip defense-in-depth: gunakan `proxy.ts` untuk pengalaman redirect cepat, lalu selalu verifikasi ulang sesi dan hak akses di dalam [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) server.

Perhatikan juga ekspresi `matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']`. Pola negative lookahead regex tersebut memastikan `proxy()` berjalan pada rute halaman dan API aplikasi, tetapi melewati aset statis hasil build (`_next/static`), optimasi gambar (`_next/image`), dan `favicon.ico`. Tanpa filter pola ini, satu kunjungan halaman katalog dapat memicu puluhan eksekusi `proxy()` yang tidak perlu.

### Legacy Bridge Note

Banyak tim teknik di industri masih mengelola aplikasi Next.js generasi lama berbasis **Pages Router** (`pages/`). Jika Anda sudah terbiasa dengan pola lama tersebut atau sedang memimpin migrasi bertahap menuju Next.js 16, berikut pemetaan konsep beserta perubahan mental modelnya:

| Konvensi Legacy (Pages Router) | Padanan Modern (App Router Next.js 16) | Perubahan Mental Model & Trade-off |
|---|---|---|
| `pages/_app.tsx` | `src/app/layout.tsx` | Layout mendukung nesting per segmen URL, tetap terpasang saat soft navigation, dan berjalan sebagai Server Component. Provider state client dipisah ke komponen `'use client'` mungil. |
| `pages/_document.tsx` | `<html>` & `<body>` di `src/app/layout.tsx` | Tidak ada lagi berkas dokumen terpisah. Metadata `<head>` dikelola deklaratif lewat `export const metadata` atau `generateMetadata()`. |
| `getServerSideProps` | `async` Server Component (`page.tsx`) | Di Pages Router, semua query wajib tuntas sebelum HTML dikirim dan seluruh objek `props` di-serialize sebagai JSON besar (`__NEXT_DATA__`) ke browser. Di App Router, data diambil tepat di komponen server yang membutuhkannya, mendukung streaming `<Suspense>`, dan tidak mengirim raw data yang tidak dipakai ke browser. |
| `getStaticProps` / `getInitialProps` | Prerender statis / [Cache Components](../../../05-lampiran/glosarium.md#cache-components) (`"use cache"`) | `getInitialProps` sudah lama ditinggalkan karena menonaktifkan optimasi statis halaman. App Router menawarkan caching opt-in eksplisit dengan invalidasi tag terarah (`revalidateTag` / `updateTag`). |
| `middleware.ts` | `src/proxy.ts` (`export function proxy`) | Perubahan nama resmi Next.js 16 untuk menegaskan peran sebagai batas jaringan ringan sebelum routing dan rendering. |
| `pages/api/*.ts` | `src/app/api/**/route.ts` ([Route Handler](../../../05-lampiran/glosarium.md#route-handler)) | Memakai Web Standard `Request` dan `Response` alih-alih `req`/`res` Node legacy. Untuk mutasi form dari UI internal, App Router menyediakan [Server Actions](../../../05-lampiran/glosarium.md#server-actions). |

Keuntungan besar bagi tim dengan codebase production mapan adalah Next.js mendukung **koeksistensi folder `pages/` dan `src/app/`** dalam satu repository yang sama. Anda tidak perlu membekukan pengembangan fitur untuk melakukan rewrite menyeluruh. Anda dapat memindahkan rute secara bertahap—dimulai dari halaman katalog SEO-critical ke `src/app/products/`—sementara fungsi loader `getServerSideProps` lama dibungkus adapter tipis agar bisa langsung dipakai ulang di dalam `async` Server Component, seperti yang akan Anda kerjakan pada Latihan 4.

## Praktik

Pada bagian ini kita membaca dan memahami setiap berkas nyata di proyek referensi [`kode/`](kode/README.md) secara berurutan, mengikuti arah eksekusi aplikasi dari konfigurasi toolchain hingga suite pengujian otomatis.

### Langkah 1 · Memeriksa konfigurasi Next.js 16 dan Vitest

Proyek `kode/package.json` menetapkan baseline `next@16.5.1`, `react@19.3.1`, `react-dom@19.3.1`, `typescript@7.0.2`, dan `vitest@5.1.2` dengan script utama `dev`, `build`, `start`, `typecheck` (`tsc --noEmit`), dan `test` (`vitest run`). Konfigurasi Next.js berada di `next.config.ts`:

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

Mengaktifkan `reactStrictMode: true` membantu mendeteksi side effect tidak murni dan pola komponen rapuh selama development sebelum kode masuk ke production. Sementara itu, `vitest.config.ts` mengatur plugin React dan lingkungan DOM simulasi:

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

Pemilihan lingkungan `jsdom` memungkinkan kita menyimulasikan klik pengguna via `@testing-library/user-event` di atas output JSX komponen dengan kecepatan eksekusi jauh lebih tinggi dibandingkan menyalakan browser penuh pada setiap perubahan kecil.

### Langkah 2 · Menetapkan batas jaringan di `src/proxy.ts`

Setiap request non-statis melewati `src/proxy.ts` sebelum router App Router mengeksekusi halaman. Fungsi `proxy()` menyuntikkan header `x-nusamarket-region` sebagai dasar konteks wilayah katalog:

```ts
// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const region = request.headers.get('x-region-override') ?? 'ID-JKT';
  response.headers.set('x-nusamarket-region', region);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

Perhatikan tiga detail rekayasa pada berkas singkat ini:

- Nama ekspor wajib `proxy` (bukan `middleware`) agar sesuai konvensi Next.js 16.
- Sintaks `import type { NextRequest }` menjamin anotasi tipe dihapus bersih pada saat kompilasi TypeScript 7 tanpa menimbulkan impor runtime sia-sia.
- Nilai fallback eksplisit `'ID-JKT'` menjaga keluaran header tetap deterministik ketika klien tidak mengirim `x-region-override`.

### Langkah 3 · Merancang Root Layout dan metadata SEO

Setelah melewati `proxy.ts`, Next.js me-render kerangka dokumen terluar melalui `src/app/layout.tsx`:

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'NusaMarket — Anatomi App Router & Server-First',
  description: 'Katalog produk lokal kurasi dan editorial nusamarket.test',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

Atribut `lang="id"` membantu screen reader memilih mesin pelafalan bahasa Indonesia serta memberi sinyal bahasa yang tepat bagi mesin pencari. Ekspor objek `metadata` diproses sepenuhnya di server menjadi tag `<title>` dan `<meta name="description">` pada HTML awal, tanpa perlu manipulasi `document.title` di browser.

### Langkah 4 · Menulis modul data katalog dan formatter Rupiah

Logika pengambilan ringkasan katalog dan pemformatan mata uang ditempatkan terpisah di `src/lib/catalog-summary.ts`:

```ts
// File: src/lib/catalog-summary.ts
export interface CatalogProductSummary {
  readonly id: string;
  readonly name: string;
  readonly priceIdr: number;
}

export function getFeaturedCatalog(): readonly CatalogProductSummary[] {
  return [
    { id: 'NM-101', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
    { id: 'NM-102', name: 'Tenun Ikat Sikka Kurasi', priceIdr: 420000 },
  ];
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
```

Seluruh field memakai modifikator `readonly` agar struktur data aman dari mutasi tak disengaja selama proses render. Harga produk (`priceIdr`) disimpan sebagai integer Rupiah murni (`85000` dan `420000`, tanpa pecahan desimal) lalu baru diformat memakai `Intl.NumberFormat('id-ID', ...)` di lapisan tampilan. Pendekatan ini mencegah galat pembulatan floating-point saat subtotal, pajak, atau diskon dihitung pada milestone checkout nanti.

### Langkah 5 · Mengisolasi pulau interaktif sebagai Client Component

Tombol "Kurasi Favorit" adalah satu-satunya elemen pada halaman utama yang membutuhkan state browser dan event klik. Kita mengisolasinya sebagai komponen daun di `src/components/interactive-badge.tsx`:

```tsx
// File: src/components/interactive-badge.tsx
'use client';

import { useState } from 'react';

export function InteractiveBadge({ initialLikes }: { initialLikes: number }) {
  const [likes, setLikes] = useState<number>(initialLikes);

  return (
    <button
      type="button"
      onClick={() => setLikes((prev) => prev + 1)}
      data-testid="like-button"
    >
      Kurasi Favorit ({likes})
    </button>
  );
}
```

Pemasangan `type="button"` adalah kebiasaan penting agar tombol tidak secara tidak sengaja mengirim form apabila komponen ini kelak disematkan di dalam elemen `<form>`. Di sisi state, bentuk functional updater `setLikes((prev) => prev + 1)` menjamin angka favorit tetap akurat meskipun pengguna mengeklik cepat berulang kali sebelum batch render selesai.

### Langkah 6 · Menggabungkan Server Component dan Client leaf di `src/app/page.tsx`

Sekarang kita melihat bagaimana `HomePage` memadukan kode server-only dengan pulau Client Component secara elegan:

```tsx
// File: src/app/page.tsx
import { InteractiveBadge } from '../components/interactive-badge';
import { formatIdr, getFeaturedCatalog } from '../lib/catalog-summary';

export default async function HomePage() {
  const products = getFeaturedCatalog();

  return (
    <main>
      <h1>NusaMarket · Katalog Kurasi Server-First</h1>
      <ul data-testid="catalog-list">
        {products.map((item) => (
          <li key={item.id}>
            <strong>{item.name}</strong> — {formatIdr(item.priceIdr)}
          </li>
        ))}
      </ul>
      <InteractiveBadge initialLikes={12} />
    </main>
  );
}
```

Karena tidak ada direktif `'use client'`, `HomePage` otomatis dieksekusi di server. Deklarasi `async` membuat signature komponen siap menerima pemanggilan fetch atau Data Access Layer asinkron di modul berikutnya. Daftar `<ul>` katalog dan panggilan `formatIdr()` selesai 100% di server; hanya angka `initialLikes={12}` yang menyeberang sebagai prop serializable ke komponen client.

### Langkah 7 · Memverifikasi alur `proxy.ts`, SSR, dan interaksi via Vitest

Suite pengujian di `test/mental-model.test.tsx` menguji tiga perilaku inti sekaligus: penyuntikan header pada `proxy()`, render `async` Server Component, dan pembaruan state akibat interaksi klik pengguna:

```tsx
// File: test/mental-model.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';
import HomePage from '../src/app/page';
import { proxy } from '../src/proxy';

afterEach(() => {
  cleanup();
});

describe('Modul 01 Next.js — Anatomi Project & Mental Model Server-First', () => {
  it('menyuntikkan header region pada Next.js 16 proxy.ts', () => {
    const req = new NextRequest('https://nusamarket.test/products', {
      headers: { 'x-region-override': 'ID-DPS' },
    });
    const res = proxy(req);
    expect(res.headers.get('x-nusamarket-region')).toBe('ID-DPS');
  });

  it('me-render Server Component halaman awal beserta Client leaf interaktif', async () => {
    const user = userEvent.setup();
    const jsx = await HomePage();
    render(jsx);

    expect(screen.getByTestId('catalog-list').textContent).toContain('Kopi Arabika Gayo 250g');
    const btn = screen.getByTestId('like-button');
    expect(btn.textContent).toContain('12');

    await user.click(btn);
    expect(btn.textContent).toContain('13');
  });
});
```

Perhatikan pola `const jsx = await HomePage(); render(jsx);`. Selama sebuah Server Component belum bergantung pada API runtime khusus Next.js (seperti `headers()`, `cookies()`, atau directive `"use cache"`), kita dapat memanggilnya langsung sebagai fungsi `async` di Vitest untuk memeriksa struktur hasil render sekaligus menguji pulau interaktif yang bersarang di dalamnya. Untuk rute yang memakai API runtime penuh, pengujian tersebut nantinya dilengkapi Playwright end-to-end melawan `next build && next start`.

### Menjalankan dan menguji

Buka PowerShell di folder `kode/`, lalu jalankan rangkaian perintah berikut:

```powershell
Set-Location .\02-nextjs\bagian-1-fondasi-framework\01-anatomi-project-dan-mental-model-rendering\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` menjalankan tujuh lapis validasi otomatis: pengecekan versi Node.js (`>= 26`) dan pnpm (`>= 10`), build Next.js serta `tsc --noEmit` dan `vitest run` di `kode/`, typecheck dan test pada keempat folder `solusi/latihan-1..4`, pemeriksaan header `// File:` di seluruh berkas sumber, audit bebas UTF-8 BOM maupun byte NUL, serta verifikasi kelengkapan berkas wajib. Keluaran ringkas yang diharapkan:

```text
=== Menguji Modul 01 Next.js · Anatomi Project & Mental Model Rendering ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, proxy.ts, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build Next.js 16 App Router, proxy.ts & Server-First terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 01 Next.js).
```

Untuk inspeksi langsung di browser, jalankan `pnpm dev` dari dalam folder `kode/` lalu buka `http://localhost:3000`. Gunakan tab Network di DevTools untuk melihat bahwa respons dokumen utama sudah berisi teks katalog lengkap dan header `x-nusamarket-region: ID-JKT`.

## Konvensi & best practice production

Membangun disiplin batas arsitektur sejak modul pertama jauh lebih murah dibandingkan memperbaiki kebocoran bundle atau celah keamanan setelah puluhan rute terlanjur berjalan di production. Berikut standar produksi yang wajib diikuti tim Next.js 16:

> [!IMPORTANT]
> **Di production:** Jangan menaruh `'use client'` di `layout.tsx` atau `page.tsx` paling atas. Menandai akar halaman sebagai Client Component membuat seluruh sub-pohon ikut ter-bundle ke JavaScript browser, menghilangkan keunggulan ukuran bundle [RSC](../../../05-lampiran/glosarium.md#rsc), memutus akses langsung ke modul khusus server, dan menurunkan metrik [LCP](../../../05-lampiran/glosarium.md#lcp) serta [INP](../../../05-lampiran/glosarium.md#inp) secara nyata.

1. **Pisahkan aturan bisnis dari folder routing `src/app/`**: Perlakukan `page.tsx`, `layout.tsx`, dan `route.ts` sebagai lapisan orkestrasi tipis. Pindahkan formatter, validasi skema, DTO, dan logika domain ke `src/lib/`, `src/entities/`, atau `src/features/` agar dapat dipakai ulang dan diuji terisolasi di Vitest.
2. **Kunci modul sensitif menggunakan paket `server-only`**: Pada file Data Access Layer yang mengakses secret environment, token API gateway QRIS, atau koneksi database, tambahkan `import 'server-only';` di bagian atas file. Apabila ada pengembang yang secara tidak sengaja meng-import modul tersebut dari komponen `'use client'`, proses `next build` akan langsung gagal dengan pesan jelas sebelum sempat bocor ke production.
3. **Bentuk DTO publik yang ramping sebelum melewati batas RSC**: Jangan pernah meneruskan objek mentah hasil query database ke props Client Component. Sekalipun tampilan layar hanya me-render `name` dan `priceIdr`, seluruh properti lain pada objek (seperti harga modal supplier, margin internal, email, atau NIK pelanggan sesuai aturan UU PDP) tetap tertulis jelas di dalam payload RSC HTML halaman publik.
4. **Pastikan `src/proxy.ts` cepat dan memakai `config.matcher` ketat**: Filter untuk aset statis, gambar, dan font menjaga CPU server tidak terbuang percuma. Jangan meletakkan panggilan database lambat atau fetch API eksternal di dalam `proxy.ts` agar [TTFB](../../../05-lampiran/glosarium.md#ttfb) tetap stabil saat trafik melonjak.
5. **Terapkan defense-in-depth untuk autentikasi dan otorisasi**: Anggap redirect di `proxy.ts` semata-mata sebagai optimasi pengalaman pengguna agar halaman login muncul lebih cepat. Setiap fungsi [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) dan mutasi [Server Actions](../../../05-lampiran/glosarium.md#server-actions) tetap wajib memverifikasi ulang sesi serta hak akses pengguna di server.
6. **Gunakan integer Rupiah dan `Intl.NumberFormat('id-ID', ...)`**: Seluruh nilai nominal uang pada aplikasi Indonesia harus disimpan dan dihitung sebagai integer tanpa angka desimal, lalu baru diformat ke string Rupiah di lapisan presentasi. Ini sekaligus menghindari [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch) akibat perbedaan pengaturan locale antara server dan browser.
7. **Awasi [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di pipeline CI**: Periksa laporan ukuran First Load JS dari keluaran `next build` pada setiap pull request. Lonjakan mendadak di rute katalog statis hampir selalu menandakan ada file `'use client'` yang tidak sengaja menarik library berat ke graf impor browser.

### Checklist kesiapan arsitektur awal

Sebelum melangkah ke penambahan fitur katalog dan form di modul berikutnya, pastikan struktur proyek Anda telah memenuhi empat pemeriksaan cepat ini: `src/app/layout.tsx` dan `src/app/page.tsx` tetap Server Component, setiap file `'use client'` benar-benar memakai hook/event browser, `src/proxy.ts` memiliki `config.matcher` eksplisit, dan seluruh harga produk bertipe integer Rupiah (`priceIdr`).

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan arsitektur yang paling sering terjadi saat tim baru mengadopsi Next.js 16 App Router beserta konsekuensi dan perbaikannya.

> [!WARNING]
> **Jebakan:** Menggunakan `middleware.ts` pada codebase Next.js 16 baru akan memicu peringatan deprecasi dan mengaburkan batas tanggung jawab jaringan; gunakan konvensi [Proxy (`proxy.ts`)](../../../05-lampiran/glosarium.md#proxy-nextjs) untuk gerbang jaringan ringan, dan selalu verifikasi ulang otorisasi sensitif di dalam Data Access Layer server.

### 1. Menaruh `'use client'` di `src/app/page.tsx` atau `layout.tsx`

Saat satu tombol kecil memerlukan `useState`, pengembang yang terbiasa dengan React SPA kerap langsung menambahkan `'use client'` di puncak `page.tsx`.

Kode salah:

```tsx
// Contoh anti-pattern: seluruh halaman menjadi Client Component
'use client';

import { useState } from 'react';
import { formatIdr, getFeaturedCatalog } from '../lib/catalog-summary';

export default function HomePage() {
  const [likes, setLikes] = useState(12);
  const products = getFeaturedCatalog();
  return (
    <main>
      <h1>NusaMarket</h1>
      <ul>
        {products.map((item) => (
          <li key={item.id}>{item.name} — {formatIdr(item.priceIdr)}</li>
        ))}
      </ul>
      <button type="button" onClick={() => setLikes((prev) => prev + 1)}>
        Kurasi Favorit ({likes})
      </button>
    </main>
  );
}
```

**Akibatnya:** Seluruh logika katalog, formatter, dan pohon markup ikut ter-bundle ke JavaScript browser. Anda kehilangan kemampuan menulis `async` Server Component untuk membaca data langsung di server, dan ukuran JavaScript terus membengkak setiap kali section statis baru ditambahkan ke halaman.

Kode benar:

Pertahankan `src/app/page.tsx` tanpa `'use client'` dan isolasi state klik di komponen daun `InteractiveBadge` seperti yang dicontohkan pada Langkah 5 dan Langkah 6. Dengan begitu, hanya logika tombol favorit yang dikirim ke browser sementara seluruh katalog tetap zero-JS.

### 2. Mencampur secret server dengan event handler browser

Kesalahan berbahaya muncul ketika satu komponen mencoba membaca kredensial backend privat (seperti secret key gateway pembayaran QRIS sandbox) sekaligus memasang `useState` dan `onClick`.

Kode salah:

```tsx
// Contoh anti-pattern: membaca secret privat di Client Component
'use client';

import { useState } from 'react';

export function CheckoutTrigger() {
  const [status, setStatus] = useState('idle');
  const qrisSecret = process.env.QRIS_API_SECRET;
  return (
    <button type="button" onClick={() => setStatus(`paying:${qrisSecret}`)}>
      Bayar QRIS ({status})
    </button>
  );
}
```

**Akibatnya:** Environment variable tanpa awalan `NEXT_PUBLIC_` bernilai `undefined` di browser sehingga integrasi gagal secara diam-diam. Apabila pengembang mencoba mengatasinya dengan menambahkan awalan `NEXT_PUBLIC_QRIS_API_SECRET`, kunci rahasia tersebut langsung tertanam dalam bundle JavaScript publik dan dapat diekstrak siapa pun lewat DevTools.

Kode benar:

Pisahkan akses secret sepenuhnya ke sisi server (`server-only`, Server Action, atau Route Handler BFF) dan biarkan Client Component hanya mengelola state tampilan serta memicu aksi tanpa pernah melihat kredensial:

```tsx
// Contoh benar: Client Component tanpa akses secret
'use client';

import { useState } from 'react';

export function CheckoutTrigger({ orderCode }: { orderCode: string }) {
  const [status, setStatus] = useState<'idle' | 'submitting'>('idle');
  return (
    <button
      type="button"
      disabled={status === 'submitting'}
      onClick={() => setStatus('submitting')}
    >
      {status === 'submitting' ? `Memproses ${orderCode}...` : 'Bayar QRIS'}
    </button>
  );
}
```

### 3. Menjalankan fetch berat di `src/proxy.ts` tanpa `matcher`

Mengabaikan `config.matcher` atau melakukan panggilan API audit/autentikasi jarak jauh di dalam `proxy.ts` membuat setiap permintaan aset ikut tertahan.

Kode salah:

```ts
// Contoh anti-pattern: memanggil API eksternal pada setiap aset statis
import { NextResponse, type NextRequest } from 'next/server';

export async function proxy(request: NextRequest) {
  await fetch('https://api.nusamarket.test/internal/session-audit', {
    headers: { cookie: request.headers.get('cookie') ?? '' },
  });
  return NextResponse.next();
}
```

**Akibatnya:** Setiap file CSS, font, bundle JavaScript, dan gambar produk memicu satu request tambahan ke API internal sebelum aset bisa dikirim. Saat trafik promosi meningkat, beban ekstra ini menciptakan bottleneck serius pada backend dan mendorong [TTFB](../../../05-lampiran/glosarium.md#ttfb) melewati batas yang dapat diterima.

Kode benar:

Definisikan `config.matcher` untuk mengecualikan aset statis seperti pada `kode/src/proxy.ts` dan batasi logika di dalam `proxy()` pada operasi CPU lokal berkecepatan tinggi seperti manipulasi header ringan atau redirect optimistik.

### 4. Meneruskan field sensitif atau fungsi ke Client Component

Karena Server Component dan Client Component dapat ditulis dalam satu tampilan JSX, pengembang kerap lupa bahwa setiap prop yang dikirim melintasi batas `'use client'` akan di-serialize dan dikirim melalui jaringan ke browser.

Kode salah:

```tsx
// Contoh anti-pattern: kebocoran field internal & prop non-serializable
export default async function ProductPage() {
  const rawProduct = {
    id: 'NM-101',
    name: 'Kopi Arabika Gayo 250g',
    priceIdr: 85000,
    supplierCostIdr: 52000,
    formatLabel: (price: number) => `Rp${price}`,
  };
  return <ProductCardClient product={rawProduct} />;
}
```

**Akibatnya:** Prop fungsi `formatLabel` menyebabkan error runtime karena fungsi tidak dapat di-serialize melewati batas RSC. Di sisi lain, walaupun `ProductCardClient` sama sekali tidak me-render `supplierCostIdr`, nilai harga modal supplier tersebut tetap bocor di dalam RSC Payload halaman publik dan mudah dilihat siapa pun yang memeriksa respons HTTP.

Kode benar:

Petakan data mentah menjadi DTO publik ramping yang hanya memuat field serializable yang benar-benar diperlukan UI (`id`, `name`, `priceIdr`), dan lakukan pemformatan harga memakai helper murni di tempat yang tepat.

## Di dunia nyata

Bayangkan tim engineering **PT Nusa Niaga Digital** mengembangkan **NusaMarket** (`nusamarket.test`), sebuah platform e-commerce produk lokal kurasi dan majalah editorial ulasan yang melayani pelanggan dari Jakarta hingga Denpasar dan kota lainnya. Domain ini menuntut keseimbangan yang ketat antara performa SEO, interaktivitas belanja, dan keamanan transaksi.

Pada jam kampanye promosi atau peluncuran produk musiman, mayoritas pengunjung datang melalui pencarian organik dan tautan yang dibagikan di grup WhatsApp. Halaman kategori, detail produk (misalnya Kopi Arabika Gayo 250g atau Tenun Ikat Sikka Kurasi), dan artikel editorial ulasan bersifat **SEO-critical**. Tim membutuhkan HTML utuh beserta metadata OpenGraph pada respons HTTP pertama agar pratinjau tautan tampil sempurna sekaligus menjaga target [LCP](../../../05-lampiran/glosarium.md#lcp) di bawah 2,5 detik dan [CLS](../../../05-lampiran/glosarium.md#cls) tetap rendah pada ponsel kelas menengah. Dengan arsitektur Server-First dari modul ini, deskripsi produk, cerita perajin, spesifikasi, dan harga Rupiah terformat seluruhnya di-render di server dengan zero bundle cost.

Sebaliknya, bagian halaman yang benar-benar dinamis—seperti tombol favorit (`InteractiveBadge` atau `WishlistCounter`), pengatur jumlah barang di keranjang, pemilih varian ukuran, dan pemicu checkout QRIS sandbox—diisolasi rapi sebagai pulau Client `'use client'`. Dengan begitu, perhitungan ulang harga, pengecekan stok, dan penggunaan secret API gateway QRIS tetap terkunci rapat di server sesuai aturan bisnis `BR-01`, `BR-02`, dan `BR-04` di spesifikasi capstone. Di gerbang jaringan depan, `src/proxy.ts` menyuntikkan header `x-nusamarket-region` (`ID-JKT` atau `ID-DPS`) secara instan sehingga konten wilayah dapat disesuaikan tanpa memanggil backend lambat pada setiap aset CDN (`cdn.nusamarket.test`).

Ketika sebuah tim memiliki aplikasi toko online legacy yang masih berjalan di atas Pages Router (`pages/products/[slug].tsx` dengan `getServerSideProps` dan `middleware.ts`), pendekatan koeksistensi App Router memberi jalur migrasi yang realistis. Tim dapat memindahkan halaman katalog publik bertrafik tinggi lebih dahulu ke `src/app/` untuk segera menikmati penurunan ukuran bundle dan streaming HTML, sementara halaman administrasi atau checkout lama tetap beroperasi di `pages/` sampai jadwal migrasi sprint berikutnya. Pembagian kerja tim pun menjadi lebih jelas: engineer yang berfokus pada data, kontrak DTO, SEO, dan keamanan server berkonsentrasi di `src/app/` dan `src/lib/`, sedangkan engineer UI yang berfokus pada aksesibilitas dan mikro-interaksi bekerja cepat pada komponen daun di `src/components/` dengan siklus uji Vitest yang terisolasi.

## Latihan

Seluruh latihan berikut terhubung langsung dengan subfolder solusi mandiri di dalam `./solusi/`. Kerjakan secara berurutan agar mental model batas Server/Client, `proxy.ts`, isolasi pulau interaktif, dan jembatan migrasi legacy terbangun utuh.

1. **[Dasar] Klasifikasi batas Server vs Client Component** — Buat fungsi `classifyComponentBoundary(usage)` di `src/boundary-classifier.ts` yang menerima objek `{ usesSecretEnv: boolean; usesBrowserEventsOrState: boolean }` dan mengembalikan `'server'`, `'client'`, atau `'invalid'`. Petunjuk: pastikan server menjadi default dan tangani kondisi terlarang (keduanya `true`) lebih awal sebelum percabangan normal.
   - *Kriteria selesai:* Mengembalikan `'server'` untuk `{ usesSecretEnv: true, usesBrowserEventsOrState: false }`, `'client'` untuk `{ usesSecretEnv: false, usesBrowserEventsOrState: true }`, `'invalid'` untuk `{ usesSecretEnv: true, usesBrowserEventsOrState: true }`, dan seluruh pengujian di [solusi/latihan-1/](solusi/latihan-1/README.md) lulus.

2. **[Dasar] Penentuan header region di `proxy.ts`** — Implementasikan helper murni `resolveRegionHeader(acceptLanguage: string | null): 'ID' | 'EN'` untuk mendukung pemilihan region ringan di lapisan `src/proxy.ts` Next.js 16. Petunjuk: tangani nilai `null` dengan aman serta normalisasi huruf kecil sebelum memeriksa awalan kode bahasa.
   - *Kriteria selesai:* Header yang diawali `en` (tidak peka huruf besar/kecil, seperti `'en-US,en;q=0.9'`) mengembalikan `'EN'`, nilai `'id-ID'` maupun `null` fallback aman ke `'ID'`, dan seluruh test di [solusi/latihan-2/](solusi/latihan-2/README.md) lulus.

3. **[Menengah] Isolasi pulau interaktif `WishlistCounter`** — Bangun komponen daun bertanda `'use client'` bernama `WishlistCounter` yang menerima prop `initial: number` dan mengelola penambahan angka wishlist setiap kali tombol diklik di browser. Petunjuk: gunakan `type="button"` dan functional updater `setCount((c) => c + 1)`.
   - *Kriteria selesai:* Klik pada tombol dengan role `button` dan label cocok `/wishlist/i` mengubah teks dari `Wishlist (3)` menjadi `Wishlist (4)` di lingkungan jsdom, serta seluruh test di [solusi/latihan-3/](solusi/latihan-3/README.md) lulus.

4. **[Tantangan] Migrasi `getServerSideProps` ke `async` Server Component** — Implementasikan adapter generik `unwrapLegacyGssp<T>(getServerSideProps)` bertipe TypeScript ketat yang menerima loader `() => Promise<LegacyGsspResult<T>>` dan mengembalikan langsung `result.props` bertipe `T`. Petunjuk: gunakan generic type parameter agar tipe properti halaman lama tetap utuh tanpa memakai `any`.
   - *Kriteria selesai:* Fungsi mempertahankan inferensi tipe generik `T`, menguraikan objek `props` bersih (contoh: `{ title: 'Kopi Gayo' }`) tanpa pembungkus `{ props }`, dan lulus typecheck beserta suite test di [solusi/latihan-4/](solusi/latihan-4/README.md).

## Ringkasan

- Server Component adalah default di Next.js 16 App Router dan tidak menambah ukuran JavaScript bundle browser (**zero bundle cost**).
- Direktif `'use client'` mendefinisikan batas modul bundler; pasang sedekat mungkin dengan komponen daun interaktif seperti `InteractiveBadge`, bukan pada `layout.tsx` atau `page.tsx`.
- Client Component tidak boleh meng-import Server Component secara langsung, tetapi dapat membungkus hasil render Server Component melalui prop `children` (pola komposisi).
- Setiap request menghasilkan **HTML SSR** untuk kecepatan LCP awal dan SEO, sekaligus **RSC Payload** (Flight stream) yang mendukung selective hydration dan soft navigation tanpa kehilangan state client.
- `src/proxy.ts` menggantikan `middleware.ts` di Next.js 16 sebagai batas jaringan tipis sebelum routing dan rendering; selalu pasang `config.matcher` dan tetap validasi ulang otorisasi di Data Access Layer.
- Hanya kirim DTO publik yang serializable melintasi batas Server ke Client agar tidak memicu error serialisasi maupun membocorkan field sensitif internal.
- Simpan nominal uang Rupiah sebagai integer tanpa desimal dan format di lapisan tampilan memakai `Intl.NumberFormat('id-ID', ...)`.
- Migrasi dari Pages Router ke App Router dapat dijalankan bertahap melalui koeksistensi `pages/` dan `src/app/`: `_app.tsx` → `layout.tsx`, `getServerSideProps` → `async` Server Component, `middleware.ts` → `proxy.ts`, dan `pages/api/` → Route Handler (`route.ts`).

## Referensi resmi

- [Next.js Docs — App Router](https://nextjs.org/docs/app)
- [Next.js Docs — Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js Docs — Project Structure](https://nextjs.org/docs/app/getting-started/project-structure)
- [Next.js Docs — `proxy.ts` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [React Docs — Server Components](https://react.dev/reference/rsc/server-components)
- [Vitest Documentation](https://vitest.dev/guide/)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)

## Checkpoint capstone

- [x] Struktur App Router Server-First (`src/app/layout.tsx`, `src/app/page.tsx`, `src/proxy.ts`) dan halaman katalog SSR awal disiapkan pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).
- [x] Komponen daun interaktif (`'use client'`) terpisah bersih dari modul katalog server (`src/lib/catalog-summary.ts`) yang memformat integer Rupiah dengan `Intl.NumberFormat('id-ID', ...)`.
- [ ] Katalog filter `searchParams` (`/products`), artikel editorial (`/articles/[slug]`), dan Server Actions keranjang belanja dilengkapi pada modul Bagian I berikutnya sesuai kriteria M1 (`BR-01`, `BR-02`, `BR-04`).

---

← [Track Next.js](../../README.md) · [Modul 02 · Komponen, Komposisi & Control Flow](../02-komponen-komposisi-dan-control-flow/README.md) →
