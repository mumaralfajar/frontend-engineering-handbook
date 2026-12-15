# F16 · Peta arsitektur rendering & performa

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±3 jam
>
> **Prasyarat:** [F15 · Keamanan web dasar: XSS, CSRF, CSP & autentikasi browser](../F15-keamanan-web-dasar-xss-csrf-csp-dan-autentikasi-browser/README.md)

Di modul penutup bagian fondasi ini, kita merangkum seluruh perjalanan DOM, Event Loop, Fetch API, TypeScript, bundling, pengujian, kontrak API, dan keamanan web ke dalam satu pertanyaan arsitektural paling menentukan: **di mana HTML lahir dan kapan JavaScript menghidupkannya?** Memilih antara SPA murni berbasis client dan rendering sisi server bukan soal selera tim, melainkan keputusan teknik yang langsung menentukan **[TTFB](../../05-lampiran/glosarium.md#ttfb)**, kecepatan tampil konten utama, kelincahan interaksi pengguna, serta stabilitas tata letak di perangkat seluler kelas menengah Indonesia. Modul ini memetakan seluruh spektrum rendering modern, cara kerja **[hydration](../../05-lampiran/glosarium.md#hydration)** bertahap, tolok ukur **[Core Web Vitals](../../05-lampiran/glosarium.md#core-web-vitals)**, sekaligus menjembatani fondasi web ke tiga track framework utama: React 19, Next.js 16 App Router, dan Angular 22.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan enam strategi pada spektrum rendering modern (**[CSR](../../05-lampiran/glosarium.md#csr)**, **[SSG](../../05-lampiran/glosarium.md#ssg)**, **[ISR](../../05-lampiran/glosarium.md#isr)**, **[SSR](../../05-lampiran/glosarium.md#ssr)**, **[Streaming SSR](../../05-lampiran/glosarium.md#streaming-ssr)**, dan **[PPR](../../05-lampiran/glosarium.md#ppr)**) berdasarkan kebutuhan SEO, personalisasi pengguna, serta laju mutasi data.
2. Menjelaskan mekanisme **[hydration](../../05-lampiran/glosarium.md#hydration)** di browser dan mengapa **[incremental hydration](../../05-lampiran/glosarium.md#incremental-hydration)** menjaga main thread tetap responsif dibanding hydration serentak monolitik.
3. Mengevaluasi kualitas pengalaman pengguna lewat metrik resmi Core Web Vitals (**[LCP](../../05-lampiran/glosarium.md#lcp)**, **[INP](../../05-lampiran/glosarium.md#inp)**, dan **[CLS](../../05-lampiran/glosarium.md#cls)**) beserta metrik pendukung **TTFB** dan batas ukuran JavaScript awal.
4. Memetakan seluruh konsep fondasi web ke primitif konkret masing-masing track lanjutan: React 19 + Vite 8, Next.js 16.5 App Router, dan Angular 22.

## Konsep

### Masalah yang diselesaikan

Pertimbangkan dua jenis produk web Indonesia dengan tuntutan bertolak belakang. Produk pertama adalah halaman katalog produk publik NusaMarket yang dibuka dari pencarian Google lewat jaringan seluler 4G padat di kota tingkat dua; pembeli berharap melihat foto produk beserta harga dalam kurang dari dua detik. Bila tim memaksakan Client-Side Rendering (CSR) dengan bundle JavaScript 450 KB terkompresi, ponsel kelas menengah harus mengunduh HTML kosong, mengunduh JavaScript besar, mem-parse dan mengeksekusinya di main thread, barulah menembak request API untuk menampilkan konten pertama. Akibatnya layar putih bertahan hingga empat detik lebih dan calon pembeli segera menutup tab.

Produk kedua justru kebalikannya: aplikasi kasir internal dan dasbor keuangan perusahaan FinCore yang hanya dibuka sesudah login oleh staf kantor, memiliki interaksi tabel penyaringan intensif sepanjang hari, serta tidak membutuhkan pengindeksan mesin pencari. Memaksa seluruh halaman dasbor tersebut di-render ulang di server Node.js setiap kali rute berpindah hanya akan menambah beban server komputasi dan biaya infrastruktur tanpa memberi nilai bisnis nyata. Oleh sebab itu, engineer frontend profesional tidak memperlakukan arsitektur rendering sebagai pilihan tunggal, melainkan memilih titik tepat di sepanjang spektrum rendering untuk tiap rute.

### Spektrum rendering modern: CSR, SSG, ISR, SSR, Streaming SSR & PPR

Enam pola rendering berikut membentuk spektrum berkesinambungan dari sisi browser di ujung kiri menuju komputasi statis/hibrida di sisi server dan CDN:

| Strategi | Kapan HTML dibentuk | Keunggulan utama | Keterbatasan & kapan dihindari |
|---|---|---|---|
| **[CSR](../../05-lampiran/glosarium.md#csr)** | Di browser setelah JS berjalan | Navigasi antar-halaman cepat, server statis murah | Buruk untuk halaman butuh SEO cepat jika payload API dan JS gemuk |
| **[SSG](../../05-lampiran/glosarium.md#ssg)** | Sekali pada waktu build | TTFB sangat singkat dari CDN global, tahan lonjakan trafik | Tidak cocok untuk ribuan halaman produk yang stoknya berubah tiap menit |
| **[ISR](../../05-lampiran/glosarium.md#isr)** | Di server/CDN secara berkala saat kedaluwarsa | Menyatukan kecepatan statis CDN dengan kesegaran data berkala | Tetap perlu strategi invalidasi cache agar perubahan darurat cepat muncul |
| **[SSR](../../05-lampiran/glosarium.md#ssr)** | Dinamis pada setiap request masuk | HTML lengkap sejak byte akhir tiba, cocok untuk SEO terpersonalisasi | Blocking SSR menahan TTFB sampai query database paling lambat selesai |
| **[Streaming SSR](../../05-lampiran/glosarium.md#streaming-ssr)** | Bertahap via HTTP chunked transfer | Shell tampil instan tanpa menunggu komponen data lambat | Membutuhkan desain fallback loading rapi serta pengawasan streaming proxy |
| **[PPR](../../05-lampiran/glosarium.md#ppr)** | Shell statis saat build + lubang dinamis saat request | Menggabungkan kecepatan TTFB SSG dengan kesegaran data per-pengguna | Paling kompleks secara arsitektural, menuntut batas komponen statis vs dinamis jelas |

Berikut diagram alir keputusan cepat yang dapat Anda pakai saat meninjau desain rute baru bersama tim produk dan backend:

```mermaid
flowchart TD
    Q1{"Halaman butuh SEO atau tautan pratinjau cepat?"}
    Q1 -->|Tidak, balik login internal| CSR["Pilih CSR (SPA / Client Island)"]
    Q1 -->|Ya, halaman publik| Q2{"Data berubah per pengguna atau realtime?"}
    Q2 -->|Statis permanen| SSG["Pilih SSG (Build Pre-render CDN)"]
    Q2 -->|Berubah per jam / berkala| ISR["Pilih ISR (Cached + Revalidate)"]
    Q2 -->|Realtime atau personal| Q3{"Ada bagian lambat yang bisa tampil belakangan?"}
    Q3 -->|Tidak, semua query cepat| SSR["Pilih SSR Penuh"]
    Q3 -->|Ya, shell dapat disajikan dulu| MIX{"Mayoritas kerangka halaman bisa di-cache statis?"}
    MIX -->|Ya| PPR["Pilih PPR (Static Shell + Streaming Holes)"]
    MIX -->|Tidak| STREAM["Pilih Streaming SSR"]
```

Amati implementasi mesin keputusan pada `kode/src/rendering-advisor.ts` yang juga memetakan setiap hasil ke tiga track utama handbook:

```typescript
// File: src/rendering-advisor.ts
export type RenderingStrategy = 'CSR' | 'SSG' | 'ISR' | 'SSR' | 'Streaming SSR' | 'PPR';

export interface PageWorkloadProfile {
  readonly routeName: string;
  readonly needsSeo: boolean;
  readonly personalizedPerUser: boolean;
  readonly mutationRate: 'static' | 'hourly' | 'realtime';
  readonly hasSlowDataSection: boolean;
}

export interface FrameworkTrackMapping {
  readonly strategy: RenderingStrategy;
  readonly react19Vite8: string;
  readonly nextjs16AppRouter: string;
  readonly angular22: string;
}

export interface RenderingRecommendation {
  readonly routeName: string;
  readonly strategy: RenderingStrategy;
  readonly rationale: string;
  readonly trackMapping: FrameworkTrackMapping;
}

const TRACK_MAPPING: Readonly<Record<RenderingStrategy, FrameworkTrackMapping>> = {
  CSR: {
    strategy: 'CSR',
    react19Vite8: 'Vite 8 SPA + React 19 createRoot + lazy route splitting',
    nextjs16AppRouter: 'Client Component terisolasi di balik rute terautentikasi',
    angular22: 'SPA Standalone Components + Zoneless Change Detection',
  },
  SSG: {
    strategy: 'SSG',
    react19Vite8: 'Vite prerender plugin / aset statis ke CDN saat build',
    nextjs16AppRouter: 'Server Component statis bawaan tanpa dynamic request data',
    angular22: 'Pre-rendering (SSG) via Angular build output statis',
  },
  ISR: {
    strategy: 'ISR',
    react19Vite8: 'Tidak bawaan di Vite SPA; butuh layer cache CDN / edge worker',
    nextjs16AppRouter: 'Directive use cache dengan cacheLife atau revalidateTag',
    angular22: 'SSR di balik CDN edge cache Stale-While-Revalidate',
  },
  SSR: {
    strategy: 'SSR',
    react19Vite8: 'Render server Express/Fastify memakai renderToPipeableStream',
    nextjs16AppRouter: 'Dynamic Server Component (membaca cookies/headers per request)',
    angular22: 'Angular SSR dengan Event Replay & DOM Hydration penuh',
  },
  'Streaming SSR': {
    strategy: 'Streaming SSR',
    react19Vite8: 'React 19 renderToReadableStream + Suspense boundary bertahap',
    nextjs16AppRouter: 'React Suspense / loading.tsx mengalirkan shell HTML lebih dulu',
    angular22: 'SSR + Incremental Hydration via blok @defer (on viewport/interaction)',
  },
  PPR: {
    strategy: 'PPR',
    react19Vite8: 'App shell statis di-cache + island dinamis melalui streaming worker',
    nextjs16AppRouter: 'Shell statis ter-cache + lubang Suspense dinamis per request',
    angular22: 'App shell pre-rendered + blok @defer ter-hydrate selektif di client',
  },
};

export function recommendRenderingStrategy(profile: PageWorkloadProfile): RenderingRecommendation {
  let strategy: RenderingStrategy;
  let rationale: string;

  if (!profile.personalizedPerUser && profile.mutationRate === 'static') {
    strategy = 'SSG';
    rationale = 'Konten publik stabil tanpa personalisasi paling efisien disajikan langsung dari CDN sebagai HTML statis.';
  } else if (!profile.personalizedPerUser && profile.mutationRate === 'hourly') {
    strategy = 'ISR';
    rationale = 'Katalog non-personal yang berubah berkala cocok di-cache statis lalu di-revalidate di latar belakang.';
  } else if (!profile.needsSeo && !profile.hasSlowDataSection) {
    strategy = 'CSR';
    rationale = 'Aplikasi internal terautentikasi tidak membutuhkan pengindeksan mesin pencari sehingga SPA CSR terasa ringan setelah muat awal.';
  } else if (profile.needsSeo && profile.hasSlowDataSection && profile.personalizedPerUser) {
    strategy = 'PPR';
    rationale = 'Shell katalog publik dapat disajikan instan sambil mengalirkan blok harga/keranjang personal melalui streaming.';
  } else if (profile.hasSlowDataSection) {
    strategy = 'Streaming SSR';
    rationale = 'Bagian halaman cepat tetap tampil seketika tanpa tertahan query lambat yang masih diproses server.';
  } else {
    strategy = 'SSR';
    rationale = 'Data per request yang serba cepat tetap membutuhkan HTML utuh sejak respons pertama untuk SEO dan FCP cepat.';
  }

  return {
    routeName: profile.routeName,
    strategy,
    rationale,
    trackMapping: TRACK_MAPPING[strategy],
  };
}
```

### Bagaimana Hydration & Incremental Hydration bekerja di browser

Ketika server SSR atau file SSG mengirimkan markup HTML, browser mampu melukis tombol, gambar, dan teks hampir seketika—tetapi pada titik itu tombol masih bersifat "statis" alias belum memiliki event listener JavaScript terpasang. Agar halaman menjadi aplikasi interaktif tanpa menghancurkan lalu melukis ulang DOM dari nol, framework menjalankan proses **[hydration](../../05-lampiran/glosarium.md#hydration)**: JavaScript membaca pohon DOM HTML yang sudah hadir di layar, mencocokkan struktur node tersebut dengan state komponen, lalu memasang event handler klik, input, serta efek client.

Pada pola SSR generasi awal, seluruh pohon komponen halaman di-hydrate sekaligus dalam satu tugas panjang (Long Task) yang dapat memblokir main thread ratusan milidetik—sehingga pengguna yang langsung mengetuk tombol menu merasakan jeda beku. Di arsitektur modern tahun 2026, kita mengatasinya lewat dua evolusi berpasangan:

1. **Komponen server tanpa hydration & island:** Blok deskripsi produk, artikel berita, atau footer statis di-render murni sebagai HTML server tanpa mengirimkan satu byte pun kode JavaScript hydration ke browser (Server Components di React/Next.js atau bagian statis luar pulau interaktif).
2. **[Incremental Hydration](../../05-lampiran/glosarium.md#incremental-hydration):** Bagian interaktif diprioritaskan secara selektif. Tombol beli di atas lipatan layar di-hydrate segera, grafik analitik berat menunggu sampai pengguna mengklik atau memfokuskan komponen (`on interaction`), sedangkan bagian ulasan di bagian bawah halaman baru mengunduh dan menghidupkan JavaScript begitu digulir masuk ke viewport (`on viewport`). Selama bagian tertunda tersebut belum ter-hydrate namun pengguna sudah mengetuk tombol di dalamnya, sistem **Event Replay** modern merekam klik tersebut dan memutarnya kembali otomatis tepat saat hydration selesai.

### Mengukur kualitas lewat Core Web Vitals & budget bundle

Tanpa angka telemetri nyata dari pengguna di lapangan (Real User Monitoring / field data), diskusi performa mudah berujung perdebatan opini. Standar industri menetapkan tiga metrik inti **[Core Web Vitals](../../05-lampiran/glosarium.md#core-web-vitals)** beserta metrik penopang TTFB dengan ambang batas resmi berikut:

| Metrik | Fokus pengalaman | Ambang Baik (Good) | Perlu Perbaikan | Buruk (Poor) | Akar penyebab umum di frontend |
|---|---|---|---|---|---|
| **[LCP](../../05-lampiran/glosarium.md#lcp)** | Kecepatan tampil konten utama | `<= 2500 ms` | `2501 – 4000 ms` | `> 4000 ms` | TTFB tinggi, render-blocking CSS/JS, hero image belum diprioritaskan |
| **[INP](../../05-lampiran/glosarium.md#inp)** | Daya tanggap seluruh interaksi | `<= 200 ms` | `201 – 500 ms` | `> 500 ms` | Hydration serentak raksasa, handler event berat, DOM terlalu besar |
| **[CLS](../../05-lampiran/glosarium.md#cls)** | Kestabilan visual tata letak | `<= 0.1` | `0.11 – 0.25` | `> 0.25` | Gambar/iklan tanpa `width`/`height`, banner disisipkan di atas konten |
| **[TTFB](../../05-lampiran/glosarium.md#ttfb)** | Kecepatan respons awal server | `<= 800 ms` | `801 – 1800 ms` | `> 1800 ms` | Blocking SSR terhambat query lambat, tidak memakai cache CDN/edge |

Lihat implementasi evaluator metrik tersebut bersama pengecek anggaran ukuran bundle JavaScript awal pada `kode/src/cwv-budget.ts`:

```typescript
// File: src/cwv-budget.ts
export type VitalRating = 'good' | 'needs-improvement' | 'poor';

export interface WebVitalsSample {
  readonly lcpMs: number;
  readonly inpMs: number;
  readonly cls: number;
  readonly ttfbMs: number;
}

export interface WebVitalsReport {
  readonly lcp: VitalRating;
  readonly inp: VitalRating;
  readonly cls: VitalRating;
  readonly ttfb: VitalRating;
  readonly coreWebVitalsPassed: boolean;
}

export interface BundleChunkMetric {
  readonly name: string;
  readonly gzipKb: number;
}

function assertNonNegativeFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`Metrik ${label} wajib bilangan non-negatif valid.`);
  }
}

function classifyThreshold(value: number, goodMax: number, needsImprovementMax: number): VitalRating {
  if (value <= goodMax) return 'good';
  if (value <= needsImprovementMax) return 'needs-improvement';
  return 'poor';
}

export function evaluateCoreWebVitals(sample: WebVitalsSample): WebVitalsReport {
  assertNonNegativeFinite(sample.lcpMs, 'LCP');
  assertNonNegativeFinite(sample.inpMs, 'INP');
  assertNonNegativeFinite(sample.cls, 'CLS');
  assertNonNegativeFinite(sample.ttfbMs, 'TTFB');

  const lcp = classifyThreshold(sample.lcpMs, 2500, 4000);
  const inp = classifyThreshold(sample.inpMs, 200, 500);
  const cls = classifyThreshold(sample.cls, 0.1, 0.25);
  const ttfb = classifyThreshold(sample.ttfbMs, 800, 1800);

  return {
    lcp,
    inp,
    cls,
    ttfb,
    coreWebVitalsPassed: lcp === 'good' && inp === 'good' && cls === 'good',
  };
}

export function auditInitialJsBudget(
  chunks: readonly BundleChunkMetric[],
  maxInitialGzipKb = 170,
): {
  readonly totalGzipKb: number;
  readonly maxInitialGzipKb: number;
  readonly withinBudget: boolean;
  readonly excessKb: number;
} {
  assertNonNegativeFinite(maxInitialGzipKb, 'maxInitialGzipKb');
  let totalGzipKb = 0;
  for (const chunk of chunks) {
    assertNonNegativeFinite(chunk.gzipKb, `chunk(${chunk.name})`);
    totalGzipKb += chunk.gzipKb;
  }
  const roundedTotal = Number(totalGzipKb.toFixed(2));
  const excessKb = Number(Math.max(0, roundedTotal - maxInitialGzipKb).toFixed(2));
  return {
    totalGzipKb: roundedTotal,
    maxInitialGzipKb,
    withinBudget: roundedTotal <= maxInitialGzipKb,
    excessKb,
  };
}
```

### Memetakan fondasi web F01–F15 ke React 19, Next.js 16 & Angular 22

Seluruh enam belas modul di bagian **00 · Fondasi bersama** menjadi bahasa ibu yang dipakai serempak oleh tiga track utama buku pegangan ini:

- **Fondasi standar web (`F01`–`F15`):** Semantik HTML dan WCAG `F02`, arsitektur CSS modern `F03`–`F04`, model asinkron Event Loop & `AbortController` `F08`, sistem tipe strict TypeScript `F10`–`F11`, kontrak OpenAPI + ACL `F14`, serta sanitasi XSS/CSRF/CSP & BFF PKCE `F15` tetap berlaku identik di framework mana pun pilihan proyek Anda (track `01-react` dan `02-nextjs` memakai TypeScript 7.0, sedangkan `03-angular` mem-pin TypeScript 6.0 `>=6.0 <6.1` sesuai peer dependency `@angular/compiler-cli`).
- **Track React 19.3 + Vite 8 (`01-react`):** Menjalankan Vite 8 berbasis Rolldown untuk aplikasi SPA cepat, menyusun komponen murni di atas Fiber reconciliation, mengelola server state via TanStack Query, serta memanfaatkan React 19 `<Suspense>` atau streaming API bila digabungkan dengan server Node/edge.
- **Track Next.js 16.5 App Router (`02-nextjs`):** Menempatkan React Server Components sebagai default agar bagian UI statis tidak mengirim JavaScript hydration, memadukan `use cache` dan `revalidateTag` untuk pola SSG/ISR, serta mengalirkan slot UI dinamis memakai Streaming SSR & PPR tanpa mengorbankan TTFB.
- **Track Angular 22.3 (`03-angular`):** Berjalan di atas TypeScript 6.0 strict dengan memanfaatkan Standalone Components + Signals + Zoneless Change Detection guna memangkas overhead main thread secara drastis, serta mengaktifkan Angular SSR lengkap dengan Event Replay dan blok `@defer (on viewport)` / `@defer (on interaction)` untuk Incremental Hydration deklaratif langsung dari template.

## Praktik

Pada direktori `kode/` modul F16 terdapat advisor strategi rendering, evaluator metrik Core Web Vitals, serta server HTTP Node.js 26 (`src/ssr-stream-demo.ts`) yang memperagakan secara langsung perbedaan kecepatan tiba chunk pertama antara `/csr`, `/ssr` blocking, dan `/stream`.

### Langkah 1 · Bandingkan mekanisme respons `/csr`, `/ssr`, dan `/stream` di `src/ssr-stream-demo.ts`

Perhatikan implementasi tiga endpoint pada `kode/src/ssr-stream-demo.ts`: endpoint `/ssr` terpaksa menahan pengiriman byte HTML pertama sampai `shellDelayMs + blockingDataDelayMs` selesai seluruhnya, sedangkan `/stream` langsung melepas kerangka HTML header dan katalog setelah `shellDelayMs` sambil menunda pengiriman blok ulasan lambat melalui HTTP chunked streaming:

```typescript
// File: src/ssr-stream-demo.ts
import http from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';

export interface DemoServerOptions {
  readonly shellDelayMs?: number;
  readonly blockingDataDelayMs?: number;
}

export function createRenderingDemoServer({
  shellDelayMs = 15,
  blockingDataDelayMs = 70,
}: DemoServerOptions = {}) {
  return http.createServer(async (req, res) => {
    try {
      const normalizedTarget = (req.url ?? '/').replace(/^\/+/, '/');
      const reqUrl = new URL(normalizedTarget, 'http://127.0.0.1');

      if (reqUrl.pathname === '/csr' && req.method === 'GET') {
        await delay(shellDelayMs);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<!doctype html><html><body><div id="app">Memuat data...</div><script type="module" src="/app.js"></script></body></html>',
        );
        return;
      }

      if (reqUrl.pathname === '/ssr' && req.method === 'GET') {
        await delay(shellDelayMs + blockingDataDelayMs);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<!doctype html><html><body><header>NusaMarket</header><main><h1>Katalog</h1><section data-section="ulasan">Ulasan Terverifikasi</section></main></body></html>',
        );
        return;
      }

      if (reqUrl.pathname === '/stream' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Transfer-Encoding': 'chunked',
        });
        await delay(shellDelayMs);
        res.write(
          '<!doctype html><html><body><header>NusaMarket</header><main><h1>Katalog</h1><div id="slot-ulasan">Memuat ulasan...</div>',
        );
        await delay(blockingDataDelayMs);
        res.write('<section data-section="ulasan">Ulasan Terverifikasi</section></main></body></html>');
        res.end();
        return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Rute tidak ditemukan');
    } catch {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Kesalahan server internal');
      } else {
        res.end();
      }
    }
  });
}
```

### Langkah 2 · Jalankan instalasi paket, demo pengukuran streaming, dan pengecekan tipe

Masuk ke folder `kode/` modul F16 dan eksekusi skrip demo serta `tsc --noEmit`:

```powershell
Set-Location .\00-fondasi\F16-peta-arsitektur-rendering-dan-performa\kode
pnpm install
pnpm start
pnpm run typecheck
```

Amati hasil pengukuran CLI `firstByteMs` vs `totalMs` di terminal: endpoint `/stream` menerima chunk pertama (`chunkCount: 2`) hampir secepat `/csr`, jauh lebih dini dibanding `/ssr` yang tertahan penuh menunggu blok ulasan selesai.

### Langkah 3 · Eksekusi unit & HTTP streaming test beserta skrip verifikasi `uji.ps1`

```powershell
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh verifikasi TypeScript strict, suite `node:test`, seluruh solusi latihan, serta pemeriksaan struktur lulus dengan penutup:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F16).
```

## Konvensi & best practice production

- **Tentukan anggaran performa (performance budget) di CI sebelum fitur membesar:** Pasang batas maksimal bundle JavaScript awal (misalnya `<= 170 KB` gzip) bersama pemantauan metrik lapangan CrUX/RUM agar regresi dependency raksasa langsung tertangkap saat code review.
- **Pesan ruang dimensi di CSS untuk elemen asinkron agar CLS mendekati nol:** Selalu cantumkan atribut `width` dan `height` (atau `aspect-ratio`) pada gambar, peta, maupun slot skeleton streaming supaya konten yang menyusul tiba tidak mendorong teks di bawahnya melompat turun.
- **Prioritaskan gambar hero LCP & hindari `loading="lazy"` di atas lipatan layar:** Beri `fetchpriority="high"` pada banner hero utama dan simpan `loading="lazy"` hanya untuk daftar produk di bawah layar agar browser tidak menunda pengunduhan gambar LCP.
- **Gunakan Incremental Hydration / Server Components untuk komponen berat di bawah lipatan layar:** Jangan paksakan peta, editor teks kaya, atau grafik analitik di bawah layar menghidupkan event JavaScript pada 300 milidetik pertama muat halaman.
- **Cocokkan strategi rendering per kelompok rute, bukan satu aturan seragam untuk seluruh domain:** Satu aplikasi e-commerce yang sehat memadukan SSG/ISR untuk halaman promo, PPR atau Streaming SSR untuk detail produk, dan CSR murni untuk konsol kasir/penjual di balik login.

> [!IMPORTANT]
> **Di production:** metrik Lighthouse yang dijalankan di laptop pengembangan berprosesor kencang dan koneksi fiber tidak mencerminkan pengalaman pengguna sesungguhnya! Pengukuran di laboratorium hampir selalu meloloskan bundle besar yang sebenarnya menyebabkan INP di atas 450 ms pada ponsel Android kelas entry di Indonesia. Selalu pantau data lapangan (**field data**) memakai Web Vitals RUM (`onLCP`, `onINP`, `onCLS`) pada persentil ke-75 (`p75`) sebelum menyatakan performa halaman sehat.

## Kesalahan umum (anti-pattern)

### 1. Menahan seluruh halaman SSR untuk satu panggilan API lambat non-kritis

Banyak implementasi SSR awal menunggu seluruh `Promise.all` selesai di server sebelum mengirim baris HTML `<!doctype html>` pertama ke browser:

```typescript
// File: src/ssr-stream-demo.ts (salah)
// Pseudo-code, tidak untuk dijalankan
async function brokenRenderProductPage() {
  const [product, slowRecommendations] = await Promise.all([
    fetchProductCore(30),       // Selesai cepat 30 ms
    fetchMlRecommendations(1400), // Query rekomendasi lambat 1.400 ms!
  ]);
  return renderFullHtmlSync(product, slowRecommendations); // TTFB ikut tersandera > 1.400 ms!
}
```

Akibatnya: seluruh browser pengunjung menatap layar kosong selama lebih dari satu setengah detik padahal detail judul, harga, dan tombol beli sebenarnya sudah siap ditampilkan dalam 30 ms pertama.

Perbaikannya: kirimkan kerangka produk beserta data inti seketika lewat Streaming SSR atau PPR sambil mengalirkan bagian rekomendasi di belakang batas fallback asinkron (seperti endpoint `/stream` di `kode/src/ssr-stream-demo.ts`).

### 2. Memasang `loading="lazy"` pada gambar hero LCP atau mengabaikan dimensi placeholder skeleton

Menganggap semua gambar otomatis wajib `loading="lazy"` demi "menghemat bandwidth" justru merusak LCP sekaligus dapat melambungkan CLS bila rasio dimensi tidak dikunci:

```typescript
// File: src/cwv-budget.ts (salah)
// Pseudo-code, tidak untuk dijalankan
function brokenRenderHeroBanner(src: string) {
  return `<img src="${src}" loading="lazy" alt="Promo Utama">`; // Menunda LCP + tanpa width/height!
}
```

Akibatnya: browser menunda pengunduhan gambar terbesar di layar hingga layout selesai dihitung, lalu begitu gambar selesai diunduh tanpa ukuran `width`/`height`, seluruh daftar produk di bawahnya tiba-tiba bergeser ke bawah sehingga skor CLS meledak di atas `0.25`.

Perbaikannya: lepaskan `loading="lazy"` dari gambar hero di atas lipatan layar, tambahkan `fetchpriority="high"`, kunci rasio gambar atau placeholder skeleton di CSS, dan jaga total budget JS awal agar LCP maupun INP tetap masuk kategori `'good'`.

> [!WARNING]
> **Jebakan:** **Hydration Mismatch** muncul apabila HTML yang dicetak di server berbeda satu karakter atau satu atribut saja dibanding hasil render pertama di client—misalnya memakai `new Date()` tanpa `timeZone` eksplisit (server cloud di UTC vs browser pengguna di WIB/WITA/WIT) atau mengandalkan `Math.random()` / `window.innerWidth` selama render awal! Selalu jamin output render awal deterministik antara server dan client, atau tunda pembacaan API khusus browser hingga fase sesudah mount.

## Di dunia nyata

- **Lokapasar katalog nasional (NusaMarket):** Halaman detail produk beralih dari Blocking SSR ke **PPR / Streaming SSR**—konten galeri foto dan deskripsi produk dikirim instan dalam `< 150 ms` dari edge cache sementara blok stok real-time serta rekomendasi AI dialirkan paralel via streaming, menurunkan LCP persentil ke-75 dari `3.4 detik` menjadi `1.9 detik`.
- **Konsol operasional perbankan (FinCore):** Portal internal teller dan analitik kredit mempertahankan arsitektur **CSR** dengan lazy route splitting terautentikasi agar transisi tabel multi-filter berjalan mulus di dalam intranet bank tanpa beban render server tambahan.
- **Layanan reservasi publik (AntreRapi):** Tim menerapkan **Incremental Hydration** untuk memisahkan formulir pendaftaran darurat di atas layar (ter-hydrate instan) dari peta cabang antrean interaktif berat di bagian bawah halaman (`on viewport`), memangkas INP ponsel Android dari `390 ms` menjadi `135 ms`.

## Latihan

Setiap latihan berikut tersedia lengkap beserta unit test TypeScript 7.0 + Node.js 26 di `solusi/latihan-1` hingga `solusi/latihan-4`. Selesaikan secara mandiri terlebih dahulu sebelum memeriksa kunci jawaban.

1. **[Dasar] Evaluator Core Web Vitals (`solusi/latihan-1`)**: tulis `evaluatePageVitals(input)` pada `src/cwv-evaluator.ts` yang menolak nilai negatif/`NaN`, menilai `LCP`, `INP`, `CLS`, serta `TTFB` sesuai ambang resmi `web.dev`, dan hanya menandai `passedCoreWebVitals: true` apabila ketiga metrik inti (`LCP`, `INP`, `CLS`) berada pada rating `'good'`.
   - *Kriteria selesai:* `tsc --noEmit` dan `node --test` di `solusi/latihan-1` membuktikan halaman dengan TTFB `'needs-improvement'` tetap dinilai terpisah dari daftar kegagalan CWV inti bila LCP/INP/CLS masih baik.
2. **[Menengah] Matriks Strategi Rendering Lintas 3 Track (`solusi/latihan-2`)**: implementasikan `selectTrackArchitecture(req)` pada `src/architecture-matrix.ts` yang memetakan karakteristik rute ke salah satu dari 6 strategi (`CSR`, `SSG`, `ISR`, `SSR`, `Streaming SSR`, `PPR`) beserta implementasinya di React 19, Next.js 16, dan Angular 22.
   - *Kriteria selesai:* test `solusi/latihan-2` lulus memetakan portal admin internal (`CSR`), dokumen legal (`SSG`), katalog berkala (`ISR`), dan halaman produk campuran (`PPR`).
3. **[Menengah] Perencana Incremental Hydration Selektif (`solusi/latihan-3`)**: bangun `planIncrementalHydration(islands)` di `src/hydration-planner.ts` yang mengklasifikasikan tiap pulau komponen menjadi `'server-only'`, `'immediate'` (hanya komponen interaktif di atas lipatan layar `<= 35 KB`), `'on-interaction'`, atau `'on-viewport'` guna menekan ukuran JS pemblokir awal.
   - *Kriteria selesai:* test `solusi/latihan-3` membuktikan komponen statis mendapat 0 KB beban JS sementara grafik berat dan ulasan bawah layar ditunda ke `deferredLoadKb`.
4. **[Tantangan] Simulator Timeline CSR vs Blocking SSR vs Streaming SSR (`solusi/latihan-4`)**: buat `simulateRenderingTimelines(cost)` di `src/rendering-timeline.ts` yang menghitung `ttfbMs`, `fcpMs`, `lcpMs`, `interactiveMs`, serta kelolosan budget LCP `<= 2500 ms` untuk ketiga arsitektur.
   - *Kriteria selesai:* test `solusi/latihan-4` membuktikan Streaming SSR menekan `ttfbMs` jauh di bawah Blocking SSR sekaligus mengalahkan `lcpMs` waterfall CSR.

## Ringkasan

- Pilih strategi rendering dari spektrum **CSR → SSG → ISR → SSR → Streaming SSR → PPR** sesuai kebutuhan SEO, personalisasi, serta ritme perubahan data tiap kelompok rute.
- Pahami proses **Hydration** di browser dan manfaatkan **Server Components** atau **Incremental Hydration** (`on viewport` / `on interaction`) agar tugas hydration monolitik tidak melumpuhkan main thread dan menaikkan INP.
- Jadikan tiga metrik **Core Web Vitals** (`LCP <= 2500 ms`, `INP <= 200 ms`, `CLS <= 0.1`) plus `TTFB <= 800 ms` dan performance budget JS awal sebagai tolok ukur objektif di lingkungan produksi nyata (`p75`).
- Semua fondasi web (`F01`–`F16`) merupakan pijakan bersama sebelum Anda melangkah mendalami spesialisasi **React 19 + Vite 8**, **Next.js 16 App Router**, dan **Angular 22** pada bagian track lanjutan handbook.

## Referensi resmi

- [web.dev · Web Vitals & Core Web Vitals Thresholds](https://web.dev/articles/vitals)
- [web.dev · Rendering on the Web (CSR, SSR, SSG, Hydration)](https://web.dev/articles/rendering-on-the-web)
- [React 19 · Server Components & Streaming `renderToReadableStream`](https://react.dev/reference/react-dom/server/renderToReadableStream)
- [Next.js Docs · Rendering, Caching & Partial Prerendering](https://nextjs.org/docs/app/getting-started/partial-prerendering)
- [Angular Docs · Server-side rendering & Incremental Hydration](https://angular.dev/guide/incremental-hydration)

---

← [F15 · Keamanan web dasar: XSS, CSRF, CSP & autentikasi browser](../F15-keamanan-web-dasar-xss-csrf-csp-dan-autentikasi-browser/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md)
