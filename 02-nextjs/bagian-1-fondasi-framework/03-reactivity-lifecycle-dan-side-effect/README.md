# Modul 03 · Reactivity, Lifecycle & Side Effect

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami komposisi Server vs Client Component pada Modul 02.

Modul ini membedah bagaimana reactivity, siklus hidup eksekusi (lifecycle), dan side effect bekerja di dalam arsitektur Server-First Next.js 16.5 App Router bersama React 19.3. Anda akan memindahkan pengambilan data awal keluar dari `useEffect`, mengelola state filter yang dapat di-bookmark melalui URL `searchParams` asinkron, mengisolasi interaksi lokal di komponen daun `'use client'`, serta menjadwalkan tugas non-kritis pasca-response memakai `after()` agar TTFB tetap ramping.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Menjelaskan** perbedaan mendasar antara server render pass sekali jalan pada React Server Components dan client effect lifecycle (`useEffect` beserta cleanup) di browser.
2. **Menerapkan** pembacaan prop `searchParams` berbentuk `Promise` secara langsung di Server Component Next.js 16.5 untuk me-render daftar katalog terfilter tanpa network waterfall awal.
3. **Membedakan** state yang layak disimpan di URL `searchParams`, state lokal komponen daun `'use client'`, dan derived state yang wajib dihitung langsung saat render.
4. **Mengisolasi** kontrol UI interaktif ke dalam komponen daun `'use client'` sambil menjaga mayoritas markup katalog tetap berada di server tanpa menambah ukuran JavaScript bundle.
5. **Menjadwalkan** side effect pasca-response seperti pencatatan audit pencarian memakai pola `after()` dari `next/server` agar tidak memperlambat Time to First Byte (TTFB).
6. **Memigrasikan** pola fetch awal `useEffect` + `fetch` dari SPA maupun `getServerSideProps` di Pages Router menuju pola Server-First App Router dan **menguji** perilaku utamanya dengan Vitest 5 serta Testing Library.

## Konsep

### Masalah yang diselesaikan

