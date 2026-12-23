# Modul 02 · Komponen, Komposisi & Control Flow

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam  
> **Prasyarat:** Memahami mental model Server-First dan batas `'use client'` pada Modul 01.

Modul ini membedah cara menyusun pohon komponen Next.js 16.5 (App Router) dengan React 19.3 agar interaktivitas di browser tetap kaya tanpa mengorbankan ukuran bundle maupun kecepatan render awal. Di platform NusaMarket (`*.nusamarket.test`), Anda akan menerapkan pola komposisi slot `children`, menjaga serialisasi props lintas jaringan, mengendalikan alur render kondisional dan daftar ber-`key` stabil, serta menempatkan boundary `<Suspense>` secara tepat.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan perbedaan antara module graph dan render tree sehingga dapat menyusun komposisi [Server Component](../../../05-lampiran/glosarium.md#server-component) di dalam [Client component](../../../05-lampiran/glosarium.md#client-component) melalui prop `children` atau named slot.
2. Membedakan tipe data yang aman diserialisasi oleh protokol [RSC](../../../05-lampiran/glosarium.md#rsc) dan tipe yang ditolak saat melintasi batas Server ke Client, lalu membuat fungsi guard runtime untuk memvalidasinya.
3. Menerapkan control flow JSX yang aman—mencakup rendering kondisional, empty state, daftar ber-`key` unik berbasis identifier domain seperti SKU, dan boundary `<Suspense>` untuk [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr).
4. Memecah komponen React lama yang menaruh direktif `'use client'` di root halaman menjadi kerangka server dengan pulau-pulau interaktif di bagian daun.
5. Menguji perilaku komposisi slot Server JSX, interaksi toggle drawer, serta aturan serialisasi props menggunakan Vitest 5 dan Testing Library.

---

## Konsep

### Masalah yang diselesaikan

Pada arsitektur Single Page Application (SPA) tradisional, seluruh pohon komponen dieksekusi di browser sehingga Anda bebas mengimpor komponen apa pun, meneruskan callback ke mana saja, atau membungkus halaman penuh dengan drawer stateful. Di NusaMarket (`*.nusamarket.test`), kebiasaan itu mahal: parser markdown, formatter katalog, hingga helper query mudah terseret ke bundle JavaScript pengguna hanya karena satu tombol filter membutuhkan `useState`.

[App Router](../../../05-lampiran/glosarium.md#app-router) Next.js 16.5 memakai model Server-First berbasis [RSC](../../../05-lampiran/glosarium.md#rsc). Setiap komponen default adalah Server Component yang berjalan hanya di server tanpa menambah ukuran bundle browser, tetapi tidak bisa memakai hook seperti `useState` atau event handler DOM. Client Component (bertanda `'use client'`) tetap di-render awal saat [SSR](../../../05-lampiran/glosarium.md#ssr), lalu di-hydrate di browser untuk interaktivitas.

Dilemanya muncul pada panel katalog atau drawer keranjang: kulit luarnya harus interaktif, tetapi daftar kartu produk atau ringkasan editorial di dalamnya tidak butuh JavaScript klien. Jika drawer `'use client'` langsung mengimpor daftar produk, batas klien menular ke seluruh subtree. Komposisi slot `children`, serialisasi props ketat, control flow daftar yang stabil, dan boundary `<Suspense>` menyelesaikan dilema tersebut agar tiap bagian berjalan di lingkungan paling efisien.

### Membedakan module graph dan render tree pada komposisi `children` slot

Kunci komposisi di App Router adalah memisahkan **module graph** (graf impor berkas) dari **render tree** (pohon elemen JSX saat runtime). Direktif `'use client'` bekerja pada module graph, bukan render tree. Ketika bundler melihat `'use client'` di baris atas `filter-drawer.tsx`, seluruh berkas yang diimpor secara statis oleh berkas itu ikut tertarik ke bundle klien. Mengimpor Server Component berakses secret atau API internal di dalam Client Component akan menggagalkan build atau membocorkan logika server.

Berbeda dengan render tree. Server Component induk `src/app/page.tsx` mengimpor `FilterDrawer` dan `ProductCardList` secara terpisah. Saat dieksekusi di server, React menjalankan `ProductCardList` terlebih dulu menjadi JSX ter-serialisasi (RSC Payload), lalu meneruskan hasilnya sebagai prop `children` ke `FilterDrawer`.

Bagi `FilterDrawer` di browser, `children` adalah slot buram. Ia tidak tahu asal maupun dependensi `children`; tugasnya hanya menyimpan state `open`, memperbarui `aria-expanded`, dan menampilkan atau melepas pembungkus konten. Anda menukar **import langsung** menjadi **inversi kendali melalui `children`**.

```mermaid
flowchart LR
    A["HomePage (Server Component)"] -->|"Import & eksekusi di server"| B["ProductCardList (Server JSX)"]
    A -->|"Import batas client"| C["FilterDrawer ('use client')"]
    B -->|"Kirim RSC Payload sebagai children"| C
    C -->|"Selective hydration di browser"| D["DOM Interaktif (Toggle Drawer)"]
```

Trade-off utamanya jelas: bundle klien ramping dan akses data `api.nusamarket.test` tetap aman di server, tetapi keputusan komposisi naik satu tingkat ke induk server dan `FilterDrawer` tidak dapat memodifikasi isi `children` secara langsung tanpa Context klien terpisah. Saat pengguna mengeklik tombol toggle di React 19.3, `ProductCardList` **tidak** di-render ulang di server maupun memicu request baru—referensi `children` dari payload awal tetap dipakai ulang.

### Named slots dan pola donut untuk layout kompleks

Saat satu slot `children` tidak cukup—misalnya shell artikel review atau panel checkout QRIS yang punya header metadata dan sidebar spesifikasi—perluas pola ini menjadi **named slots** dengan beberapa prop `ReactNode`. Di komunitas React, teknik membungkus konten server di dalam kulit klien interaktif ini disebut **donut pattern**.

```tsx
// Contoh ilustratif named slots di halaman editorial NusaMarket
import { StickyArticleShell } from '../components/sticky-article-shell';
import { ArticleHeader } from '../components/article-header';
import { SpecComparisonTable } from '../components/spec-comparison-table';
import { EditorialBody } from '../components/editorial-body';

export default function ReviewPage() {
  return (
    <StickyArticleShell
      header={<ArticleHeader slug="mesin-espresso-rumahan" />}
      sidebar={<SpecComparisonTable category="seduh-kopi" />}
    >
      <EditorialBody slug="mesin-espresso-rumahan" />
    </StickyArticleShell>
  );
}
```

Seluruh prop `ReactNode` dieksekusi di server sehingga `StickyArticleShell` cukup mengelola scroll, fokus, atau toggle layar sempit. Jaga jumlah named slot tetap ringkas (idealnya dua hingga tiga zona terpisah); jika lebih banyak, pertimbangkan memecah kulit klien menjadi pulau-pulau lebih kecil.

### Protokol serialisasi RSC dan batas props Server ke Client

Data yang dikirim dari Server Component ke Client Component menyeberangi jaringan memakai protokol serialisasi RSC (Flight format). Batas ini jauh lebih ketat daripada pemanggilan fungsi biasa karena closure server tidak bisa dipindahkan ke browser: fungsi bisa menangkap koneksi database atau secret environment, `Symbol` unik per realm memori, dan instance class kustom kehilangan prototype/metodenya saat diubah menjadi stream byte.

Tabel berikut membandingkan dukungan protokol RSC React 19.3 dengan guard konservatif di proyek NusaMarket:

| Tipe Nilai | Protokol RSC React 19 | Guard Ketat NusaMarket | Rekomendasi |
| --- | --- | --- | --- |
| `string`, `boolean`, `null`, `undefined` | Didukung | Lolos | Aman untuk semua DTO dan label UI. |
| `number` finite (`150000`, `0`) | Didukung | Lolos | Simpan harga dalam integer Rupiah; format via `Intl.NumberFormat('id-ID', ...)`. |
| `NaN`, `Infinity`, `-Infinity` | Kasus khusus | Ditolak | Rawan bug kalkulasi di checkout. |
| Plain object & array bersarang | Didukung | Lolos (rekursif) | Standar DTO katalog dan filter. |
| `Date` | Didukung | Lolos | Aman untuk timestamp ulasan dan kedaluwarsa QRIS. |
| `function` & `Symbol` | Ditolak | Ditolak | Buat event handler di Client Component. |
| `bigint` | Didukung di Flight | Ditolak | Kirim string jika ID melebihi `Number.MAX_SAFE_INTEGER`. |
| `Map`, `Set`, class kustom | Sebagian di Flight | Ditolak | Cegah kebocoran metode/prototype server; proyeksi ke plain object. |

Ingat pula aspek keamanan: setiap prop yang dikirim ke Client Component terlihat oleh pengguna di payload HTML/RSC. Proyeksikan hanya field yang dibutuhkan UI.

```mermaid
flowchart TD
    A["Server Component (ambil DTO dari API)"] --> B["Proyeksi DTO polos (id, name, priceIdr)"]
    B --> C{"Validasi Serialisasi"}
    C -->|"Lolos (plain object, finite number, Date)"| D["RSC Flight Payload ke Browser"]
    C -->|"Gagal (function, Symbol, class kustom)"| E["Build/Runtime Error — Tolak sebelum kirim"]
    D --> F["Hydration Client Component"]
```

### Rendering kondisional, rekonsiliasi React, dan stabilitas `key` pada daftar

Untuk control flow JSX, utamakan **early return** pada empty state (`if (ITEMS.length === 0) return <p>{emptyLabel}</p>;`) atau ternary eksplisit (`open ? <div>...</div> : null`). Ini menghindari jebakan operator `&&` ketika nilai angka `0` ikut tercetak ke layar saat daftar kosong.

Pada daftar dinamis, `key` menjadi jangkar identitas algoritma [reconciliation](../../../05-lampiran/glosarium.md#reconciliation) React Fiber saat membandingkan pohon elemen lama dan baru. Memakai indeks array (`key={index}`) berbahaya ketika daftar disaring atau diurutkan ulang: bila `P-1` dihapus dan `P-2` bergeser ke indeks `0`, React menganggap item indeks `0` masih produk yang sama dan mewariskan state DOM atau fokus lama ke `P-2`. Gunakan selalu identifier domain yang stabil dan unik seperti `item.id` atau `sku` (bukan `Math.random()`). Validator duplikat SKU pada [solusi/latihan-3/](solusi/latihan-3/README.md) menjaga konsistensi kontrak data ini.

### Boundary `<Suspense>` dan streaming granular

Di [SSR](../../../05-lampiran/glosarium.md#ssr) tradisional, satu sumber data lambat menahan seluruh respons HTML. Boundary `<Suspense>` mengaktifkan [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr): kerangka `<main>`, judul, dan tombol `FilterDrawer` langsung dikirim ke browser bersama fallback `Memuat katalog...`, lalu chunk daftar produk menyusul di koneksi HTTP yang sama saat siap.

Di `kode/`, `ProductCardList` masih sinkron memakai array `ITEMS` agar mudah diuji unit, tetapi `<Suspense>` sudah terpasang siap pakai ketika kelak berubah menjadi `async` Server Component ke `https://api.nusamarket.test/products`. Hindari membungkus terlalu luas (seluruh halaman jadi skeleton) maupun terlalu sempit (kedip visual dan CLS); pasang boundary pada blok fungsional utuh.

### Memecah wrapper `'use client'` monolitik

Saat memigrasikan kode lama, tim sering menempelkan `'use client'` di baris atas `page.tsx` agar cepat lolos kompilasi. Strategi pemecahannya ringkas: klasifikasikan tiap seksi menjadi **serverParts** (konten baca seperti hero editorial atau spesifikasi) dan **clientIslands** (widget interaktif seperti `AddToCartButton` atau `FilterDrawer`). Pindahkan `serverParts` kembali ke Server Component induk dan hubungkan ke kulit klien melalui `children`. Pola ini dipraktikkan oleh `splitMonolithicClientPage` di [solusi/latihan-4/](solusi/latihan-4/README.md).

### Legacy Bridge Note

Di **Pages Router** (`pages/`), seluruh komponen pada dasarnya di-hydrate sebagai klien, data diambil via `getServerSideProps`, `getStaticProps`, atau `getInitialProps`, intersepsi jaringan memakai `middleware.ts`, dan API lokal berada di `pages/api/`. Di Next.js 16.5 App Router, perpindahan mental modelnya adalah:

| Pages Router (Lama) | App Router Next.js 16.5 | Dampak Komposisi |
| --- | --- | --- |
| `pages/_app.tsx` | `src/app/layout.tsx` (Server Component) | Isolasi provider klien di komponen terpisah yang menerima `children`. |
| `getServerSideProps` / `getStaticProps` / `getInitialProps` | `async` Server Component | Data diambil di server tanpa mengirim seluruh JSON mentah ke klien. |
| Props bebas di satu bundle | Props ter-serialisasi RSC | Fungsi callback tidak boleh dikirim dari `page.tsx` ke Client Component. |
| `middleware.ts` | `src/proxy.ts` | Gerbang jaringan ringan sebelum routing di Next.js 16. |
| `pages/api/*.ts` | Route Handlers / Server Actions | Komponen server memanggil Data Access Layer langsung tanpa self-fetch. |

Saat migrasi dari `pages/katalog/[slug].tsx`, jangan menempelkan `'use client'` di root halaman baru; dorong batas klien sejauh mungkin ke komponen daun agar keunggulan [hydration](../../../05-lampiran/glosarium.md#hydration) selektif tetap terjaga.

---

## Praktik

Pada bagian ini kita membedah seluruh berkas proyek referensi NusaMarket di folder [kode/](kode/README.md). Setiap potongan kode di bawah ditampilkan persis seperti berkas aslinya di repositori sehingga Anda dapat menelusuri setiap keputusan arsitektur secara langsung.

### Langkah 1 · Memahami konfigurasi proyek dan root layout

Sebelum menyusun komposisi komponen, periksa konfigurasi dasar proyek agar perilaku React strict mode, TypeScript 7, dan runner pengujian Vitest 5 jelas. Berikut adalah berkas konfigurasi `next.config.ts`, `vitest.config.ts`, dan root layout server `src/app/layout.tsx`.

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

Mengaktifkan `reactStrictMode: true` membantu menangkap bug kontrol alur dan side effect sejak tahap pengembangan karena React memeriksa kemurnian render komponen lebih ketat. Sementara itu, `vitest.config.ts` memakai `@vitejs/plugin-react` dengan environment `jsdom` agar komponen TSX yang memanfaatkan `children` slot dan interaksi pengguna via `@testing-library/user-event` dapat diuji cepat tanpa membuka browser penuh.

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

Root layout di `src/app/layout.tsx` adalah Server Component default tanpa direktif `'use client'`. Ia mendeklarasikan metadata SEO halaman untuk NusaMarket dan membungkus seluruh segmen rute ke dalam slot `children` di bawah elemen `<html lang="id">` dan `<body>`.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'NusaMarket — Komposisi RSC & Client Slot',
  description: 'Pola children slot Server Component ke Client Component',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

### Langkah 2 · Merancang Server Component daftar produk dengan empty state dan `key` stabil

Berikutnya kita melihat `src/components/product-card-list.tsx`. Berkas ini tidak memiliki direktif `'use client'`, artinya seluruh logic pemetaan array, interface `ProductItem`, dan data `ITEMS` tetap dieksekusi di server dan tidak ikut terkirim ke bundle browser.

```tsx
// File: src/components/product-card-list.tsx
export interface ProductItem {
  readonly id: string;
  readonly name: string;
  readonly category: 'kopi' | 'kriya';
}

const ITEMS: readonly ProductItem[] = [
  { id: 'P-1', name: 'Kopi Toraja Kalosi', category: 'kopi' },
  { id: 'P-2', name: 'Batik Tulis Lasem', category: 'kriya' },
];

export function ProductCardList({ emptyLabel = 'Belum ada produk' }: { emptyLabel?: string }) {
  if (ITEMS.length === 0) {
    return <p>{emptyLabel}</p>;
  }

  return (
    <ul data-testid="server-product-list">
      {ITEMS.map((item) => (
        <li key={item.id}>
          {item.name} [{item.category}]
        </li>
      ))}
    </ul>
  );
}
```

Ada tiga detail penting pada komponen ringkas ini. Pertama, kontrak tipe `ProductItem` memakai properti `readonly` dan union literal `'kopi' | 'kriya'` sehingga mencegah mutasi tidak sengaja dan salah ketik kategori di TypeScript 7 strict mode. Kedua, control flow empty state ditulis menggunakan early return `if (ITEMS.length === 0)` yang mengembalikan `<p>{emptyLabel}</p>` sehingga tidak berisiko mencetak angka `0` ke DOM. Ketiga, setiap `<li>` menggunakan `key={item.id}` yang berasal dari identifier stabil produk (`P-1`, `P-2`), bukan indeks array.

### Langkah 3 · Membangun Client Component wrapper dengan slot `children`

Sekarang periksa `src/components/filter-drawer.tsx`. Ini adalah satu-satunya berkas di folder `src/` yang memerlukan direktif `'use client'` karena memakai hook `useState` dan event handler `onClick` untuk membuka serta menutup panel katalog.

```tsx
// File: src/components/filter-drawer.tsx
'use client';

import { useState, type ReactNode } from 'react';

export function FilterDrawer({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState<boolean>(true);

  return (
    <section aria-label={title}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        data-testid="toggle-drawer"
      >
        {open ? `Tutup ${title}` : `Buka ${title}`}
      </button>
      {open ? <div data-testid="drawer-content">{children}</div> : null}
    </section>
  );
}
```

Perhatikan bahwa `filter-drawer.tsx` **sama sekali tidak mengimpor** `product-card-list.tsx`. Satu-satunya hubungan dengan komponen server terjadi melalui tipe `children: ReactNode`. Di samping itu, tombol toggle memakai `type="button"` (mencegah submit form tidak sengaja jika kelak diletakkan di dalam `<form>`), memperbarui state secara fungsional lewat `setOpen((prev) => !prev)`, serta menjaga aksesibilitas dengan `aria-label={title}` dan `aria-expanded={open}`. Rendering kondisional untuk konten drawer juga memakai ternary eksplisit `open ? <div ...>{children}</div> : null` sehingga tidak ada elemen liar yang ter-render ketika panel tertutup.

### Langkah 4 · Merangkai komposisi Server JSX dan `<Suspense>` di halaman utama

Di `src/app/page.tsx`, Server Component induk bertindak sebagai komposer. Ia mengimpor `FilterDrawer` (batas klien) dan `ProductCardList` (komponen server), lalu menyisipkan `<ProductCardList />` di dalam `<Suspense>` sebagai `children` dari `<FilterDrawer>`.

```tsx
// File: src/app/page.tsx
import { Suspense } from 'react';
import { FilterDrawer } from '../components/filter-drawer';
import { ProductCardList } from '../components/product-card-list';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Komposisi Server &amp; Client Component</h1>
      <FilterDrawer title="Panel Katalog">
        <Suspense fallback={<p>Memuat katalog...</p>}>
          <ProductCardList />
        </Suspense>
      </FilterDrawer>
    </main>
  );
}
```

Susunan ini menghasilkan pemisahan tanggung jawab yang sangat bersih. Ketika `HomePage` dieksekusi di server, React menjalankan `ProductCardList`, membungkusnya dengan mekanisme streaming `<Suspense>`, dan meneruskan hasil JSX ter-serialisasi tersebut ke slot `children` milik `FilterDrawer`. Saat pengguna di browser mengeklik tombol toggle untuk menutup dan membuka ulang panel, state `open` hanya dikelola di `FilterDrawer` sementara isi daftar produk yang dikirim dari server langsung tersedia kembali tanpa request jaringan tambahan.

### Langkah 5 · Menjaga batas serialisasi props dengan guard runtime

Untuk mencegah pengembang tidak sengaja mengirim nilai terlarang lintas batas Server ke Client (misalnya fungsi callback, `Symbol`, `bigint`, `NaN`, atau instance `Map`), proyek menyediakan helper `isSerializableRscProp` di `src/lib/serialization-guard.ts`.

```ts
// File: src/lib/serialization-guard.ts
export function isSerializableRscProp(value: unknown): boolean {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return typeof value !== 'number' || Number.isFinite(value);
  }

  if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
    return false;
  }

  if (value instanceof Date) {
    return true;
  }

  if (Array.isArray(value)) {
    return value.every((item) => isSerializableRscProp(item));
  }

  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return false;
  }

  return Object.values(value as Record<string, unknown>).every((v) => isSerializableRscProp(v));
}
```

Mari telusuri ringkas alur validasi fungsi ini: primitif aman langsung bernilai `true` (dengan `Number.isFinite` agar `NaN` dan `Infinity` tertolak), sementara `function`, `symbol`, dan `bigint` langsung ditolak. Nilai `Date` diizinkan, array diperiksa rekursif via `.every(...)`, dan objek non-plain (`Object.getPrototypeOf(value)` selain `Object.prototype` atau `null`, seperti `Map`, `Set`, atau class kustom) ditolak. Pendekatan konservatif ini menjaga kontrak DTO tetap bersih; bila menghadapi graf objek kompleks, tambahkan pelacak `WeakSet` untuk referensi siklik.

### Langkah 6 · Memverifikasi perilaku komposisi dan serialisasi dengan Vitest

Berkas `test/composition.test.tsx` menguji dua kontrak inti modul ini secara otomatis: kebenaran `isSerializableRscProp` dan interaksi buka-tutup `FilterDrawer` yang tetap membungkus JSX hasil render `ProductCardList`.

```tsx
// File: test/composition.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import HomePage from '../src/app/page';
import { isSerializableRscProp } from '../src/lib/serialization-guard';

afterEach(() => {
  cleanup();
});

describe('Modul 02 Next.js — Komposisi Server JSX & Serialisasi Props', () => {
  it('memvalidasi serialisasi props lintas batas Server ke Client', () => {
    expect(isSerializableRscProp({ id: 'P-1', tags: ['kopi'], createdAt: new Date() })).toBe(true);
    expect(isSerializableRscProp({ onSave: () => {} })).toBe(false);
    expect(isSerializableRscProp(new Map())).toBe(false);
  });

  it('meneruskan Server JSX ke Client FilterDrawer via children dan mendukung toggle', async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    expect(screen.getByTestId('server-product-list').textContent).toContain('Kopi Toraja Kalosi');

    await user.click(screen.getByTestId('toggle-drawer'));
    expect(screen.queryByTestId('drawer-content')).toBeNull();

    await user.click(screen.getByTestId('toggle-drawer'));
    expect(screen.getByTestId('server-product-list').textContent).toContain('Batik Tulis Lasem');
  });
});
```

Pengujian kedua mensimulasikan alur nyata pengguna menggunakan `userEvent.setup()`. Awalnya `drawer-content` terbuka dan menampilkan `Kopi Toraja Kalosi`. Setelah klik pertama pada `toggle-drawer`, elemen konten hilang dari DOM (`toBeNull()`). Setelah klik kedua, slot `children` kembali tampil dan tetap memuat `Batik Tulis Lasem`. Ini membuktikan bahwa pengendalian visibilitas di Client Component bekerja harmonis bersama konten yang datang dari komponen server.

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari dalam direktori `kode/` untuk memasang dependensi, membangun aplikasi Next.js, memeriksa tipe TypeScript 7, serta menjalankan Vitest 5:

```powershell
cd kode
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan pada mesin lokal:

```text
 RUN  v5.1.2 C:/Users/mumar/projects/frontend-engineering-handbook/02-nextjs/bagian-1-fondasi-framework/02-komponen-komposisi-dan-control-flow/kode

 ✓ test/composition.test.tsx (2 tests) 176ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
   Start at  07:37:30
   Duration  2.01s (environment 62%, import 22%, tests 10%, transform 5%)
```

Keluaran `pwsh -NoProfile -File .\uji.ps1` memverifikasi sekaligus proyek utama `kode/`, keempat subfolder `solusi/latihan-1..4/`, kelengkapan header `File:`, encoding UTF-8 bebas BOM, serta struktur direktori wajib:

```text
=== Menguji Modul 02 Next.js · Komponen, Komposisi & Control Flow ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Komposisi Server JSX ke Client slot & serialisasi props terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 02 Next.js).
```

---

## Konvensi & best practice production

Pada lingkungan production seperti NusaMarket yang melayani trafik katalog SEO-critical sekaligus alur transaksi keranjang dan sandbox QRIS, kerapian komposisi komponen menentukan dua hal secara bersamaan: performa Core Web Vitals dan keamanan data pengguna. Berikut prinsip operasional yang perlu Anda terapkan secara konsisten di seluruh repositori.

> [!IMPORTANT]
> **Di production:** Selalu kirim DTO polos (objek JSON, array, string, number finite, boolean, atau `Date` bila perlu) yang sudah diproyeksikan hanya dengan field yang benar-benar ditampilkan UI dari Server ke Client Component, bukan seluruh objek model database, instance class ORM, maupun fungsi callback.

Pertama, **terapkan pemisahan data di sisi server sebelum melintasi batas jaringan**. Walaupun `isSerializableRscProp` meloloskan objek plain apa pun, jangan meneruskan objek user atau product utuh yang masih berisi field internal seperti `supplierCostIdr`, `internalNotes`, atau hash verifikasi. Selalu bentuk fungsi mapper khusus di lapisan Data Access Layer agar kontrak props ke Client Component minimal, eksplisit, dan mudah diaudit.

Kedua, **dorong `'use client'` sedekat mungkin ke daun pohon komponen**. Hindari memasang `'use client'` pada `layout.tsx` atau `page.tsx`. Jika satu halaman artikel review membutuhkan widget tombol suka, formulir komentar, dan drawer daftar isi, jadikan masing-masing sebagai Client Island kecil terpisah sehingga paragraf editorial, tabel spesifikasi, dan rekomendasi produk tetap nol byte di bundle klien. Anda juga dapat menambahkan paket penanda `server-only` pada modul akses data dan token internal agar build langsung gagal bila ada berkas klien yang secara tidak sengaja mengimpornya.

Ketiga, **jaga konsistensi representasi uang dan locale Indonesia**. Semua harga, diskon, ongkos kirim, dan nominal tagihan QRIS sebaiknya disimpan dan dikirim lintas Server ke Client sebagai **integer Rupiah** (misalnya `85000`, bukan string `"Rp85.000"` yang sudah terformat di database maupun float `85000.5`). Pemformatan akhir dilakukan di lapisan tampilan menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar nilai dapat dibandingkan, dihitung ulang di keranjang klien, dan tetap konsisten antara hasil SSR dan proses hydration.

Keempat, **pilih penempatan `<Suspense>` berdasarkan pengalaman baca pengguna**. Bungkus unit UI yang benar-benar memiliki latensi data berbeda (misalnya daftar produk rekomendasi atau ketersediaan stok gudang), jangan membungkus seluruh layar sekaligus. Berikan fallback dengan dimensi yang serupa dengan konten akhir agar mencegah lonjakan tata letak (CLS).

Kelima, **perhatikan keterbatasan pengujian unit jsdom terhadap batas RSC**. Vitest dengan `jsdom` menjalankan kode dalam satu proses JavaScript sehingga ia **tidak** otomatis gagal bila Anda lupa aturan serialisasi RSC atau tidak sengaja mengimpor Server Component ke dalam Client Component. Oleh sebab itu, selalu gabungkan tiga lapis verifikasi seperti di `uji.ps1`: unit test Vitest untuk perilaku interaksi, `tsc --noEmit` untuk kontrak tipe TypeScript 7 strict, serta `next build` untuk memastikan bundler Next.js benar-benar menyetujui batas Server dan Client.

---

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan yang paling sering ditemui saat tim mulai membangun komposisi komponen di Next.js App Router, lengkap dengan akibat dan perbaikannya.

> [!WARNING]
> **Jebakan:** Meneruskan fungsi handler seperti `onFilter={() => ...}` dari Server Component `page.tsx` ke Client Component akan langsung menggagalkan kompilasi/runtime RSC karena fungsi tidak dapat diserialisasi melewati batas jaringan Server ke Client.

### 1. Meneruskan fungsi callback atau class instance dari Server ke Client

**Contoh salah:**

```tsx
// Anti-pattern: page.tsx adalah Server Component
import { FilterDrawer } from '../components/filter-drawer';

export default function HomePage() {
  const handleFilter = (category: string) => console.log(category);
  const priceMap = new Map([['P-1', 85000]]);

  return (
    <FilterDrawer title="Panel Katalog" onFilter={handleFilter} prices={priceMap}>
      <p>Daftar</p>
    </FilterDrawer>
  );
}
```

**Akibatnya:** Next.js menolak serialisasi karena `handleFilter` adalah closure fungsi server yang tidak bisa dipindahkan ke browser, sedangkan `Map` ditolak oleh guard DTO ketat berbasis plain JSON di NusaMarket (dan class kustom seperti entity ORM kehilangan metode serta berisiko membocorkan field privat).

**Contoh benar:** Kirim data polos yang sudah diproyeksikan (misalnya array objek `{ id: 'P-1', priceIdr: 85000 }`) dan pindahkan fungsi handler seperti `onFilter` ke dalam Client Component. Bila filter harus mengubah hasil di server, gunakan navigasi URL searchParams atau Server Action yang secara resmi didukung oleh Next.js.

### 2. Mengimpor Server Component secara langsung di dalam Client Component

**Contoh salah:**

```tsx
// Anti-pattern: memaksa modul server masuk ke graph client
'use client';

import { useState } from 'react';
import { ProductCardList } from './product-card-list';

export function FilterDrawer({ title }: { title: string }) {
  const [open, setOpen] = useState(true);
  return open ? <ProductCardList /> : null;
}
```

**Akibatnya:** Karena `'use client'` berlaku pada module graph, `ProductCardList` beserta seluruh dependensi yang diimpornya ikut ditarik menjadi kode klien. Jika `ProductCardList` kelak diubah menjadi `async` Server Component yang mengakses secret API atau modul Node.js `fs`, build Next.js langsung gagal total.

**Contoh benar:** Jangan mengimpor `ProductCardList` di dalam `filter-drawer.tsx`. Terima `children: ReactNode` di `FilterDrawer` dan lakukan perakitan keduanya di Server Component induk `src/app/page.tsx`, persis seperti pada implementasi referensi di bagian Praktik.

### 3. Menggunakan indeks array sebagai `key` dan operator `&&` dengan angka `0`

**Contoh salah:**

```tsx
// Anti-pattern: key indeks tidak stabil + potensi kebocoran angka "0"
export function ProductList({ items }: { items: readonly { id: string; name: string }[] }) {
  return (
    <div>
      {items.length && (
        <ul>
          {items.map((item, index) => (
            <li key={index}>{item.name}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

**Akibatnya:** Ketika daftar kosong (`items.length === 0`), layar menampilkan karakter angka `0` secara tidak sengaja. Selain itu, saat daftar disaring atau diurutkan ulang, `key={index}` membuat React salah mencocokkan elemen sehingga state lokal (seperti checkbox perbandingan atau fokus keyboard) menempel pada produk yang salah.

**Contoh benar:** Gunakan early return `if (items.length === 0) return <p>Belum ada produk</p>;` atau ternary eksplisit (`items.length > 0 ? ... : null`), lalu selalu pasangkan `key={item.id}` atau `key={item.sku}` yang stabil dan unik.

### 4. Membungkus seluruh halaman dengan satu `'use client'` monolitik

**Contoh salah:**

```tsx
// Anti-pattern: satu halaman editorial penuh menjadi Client Component
'use client';

import { useState } from 'react';
import { HeroEditorial } from '../components/hero-editorial';
import { ArticleSpecs } from '../components/article-specs';
import { ReviewBody } from '../components/review-body';

export default function ReviewPage() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  return (
    <main>
      <HeroEditorial />
      <ArticleSpecs />
      <ReviewBody />
      <button onClick={() => setDrawerOpen((v) => !v)}>Ringkasan</button>
      {drawerOpen ? <aside>Menu</aside> : null}
    </main>
  );
}
```

**Akibatnya:** Seluruh komponen baca seperti `HeroEditorial`, `ArticleSpecs`, dan `ReviewBody` ikut masuk ke JavaScript bundle browser hanya demi satu boolean `drawerOpen`. Waktu parsing, eksekusi JavaScript, dan hydration di perangkat ponsel kelas menengah meningkat drastis.

**Contoh benar:** Hapus `'use client'` dari `ReviewPage`, biarkan semua bagian editorial tetap di server, dan isolasi tombol serta panel ringkasan ke komponen daun kecil bertanda `'use client'`.

---

## Di dunia nyata

Pada platform e-commerce dan media editorial seperti NusaMarket (`www.nusamarket.test`), pola komposisi dan control flow dalam modul ini menentukan kualitas tiga jalur bisnis utama.

Pertama, **halaman katalog SEO-critical** seperti `/kategori/kopi-nusantara` atau `/kategori/kriya-lokal`. Pengunjung dari mesin pencari sering mendarat langsung dari jaringan seluler yang tidak stabil. Dengan menjaga daftar produk (`ProductCardList`), breadcrumb kategori, deskripsi kurator, dan structured metadata tetap sebagai Server Component di dalam slot `children` milik drawer filter interaktif, HTML katalog tiba secepat mungkin tanpa menunggu unduhan JavaScript besar. Mesin pencari pun langsung mengindeks seluruh konten produk secara lengkap. Sementara itu, pengguna yang ingin membuka drawer filter, mencentang asal daerah, atau mengurutkan harga tetap mendapatkan respons instan dari pulau klien kecil.

Kedua, **artikel review produk editorial**. Satu artikel panjang di `editorial.nusamarket.test` dapat memuat ribuan kata ulasan, galeri spesifikasi, dan daftar rekomendasi peralatan seduh. Tim engineering biasanya menyusun kerangka halaman memakai pola donut dan named slots: `<StickyArticleShell>` bertanda `'use client'` mengatur progress bar baca serta panel navigasi melayang di layar desktop, sementara isi artikel, tabel perbandingan, dan kartu harga produk tetap di-render di server. Setiap kali penulis memperbarui daftar produk unggulan di CMS, hanya payload server ringan yang berubah tanpa memperbesar bundle skrip yang diunduh pembaca.

Ketiga, **ringkasan keranjang dan checkout QRIS sandbox** di `checkout.nusamarket.test`. Pada halaman checkout, ketepatan harga dalam integer Rupiah yang diformat dengan `Intl.NumberFormat('id-ID', ...)`, kestabilan `key` berbasis SKU item keranjang, serta kebersihan batas serialisasi DTO menjadi krusial. Komponen ringkasan biaya, instruksi pembayaran, dan batas waktu kedaluwarsa QRIS dapat berupa slot server atau DTO tervalidasi yang dikirim ke panel aksi interaktif (seperti tombol salin nominal, countdown timer, atau tombol konfirmasi simulasi bayar). Jika salah satu item habis stok saat pengguna memperbarui keranjang, `key` unik berbasis SKU memastikan React hanya memperbarui baris produk yang berubah tanpa mengacaukan catatan pengiriman milik item lainnya. Selain itu, boundary `<Suspense>` pada blok estimasi ongkos kirim mencegah keterlambatan respons kurir menahan tampilnya tombol bayar dan ringkasan barang yang sudah siap.

---

## Latihan

Seluruh latihan di bawah memiliki subfolder solusi lengkap dengan konfigurasi TypeScript 7 dan Vitest 5 yang terisolasi. Kerjakan mandiri terlebih dahulu, lalu bandingkan dengan berkas referensi dan jalankan `pnpm test` di dalam masing-masing folder `solusi/latihan-N/`.

1. **[Dasar] Guard Serialisasi Props Server → Client** — Buat fungsi `assertSerializableProps(props: Record<string, unknown>): void` pada `src/prop-serializer.ts` yang memeriksa setiap entri objek props dan melempar `TypeError` jika menemukan nilai bertipe `function` atau `symbol`.  
   - *Kriteria selesai:* Pemanggilan `assertSerializableProps({ id: 'NM-1', qty: 2 })` lolos tanpa melempar error, sedangkan `assertSerializableProps({ onClick: () => {} })` melempar `TypeError` dengan pesan yang memuat kata `diserialisasi`. Solusi & pengujian: [solusi/latihan-1/](solusi/latihan-1/README.md) (`src/prop-serializer.ts`, `test/prop-serializer.test.ts`).

2. **[Dasar] Pola Komposisi `children` Slot** — Implementasikan komponen `ClientPanel` bertanda `'use client'` pada `src/client-slot.tsx` yang menerima prop `{ heading: string; children: ReactNode }` dan me-render judul dalam `<h2>` serta konten slot `children` di dalam pembungkus `<div>`.  
   - *Kriteria selesai:* Pengujian Testing Library yang menyisipkan `<p data-testid="server-node">Konten Server</p>` ke dalam `<ClientPanel heading="Promo">` menemukan elemen `server-node` dengan teks persis `'Konten Server'` dan `pnpm test` lulus 100%. Solusi & pengujian: [solusi/latihan-2/](solusi/latihan-2/README.md) (`src/client-slot.tsx`, `test/client-slot.test.tsx`).

3. **[Menengah] Key Stabil & Unik pada List JSX** — Tulis helper `getStableCatalogKeys(items: readonly { readonly sku: string }[]): readonly string[]` pada `src/list-key-helper.ts` yang menggunakan `Set` untuk memastikan setiap SKU bersifat unik sebelum mengembalikannya sebagai daftar `key` stabil.  
   - *Kriteria selesai:* Input `[{ sku: 'A1' }, { sku: 'A2' }]` mengembalikan `['A1', 'A2']`, sedangkan input dengan duplikat `[{ sku: 'A1' }, { sku: 'A1' }]` melempar `Error` yang menyebut `duplikat` beserta SKU bermasalah. Solusi & pengujian: [solusi/latihan-3/](solusi/latihan-3/README.md) (`src/list-key-helper.ts`, `test/list-key-helper.test.ts`).

4. **[Tantangan] Memecah Wrapper `'use client'` Monolitik** — Implementasikan fungsi `splitMonolithicClientPage(sections)` pada `src/split-client-wrapper.ts` yang mengembalikan objek `PageShellPlan` berisi `serverParts` (nama seksi non-interaktif) dan `clientIslands` (nama seksi interaktif) berdasarkan properti boolean `interactive`.  
   - *Kriteria selesai:* Array `[{ name: 'HeroEditorial', interactive: false }, { name: 'AddToCartButton', interactive: true }]` dipetakan secara akurat menjadi `{ serverParts: ['HeroEditorial'], clientIslands: ['AddToCartButton'] }`, dan `tsc --noEmit` maupun `vitest run` lulus tanpa error. Solusi & pengujian: [solusi/latihan-4/](solusi/latihan-4/README.md) (`src/split-client-wrapper.ts`, `test/split-client-wrapper.test.ts`).

---

## Ringkasan

- Direktif `'use client'` bekerja pada **module graph**, bukan render tree: Server Component tetap tidak boleh diimpor langsung di dalam berkas Client Component, tetapi hasil render JSX-nya boleh disisipkan melalui prop `children` atau named slot.
- Pola donut (named slots `ReactNode` di dalam shell klien) memungkinkan layout interaktif membungkus beberapa zona server sekaligus tanpa membengkakkan JavaScript bundle di browser.
- Setiap prop yang menyeberangi batas Server ke Client harus mematuhi protokol serialisasi RSC; terapkan proyeksi DTO polos (plain object, array, primitif finite, `Date`) dan hindari fungsi callback, `Symbol`, atau class instance kustom.
- Gunakan early return atau ternary eksplisit untuk rendering kondisional guna mencegah kebocoran angka `0` dari ekspresi `&&`, serta selalu pakai identifier domain stabil (ID/SKU) sebagai `key` daftar untuk menjaga akurasi [reconciliation](../../../05-lampiran/glosarium.md#reconciliation) React.
- Tempatkan boundary `<Suspense>` secara granular pada seksi yang memiliki latensi data independen agar [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr) mengirim kerangka UI instan tanpa memicu layout shift berlebihan.
- Saat memigrasikan halaman Pages Router lama (`pages/`, `getServerSideProps`), hindari menaruh `'use client'` di root halaman; pecah menjadi `serverParts` dan `clientIslands`.
- Kombinasikan tiga lapis verifikasi—`vitest run`, `tsc --noEmit`, dan `next build`—karena pengujian unit jsdom saja tidak menangkap pelanggaran batas modul RSC saat bundling.

---

## Referensi resmi

- [Next.js Docs — Server and Client Components (Interleaving & Composition Patterns)](https://nextjs.org/docs/app/getting-started/server-and-client-components#interleaving-server-and-client-components)
- [Next.js Docs — Loading UI and Streaming (`<Suspense>`)](https://nextjs.org/docs/app/getting-started/linking-and-navigating#streaming)
- [React Docs — `'use client'` Directive & Serializable Types](https://react.dev/reference/rsc/use-client)
- [React Docs — Rendering Lists & Keeping Keys Stable](https://react.dev/learn/rendering-lists)
- [React Docs — `<Suspense>` Reference](https://react.dev/reference/react/Suspense)
- [MDN Web Docs — `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [Vitest Documentation](https://vitest.dev/guide/)

---

## Checkpoint capstone

- [x] Komposisi slot Server Component ke pulau Client dan daftar produk ber-key stabil diterapkan pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).
- [ ] Seluruh DTO harga katalog yang melintasi batas Server ke Client di milestone M1 terverifikasi memakai integer Rupiah tanpa fungsi callback atau instance class kustom.
- [ ] Halaman review editorial dan panel keranjang NusaMarket sudah memisahkan `serverParts` dari `clientIslands` serta lolos pemeriksaan `pwsh -NoProfile -File .\uji.ps1`.

---

← [Modul 01 · Anatomi Project & Mental Model Rendering](../01-anatomi-project-dan-mental-model-rendering/README.md) · [Modul 03 · Reactivity, Lifecycle & Side Effect](../03-reactivity-lifecycle-dan-side-effect/README.md) →
