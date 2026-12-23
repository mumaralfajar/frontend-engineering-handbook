# Modul 12 · Performa Rendering & Pengalaman Pengguna

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami `<Suspense>`, Cache Components (`"use cache"`), dan desain pulau Client pada Modul 07–11.

Modul ini membahas penggabungan Partial Prerendering (PPR), optimasi gambar Largest Contentful Paint (LCP), pengendalian batas `"use client"`, dan pemuatan script pihak ketiga agar halaman NusaMarket terasa instan sejak byte pertama. Seluruh konsep dikaitkan langsung dengan Core Web Vitals, kode nyata Next.js 16.5 di `kode/`, serta migrasi dari Pages Router lama.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan hubungan antara [Critical Rendering Path (CRP)](../../../05-lampiran/glosarium.md#crp), [TTFB](../../../05-lampiran/glosarium.md#ttfb), dan tiga metrik [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) ([LCP](../../../05-lampiran/glosarium.md#lcp), [INP](../../../05-lampiran/glosarium.md#inp), [CLS](../../../05-lampiran/glosarium.md#cls)) pada halaman SEO-critical.
2. Mengonfigurasi [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr) berbasis [Cache Components](../../../05-lampiran/glosarium.md#cache-components) (`cacheComponents: true` dan `"use cache"`) bersama [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr) melalui `<Suspense>` dan `connection()`.
3. Mengoptimalkan gambar hero LCP memakai `next/image` dengan dimensi eksplisit, `priority`, dan `sizes` responsif untuk nol [CLS](../../../05-lampiran/glosarium.md#cls).
4. Mencegah kebocoran `"use client"` ke `RootLayout` dan memisahkan script pihak ketiga dengan `next/script` (`strategy="afterInteractive"` atau `lazyOnload`).
5. Membuat pengujian Vitest 5 untuk memvalidasi budget Core Web Vitals, properti gambar LCP, klasifikasi zona PPR, serta audit pola legacy.
6. Membedakan render sinkron Pages Router lama dengan alur streaming App Router modern.

## Konsep

### Masalah yang diselesaikan

Aplikasi e-commerce dan editorial seperti NusaMarket (`www.nusamarket.test`) selalu menghadapi dua tuntutan yang berseberangan. Halaman katalog dan artikel review wajib terbuka cepat dari edge CDN bagi pengunjung pencarian organik di jaringan 4G yang tidak stabil, tetapi halaman yang sama juga menampilkan harga flash sale, stok gudang, atau jumlah keranjang yang berubah setiap detik.

Jika seluruh halaman dibuat statis penuh, harga dan stok menjadi basi sehingga berisiko memicu pembatalan pesanan saat checkout QRIS sandbox. Sebaliknya, jika seluruh halaman di-render dinamis pada setiap request, TTFB melonjak dan pengguna menatap layar putih terlalu lama. Bahkan sesudah HTML tiba, gambar tanpa reservasi ruang menggeser tombol beli ke bawah, sementara hydration dan script analitik berat membekukan main thread sehingga klik terasa tersendat.

Next.js 16.5 dan React 19.3 menyelesaikan konflik ini lewat pemisahan tanggung jawab: server mengirim rangka statis secepat mungkin via Partial Prerendering, mengalirkan bagian dinamis lewat Streaming SSR dalam koneksi HTTP yang sama, mencadangkan ruang gambar lewat `next/image`, hanya me-hydrate pulau interaktif yang dibutuhkan, dan menunda script pihak ketiga dengan `next/script`.

### Model Core Web Vitals (LCP, INP, CLS) dan Critical Rendering Path

Untuk mengoptimalkan dengan tepat, kita perlu memahami [Critical Rendering Path (CRP)](../../../05-lampiran/glosarium.md#crp): browser mem-parse HTML menjadi DOM, CSS menjadi CSSOM, menggabungkannya ke [Render Tree](../../../05-lampiran/glosarium.md#render-tree), menghitung posisi elemen di tahap [Layout / Reflow](../../../05-lampiran/glosarium.md#layout-reflow), melukis piksel pada Paint, lalu menyusun layer di GPU pada tahap [Composite](../../../05-lampiran/glosarium.md#composite). Setiap aset pemblokir di awal jalur ini memperpanjang waktu tampil perdana.

Google Web Vitals merangkum pengalaman nyata pada persentil ke-75 ([RUM](../../../05-lampiran/glosarium.md#rum)):

- **LCP (Largest Contentful Paint)** mengukur waktu render elemen visual terbesar di viewport awal (misalnya gambar hero Kopi Gayo). Target `good` adalah `<= 2500` ms, `needs-improvement` `2501`–`4000` ms, dan `poor` di atas `4000` ms. Faktor utamanya meliputi [TTFB](../../../05-lampiran/glosarium.md#ttfb), penemuan URL gambar, unduhan aset, dan stylesheet atau script pemblokir.
- **INP (Interaction to Next Paint)** mengukur responsivitas klik, ketukan, atau ketikan pengguna. Target `good` adalah `<= 200` ms, `needs-improvement` `201`–`500` ms, dan `poor` di atas `500` ms. Skor memburuk saat hydration React atau script pihak ketiga menahan main thread.
- **CLS (Cumulative Layout Shift)** mengukur pergeseran tata letak tak terduga. Target `good` adalah `<= 0.1`, `needs-improvement` `0.11`–`0.25`, dan `poor` di atas `0.25`. Pemicu tersering adalah `<img>` tanpa dimensi, banner promo dinamis yang menyusup di atas konten, dan web font tanpa fallback metrics.

Pengujian **lab** (Lighthouse lokal) efektif mencegah regresi di CI, sedangkan data **field** (CrUX atau RUM) merekam perangkat Android kelas menengah, TTFB geografis, dan navigasi pasca-[hydration](../../../05-lampiran/glosarium.md#hydration). Untuk angka harga di Indonesia, simpan nominal sebagai integer Rupiah dan gunakan satu instance `Intl.NumberFormat` di level modul agar tidak membebani siklus render katalog:

```ts
const formatterRupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatHargaRupiah(nominalInteger: number): string {
  return formatterRupiah.format(nominalInteger);
}
```

Dengan menyimpan instance `Intl.NumberFormat` di level modul, kita menghindari alokasi ulang objek locale pada setiap render katalog.

### Partial Prerendering (PPR), Cache Components, dan Streaming SSR

Secara historis, aplikasi web memaksa kita memilih satu strategi rendering per rute: [SSG](../../../05-lampiran/glosarium.md#ssg) untuk kecepatan penuh namun statis, [ISR](../../../05-lampiran/glosarium.md#isr) untuk regenerasi berkala, atau [SSR](../../../05-lampiran/glosarium.md#ssr) untuk kesegaran penuh namun lambat saat query database menumpuk. Kelemahan pendekatan per-rute tersebut adalah satu potongan data dinamis yang kecil—seperti sisa stok flash sale atau badge jumlah keranjang—memaksa seluruh halaman turun kelas menjadi SSR penuh. Akibatnya header navigasi, deskripsi editorial, dan hero banner yang sebenarnya sama bagi semua pengunjung ikut tertahan menunggu data paling lambat.

Di Next.js 16.5, model [Cache Components](../../../05-lampiran/glosarium.md#cache-components) (`cacheComponents: true` di `next.config.ts`) memadukan bagian statis dan dinamis dalam satu rute melalui [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr). Saat `next build` berjalan, bagian bertanda `"use cache"` dirakit menjadi **static shell** HTML yang siap dikirim cepat, sedangkan bagian runtime per-request (`connection()`, `cookies()`, `headers()`) diisolasi di dalam `<Suspense fallback={...}>` sebagai **lubang dinamis** (dynamic hole).

Saat ada request `GET /` masuk ke server, mekanisme [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr) berbasis Web Streams langsung bekerja di atas koneksi [HTTP/2](../../../05-lampiran/glosarium.md#http-2) atau [HTTP/3](../../../05-lampiran/glosarium.md#http-3):

```mermaid
flowchart TD
    Req["Request GET / (nusamarket.test)"] --> Shell["Static Shell (CachedHeroShell + use cache)"]
    Shell -->|"HTML awal + preload hero image (TTFB cepat)"| Browser["Browser Pengguna"]
    Shell --> Boundary["Suspense Boundary (fallback Skeleton)"]
    Boundary -->|"Parallel streaming"| Dyn["DynamicFlashPrice (connection())"]
    Dyn -->|"Chunk HTML + instruksi React"| Browser
    Browser --> Paint["Hero LCP langsung tergambar; harga promo menyusul tanpa reload"]
```

Perhatikan peran `await connection()` dari `next/server` di dalam komponen dinamis. Di Next.js 16.5 dengan `cacheComponents: true`, memanggil `connection()` menyatakan secara eksplisit kepada bundler dan runtime bahwa komponen tersebut bergantung pada koneksi HTTP masuk, sehingga hasilnya tidak boleh di-bake ke dalam static shell saat build time. Karena komponen tersebut dibungkus `<Suspense>`, Next.js tidak menggagalkan build maupun menahan pengiriman `CachedHeroShell`. Browser langsung menerima `<h1>`, gambar `HeroBanner`, serta teks fallback `Memuat harga promo real-time...`, lalu potongan HTML berisi harga flash sale disuntikkan ke posisi fallback begitu query selesai.

Trade-off arsitektur ini tetap harus Anda pahami dengan matang:

- **Kualitas fallback menentukan CLS.** Jika fallback `<Suspense>` berupa satu baris teks pendek sedangkan konten aslinya berupa kartu tiga baris setinggi 140 piksel, saat chunk streaming tiba seluruh konten di bawahnya akan melompat. Selalu beri tinggi minimum atau skeleton yang mencerminkan dimensi konten aktual.
- **Granularitas cache harus tepat.** Menempatkan terlalu banyak komponen personalisasi di dalam satu boundary `"use cache"` dapat membocorkan data antar pengguna jika tidak hati-hati. Sebaliknya, memecah halaman menjadi terlalu banyak `<Suspense>` mikro justru memperbanyak fragmen script inline yang dikirim selama streaming dan mengganggu kerapian urutan pemunculan elemen.
- **Keterkaitan dengan caching HTTP.** Karena respons PPR membawa stream gabungan antara bagian ter-cache dan dinamis, jangan menambahkan header [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) `public, max-age=3600` secara manual di reverse proxy tanpa memahami perilaku Next.js; biarkan Next.js mengelola cache shell secara internal sementara chunk dinamis tetap segar per request.

### Optimasi gambar LCP dengan next/image dan disiplin nol CLS

Pada halaman e-commerce NusaMarket, gambar utama di bagian atas layar (above-the-fold) umumnya menjadi kandidat [LCP](../../../05-lampiran/glosarium.md#lcp). Tag `<img>` mentah memicu empat masalah: tidak ada reservasi rasio (menyebabkan [CLS](../../../05-lampiran/glosarium.md#cls)), format PNG/JPEG dikirim tanpa kompresi AVIF/WebP, ponsel mengunduh resolusi desktop yang mubazir, dan gambar tidak di-preload sejak awal.

`<Image>` dari `next/image` menyelesaikan keempatnya. Properti `width={1200}` dan `height={630}` mencadangkan ruang berasio tetap sebelum unduhan selesai. Properti `sizes="(max-width: 768px) 100vw, 1200px"` memberi petunjuk kepada **preload scanner** browser sehingga ponsel berlebar 390 px (DPR 2x) hanya mengambil kandidat sekitar 780–828 px alih-alih gambar desktop penuh. Terakhir, prop `priority` mematikan `loading="lazy"` dan menyisipkan `<link rel="preload" as="image">` di `<head>`.

Gunakan `priority` hanya pada satu atau dua gambar LCP above-the-fold. Gambar kartu produk di bawah lipatan layar wajib tetap lazy agar tidak berebut bandwidth [HTTP/2](../../../05-lampiran/glosarium.md#http-2) dengan gambar hero.

### Batas Server Component, Client Component, dan anggaran bundle

Kecepatan transfer HTML hanyalah setengah dari cerita; setengah lainnya ditentukan oleh seberapa banyak JavaScript yang harus di-download, di-parse, di-compile, dan di-eksekusi oleh browser sebelum tombol interaksi merespons. Di arsitektur [RSC](../../../05-lampiran/glosarium.md#rsc) Next.js 16.5, setiap [Server Component](../../../05-lampiran/glosarium.md#server-component) hanya dieksekusi di server dan tidak menyumbang satu byte pun ke JavaScript bundle browser. Sebaliknya, menuliskan direktif `"use client"` di baris pertama sebuah file menciptakan **Client boundary**: file tersebut beserta **seluruh modul yang di-import olehnya** akan masuk ke bundle browser dan ikut menjalani proses [hydration](../../../05-lampiran/glosarium.md#hydration).

Konsekuensi arsitektural dari aturan batas ini sangat besar. Apabila seorang developer menaruh `"use client"` di `src/app/layout.tsx` hanya karena ingin memanggil satu fungsi hook atau memasang widget toast, seluruh subtree aplikasi ikut terseret ke sisi client. Selain membengkakkan ukuran bundle (melanggar [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget)), langkah ini memaksa browser me-hydrate komponen statis murni seperti `HeroBanner`, header editorial, dan footer yang sebenarnya tidak pernah membutuhkan event listener. Beban kerja CPU saat hydration inilah yang sering memunculkan **long task** di atas 50 ms pada main thread dan menyeret skor [INP](../../../05-lampiran/glosarium.md#inp) ke zona merah.

Pola yang benar adalah **Client island** seramping mungkin. Pertahankan `RootLayout`, `page.tsx`, serta tampilan statis seperti `HeroBanner` sebagai Server Component. Dorong `"use client"` ke komponen daun (leaf)—misalnya `AnalyticsScript` atau tombol tambah keranjang. Jika komponen interaktif membungkus area konten luas, teruskan Server Component lewat prop `children` agar tetap di-render di server.

Kombinasi [code splitting](../../../05-lampiran/glosarium.md#code-splitting) otomatis per rute di App Router, [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) modul ESM, serta kompresi [Brotli](../../../05-lampiran/glosarium.md#brotli) di CDN bekerja paling optimal bila batas Server/Client dijaga sejak awal. Untuk kode berat yang hanya dipakai setelah pengguna melakukan aksi tertentu—seperti modal perbandingan spesifikasi atau editor komentar—kita dapat menundanya lebih jauh dengan `next/dynamic` agar chunk-nya tidak mengganggu jalur render awal.

### Orkestrasi script pihak ketiga dengan next/script

Di dunia nyata, tim produk dan pemasaran hampir selalu meminta integrasi tag pihak ketiga: skrip analitik kampanye (`metrics.nusamarket.test`), pixel atribusi iklan, hingga widget layanan pelanggan. Tag `<script src="...">` polos yang disisipkan di `<head>` bersifat **parser-blocking** secara default: ketika browser bertemu tag tersebut, pembangunan DOM dihentikan total sampai skrip selesai diunduh, di-parse, dan dieksekusi. Pada jaringan seluler dengan latensi tinggi, satu server analitik yang melambat 1,5 detik saja sudah cukup untuk merusak LCP seluruh toko online.

Komponen `Script` dari `next/script` menyediakan penjadwalan deklaratif berbasis properti `strategy` agar eksekusi script selaras dengan prioritas visual dan hydration React:

```mermaid
sequenceDiagram
    participant H as Parser HTML
    participant R as React Hydration
    participant N as next/script Loader
    participant T as Third-Party metrics.nusamarket.test

    H->>H: Render Static Shell & preload HeroBanner (LCP)
    H->>R: Mulai hydration pulau Client
    R-->>N: Hydration selesai (interaktif)
    N->>T: strategy="afterInteractive" mulai memuat script
    T-->>N: Eksekusi metrik di luar jalur kritis render awal
    Note over N,T: strategy="lazyOnload" menunggu browser idle setelah event load
```

Pilihan strategi utama yang perlu Anda bedakan:

- **`strategy="afterInteractive"` (default):** Script dimuat segera setelah halaman selesai di-hydrate dan siap menerima interaksi awal. Cocok untuk tag analitik inti, pelacak error, atau consent banner penting yang tidak boleh memblokir LCP tetapi tetap ingin menangkap navigasi awal.
- **`strategy="lazyOnload"`:** Script ditunda sampai event `load` selesai dan browser berada dalam kondisi idle. Ideal untuk widget live chat, survei kepuasan pengguna, atau plugin media sosial yang tidak dibutuhkan dalam dua detik pertama kunjungan.
- **`strategy="beforeInteractive"`:** Hanya digunakan secara sangat selektif untuk skrip kritis yang benar-benar harus berjalan sebelum hydration (misalnya polyfill khusus atau skrip bot detection keamanan di `RootLayout`). Penggunaan berlebihan akan langsung menurunkan FCP dan LCP.

Untuk inline script di `next/script`, properti `id` wajib diisi secara unik agar Next.js dapat melacak dan mengeksekusi ulang script secara terkontrol saat navigasi client-side antar halaman App Router.

### Legacy Bridge Note

Jika Anda memelihara aplikasi Next.js lama berbasis **Pages Router** (`pages/`), perbedaan paling mencolok dengan App Router terletak pada unit granularitas rendering dan pemuatan aset. Pada aplikasi legacy, pola yang paling sering ditemui adalah satu fungsi `getServerSideProps` monolitik di tingkat halaman yang mengambil semua data—katalog, banner, harga promo, hingga profil keranjang—sebelum satu byte HTML dikirim ke browser. Bila satu endpoint stok melambat 800 ms, seluruh pengguna mengalami penundaan TTFB sebesar 800 ms meskipun banner editorial sudah tersedia.

Selain itu, kode legacy kerap mengandalkan tag `<img>` mentah tanpa `width`/`height` yang memicu CLS, menyisipkan tag `<script src="...">` sinkron lewat `next/head`, menggunakan CSS modules legacy berukuran besar yang dimuat global bersama stylesheet widget, atau menjalankan polling `setInterval` di sisi client untuk mengejar perubahan harga flash sale sehingga baterai dan CPU pengguna terkuras.

Di App Router Next.js 16.5 dengan React 19.3, jalur migrasinya dapat dilakukan bertahap tanpa menulis ulang seluruh repo sekaligus:

1. **Ganti `getServerSideProps` monolitik** dengan komponen Server async per bagian halaman: bungkus blok publik yang stabil di bawah `"use cache"` (shell PPR) dan pindahkan query real-time ke dalam `<Suspense>` memakai `connection()`.
2. **Ganti `<img>` mentah** menjadi `<Image>` dari `next/image` lengkap dengan `width`, `height`, `sizes`, serta `priority` khusus satu gambar hero LCP di atas lipatan layar.
3. **Pindahkan `<script>` dari `next/head`** ke komponen Client tipis yang memakai `next/script` dengan `strategy="afterInteractive"` atau `lazyOnload`, sambil memindahkan metadata SEO ke ekspor `metadata` atau `generateMetadata` bawaan App Router.
4. **Gantikan polling `setInterval` boros** dengan streaming server atau pola SSE/WebSocket terkendali seperti yang telah dibahas pada Modul 11, dan audit apakah CSS modules legacy masih membawa aturan global yang menghambat tree-shaking gaya.

## Praktik

Pada bagian ini kita menelusuri seluruh berkas nyata di folder `./kode/` Modul 12 yang membentuk prototipe halaman utama NusaMarket (`nusamarket-m12-performance-cwv-ppr`). Setiap cuplikan berkas di bawah merupakan salinan verbatim lengkap dari source code pada repo agar Anda dapat mencocokkannya baris demi baris.

### Langkah 1 · Meninjau konfigurasi Next.js dan baseline Vitest

Langkah pertama adalah memastikan flag `cacheComponents: true` aktif di konfigurasi Next.js sehingga model Partial Prerendering dan direktif `"use cache"` dikenali oleh compiler maupun runtime Next.js 16.5. Selain itu, kita meninjau konfigurasi pengujian unit berbasis Vitest 5 dengan lingkungan `jsdom` agar komponen React seperti `HeroBanner` dapat di-render dan diperiksa atribut DOM-nya secara cepat tanpa menyalakan browser penuh.

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  cacheComponents: true,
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

Proyek ini memakai `next@16.5.1`, `react@19.3.1`, `react-dom@19.3.1`, `typescript@7.0.2` dalam mode `strict: true`, dan `vitest@5.1.2`. Mengaktifkan `reactStrictMode: true` sejak awal membantu mendeteksi side effect tidak murni atau bug rendering selama fase development sebelum metrik performa diukur pada hasil production build (`next build`).

### Langkah 2 · Menyusun RootLayout, shell ter-cache, dan lubang dinamis

Selanjutnya kita memeriksa tiga berkas yang membangun kerangka dokumen dan pemisahan PPR: `src/app/layout.tsx`, `src/app/page.tsx`, dan `src/components/dynamic-flash-price.tsx`. Perhatikan bahwa ketiga berkas ini **tidak** memiliki direktif `"use client"` di baris pertama, sehingga seluruhnya tetap berjalan sebagai Server Component murni.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AnalyticsScript } from '../components/analytics-script';

export const metadata: Metadata = {
  title: 'Modul 12 Next.js — Performa Rendering & CWV',
  description: 'Partial Prerendering, next/image LCP priority, next/script, dan Core Web Vitals',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        {children}
        <AnalyticsScript />
      </body>
    </html>
  );
}
```

Metadata halaman didefinisikan langsung lewat ekspor statis `metadata` tanpa `next/head`, dan atribut `lang="id"` ditetapkan untuk aksesibilitas serta akurasi screen reader. Komponen `<AnalyticsScript />` ditempatkan di akhir `<body>` dan diisolasi sebagai pulau Client sendiri.

Di `src/app/page.tsx`, kita melihat penerapan langsung pemisahan zona statis dan dinamis dalam satu rute:

```tsx
// File: src/app/page.tsx
import { Suspense } from 'react';
import { DynamicFlashPrice } from '../components/dynamic-flash-price';
import { HeroBanner } from '../components/hero-banner';

async function CachedHeroShell() {
  'use cache';
  return (
    <>
      <h1>NusaMarket · Performa Rendering & PPR (M12)</h1>
      <HeroBanner />
    </>
  );
}

export default function HomePage() {
  return (
    <main>
      <CachedHeroShell />
      <Suspense fallback={<p>Memuat harga promo real-time...</p>}>
        <DynamicFlashPrice />
      </Suspense>
    </main>
  );
}
```

`CachedHeroShell` diberi direktif `'use cache'` di awal body fungsi async sehingga heading utama dan `HeroBanner` dipastikan masuk ke static shell yang siap dikirim seketika. Sementara itu, `DynamicFlashPrice` dibungkus `<Suspense>` dengan fallback eksplisit agar tidak menahan shell tersebut. Berikut isi `src/components/dynamic-flash-price.tsx`:

```tsx
// File: src/components/dynamic-flash-price.tsx
import { connection } from 'next/server';

export async function DynamicFlashPrice() {
  await connection();
  return (
    <p data-testid="flash-price">
      Promo Flash Sale Aktif: Kopi Gayo Rp 79.000 (sisa 12 unit)
    </p>
  );
}
```

Pemanggilan `await connection()` menegaskan batas eksekusi request-time. Di lingkungan production yang terhubung dengan database stok atau API promo (`api.nusamarket.test`), query harga terbaru akan dijalankan tepat di bawah baris `await connection()`, lalu diformat dengan `Intl.NumberFormat('id-ID', ...)` dari integer Rupiah sebelum di-stream ke browser pengguna.

### Langkah 3 · Mengoptimalkan gambar hero LCP dengan next/image

Mari periksa `src/components/hero-banner.tsx` yang menampilkan aset lokal `public/images/hero-gayo.png`:

```tsx
// File: src/components/hero-banner.tsx
import Image from 'next/image';

export function HeroBanner() {
  return (
    <section aria-label="Banner Unggulan NusaMarket">
      <Image
        src="/images/hero-gayo.png"
        alt="Panen Kopi Arabika Dataran Tinggi Gayo NusaMarket"
        width={1200}
        height={630}
        priority
        sizes="(max-width: 768px) 100vw, 1200px"
      />
    </section>
  );
}
```

Setiap prop di sini memiliki fungsi performa spesifik: `width={1200}` dan `height={630}` mengamankan rasio aspek ruang agar CLS tetap nol; `priority` menonaktifkan lazy loading dan memicu preload sejak HTML awal; sedangkan `sizes="(max-width: 768px) 100vw, 1200px"` memastikan browser mobile tidak mengunduh varian desktop. Atribut `alt` yang deskriptif juga menjaga standar aksesibilitas dan SEO gambar katalog.

### Langkah 4 · Menunda script analitik dengan next/script

Komponen `src/components/analytics-script.tsx` menunjukkan cara paling ringkas dan aman mengisolasi script pihak ketiga atau instrumentasi metrik ke dalam pulau Client minimal:

```tsx
// File: src/components/analytics-script.tsx
'use client';

import Script from 'next/script';

export function AnalyticsScript() {
  return (
    <Script
      id="nusamarket-metrics"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: 'window.__nusamarketMetricsReady = true;',
      }}
    />
  );
}
```

Mengapa `AnalyticsScript` memakai `'use client'`? Karena `next/script` mengelola siklus hidup penyisipan tag dan callback interaktif di browser. Karena `'use client'` hanya dipasang di file daun kecil ini, dampaknya terhadap bundle JavaScript halaman utama sangat tipis dan tidak menarik komponen presentasi lain ke sisi client. Dengan `strategy="afterInteractive"`, inisialisasi metrik tidak memblokir parsing HTML maupun LCP gambar hero.

### Langkah 5 · Mengukur budget Core Web Vitals dan mengaudit batas Client

Untuk menjaga agar standar performa tidak hanya menjadi catatan di dokumen wiki, modul `src/lib/web-vitals-budget.ts` menerjemahkan ambang batas resmi Google Web Vitals serta pemeriksaan batas `"use client"` menjadi fungsi murni TypeScript yang mudah diuji di CI:

```ts
// File: src/lib/web-vitals-budget.ts
export type VitalsRating = 'good' | 'needs-improvement' | 'poor';

export interface WebVitalsSample {
  readonly lcpMs: number;
  readonly inpMs: number;
  readonly cls: number;
}

export function evaluateLcp(lcpMs: number): VitalsRating {
  if (lcpMs <= 2500) return 'good';
  if (lcpMs <= 4000) return 'needs-improvement';
  return 'poor';
}

export function evaluateInp(inpMs: number): VitalsRating {
  if (inpMs <= 200) return 'good';
  if (inpMs <= 500) return 'needs-improvement';
  return 'poor';
}

export function evaluateCls(cls: number): VitalsRating {
  if (cls <= 0.1) return 'good';
  if (cls <= 0.25) return 'needs-improvement';
  return 'poor';
}

export function isWebVitalsBudgetPassing(sample: WebVitalsSample): boolean {
  return (
    evaluateLcp(sample.lcpMs) === 'good' &&
    evaluateInp(sample.inpMs) === 'good' &&
    evaluateCls(sample.cls) === 'good'
  );
}

export function auditClientBoundary(source: string): readonly string[] {
  const findings: string[] = [];
  if (/['"]use client['"]/.test(source) && source.includes('export default function RootLayout')) {
    findings.push('RootLayout tidak boleh ditandai use client.');
  }
  return findings;
}
```

Semua properti pada `WebVitalsSample` bertipe `readonly` dan seluruh fungsi bersifat murni (tanpa side effect atau pembacaan global), sehingga dapat digunakan ulang baik pada pengujian unit maupun skrip gerbang rilis (release gate) yang menerima JSON sampel metrik dari alat RUM atau Lighthouse CI.

### Langkah 6 · Menulis pengujian otomatis untuk kontrak performa

Terakhir, `test/performance-cwv.test.tsx` membuktikan bahwa `HeroBanner` tetap mempertahankan atribut `width`, `height`, dan `sizes` yang akurat, serta bahwa fungsi evaluator budget dan auditor Client boundary bekerja sesuai ekspektasi:

```tsx
// File: test/performance-cwv.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeroBanner } from '../src/components/hero-banner';
import {
  auditClientBoundary,
  isWebVitalsBudgetPassing,
} from '../src/lib/web-vitals-budget';

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => {
    const { priority: _p, ...rest } = props;
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...(rest as React.ImgHTMLAttributes<HTMLImageElement>)} alt={String(props.alt ?? '')} />;
  },
}));

afterEach(() => {
  cleanup();
});

describe('Modul 12 Next.js — Performa, next/image & Core Web Vitals', () => {
  it('me-render HeroBanner dengan dimensi eksplisit dan sizes akurat untuk nol CLS', () => {
    render(<HeroBanner />);
    const img = screen.getByRole('img', { name: /kopi arabika/i });
    expect(img.getAttribute('width')).toBe('1200');
    expect(img.getAttribute('height')).toBe('630');
    expect(img.getAttribute('sizes')).toBe('(max-width: 768px) 100vw, 1200px');
  });

  it('memvalidasi budget Core Web Vitals (LCP, INP, CLS) dan batas use client', () => {
    expect(isWebVitalsBudgetPassing({ lcpMs: 1800, inpMs: 120, cls: 0.02 })).toBe(true);
    expect(isWebVitalsBudgetPassing({ lcpMs: 3200, inpMs: 120, cls: 0.02 })).toBe(false);

    const issues = auditClientBoundary("'use client';\nexport default function RootLayout() {}");
    expect(issues.length).toBe(1);
  });
});
```

Perhatikan bagaimana `vi.mock('next/image', ...)` melepaskan prop khusus Next.js `priority` sebelum meneruskan sisa atribut ke elemen `<img>` di lingkungan `jsdom` agar tidak memunculkan peringatan atribut DOM tidak dikenal di React 19.3.

### Menjalankan dan menguji

Pastikan lingkungan Anda memenuhi prasyarat skrip verifikasi modul: Node.js `>= 26` dan pnpm `>= 10`. Buka terminal PowerShell di folder `./kode/`, instal dependensi secara deterministik, jalankan production build, pemeriksaan tipe TypeScript 7, pengujian Vitest, lalu skrip verifikasi lengkap `uji.ps1`:

```powershell
Set-Location .\kode
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan pada lingkungan lokal menunjukkan seluruh pengujian pada `test/performance-cwv.test.tsx` lulus:

```text
 RUN  v5.1.2 .../kode

 ✓ test/performance-cwv.test.tsx (2 tests) 87ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
```

Sedangkan keluaran akhir `pwsh -NoProfile -File .\uji.ps1` memastikan seluruh tujuh pemeriksaan—mulai dari versi runtime, `next build` dan test `kode/`, keempat folder `solusi/latihan-1..4`, header `File:`, bebas UTF-8 BOM/NUL, kelengkapan aset dan `pnpm-lock.yaml`, hingga keberadaan `cacheComponents: true`, `next/image`, dan `next/script`—berjalan mulus:

```text
=== Menguji Modul 12 Next.js · Performa Rendering & Pengalaman Pengguna ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml, public/images & solusi/ lengkap
LULUS  [7/7] PPR (cacheComponents), next/image & next/script terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 12 Next.js).
```

## Konvensi & best practice production

Menjaga skor performa tetap hijau saat aplikasi berkembang dari lima halaman menjadi ratusan rute membutuhkan disiplin arsitektur dan pagar pengaman otomatis di pipeline CI/CD, bukan sekadar satu kali optimasi menjelang peluncuran. Berikut standar production yang disarankan untuk aplikasi Next.js 16.5 berskala seperti NusaMarket:

1. **Perlakukan Core Web Vitals sebagai budget CI dan SLO production.** Pantau `LCP <= 2500` ms, `INP <= 200` ms, dan `CLS <= 0.1` pada persentil ke-75 [RUM](../../../05-lampiran/glosarium.md#rum) menggunakan `useReportWebVitals` ke endpoint seperti `metrics.nusamarket.test` via `navigator.sendBeacon`.
2. **Audit ukuran bundle sebelum rilis besar.** Pastikan dependency baru tidak menarik library khusus server (parser PDF atau SDK pembayaran) ke Client Component.
3. **Tetapkan kontrak ketat gambar dan font.** Daftarkan domain `cdn.nusamarket.test` secara eksplisit di `images.remotePatterns` tanpa wildcard, serta gunakan `next/font` dengan `display: 'swap'` untuk mencegah CLS akibat pergantian font.
4. **Rancang skeleton `<Suspense>` bergeometri setia.** Beri `min-height` sesuai dimensi konten akhir, format harga Rupiah via helper `Intl.NumberFormat('id-ID', ...)` terpusat, dan terapkan `tabular-nums` agar lebar angka dinamis tidak bergetar.
5. **Kelola script pihak ketiga dengan daftar izin.** Setiap tag baru wajib mencantumkan strategi (`afterInteractive`/`lazyOnload`), pemilik, dan masa aktif; bersihkan tag kampanye yang sudah lewat.
6. **Ukur hanya pada build production.** Hindari menilai LCP, TTFB, atau ukuran JS di `next dev` karena optimasi dan minifikasi belum aktif; gunakan `next build && next start` atau staging mirip CDN.

> [!IMPORTANT]
> **Di production:** Jalankan `next build` secara berkala dengan `@next/bundle-analyzer` (`ANALYZE=true`) sebelum rilis besar untuk memastikan tidak ada library berat server-only (seperti parser atau SDK internal) yang tidak sengaja terseret masuk ke chunk Client.

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan performa yang paling sering muncul ketika tim mulai menerapkan App Router dan PPR di proyek production, lengkap dengan akibat langsung dan cara memperbaikinya.

### 1. Memasang `priority` pada seluruh kartu produk di katalog

Banyak developer menganggap `priority` sebagai tombol ajaib pemercepat semua gambar, lalu memasangnya pada setiap kartu di dalam `.map(...)` grid katalog.

**Kode salah:**

```tsx
export function ProductGrid({ products }: { products: readonly Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {products.map((item) => (
        <Image
          key={item.id}
          src={item.imageUrl}
          alt={item.title}
          width={400}
          height={400}
          priority
        />
      ))}
    </div>
  );
}
```

**Akibatnya:** Jika ada 20 produk di halaman katalog, Next.js menyisipkan 20 tag `<link rel="preload" as="image">` sekaligus di `<head>`. Browser memperebutkan bandwidth jaringan untuk mengunduh gambar yang bahkan berada jauh di bawah lipatan layar, sehingga gambar hero LCP utama justru selesai lebih lambat dan biaya kuota data pengguna mobile membengkak.

**Kode benar:**

```tsx
export function ProductGrid({ products }: { products: readonly Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {products.map((item, index) => (
        <Image
          key={item.id}
          src={item.imageUrl}
          alt={item.title}
          width={400}
          height={400}
          priority={index === 0}
          sizes="(max-width: 768px) 50vw, 300px"
        />
      ))}
    </div>
  );
}
```

> [!WARNING]
> **Jebakan:** Jangan memasang `priority` pada seluruh daftar kartu produk! Jika 20 gambar memakai `priority`, browser memperebutkan bandwidth jaringan sehingga gambar hero LCP justru melambat. Gunakan `priority` hanya pada elemen LCP utama di viewport awal.

### 2. Menandai `RootLayout` atau halaman utama dengan `"use client"`

Ketika developer menghadapi error hook atau event handler di layout, jalan pintas tercepat yang sering dipilih adalah menempelkan `"use client"` di baris pertama `src/app/layout.tsx`.

**Kode salah:**

```tsx
'use client';

import type { ReactNode } from 'react';
import { AnalyticsScript } from '../components/analytics-script';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        {children}
        <AnalyticsScript />
      </body>
    </html>
  );
}
```

**Akibatnya:** Anda kehilangan ekspor `metadata` statis untuk SEO, memperbesar bundle JavaScript secara signifikan karena seluruh modul yang di-import ke layout ikut di-bundle ke browser, serta menaikkan biaya hydration sehingga skor INP memburuk di perangkat kelas menengah.

**Kode benar:** Biarkan `RootLayout` tetap menjadi Server Component seperti pada `kode/src/app/layout.tsx`, lalu pindahkan seluruh hook browser, state interaktif, atau pemanggilan `next/script` ke pulau Client terpisah di level daun.

### 3. Mengambil data real-time tanpa `<Suspense>` saat `cacheComponents: true`

Saat mengaktifkan PPR di `next.config.ts`, memanggil `await connection()` atau membaca `cookies()` di luar boundary `<Suspense>` membuat rute kehilangan manfaat static shell.

**Kode salah:**

```tsx
import { connection } from 'next/server';
import { HeroBanner } from '../components/hero-banner';

export default async function HomePage() {
  await connection();
  return (
    <main>
      <HeroBanner />
      <p>Stok tersisa: 12 unit</p>
    </main>
  );
}
```

**Akibatnya:** Tidak hanya build dengan `cacheComponents: true` dapat menolak halaman dinamis tanpa batas `<Suspense>`, secara arsitektural `HeroBanner` yang statis juga dipaksa menunggu koneksi dan logika runtime setiap kali pengunjung datang. TTFB meningkat tajam dan halaman gagal menikmati pengiriman instan dari static shell.

**Kode benar:** Isolasi komponen dinamis (`DynamicFlashPrice`) di dalam `<Suspense fallback={...}>` dan tempatkan konten publik yang jarang berubah (`CachedHeroShell`) di dalam fungsi berdirektif `'use cache'` seperti di `kode/src/app/page.tsx`.

### 4. Memakai `<img>` tanpa dimensi dan `<script src>` sinkron dari Pages Router

Saat menyalin snippet HTML atau widget pihak ketiga langsung dari kode legacy, developer sering membiarkan tag mentah masuk ke JSX App Router.

**Kode salah:**

```tsx
export function LegacyHeader() {
  return (
    <header>
      <script src="https://metrics.nusamarket.test/track.js" />
      <img src="https://cdn.nusamarket.test/hero-gayo.png" alt="Banner Kopi Gayo" />
    </header>
  );
}
```

**Akibatnya:** Parser HTML berhenti menunggu `track.js` selesai diunduh dan dieksekusi sebelum menggambar isi halaman. Selain itu, browser tidak mengetahui tinggi gambar hero hingga file PNG raksasa tiba, memicu lonjakan CLS begitu gambar tergambar dan membuat tombol navigasi tergeser saat disentuh pengguna.

**Kode benar:** Gunakan `<Image src="..." width={1200} height={630} sizes="(max-width: 768px) 100vw, 1200px" priority />` untuk elemen hero LCP dan `<Script src="https://metrics.nusamarket.test/track.js" strategy="afterInteractive" />` untuk script eksternal.

## Di dunia nyata

Bayangkan tim engineering NusaMarket menghadapi kampanye **Flash Sale Tanggal Kembar** pada `www.nusamarket.test`. Pada hari biasa trafik didominasi pencarian organik ke artikel review dan katalog SEO-critical, tetapi pukul 00.00 WIB puluhan ribu pembeli membuka halaman produk bersamaan dari ponsel Android 4G. Harga Kopi Arabika Gayo turun dari `125000` menjadi `79000` (diformat via `Intl.NumberFormat('id-ID', ...)` menjadi `Rp 125.000` dan `Rp 79.000`), dengan kuota stok terbatas dan pembayaran lewat checkout QRIS sandbox di lingkungan uji beban.

Dalam skenario ini, keempat teknik modul bekerja bersama:

- **Static shell PPR menyerap lonjakan awal:** `CachedHeroShell` dan narasi editorial di zona `"use cache"` tampil instan tanpa membebani database transaksi.
- **Lubang `<Suspense>` menjaga akurasi harga:** `DynamicFlashPrice` dengan `connection()` men-stream harga promo terbaru; bila API stok melambat sesaat, hanya blok promo yang menampilkan skeleton tanpa merobohkan halaman utama.
- **Disiplin `next/image` memangkas transfer mobile:** `sizes` akurat dan `priority` khusus hero menjaga persentil ke-75 LCP di bawah `2500` ms sekaligus menekan biaya bandwidth CDN.
- **Isolasi `next/script` dan batas Client menjaga INP:** tombol beli tetap responsif di bawah `200` ms karena main thread bebas dari hydration layout dan script analitik `metrics.nusamarket.test`.
- **Gerbang CI mencegah regresi:** fungsi `auditClientBoundary`, `isWebVitalsBudgetPassing`, validator gambar LCP, dan auditor markup legacy menangkap pelanggaran secara objektif sebelum PR di-merge.

## Latihan

Seluruh latihan berada di folder `./solusi/latihan-1` hingga `./solusi/latihan-4`. Setiap folder memiliki `package.json`, `src/`, dan `test/` sendiri yang dapat diuji lewat `pnpm test` maupun sekaligus melalui `pwsh -NoProfile -File .\kode\uji.ps1`. Kerjakan secara mandiri terlebih dahulu sebelum membandingkan dengan solusi acuan.

1. **`[Dasar]` Latihan 1 — Validator `sizes` & `priority` gambar LCP (`solusi/latihan-1`):**
   Implementasikan fungsi `validateLcpImageConfig` pada `src/lcp-image-check.ts` yang menerima objek `LcpImageConfig` (`width`, `height`, `sizes`, `priority`) dan mengembalikan `boolean`. Fungsi wajib menolak konfigurasi jika dimensi tidak positif, string `sizes` kosong atau hanya berisi spasi, maupun jika `priority` bernilai `false`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1` lulus 100%, serta `test/lcp-image-check.test.ts` mengonfirmasi konfigurasi lengkap diterima (`true`) dan konfigurasi tanpa `priority` ditolak (`false`).

2. **`[Dasar]` Latihan 2 — Gerbang budget Core Web Vitals (`solusi/latihan-2`):**
   Implementasikan fungsi `rateWebVitals(lcpMs, inpMs, cls)` pada `src/cwv-gate.ts` yang mengembalikan peringkat `'good'`, `'needs-improvement'`, atau `'poor'` untuk masing-masing metrik sesuai ambang batas Google Web Vitals (`LCP`: `<= 2500` / `<= 4000` ms, `INP`: `<= 200` / `<= 500` ms, `CLS`: `<= 0.1` / `<= 0.25`).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2` lulus 100%, serta `test/cwv-gate.test.ts` memvalidasi kombinasi seluruh metrik `good` dan skenario campuran `poor` serta `needs-improvement`.

3. **`[Menengah]` Latihan 3 — Perencana shell statis vs lubang dinamis PPR (`solusi/latihan-3`):**
   Implementasikan fungsi `classifyPprSection` pada `src/ppr-planner.ts` yang memetakan blok halaman e-commerce (`'hero-banner'`, `'nav-header'`, `'live-stock'`, `'user-cart-count'`) ke zona `'cached-shell'` (direktif `"use cache"`) atau `'suspense-hole'` (dibungkus `<Suspense>` dinamis).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3` lulus 100%, serta `test/ppr-planner.test.ts` memastikan `'hero-banner'` diklasifikasikan ke `'cached-shell'` dan `'live-stock'` ke `'suspense-hole'`.

4. **`[Tantangan]` Latihan 4 — Auditor legacy `<img>` & `<script>` pemblokir (`solusi/latihan-4`):**
   Implementasikan fungsi `auditLegacyMediaMarkup(markup)` pada `src/legacy-media-audit.ts` yang memeriksa string HTML/JSX dan mengembalikan daftar pesan rekomendasi migrasi apabila menemukan tag `<img>` tanpa atribut `width=` maupun tag `<script>` yang memuat atribut `src=` secara sinkron.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4` lulus 100%, serta `test/legacy-media-audit.test.ts` memastikan input `'<img src="/a.jpg" /><script src="/track.js"></script>'` menghasilkan tepat dua temuan audit.

## Ringkasan

- **Core Web Vitals adalah kompas utama:** pantau `LCP <= 2500` ms, `INP <= 200` ms, dan `CLS <= 0.1` pada data lapangan persentil ke-75, bukan hanya skor lab lokal.
- **PPR menyatukan kecepatan statis dan kesegaran dinamis:** aktifkan `cacheComponents: true`, letakkan shell publik di fungsi `"use cache"`, dan isolasi query per-request (`await connection()`) di dalam `<Suspense>` dengan fallback bergeometri presisi.
- **Optimasi gambar LCP mencegah CLS dan pemborosan bandwidth:** selalu gunakan `<Image>` dengan `width`, `height`, serta `sizes` responsif yang cocok dengan breakpoint CSS; pasang `priority` hanya pada gambar LCP utama di atas lipatan layar.
- **Jaga batas `"use client"` sedalam mungkin:** memindahkan direktif ke layout atau wrapper atas menyeret seluruh subtree ke JavaScript bundle browser, menaikkan waktu hydration, dan menurunkan INP.
- **Tunda script pihak ketiga dengan `next/script`:** gunakan `strategy="afterInteractive"` untuk analitik inti dan `strategy="lazyOnload"` untuk widget sekunder agar parser HTML tidak terblokir.
- **Otomatiskan penjaga kualitas di CI:** padukan pemeriksaan unit Vitest untuk budget Web Vitals, konfigurasi gambar LCP, dan audit legacy markup agar regresi performa tertangkap sebelum kode di-deploy.
- **Migrasikan pola legacy bertahap:** ganti `getServerSideProps` monolitik, `<img>` mentah, `<script src>` di `next/head`, serta polling `setInterval` dengan pola streaming App Router modern.

## Referensi resmi

- [Next.js Documentation — Cache Components & Partial Prerendering](https://nextjs.org/docs/app/getting-started/caching-and-revalidating) — penjelasan konfigurasi `cacheComponents`, direktif `"use cache"`, dan batas `<Suspense>`.
- [Next.js Documentation — Image Optimization (`next/image`)](https://nextjs.org/docs/app/api-reference/components/image) — panduan lengkap properti `width`, `height`, `sizes`, `priority`, serta optimasi format modern.
- [Next.js Documentation — Script Optimization (`next/script`)](https://nextjs.org/docs/app/guides/scripts) — strategi pemuatan `beforeInteractive`, `afterInteractive`, dan `lazyOnload`.
- [web.dev — Core Web Vitals](https://web.dev/articles/vitals) — definisi resmi metrik LCP, INP, CLS, ambang batas persentil ke-75, serta metodologi pengukuran field vs lab.
- [React Documentation — `<Suspense>`](https://react.dev/reference/react/Suspense) — mekanisme boundary streaming HTML dan fallback deklaratif di React 19.
- [MDN Web Docs — `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat) — standar internasional pemformatan integer mata uang seperti Rupiah (`id-ID`).

## Checkpoint capstone

- [x] Optimasi gambar katalog & hero memakai `next/image` (`priority` LCP, `sizes` akurat, zero CLS) serta pemisahan shell ter-cache dan `<Suspense>` dinamis diterapkan pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).

---

← [11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [13 · Autentikasi & manajemen sesi browser](../../bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/README.md) →