Pada SPA React klasik, halaman data hampir selalu mengikuti pola yang sama: me-render HTML kosong, menampilkan spinner, lalu memanggil `useEffect(() => { fetch(...) }, [])` setelah bundle JavaScript selesai diunduh. Di platform consumer e-commerce dan editorial seperti NusaMarket, pola ini menciptakan **network waterfall**: browser menerima shell kosong, mengunduh dan mengeksekusi JS, melakukan mount, baru mengirim request API kedua, lalu me-render ulang katalog. Setiap loncatan menambah penundaan yang memburuk pada metrik [LCP](../../../05-lampiran/glosarium.md#lcp), terutama pada jaringan seluler.

Masalah kedua timbul ketika filter kategori atau kata kunci pencarian hanya disimpan di `useState`. Saat pengguna me-refresh halaman, membagikan tautan kategori `kopi`, atau menekan tombol Back dari detail produk, pilihan filter hilang karena tidak tercatat di URL.

Masalah ketiga terjadi di sisi server: menaruh tugas non-kritis—seperti audit pencarian atau analitik—dengan `await` sebelum `return` memaksa pengguna menunggu penulisan log selesai hanya untuk melihat katalog. Hal itu langsung menaikkan [TTFB](../../../05-lampiran/glosarium.md#ttfb).

```mermaid
flowchart LR
    subgraph SPA["Alur SPA Lama (Network Waterfall)"]
        direction LR
        S1["Request /"] --> S2["HTML Kosong + JS Bundle"]
        S2 --> S3["Mount & useEffect()"]
        S3 --> S4["Fetch /api/products"]
        S4 --> S5["Render Katalog"]
    end

    subgraph NEXT["Alur Next.js 16 Server-First"]
        direction LR
        N1["Request /?category=kopi"] --> N2["page.tsx (await searchParams)"]
        N2 --> N3["Filter Katalog di Server"]
        N3 --> N4["HTML SSR Terisi Penuh"]
        N2 -.->|"after()"| N5["Log Audit Pasca-Response"]
    end
```

### Dua dunia lifecycle: Server render pass vs Client effect lifecycle

React 19 membagi eksekusi komponen menjadi dua dunia dengan kontrak lifecycle berbeda. [Server Component](../../../05-lampiran/glosarium.md#server-component) menjalankan fungsi `async` tepat satu kali per request (atau per siklus cache). Karena tidak ada re-render maupun commit DOM di server, hook `useState` dan `useEffect` tidak tersedia. Reaktivitas di server dipicu oleh **request baru**, perubahan `searchParams`, atau invalidasi cache yang mengalirkan payload [RSC](../../../05-lampiran/glosarium.md#rsc) terbaru.

Sebaliknya, [Client Component](../../../05-lampiran/glosarium.md#client-component) (`'use client'`) melewati SSR awal, tahap [hydration](../../../05-lampiran/glosarium.md#hydration), lalu mengikuti siklus React klasik di browser. Setelah commit DOM, [effect](../../../05-lampiran/glosarium.md#effect) (`useEffect`) dijalankan untuk menyinkronkan komponen dengan sistem eksternal seperti Web Storage, `IntersectionObserver`, atau listener global. Saat dependensi berubah atau komponen di-unmount, fungsi cleanup dijalankan untuk mencegah kebocoran memori dan [race condition](../../../05-lampiran/glosarium.md#race-condition).

| Dimensi | Server Component (RSC) | Client Component (`'use client'`) |
|---|---|---|
| Eksekusi | Hanya server | SSR awal + hydration & interaksi di browser |
| Siklus | Satu render pass per request | Render awal, re-render state/props, unmount |
| Lifecycle hooks | Tidak tersedia (`useEffect` / `useState`) | Tersedia penuh di browser |
| Pemicu pembaruan | URL baru, `searchParams`, `revalidateTag` | Event pengguna, state lokal, subscription |
| Beban JS bundle | Nol byte untuk kode komponennya | Masuk bundle client dan di-hydrate |
| Peran di NusaMarket | Katalog, filter `searchParams`, SEO | Tombol filter, quick view, validasi interaktif |

Dengan batas yang jelas ini, kode data tidak lagi membutuhkan trio `data`/`isLoading`/`error` maupun `AbortController` manual di dalam `useEffect`. Namun ada satu konsekuensi penting dari pemisahan dua dunia ini: setiap prop yang mengalir dari Server Component menuju Client Component melintasi **batas serialisasi jaringan**. Karena payload RSC di-serialize menjadi format teks terstruktur untuk dikirim ke browser, Anda hanya dapat mengirim nilai yang serializable (string, number, boolean, plain object, array, atau `Promise` yang dibuka dengan [`use()` API](../../../05-lampiran/glosarium.md#use-api)). Anda tidak bisa mengirim instance class database, `Map`/`Set` kustom tanpa konversi, atau event handler biasa dari Server Component ke daun `'use client'`.

Kabar baiknya, arsitektur ini secara alami mengarahkan Anda menulis kontrak DTO publik yang tipis. Alih-alih menurunkan seluruh objek produk beserta metadata internal supplier ke browser, Anda memetakannya di server menjadi objek ramping seperti `{ id, name, category, priceIdr }`. Browser cukup menerima data yang benar-benar dibutuhkan oleh interaksi visual di daun client, sehingga ukuran HTML awal dan payload hydration tetap ringkas.

### Membaca `searchParams` asinkron di Next.js 16 sebagai sumber kebenaran

Pada Next.js 16.5, prop `searchParams` di `page.tsx` berbentuk `Promise`. Perubahan ini memungkinkan [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr) dan [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr): Next.js dapat langsung mengirim shell statis halaman sambil menunda bagian dinamis yang menunggu `await searchParams` di dalam `<Suspense>`. Selain itu, `searchParams` hanya diberikan ke `page.tsx`—bukan `layout.tsx`—agar navigasi antar-filter seperti `?category=kopi` ke `?category=kriya` tidak memaksa header dan footer ikut di-render ulang.

Karena pengguna bisa mengirim parameter duplikat (`?category=kopi&category=kriya`), biasakan menormalisasi input dengan allowlist dan batas panjang string:

```ts
// Contoh normalisasi searchParams yang aman terhadap parameter ganda
type RawSearchParams = {
  category?: string | string[];
  q?: string | string[];
};

const ALLOWED_CATEGORIES = new Set(['semua', 'kopi', 'kriya']);

export function normalizeCatalogQuery(raw: RawSearchParams): {
  category: string;
  keyword: string;
} {
  const rawCategory = Array.isArray(raw.category) ? raw.category[0] : raw.category;
  const rawKeyword = Array.isArray(raw.q) ? raw.q[0] : raw.q;

  const candidateCategory = (rawCategory ?? 'semua').trim().toLowerCase();
  const category = ALLOWED_CATEGORIES.has(candidateCategory)
    ? candidateCategory
    : 'semua';
  const keyword = (rawKeyword ?? '').trim().slice(0, 80);

  return { category, keyword };
}
```

Validasi ini menjaga URL kanonis tetap rapi sesuai aturan bisnis `BR-05` NusaMarket dan mencegah hasil query tak terduga.

Saat pengguna berinteraksi dengan filter di browser—entah melalui `<Link href="/?category=kopi">` maupun `router.replace('/?category=kopi')`—Next.js menjalankan **soft navigation**. Browser tidak melakukan reload dokumen penuh; alih-alih, router meminta payload RSC segar untuk segmen `page.tsx` dengan `searchParams` baru, sementara `layout.tsx`, scroll container tertentu, dan state lokal komponen di luar segmen yang berubah tetap utuh. Inilah sebabnya membaca `searchParams` di `page.tsx` memberi Anda keseimbangan terbaik antara pengalaman navigasi sehalus SPA dan keunggulan HTML terisi penuh serta SEO milik SSR.

Perhatikan pula konsekuensi caching: memanggil `await searchParams` menandai bagian pohon komponen tersebut sebagai **request-time dynamic** karena nilainya bergantung pada query string pengunjung. Untuk menjaga halaman tetap cepat saat trafik tinggi, bungkus daftar produk yang bergantung pada `searchParams` di dalam batas `<Suspense fallback={...}>` bila pemrosesan query-nya cukup berat, agar judul halaman, header kategori, dan navigasi utama tetap dapat langsung dikirim sebagai shell awal yang responsif.

### URL state vs local state: peta keputusan di NusaMarket

Tentukan rumah setiap state sejak perancangan fitur. Letakkan state di **URL `searchParams`** jika perlu di-bookmark atau dibagikan, harus mengikuti tombol Back/Forward, atau dibutuhkan server untuk query dan SEO (kategori, kata kunci, rentang harga, urutan, paginasi). Letakkan di **local state daun `'use client'`** jika sifatnya sementara dan spesifik satu elemen UI (buka/tutup panel quick view, tooltip, atau teks sementara sebelum [debounce](../../../05-lampiran/glosarium.md#debounce) selesai).

| Jenis state | Contoh di NusaMarket | Lokasi yang tepat | Alasan utama |
|---|---|---|---|
| Filter & pencarian | `?category=kopi&q=gayo` | URL `searchParams` (Server) | Shareable, bookmarkable, SEO |
| Buka/tutup quick view | Panel rincian singkat | `useState` di daun `'use client'` | Ephemeral, instan tanpa round-trip |
| Hasil hitung & filter | `filteredProducts`, `totalIdr` | [Derived state](../../../05-lampiran/glosarium.md#derived-state) saat render | Selalu konsisten, tanpa sinkronisasi |
| Data sensitif / PII | NIK, alamat, token sesi | Cookie `HttpOnly` + DAL | Dilarang di URL sesuai [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) |
| Audit pasca-search | Log jumlah hasil | `after()` di server | Non-kritis, menjaga TTFB rendah |

Jangan pernah menaruh data pribadi sensitif di URL karena query string tersimpan di riwayat browser, log reverse proxy, dan header `Referer`.

### Reaktivitas tanpa efek samping: derived state dan batas `useEffect`

Pada komponen `'use client'`, ikuti [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react): hindari `useEffect` untuk menghitung derived state atau merespons event pengguna. Menyalin hasil filter dari props ke `useState` melalui `useEffect` memicu render ekstra (render pertama memakai nilai lama, render kedua baru benar). Hitung langsung saat render, dan biarkan [React Compiler](../../../05-lampiran/glosarium.md#react-compiler) menangani memoization bila diperlukan. Untuk aksi klik pengguna seperti mengganti kategori, jalankan logikanya langsung di event handler (`handleSelect`).

Gunakan `useEffect` hanya sebagai escape hatch untuk sistem di luar React:

- Listener Web API browser (`window.addEventListener`, `IntersectionObserver`, `ResizeObserver`).
- Koneksi real-time (`WebSocket` atau `EventSource` SSE status pembayaran QRIS sandbox) yang harus ditutup saat unmount.
- Library imperatif pihak ketiga yang memegang node DOM lewat `ref`.
- Pembacaan API browser seperti `localStorage` tanpa memicu [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).

Selalu sertakan fungsi cleanup. Dengan `reactStrictMode: true` di `next.config.ts`, React 19 menjalankan mount → cleanup → mount ulang di mode development untuk memastikan effect Anda idempotent.

### Lifecycle pasca-response dengan `after()` dan decoupling side effect

Request Next.js melewati empat fase: resolusi konteks, pengambilan data, streaming HTML/RSC, dan penyelesaian lifecycle. Tugas seperti mencatat pencarian nol hasil atau mengirim audit akses tidak mengubah piksel HTML yang diterima pengunjung. Jika dipanggil dengan `await` sebelum `return`, layanan analitik yang lambat akan memperlambat seluruh halaman.

```mermaid
sequenceDiagram
    participant B as "Browser (Pengunjung)"
    participant N as "Next.js 16 Server (page.tsx)"
    participant D as "Data Catalog"
    participant A as "Audit Sink (after())"

    B->>N: GET /?category=kopi
    N->>N: await searchParams
    N->>D: Query produk kategori kopi
    D-->>N: Daftar produk (DTO publik)
    N->>A: Daftarkan callback via after()
    N-->>B: 200 OK (HTML SSR terisi penuh)
    Note over B,N: Response selesai diterima browser (TTFB rendah)
    N->>A: Eksekusi callback audit pasca-response
    A-->>N: Selesai di latar belakang
```

API `after()` dari `next/server` meminta runtime menjaga eksekusi hingga callback selesai **setelah** response dikirim—lebih aman dibanding Promise fire-and-forget telanjang yang berisiko terhenti di lingkungan serverless. Perhatikan empat batasannya: callback `after()` tidak dapat mengubah header atau cookie respons; tugasnya harus singkat (bukan pengganti message queue berat); di Server Component jangan memanggil `cookies()`/`headers()` di dalam callback—ekstrak snapshot data biasa terlebih dahulu seperti `SearchAuditEvent`; dan bungkus isinya dengan `try/catch` agar error tercatat rapi.

Pada `kode/src/server/post-response.ts`, fungsi `schedulePostResponseAudit` menerima parameter `schedule` agar di production dapat diisi `after` dari `'next/server'`, sementara di Vitest diisi antrean array in-memory untuk pengujian deterministik.

Untuk memperjelas kapan `after()` merupakan pilihan tepat dibanding mekanisme eksekusi latar belakang lain, perhatikan perbandingan trade-off berikut:

| Pendekatan | Dampak ke TTFB | Keamanan di serverless | Cocok untuk |
|---|---|---|---|
| `await logEvent()` sebelum `return` | Menambah latensi TTFB penuh | Aman, namun memblokir UI | Operasi kritis penentu respons (validasi auth, harga) |
| Floating Promise tanpa `await`/`after()` | Tidak memblokir TTFB | Berisiko terbunuh sebelum selesai | Tidak direkomendasikan di production |
| `after(() => logEvent())` | Tidak memblokir TTFB | Terkelola runtime hingga timeout | Analitik pencarian, audit ringan, telemetry pasca-render |
| Message queue / worker terpisah | Tidak memblokir TTFB | Sangat tahan lama dengan retry | Email massal, cetak faktur PDF, sinkronisasi webhook kritis |

Dengan memetakan kebutuhan ke tabel tersebut, Anda tidak akan tergoda memasukkan proses berat ke dalam `after()` dan juga tidak akan lagi memperlambat halaman katalog hanya demi menulis satu baris log analitik.

### Legacy Bridge Note: Dari Pages Router dan SPA `useEffect` ke App Router

Saat memelihara atau memigrasikan proyek **Pages Router (`pages/`)** dan SPA lama, gunakan peta padanan berikut:

| Pola Legacy (Pages Router / SPA) | Padanan Next.js 16 App Router | Catatan Migrasi |
|---|---|---|
| `useEffect(() => fetch(...), [])` | `async function Page()` Server Component | Hapus loading awal; data di-render di server |
| `getServerSideProps({ query })` | `await searchParams` di `app/**/page.tsx` | Validasi ulang parameter string/array |
| `getStaticProps` + `revalidate` | Cache Components (`'use cache'`, `cacheTag`) | Caching per komponen atau fungsi |
| `getInitialProps` | Server Component + `<Suspense>` streaming | Hilangkan eksekusi ganda server/client |
| `middleware.ts` | [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) (Next.js 16) | Jangan taruh query berat atau logika cache |
| `pages/api/audit.ts` fire-and-forget | `after()` atau [Route Handler](../../../05-lampiran/glosarium.md#route-handler) `route.ts` | Hindari hop HTTP internal yang tak perlu |

Migrasikan bertahap dengan urutan risiko terendah: pindahkan fetch awal ke Server Component (Latihan 4), arahkan filter ke `searchParams`, isolasi tombol interaktif ke daun `'use client'`, lalu pindahkan logging pasca-render ke `after()`.

Kesalahan paling umum saat proses migrasi berlangsung adalah menempelkan `'use client'` di baris paling atas `page.tsx` agar komponen lama bisa langsung di-compile tanpa error. Jalan pintas itu memang membuat build cepat hijau, tetapi menghancurkan manfaat utama App Router karena seluruh pohon halaman kembali dikirim ke JS bundle browser dan `useEffect` fetch waterfall tetap bertahan. Jauh lebih baik mempertahankan `page.tsx` sebagai Server Component sejak hari pertama, lalu membungkus hanya sub-widget interaktif legacy (seperti filter interaktif atau modal pratinjau) di dalam daun `'use client'` terpisah sambil memindahkan loader datanya secara berurutan per pull request kecil yang mudah di-review dan diuji.

## Praktik

Pada bagian praktik ini, kita menelusuri seluruh berkas proyek referensi di subfolder `./kode/` yang membangun katalog NusaMarket sederhana dengan filter kategori berbasis `searchParams`, daun interaktif `'use client'`, serta helper penjadwalan audit pasca-response.

Struktur utama proyek `./kode/` terdiri atas:

- `src/app/layout.tsx` — Root layout HTML berbahasa Indonesia beserta metadata SEO dasar.
- `src/app/page.tsx` — Server Component utama yang membaca `searchParams` secara asinkron dan menyaring daftar katalog.
- `src/components/url-category-filter.tsx` — Komponen daun `'use client'` berisi kelompok tombol filter kategori dengan atribut aksesibilitas `aria-pressed`.
- `src/server/post-response.ts` — Kontrak tipe `SearchAuditEvent` dan fungsi penjadwalan audit pasca-response yang decoupled dari runtime HTTP.
- `test/reactivity-lifecycle.test.tsx` — Pengujian integrasi komponen Server, Client, dan penjadwalan pasca-response menggunakan Vitest 5 dan Testing Library.

### Langkah 1 · Menyiapkan root layout dan metadata di `src/app/layout.tsx`

Root layout selalu menjadi Server Component dan membungkus seluruh segmen rute. Perhatikan atribut `lang="id"` agar pembaca layar (screen reader) dan mesin pencari mengenali bahasa konten NusaMarket dengan akurat, serta ekspor objek `metadata` yang di-render langsung ke tag `<head>` tanpa JavaScript client.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'NusaMarket — Reactivity, Lifecycle & Side Effect Server-First',
  description: 'searchParams Server Component dan after() post-response',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

### Langkah 2 · Membaca `searchParams` asinkron di `src/app/page.tsx`

Komponen `HomePage` merupakan fungsi `async` karena ia menerima prop `searchParams` yang bertipe `Promise<{ category?: string }>`. Saat permintaan masuk ke `/?category=kopi`, baris `const resolved = await searchParams;` mengekstrak kategori aktif langsung di server, lalu `CATALOG.filter(...)` menghitung daftar produk yang ditampilkan sebagai **derived state** di server tanpa satu pun baris `useEffect`, `useState`, atau panggilan API ulang dari browser.

```tsx
// File: src/app/page.tsx
import { UrlCategoryFilter } from '../components/url-category-filter';

const CATALOG = [
  { id: 'P-1', name: 'Kopi Gayo', category: 'kopi' },
  { id: 'P-2', name: 'Tenun Sikka', category: 'kriya' },
] as const;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const resolved = await searchParams;
  const activeCategory = resolved.category ?? 'semua';
  const filtered =
    activeCategory === 'semua'
      ? CATALOG
      : CATALOG.filter((item) => item.category === activeCategory);

  return (
    <main>
      <h1>NusaMarket · Filter URL Server-First</h1>
      <UrlCategoryFilter initialCategory={activeCategory} />
      <ul data-testid="filtered-catalog">
        {filtered.map((item) => (
          <li key={item.id}>{item.name}</li>
        ))}
      </ul>
    </main>
  );
}
```

Perhatikan bahwa `UrlCategoryFilter` di-render di dalam `HomePage` dan hanya menerima prop primitif `initialCategory={activeCategory}`. Data katalog `CATALOG` beserta logika penyaringan tetap terisolasi di server, sehingga HTML yang sampai ke browser sudah berisi elemen `<li>Kopi Gayo</li>` secara penuh sejak byte pertama.

### Langkah 3 · Mengisolasi interaksi filter di daun Client `src/components/url-category-filter.tsx`

Hanya bagian kontrol tombol yang membutuhkan event handler klik dan state interaksi yang ditandai dengan `'use client'`. Komponen ini memakai semantic HTML (`role="group"` dengan `aria-label` dan `aria-pressed` pada tiap tombol) agar memenuhi standar aksesibilitas [ARIA](../../../05-lampiran/glosarium.md#aria) dan mudah diuji dengan Testing Library melalui query berbasis peran (`getByRole`).

```tsx
// File: src/components/url-category-filter.tsx
'use client';

import { useState } from 'react';

export function UrlCategoryFilter({
  initialCategory,
  onApplyCategory,
}: {
  initialCategory: string;
  onApplyCategory?: (cat: string) => void;
}) {
  const [selected, setSelected] = useState<string>(initialCategory);

  function handleSelect(cat: string) {
    setSelected(cat);
    onApplyCategory?.(cat);
  }

  return (
    <div role="group" aria-label="Filter kategori katalog">
      {(['semua', 'kopi', 'kriya'] as const).map((cat) => (
        <button
          key={cat}
          type="button"
          aria-pressed={selected === cat}
          onClick={() => handleSelect(cat)}
        >
          {cat}
        </button>
      ))}
    </div>
  );
}
```

Pada contoh proyek referensi yang sengaja ringkas ini, `handleSelect` memanggil callback opsional `onApplyCategory` agar komponen dapat diuji secara terisolasi di Vitest tanpa harus me-mock router Next.js penuh. Di aplikasi NusaMarket production, Anda dapat menggabungkan tombol ini dengan `useRouter().replace(...)` atau bahkan memakai elemen `<Link href="/?category=kopi">` langsung bila tidak membutuhkan animasi atau state transisi lokal, sehingga kontrol navigasi tersebut bahkan bekerja mulus sebelum JavaScript selesai di-hydrate (progressive enhancement).

### Langkah 4 · Menjadwalkan audit pasca-response di `src/server/post-response.ts`

Modul `src/server/post-response.ts` menunjukkan pola *inversion of control* sederhana untuk side effect pasca-response. Alih-alih mengimpor langsung efek samping HTTP atau menulis langsung ke console di dalam fungsi halaman, ia menerima fungsi penjadwal `schedule` serta fungsi tujuan `sink` bersama snapshot `SearchAuditEvent` bertipe `readonly`.

```ts
// File: src/server/post-response.ts
export interface SearchAuditEvent {
  readonly category: string;
  readonly resultCount: number;
}

export function schedulePostResponseAudit(
  schedule: (fn: () => Promise<void> | void) => void,
  event: SearchAuditEvent,
  sink: (evt: SearchAuditEvent) => void,
): void {
  schedule(() => {
    sink(event);
  });
}
```

Pada rute production di Next.js 16, Anda cukup meneruskan fungsi resmi `after` dari modul `'next/server'` sebagai argumen pertama `schedule`, misalnya `schedulePostResponseAudit(after, { category: activeCategory, resultCount: filtered.length }, sendAuditToCollector)`. Karena `event` sudah menjadi objek snapshot biasa sebelum callback dijalankan, tidak ada ketergantungan pada konteks request dinamis saat fase pasca-response berlangsung.

### Langkah 5 · Memverifikasi alur dengan Vitest dan Testing Library di `test/reactivity-lifecycle.test.tsx`

Keuntungan langsung dari desain Server-First dan pemisahan dependensi adalah test suite yang sangat cepat dan deterministik. Kita dapat memanggil `HomePage` secara langsung sebagai fungsi asinkron dengan `Promise.resolve({ category: 'kopi' })`, menguji bahwa `sink` pada `schedulePostResponseAudit` tidak dipanggil sebelum antrean pasca-response dijalankan, serta memverifikasi interaksi klik di `UrlCategoryFilter`.

```tsx
// File: test/reactivity-lifecycle.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomePage from '../src/app/page';
import { UrlCategoryFilter } from '../src/components/url-category-filter';
import { schedulePostResponseAudit } from '../src/server/post-response';

afterEach(() => {
  cleanup();
});

describe('Modul 03 Next.js — Reactivity, Lifecycle & Side Effect', () => {
  it('membaca searchParams secara langsung di Server Component tanpa useEffect fetch', async () => {
    const jsx = await HomePage({ searchParams: Promise.resolve({ category: 'kopi' }) });
    render(jsx);

    const listText = screen.getByTestId('filtered-catalog').textContent ?? '';
    expect(listText).toContain('Kopi Gayo');
    expect(listText).not.toContain('Tenun Sikka');
  });

  it('menjadwalkan audit pasca-response ala after() tanpa memblokir TTFB', () => {
    const sink = vi.fn();
    const deferred: Array<() => void> = [];
    schedulePostResponseAudit((fn) => deferred.push(() => void fn()), { category: 'kopi', resultCount: 1 }, sink);

    expect(sink).not.toHaveBeenCalled();
    deferred.forEach((fn) => fn());
    expect(sink).toHaveBeenCalledWith({ category: 'kopi', resultCount: 1 });
  });

  it('memperbarui pilihan kategori di daun Client Component', async () => {
    const onApply = vi.fn();
    const user = userEvent.setup();
    render(<UrlCategoryFilter initialCategory="semua" onApplyCategory={onApply} />);

    await user.click(screen.getByRole('button', { name: 'kriya' }));
    expect(onApply).toHaveBeenCalledWith('kriya');
  });
});
```

### Menjalankan dan menguji

Buka terminal PowerShell di direktori `kode/` modul ini, lalu jalankan perintah instalasi, pemeriksaan tipe TypeScript 7, pengujian Vitest 5, dan skrip verifikasi menyeluruh `uji.ps1` (yang juga memeriksa `next build`, keempat folder `solusi/latihan-1..4`, konsistensi header `File:`, serta kebersihan encoding UTF-8 tanpa BOM):

```powershell
cd C:\Users\mumar\projects\frontend-engineering-handbook\02-nextjs\bagian-1-fondasi-framework\03-reactivity-lifecycle-dan-side-effect\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pwsh -NoProfile -File .\uji.ps1` yang berhasil akan menampilkan rangkaian tujuh pemeriksaan lulus seperti berikut:

```text
=== Menguji Modul 03 Next.js · Reactivity, Lifecycle & Side Effect ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] searchParams Server-First, URL filter & after() terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 03 Next.js).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Gunakan `after()` dari `next/server` untuk analitik atau audit logging pasca-render alih-alih melakukan `await logSearch()` sebelum `return <main>...</main>`, agar TTFB pengguna tidak ikut melambat. Tangkap error di dalam callback `after()` dengan `try/catch` supaya kegagalan layanan log tidak menjadi unhandled rejection.

1. **Sanitasi `searchParams` di batas server.** Perlakukan seluruh nilai query string sebagai input eksternal tak terpercaya: pakai allowlist kategori, tangani parameter array (`string[]`), batasi panjang string kata kunci, dan tetapkan `<link rel="canonical">` yang mengabaikan parameter pelacakan (`utm_*`).
2. **Satu sumber kebenaran untuk filter URL.** Saat memakai `router.replace`, baca nilai aktif langsung dari URL atau kombinasikan dengan `useTransition` / `useOptimistic`. Ingat `useState(initialCategory)` hanya membaca nilai awal saat mount dan tidak otomatis reset ketika tombol Back ditekan pada posisi pohon React yang sama.
3. **Pakai `<Link>` untuk filter navigasi murni.** Jika tombol filter hanya mengubah URL tanpa validasi kompleks di client, `<Link href="/?category=kopi">` memberi prefetching, klik tengah, dan progressive enhancement tanpa `'use client'`.
4. **Disiplin cleanup di Client Component.** Untuk subscription real-time (misalnya SSE status pembayaran QRIS) atau request ketikan pengguna, hubungkan `AbortController` ke `fetch` dan batalkan di cleanup `useEffect` untuk mencegah respons usang menimpa hasil terbaru.
5. **Lindungi data lewat [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer).** Bungkus pengambilan data sensitif dalam modul berlabel `import 'server-only'` yang hanya mengembalikan DTO publik aman agar harga modal atau PII tidak ikut di-serialize ke payload RSC.
6. **Konsisten dalam format Rupiah dan zona waktu.** Simpan harga sebagai integer Rupiah lalu format via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Untuk tanggal di komponen `'use client'`, cantumkan opsi `timeZone` eksplisit (mis. `'Asia/Jakarta'`) guna mencegah [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memanggil `useEffect(() => { fetch('/api/products') }, [])` di halaman utama Next.js memaksa browser mengunduh JS dulu baru mengambil data, sehingga merusak SEO dan memperburuk LCP.

Berikut empat anti-pattern yang paling sering muncul ketika developer memindahkan kebiasaan SPA ke Next.js 16 App Router, lengkap dengan dampaknya dan perbaikan yang direkomendasikan.

### 1. Mengambil data katalog awal lewat `useEffect` di halaman utama

**Kode salah:**

```tsx
// Anti-pattern: memicu network waterfall dan HTML awal kosong
'use client';

import { useEffect, useState } from 'react';

export default function CatalogPage() {
  const [products, setProducts] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    fetch('/api/products')
      .then((res) => res.json())
      .then(setProducts);
  }, []);

  if (products.length === 0) return <p>Memuat katalog...</p>;
  return (
    <ul>
      {products.map((p) => (
        <li key={p.id}>{p.name}</li>
      ))}
    </ul>
  );
}
```

**Akibatnya:** Server hanya mengirim paragraf `"Memuat katalog..."`, seluruh kode halaman masuk ke JS bundle browser, pengguna mengalami loading flicker ganda, crawler mesin pencari yang tidak menunggu request async melihat halaman kosong, dan potensi [race condition](../../../05-lampiran/glosarium.md#race-condition) terbuka jika `fetch` tidak dibatalkan saat unmount.

**Kode benar:**

```tsx
// Server-First: data tersedia sejak byte HTML pertama tanpa useEffect
import { listPublicProducts } from '../server/catalog-dal';

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category = 'semua' } = await searchParams;
  const products = await listPublicProducts(category);

  return (
    <ul>
      {products.map((p) => (
        <li key={p.id}>{p.name}</li>
      ))}
    </ul>
  );
}
```

### 2. Memblokir respons halaman dengan `await` logging non-kritis

**Kode salah:**

```tsx
// Anti-pattern: pengguna menunggu layanan analitik selesai merespons
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category = 'semua' } = await searchParams;
  const items = await fetchProducts(category);
  await sendAnalyticsEvent({ category, count: items.length }); // Menambah TTFB 200-800 ms!

  return <ProductList items={items} />;
}
```

**Akibatnya:** Jika layanan analitik atau pencatatan audit mengalami lonjakan latensi 500 ms atau gangguan jaringan, TTFB seluruh halaman katalog ikut melonjak 500 ms atau bahkan melempar halaman error `500` kepada calon pembeli meskipun data produk sebenarnya sudah siap ditampilkan.

**Kode benar:**

```tsx
// Menggunakan after() dari next/server agar analitik berjalan pasca-response
import { after } from 'next/server';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category = 'semua' } = await searchParams;
  const items = await fetchProducts(category);
  const resultCount = items.length;

  after(async () => {
    try {
      await sendAnalyticsEvent({ category, count: resultCount });
    } catch (error) {
      console.error('Gagal mencatat analitik katalog:', error);
    }
  });

  return <ProductList items={items} />;
}
```

### 3. Menyalin props atau hasil filter ke `useState` lewat `useEffect`

**Kode salah:**

```tsx
// Anti-pattern: derived state disimpan ulang lewat useEffect
'use client';

import { useEffect, useState } from 'react';

export function PriceSummary({
  pricesIdr,
}: {
  pricesIdr: readonly number[];
}) {
  const [totalIdr, setTotalIdr] = useState(0);

  useEffect(() => {
    setTotalIdr(pricesIdr.reduce((acc, price) => acc + price, 0));
  }, [pricesIdr]);

  return (
    <span>
      {new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(totalIdr)}
    </span>
  );
}
```

**Akibatnya:** Komponen selalu me-render `Rp 0` sesaat pada render pertama sebelum melompat ke nilai total yang benar di render kedua. Ini membuang siklus CPU, berisiko menimbulkan pergeseran layout ([CLS](../../../05-lampiran/glosarium.md#cls)), dan menambah kode sinkronisasi yang rawan bug.

**Kode benar:**

```tsx
// Hitung derived state langsung saat render (bahkan tidak perlu 'use client')
const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function PriceSummary({
  pricesIdr,
}: {
  pricesIdr: readonly number[];
}) {
  const totalIdr = pricesIdr.reduce((acc, price) => acc + price, 0);
  return <span>{idrFormatter.format(totalIdr)}</span>;
}
```

### 4. Membaca `searchParams` secara sinkron seperti versi Next.js lama

**Kode salah:**

```tsx
// Anti-pattern: menganggap searchParams adalah objek biasa, bukan Promise
export default function HomePage({
  searchParams,
}: {
  searchParams: { category?: string };
}) {
  const activeCategory = searchParams.category ?? 'semua'; // Akan selalu 'semua' atau error!
  return <p>Kategori: {activeCategory}</p>;
}
```

**Akibatnya:** Pada Next.js 16, `searchParams` selalu berupa `Promise`. Mengakses `.category` tanpa `await` membuat nilai tersebut `undefined`, sehingga fallback `'semua'` selalu terpilih dan halaman tidak pernah merespons filter URL. TypeScript 7.0 strict akan menangkap kesalahan tipe ini bila anotasi prop sudah mengikuti kontrak Next.js 16 (`Promise<...>`).

**Kode benar:**

```tsx
// Wajib async dan await searchParams di Next.js 16
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const resolved = await searchParams;
  const activeCategory = resolved.category ?? 'semua';
  return <p>Kategori: {activeCategory}</p>;
}
```

## Di dunia nyata

Di tim produk e-commerce dan platform editorial consumer seperti NusaMarket (`nusamarket.test`), arsitektur reactivity dan lifecycle pada modul ini langsung terlihat dampaknya pada dua alur bisnis utama: **halaman kurasi kategori SEO-critical** dan **artikel ulasan interaktif**.

Bayangkan kampanye bulanan "Panen Nusantara" di `nusamarket.test` yang membagikan tautan katalog terfilter seperti `https://nusamarket.test/products?category=kopi&q=gayo` melalui kanal media sosial dan newsletter email. Ratusan pengunjung membuka tautan tersebut nyaris serentak dari browser bawaan aplikasi ponsel di jaringan 4G yang beragam. Dengan membaca `searchParams` langsung di Server Component, setiap pengunjung menerima HTML lengkap berisi daftar kopi Gayo beserta harga terformat (`Rp 95.000`, disimpan sebagai integer `95000` di backend) tanpa harus menunggu bundle JavaScript besar menyelesaikan putaran `useEffect` fetch kedua. Di saat yang sama, saat pengguna mengganti kata kunci atau mengetuk tautan kategori lain, browser tetap menyimpan riwayat yang valid sehingga tombol Back kembali ke hasil sebelumnya secara natural.

Di balik layar, tim merchandiser NusaMarket membutuhkan laporan harian tentang pencarian yang paling sering muncul dan pencarian yang belum memiliki stok produk (`resultCount === 0`) untuk menentukan prioritas kurasi barang pengrajin baru. Jika pencatatan audit tersebut dijalankan secara sinkron di jalur utama `page.tsx`, lonjakan trafik kampanye dapat membuat database logging menjadi bottleneck yang menjatuhkan TTFB halaman belanja. Dengan memisahkan event tersebut ke dalam callback `after()` memakai struktur snapshot ringkas `{ category, resultCount }`, halaman katalog tetap merespons secepat ketersediaan cache dan query produk inti, sementara telemetry tetap terkumpul tanpa menghalangi transaksi pembeli.

Di sisi lain, halaman detail produk dan artikel ulasan NusaMarket memiliki elemen interaksi ringan seperti panel *quick view* spesifikasi sangrai kopi, tombol *simpan ke daftar baca*, serta pratinjau ongkos kirim. Elemen-elemen tersebut diisolasi sebagai pulau `'use client'` kecil sehingga 80% konten editorial dan struktur katalog tetap berada di server tanpa menambah beban eksekusi JavaScript di ponsel berspesifikasi menengah. Perpaduan batas Server-First yang tegas, URL sebagai sumber kebenaran filter, serta side effect pasca-response menjadikan aplikasi tetap ramah SEO, mudah di-debug, dan tangguh menghadapi lonjakan trafik nyata.

## Latihan

Seluruh latihan berikut memiliki referensi solusi lengkap beserta unit test Vitest di dalam folder `./solusi/`. Kerjakan terlebih dahulu tanpa membuka folder solusi, lalu bandingkan pendekatan Anda dan pastikan test lulus.

1. **`[Dasar]` Menyimpan State Filter di URL `searchParams`**  
   Implementasikan fungsi `buildCategoryQuery(category: string, search?: string): string` di `src/url-filter.ts` yang membentuk query string URL bersih memakai `URLSearchParams`. Abaikan kategori default `'semua'` serta pangkas spasi berlebih pada parameter pencarian `q`. Solusi referensi: [solusi/latihan-1/](solusi/latihan-1/README.md).
   - *Kriteria selesai:* `buildCategoryQuery('semua')` mengembalikan string kosong `''`, dan `buildCategoryQuery('kopi', ' gayo ')` mengembalikan `'?category=kopi&q=gayo'`. Test di `solusi/latihan-1/` lulus tanpa error.

2. **`[Dasar]` Penjadwalan Tugas Pasca-Response (`after`)**  
   Tulis helper `runAfterResponse(tasks, task)` di `src/after-scheduler.ts` yang menunda eksekusi callback analitik atau log audit ke dalam antrean pasca-response sehingga tidak dieksekusi secara sinkron saat HTML dibentuk. Solusi referensi: [solusi/latihan-2/](solusi/latihan-2/README.md).
   - *Kriteria selesai:* Mock fungsi analitik (`sink`/`track`) tercatat terpanggil `0` kali sebelum antrean `tasks` dijalankan, dan terpanggil tepat `1` kali setelah seluruh callback di antrean dieksekusi. Test di `solusi/latihan-2/` lulus.

3. **`[Menengah]` Isolasi Interaktivitas Daun Client**  
   Bangun komponen Client `'use client'` bernama `QuickViewToggle` di `src/leaf-toggle.tsx` untuk mengelola state buka/tutup detail ringkas produk tanpa round-trip server maupun perubahan URL. Pastikan tombol menampilkan label `'Lihat Detail'` / `'Sembunyikan Detail'` serta menyertakan atribut aksesibilitas `aria-expanded`. Solusi referensi: [solusi/latihan-3/](solusi/latihan-3/README.md).
   - *Kriteria selesai:* Saat pertama di-render tombol memiliki `aria-expanded="false"`, dan setelah diklik melalui `userEvent.click` berubah menjadi `aria-expanded="true"` dengan teks berubah sesuai status. Test di `solusi/latihan-3/` lulus.

4. **`[Tantangan]` Migrasi `useEffect` + `fetch` SPA ke Server-First**  
   Bangun fungsi generik `loadInitialCatalogServerFirst<T>(serverLoader)` di `src/effect-fetch-bridge.ts` yang membungkus loader asinkron agar data awal diselesaikan langsung di jalur render server sebelum HTML dikirim ke browser. Solusi referensi: [solusi/latihan-4/](solusi/latihan-4/README.md).
   - *Kriteria selesai:* `await loadInitialCatalogServerFirst(async () => ['Kopi Gayo'])` mengembalikan array `['Kopi Gayo']` secara langsung tanpa memerlukan siklus mount client maupun hook `useEffect`, serta lolos `tsc --noEmit` dan `vitest run` di `solusi/latihan-4/`.

## Ringkasan

- Server Component di Next.js 16.5 berjalan satu kali per request/siklus cache tanpa `useState` maupun `useEffect`, sedangkan Client Component (`'use client'`) mempertahankan lifecycle React klasik di browser untuk interaksi lokal dan integrasi Web API eksternal.
- Prop `searchParams` pada `page.tsx` berbentuk `Promise` sehingga wajib dibaca dengan `await searchParams`; langkah ini memungkinkan streaming `<Suspense>` dan PPR bekerja optimal tanpa memaksa layout induk ikut me-render ulang.
- Simpan state yang perlu di-bookmark, dibagikan, atau memengaruhi SEO di URL `searchParams`, simpan state mikro sementara di `useState` pada daun `'use client'`, dan hitung nilai turunan langsung saat render sebagai derived state.
- Hindari menaruh `fetch` data awal di dalam `useEffect` pada halaman publik Next.js karena memicu network waterfall, memperburuk LCP, dan merugikan SEO.
- Gunakan `after()` dari `next/server` untuk side effect non-kritis pasca-response seperti analitik pencarian atau log audit agar tidak menambah TTFB halaman, dan ekstrak snapshot data biasa sebelum masuk ke closure callback.
- Selalu gunakan pola dependency injection ringan atau pemisahan batas modul (seperti `schedulePostResponseAudit`) agar logika lifecycle server tetap dapat diuji cepat dan deterministik di Vitest 5.
- Saat memigrasikan aplikasi lama dari Pages Router (`getServerSideProps`, `middleware.ts`, `pages/api/`) atau SPA, pindahkan fetch awal ke Server Component terlebih dahulu, lalu arahkan filter ke `searchParams`, isolasi daun `'use client'`, dan jadwalkan audit dengan `after()`.

## Referensi resmi

- [Next.js Docs — `after` function API reference](https://nextjs.org/docs/app/api-reference/functions/after)
- [Next.js Docs — `page.tsx` and `searchParams` file convention](https://nextjs.org/docs/app/api-reference/file-conventions/page)
- [Next.js Docs — Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [React Docs — You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- [React Docs — Lifecycle of Reactive Effects](https://react.dev/learn/lifecycle-of-reactive-effects)
- [MDN Web Docs — `URLSearchParams`](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)

## Checkpoint capstone

Progres integrasi modul ini terhadap [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md):

- [x] Filter kategori dan pencarian katalog memakai `searchParams` asinkron di Server Component tanpa `useEffect` fetch awal.
- [x] Kontrol interaktif terisolasi di daun `'use client'` dengan atribut aksesibilitas `aria-pressed` dan `aria-expanded` yang terverifikasi di Vitest.
- [ ] Sambungkan `schedulePostResponseAudit(after, ...)` dari `next/server` ke telemetry collector nyata saat masuk Milestone M3 observability.

---

← [Modul 02 · Komponen, Komposisi & Control Flow](../02-komponen-komposisi-dan-control-flow/README.md) · [Modul 04 · Dependency Sharing & Code Reuse](../04-dependency-sharing-dan-code-reuse/README.md) →
