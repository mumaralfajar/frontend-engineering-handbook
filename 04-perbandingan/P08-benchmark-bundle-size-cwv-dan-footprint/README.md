# P08 · Benchmark Bundle Size, Core Web Vitals & Memory Footprint

> **Bagian:** 04 · Perbandingan · **Level:** Lanjut · **Estimasi:** ±4 jam
> **Prasyarat:** Memahami metrik performa rendering dan bundle budget dari Modul 12 dan 19.

Modul ini membedah cara merancang dan membaca benchmark frontend secara objektif lintas React 19.3 + Vite 8, Next.js 16.5 (App Router), dan Angular 22 (Zoneless). Seluruh angka ukuran bundle, [Core Web Vitals](../../05-lampiran/glosarium.md#core-web-vitals) ([TTFB](../../05-lampiran/glosarium.md#ttfb), [LCP](../../05-lampiran/glosarium.md#lcp), [INP](../../05-lampiran/glosarium.md#inp), [CLS](../../05-lampiran/glosarium.md#cls)), dan memori di modul ini dilabeli sebagai **estimasi ilustratif arsitektural**, bukan klaim uji laboratorium resmi.

## Tujuan pembelajaran

Setelah mempelajari modul ini, Anda mampu:

1. **Merancang** protokol pengukuran performa yang reproduksibel dengan Lighthouse, CrUX, WebPageTest, serta bundle analyzer tiap ekosistem pada production build terkompresi.
2. **Membandingkan** profil **estimasi ilustratif arsitektural** bundle size, payload hydration, Core Web Vitals, dan memory footprint pada React 19.3 + Vite 8, Next.js 16.5, dan Angular 22 Zoneless.
3. **Menjelaskan** trade-off arsitektur mengapa suatu ekosistem unggul pada metrik tertentu namun membayar biaya pada metrik lainnya.
4. **Mengevaluasi** apakah bottleneck berasal dari karakteristik framework atau kesalahan aplikasi seperti [barrel file](../../05-lampiran/glosarium.md#barrel-file), waterfall API, render tanpa [virtualization](../../05-lampiran/glosarium.md#virtualization), atau kebocoran memori.
5. **Memilih** strategi [bundle budget](../../05-lampiran/glosarium.md#bundle-budget) dan guard CI/CD yang selaras dengan perangkat dan jaringan target pengguna.

## Konsep

### Masalah yang diselesaikan

Diskusi performa frontend sering terjebak pada slogan karena perbandingan yang tidak setara. Banyak artikel membandingkan aplikasi "Hello World", mengukur dev server yang masih memuat source map dan HMR, atau menjalankan benchmark di laptop kencang tanpa throttling. Hasilnya menutupi pengalaman nyata pengguna di ponsel Android kelas menengah dengan jaringan 4G yang fluktuatif.

Kita membutuhkan kerangka evaluasi yang menjelaskan **kenapa** setiap angka bergerak: bagaimana kode di-bundle, di-transfer dengan [Brotli](../../05-lampiran/glosarium.md#brotli) atau Gzip, di-parse di main thread, di-render ulang saat pengguna berinteraksi, dan bertahan di heap browser selama sesi panjang.

> [!NOTE]
> **Transparansi benchmark:** Semua angka ukuran bundle (kB), skor CWV (ms/unitless), dan penggunaan memori (MB) di bawah adalah **estimasi ilustratif arsitektural** untuk memvisualisasikan trade-off relatif antar-pendekatan, **bukan** hasil uji laboratorium resmi lintas repositori. Gunakan metodologi reproduksibel di subbagian akhir Konsep untuk mengukur aplikasi Anda sendiri.

### Anatomi biaya performa lintas arsitektur

Performa web ditentukan oleh tiga lapisan yang saling memengaruhi: biaya jaringan (HTML, CSS, JS, dan data API), biaya CPU main thread (parsing, [hydration](../../05-lampiran/glosarium.md#hydration), rekonsiliasi atau [change detection](../../05-lampiran/glosarium.md#change-detection), dan [CRP](../../05-lampiran/glosarium.md#crp)), serta biaya memori jangka panjang (alokasi heap, listener, dan cache data).

```mermaid
flowchart LR
    A["Benchmark Frontend Jujur"] --> B["Biaya Jaringan"]
    A --> C["Biaya CPU & Interaksi"]
    A --> D["Stabilitas & Memori"]
    B --> B1["TTFB, HTML, CSS, Initial JS (Brotli/Gzip)"]
    B --> B2["RSC Payload, JSON API & Lazy Chunks"]
    C --> C1["Parse, Compile, Hydration / Bootstrap"]
    C --> C2["INP Tabel Padat & Form Validasi"]
    D --> D1["CLS dari Media, Font & Banner"]
    D --> D2["Heap Snapshot Pasca Navigasi Berulang"]
```

Mengoptimalkan satu cabang sering menggeser beban ke cabang lain. [RSC](../../05-lampiran/glosarium.md#rsc) di Next.js menekan ukuran JS browser, tetapi dapat menaikkan TTFB bila API upstream lambat atau membengkakkan payload RSC. Sebaliknya, [CSR](../../05-lampiran/glosarium.md#csr) di React + Vite menyajikan HTML shell dari CDN dengan TTFB rendah, tetapi menunda tampilan konten utama sampai JS dan fetch awal selesai. Sementara Angular 22 [Zoneless](../../05-lampiran/glosarium.md#zoneless) dengan [AOT](../../05-lampiran/glosarium.md#aot) membuang `Zone.js`, tetapi tetap membawa router, DI container, dan `HttpClient` sejak initial load.

### Estimasi ilustratif bundle size dan transfer cost

Perbandingan adil harus memakai fitur enterprise setara (shell navigasi, autentikasi, tabel filterable, form validasi, routing). Seluruh angka berikut adalah **estimasi ilustratif arsitektural** pada production build terkompresi Brotli/Gzip.

| Dimensi Bundle *(estimasi ilustratif arsitektural)* | React 19.3 + Vite 8 (AntreRapi) | Next.js 16.5 App Router (NusaMarket) | Angular 22 Zoneless (FinCore) |
|---|---|---|---|
| **Baseline runtime minimal** | ~45–65 kB (React + ReactDOM saja, sebelum router/query/UI). | ~75–110 kB (runtime client App Router + React). | ~55–85 kB (inti Angular 22 tanpa `Zone.js`). |
| **Initial JS enterprise (transfer)** | ~95–170 kB setelah router, query cache, validator, dan UI kit ditambah. | ~90–160 kB di route dominan [Server Component](../../05-lampiran/glosarium.md#server-component); naik ke 180 kB+ bila banyak [Client component](../../05-lampiran/glosarium.md#client-component) di root. | ~85–185 kB (rujukan lokal README lama FinCore: 303,82 kB raw / 82,99 kB transfer sebelum modul berat di-lazy-load). |
| **Payload data navigasi pertama** | HTML shell ~1–3 kB + JSON API terpisah setelah JS jalan. | HTML [SSR](../../05-lampiran/glosarium.md#ssr)/[PPR](../../05-lampiran/glosarium.md#ppr) ~15–60 kB + payload RSC serialisasi. | CSR: shell ~2–5 kB + JSON API; Hybrid SSR: HTML + [TransferState](../../05-lampiran/glosarium.md#transfer-state). |
| **[Code splitting](../../05-lampiran/glosarium.md#code-splitting) bawaan** | `React.lazy()` + dynamic `import()` di atas [Rolldown](../../05-lampiran/glosarium.md#rolldown)/[Oxc](../../05-lampiran/glosarium.md#oxc). | Otomatis per segmen route App Router + `next/dynamic`. | `loadComponent`/`loadChildren` serta `@defer` ([incremental hydration](../../05-lampiran/glosarium.md#incremental-hydration)). |
| **Risiko [tree-shaking](../../05-lampiran/glosarium.md#tree-shaking)** | Ketergantungan pihak ketiga dan barrel file ikon tanpa audit. | Library berat bocor ke file `"use client"`. | Modul UI besar (Material/CDK/chart) ter-import di root. |
| **Analisis & guard CI** | Visualizer Vite/Rolldown + `size-limit` atau skrip manifest. | Output `next build` + `@next/bundle-analyzer`. | `ng build --stats-json` + `budgets` di `angular.json`. |

React SPA tampak paling ringan di awal karena tidak menyertakan router, form engine, DI, maupun data fetcher. Begitu paket-paket itu ditambahkan pada aplikasi enterprise, total transfer size-nya biasanya berdekatan dengan Angular 22 Zoneless. Sementara keunggulan Next.js 16.5 bukan runtime client terkecil untuk dashboard tertutup, melainkan kemampuannya menahan kode rendering dokumen dan pemanggilan DAL di server (nol JS browser). Salah menempatkan `"use client"` di layout atas langsung menghapus keuntungan tersebut.

### Dampak arsitektur terhadap Core Web Vitals

Tabel ini merangkum pola **estimasi ilustratif arsitektural** pada jaringan 4G simulasi dan perangkat menengah.

| Metrik CWV *(estimasi ilustratif arsitektural)* | React 19.3 + Vite 8 (CSR) | Next.js 16.5 (SSR / PPR) | Angular 22 Zoneless (CSR+SW / SSR) |
|---|---|---|---|
| **TTFB (cold load)** | ~40–150 ms via CDN ([HTTP/2](../../05-lampiran/glosarium.md#http-2)/[HTTP/3](../../05-lampiran/glosarium.md#http-3)). | ~60–180 ms (cached/SSG) atau ~300–900 ms+ (dinamis tanpa cache). | CSR: ~40–150 ms; Hybrid SSR dinamis: ~250–800 ms. |
| **LCP publik (4G cold)** | ~2.400–4.200 ms (tunggu JS + fetch API). | ~1.400–2.400 ms (HTML siap lewat [streaming SSR](../../05-lampiran/glosarium.md#streaming-ssr)). | CSR: ~2.500–4.400 ms; Hybrid SSR + [event replay](../../05-lampiran/glosarium.md#event-replay): ~1.500–2.600 ms. |
| **Navigasi internal (warm)** | ~150–450 ms (app shell aktif). | ~150–550 ms (prefetch route & RSC payload). | ~120–400 ms (terutama bila [Service Worker](../../05-lampiran/glosarium.md#service-worker) aktif). |
| **INP tabel padat & filter** | ~80–180 ms ([React Compiler](../../05-lampiran/glosarium.md#react-compiler)/`useTransition`); >350 ms bila root re-render. | ~90–220 ms di Client island; rawan lonjakan saat hydration awal. | ~60–160 ms (local view check [Signal](../../05-lampiran/glosarium.md#signal) tanpa overhead [NgZone](../../05-lampiran/glosarium.md#ngzone)). |
| **CLS (target `<= 0.1`)** | Netral (~0.01–0.08 jika dimensi media/font dikunci). | Netral (~0.01–0.08; awasi tinggi fallback `<Suspense>`). | Netral (~0.01–0.08; awasi tinggi placeholder `@defer`). |

Ada tiga prinsip utama dari pola di atas:
- **TTFB vs LCP saling tarik:** SSR memutus waterfall CSR karena browser menerima HTML siap gambar lebih awal, tetapi SSR dinamis tanpa [Cache Components](../../05-lampiran/glosarium.md#cache-components) atau [ISR](../../05-lampiran/glosarium.md#isr) tetap lambat bila server menunggu tiga panggilan API upstream secara sekuensial.
- **INP ditentukan kualitas eksekusi kode:** Arsitektur [Fiber](../../05-lampiran/glosarium.md#fiber) ([concurrency](../../05-lampiran/glosarium.md#concurrency)) di React dan Signals Zoneless di Angular sama-sama membantu responsivitas, tetapi filter sinkron atas ribuan baris tanpa [Web Worker](../../05-lampiran/glosarium.md#web-worker) atau [Layout / Reflow](../../05-lampiran/glosarium.md#layout-reflow) berulang tetap menghancurkan INP di semua framework. Selain itu, halaman berbasis SSR juga rawan mengalami celah antara tampilan HTML dan kesiapan interaktivitas ketika script hydration masih memblokir main thread.
- **CLS adalah disiplin CSS/HTML:** Reservasi `width`/`height` gambar, ruang tetap untuk banner dinamis atau toast, dan stabilitas web font (`font-display: swap` dengan metrik fallback serasi) tidak diselesaikan otomatis oleh framework.

### Memory footprint dan pola kebocoran runtime

Dampak memori terasa nyata pada sesi kerja 6–8 jam di tab yang sama. Secara **estimasi ilustratif arsitektural**, steady-state JS heap aplikasi dashboard enterprise umumnya berada di kisaran 18–35 MB (React + Vite), 20–42 MB (Next.js dengan banyak Client island aktif), dan 20–38 MB (Angular 22 Zoneless, turun dibanding era `Zone.js`). Namun metrik yang paling krusial adalah **heap slope** pasca navigasi berulang:

- **React 19.3 + Vite 8:** Listener global, timer, atau SSE/WebSocket di `useEffect` tanpa cleanup dan [AbortController](../../05-lampiran/glosarium.md#abort-controller), serta `gcTime` TanStack Query terlalu panjang.
- **Next.js 16.5:** Client Router Cache atau store yang tidak di-reset saat logout, ditambah risiko server memory leak jika memakai `Map` module-level di Node.js tanpa TTL.
- **Angular 22 Zoneless:** Subscription RxJS tanpa `takeUntilDestroyed()` atau `refCount: true`, serta service singleton yang terus menampung array histori tanpa batas.

```ts
// Pseudo-code, tidak untuk dijalankan
// Disiplin cleanup lintas ekosistem untuk menahan heap slope

// React 19 / Next.js Client Component
useEffect(() => {
  const controller = new AbortController();
  const stream = connectQueueEvents({ signal: controller.signal });
  return () => {
    controller.abort();
    stream.close();
  };
}, [outletId]);

// Angular 22 Zoneless
queueEvents$
  .pipe(takeUntilDestroyed(this.destroyRef))
  .subscribe((event) => this.applyEvent(event));
```

### Metodologi pengukuran yang dapat direproduksi

Jalankan protokol lima langkah ini agar hasil benchmark Anda sah dan bisa diulang rekan tim:

1. **Production build dan kompresi nyata:** Jalankan `vite build`, `next build`, atau `ng build`, lalu sajikan lewat server lokal yang meniru Nginx/CDN dengan kompresi Brotli/Gzip dan header [Cache-Control](../../05-lampiran/glosarium.md#cache-control). Catat raw minified size (biaya parse CPU) sekaligus transfer size (biaya unduh jaringan).
2. **Audit komposisi bundle per ekosistem:**
   - **Vite 8 / Rolldown:** pakai plugin visualizer kompatibel Rollup/Rolldown untuk melacak chunk awal dan duplikasi dependency.
   - **Next.js 16.5 / Turbopack:** periksa ringkasan `next build` dan aktifkan `@next/bundle-analyzer` untuk membedakan kode server vs client.
   - **Angular 22:** jalankan `ng build --stats-json` untuk memeriksa komposisi metafile esbuild (atau `source-map-explorer` lokal dengan [source map](../../05-lampiran/glosarium.md#source-map) non-publik) dan verifikasi `budgets` di `angular.json`.
3. **Lab testing (Lighthouse & WebPageTest):** Jalankan Lighthouse di mode Incognito tanpa ekstensi sebanyak 5–7 run lalu ambil nilai **median**, karena satu kali run sangat dipengaruhi fluktuasi CPU lokal dan noise jaringan. Perlu dipahami bahwa Lighthouse bersifat sintetis dan sangat baik untuk mendeteksi regresi sebelum rilis, namun tidak menangkap variasi perangkat nyata maupun interaksi panjang pengguna. Gunakan WebPageTest dengan lokasi uji dekat Indonesia (misalnya Singapura), profil jaringan 4G seluler, dan CPU throttling 4x untuk membaca filmstrip visual, waterfall HTTP/2 atau HTTP/3, serta distribusi Total Blocking Time terhadap proses parse, kompilasi, dan hydration.
4. **Field data (CrUX & RUM):** Untuk halaman publik bertrafik cukup, pantau **CrUX** (persentil ke-75 selama jendela 28 hari dari pengguna Chrome nyata) untuk mengonfirmasi apakah perubahan arsitektur benar-benar memperbaiki pengalaman lapangan. Untuk portal internal tertutup yang tidak terindeks CrUX, bangun [RUM](../../05-lampiran/glosarium.md#rum) ringan menggunakan library `web-vitals` yang mengirim event LCP, INP, CLS, dan TTFB beserta header `traceparent` [OpenTelemetry](../../05-lampiran/glosarium.md#opentelemetry) ke observability backend tanpa menyertakan PII. Saat membaca ketimpangan antara angka lab dan lapangan, cek dulu apakah ada segmen pengguna yang datang dari browser webview in-app, perangkat ber-RAM kecil, atau rute yang paling sering mengalami cache miss.
5. **Audit memori tiga Heap Snapshot:** Di Chrome DevTools, picu garbage collection lalu ambil Snapshot 1 (baseline). Lakukan 10 siklus navigasi penuh, bersihkan GC, ambil Snapshot 2. Ulangi 10 siklus lagi untuk Snapshot 3 guna mendeteksi detached DOM, closure, atau listener yang terus bertahan. Untuk CPU render, pakai [React DevTools Profiler](../../05-lampiran/glosarium.md#react-devtools-profiler) atau Angular DevTools.

```bash
# Pseudo-code, tidak untuk dijalankan
# Contoh alur perintah reproduksibel audit lokal
pnpm --filter antrerapi-console build
npx lighthouse http://localhost:4173 --preset=perf --output=json

ANALYZE=true pnpm --filter nusamarket build
pnpm --filter fincore-portal exec ng build --configuration=production --stats-json
```

### Contoh konfigurasi budget lintas stack

Penegakan [bundle budget](../../05-lampiran/glosarium.md#bundle-budget) wajib berjalan otomatis di CI agar regresi tertahan sebelum masuk branch utama.

```ts
// Pseudo-code, tidak untuk dijalankan
// Angular 22 (angular.json)
{
  "budgets": [
    { "type": "initial", "maximumWarning": "350kB", "maximumError": "500kB" },
    { "type": "anyComponentStyle", "maximumWarning": "8kB", "maximumError": "16kB" }
  ]
}

// Next.js 16.5 (next.config.ts)
import withBundleAnalyzer from '@next/bundle-analyzer';
export default withBundleAnalyzer({ enabled: process.env.ANALYZE === 'true' })({
  reactStrictMode: true,
});

// React + Vite 8 (skrip check CI berbasis transfer Gzip/Brotli)
import { gzipSync } from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
const totalGzipKb = readdirSync('dist/assets')
  .filter((f) => f.endsWith('.js'))
  .reduce((sum, f) => sum + gzipSync(readFileSync(`dist/assets/${f}`)).byteLength / 1024, 0);
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu ukur dan tegakkan budget memakai **transfer size terkompresi (Brotli atau Gzip)** dari production build, pisahkan batas `initial` chunk dari `lazy` chunk, dan pasangkan uji lab sintetis (median 5–7 run dengan throttling 4G/CPU) dengan data lapangan CrUX/RUM pada persentil ke-75. Angka raw dev bundle atau satu kali run Lighthouse tidak sah menjadi dasar keputusan rilis.

Terapkan lima disiplin berikut secara konsisten di tim:

1. **Pisahkan anggaran shell, fitur berat, dan media.** Jangan menyamakan budget halaman login dengan modul grafik analitik. Tetapkan batas terpisah untuk initial JS, lazy chunk, payload RSC/API, CSS, dan gambar hero AVIF/WebP.
2. **Audit delta dependency pada setiap Pull Request.** Library kecil seperti formatter tanggal atau paket ikon sering menyumbang regresi terbesar akibat sub-dependensi yang tidak ter-tree-shake.
3. **Jaga batas client dan server tetap ramping.** Di Next.js 16.5, dorong `"use client"` sedalam mungkin ke komponen daun. Di Angular 22 hybrid, manfaatkan `@defer` dengan placeholder setinggi konten final agar CLS terjaga.
4. **Berantas bottleneck TTFB sebelum micro-optimization JS.** Pada halaman SSR, memangkas 5 kB JavaScript tidak terasa jika server masih menahan respons 1.200 ms akibat query N+1 atau absennya `Cache-Control` / `stale-while-revalidate`.
5. **Uji interaksi dan memori dalam kondisi padat.** Profiling INP harus dilakukan saat tabel terisi ratusan baris; aktifkan virtualization dan pindahkan ekspor CSV atau sorting besar ke Web Worker. Jalankan audit tiga Heap Snapshot sebelum rilis mayor.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menyalahkan framework atau merencanakan migrasi saat LCP, INP, atau ukuran bundle memburuk—padahal akar masalahnya adalah [barrel file](../../05-lampiran/glosarium.md#barrel-file) raksasa yang merusak tree-shaking, waterfall API berlapis, media tanpa dimensi eksplisit, atau ketiadaan cleanup memori.

### 1. Benchmark "Hello World" atau dev bundle tanpa kompresi

- **Keputusan salah:** Membandingkan folder `dist/` proyek kosong atau payload dev server tanpa Brotli/Gzip.
- **Akibatnya:** Bias terhadap framework dengan fitur bawaan paling sedikit dan gagal memotret biaya nyata router, state management, form, serta autentikasi.
- **Pendekatan benar:** Bandingkan vertical slice berfitur setara pada mode production terkompresi dengan metrik jaringan, CPU, dan memori sekaligus.

### 2. Menyalahkan engine rendering atas LCP lambat akibat waterfall dan media

- **Keputusan salah:** Menganggap SSR atau CSR terlalu lambat padahal halaman memuat gambar hero 1,8 MB tanpa `fetchpriority="high"`, font tanpa `font-display: swap`, dan 4 request API berurutan.
- **Akibatnya:** Waktu tim terbuang pada migrasi arsitektur sementara bottleneck utama tidak tersentuh.
- **Pendekatan benar:** Periksa Network Waterfall dulu, paralelkan request independen (`Promise.all` atau `forkJoin`), kunci dimensi `width`/`height`, dan kompres media ke AVIF/WebP.

### 3. Menganggap RSC otomatis nol biaya client dan memori server

- **Keputusan salah:** Menaruh `"use client"` di layout root dan meneruskan seluruh objek DTO backend ke Client Component, serta menyimpan cache per pengguna di `Map` module-level Node.js.
- **Akibatnya:** Seluruh subtree ikut masuk ke bundle browser, payload RSC membengkak, hydration memperlambat INP, dan memori proses server bocor seiring waktu.
- **Pendekatan benar:** Petakan DTO seminimal mungkin di DAL, dorong `"use client"` ke komponen daun, dan pakai mekanisme cache resmi ber-TTL.

### 4. Mengabaikan lifecycle cleanup pada sesi panjang

- **Keputusan salah:** Memasang listener global atau subscription RxJS tanpa cleanup serta menyimpan seluruh riwayat event real-time tanpa batas buffer.
- **Akibatnya:** Heap terus naik di tablet atau laptop operasional hingga memicu lag GC dan risiko out-of-memory crash.
- **Pendekatan benar:** Gunakan cleanup deterministik dan batasi ukuran buffer ([backpressure](../../05-lampiran/glosarium.md#backpressure)).

```ts
// Pseudo-code, tidak untuk dijalankan
// SALAH: listener & subscription bocor
useEffect(() => {
  window.addEventListener('resize', () => syncPanel());
}, []);
this.txStream$.subscribe((item) => this.items.update((list) => [item, ...list]));

// BENAR: cleanup deterministik & batas buffer
useEffect(() => {
  const onResize = () => syncPanel();
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}, []);
this.txStream$
  .pipe(takeUntilDestroyed(this.destroyRef))
  .subscribe((item) => this.items.update((list) => [item, ...list].slice(0, 200)));
```

## Di dunia nyata

Dalam ekosistem aplikasi Indonesia, target performa wajib disesuaikan dengan perangkat, jaringan, dan model bisnis masing-masing produk:

- **AntreRapi Console (`PT Antre Rapi Nusantara`, `*.antrerapi.test` — React 19.3 + Vite 8 + TypeScript 7.0 strict):** Dipakai staf cabang di tablet atau laptop sepanjang shift 8–12 jam (warm session dominan, tanpa kebutuhan SEO). Arsitektur CSR dari CDN statis sangat cocok; fokus utamanya adalah heap slope datar dan INP rendah saat event antrean SSE/WebSocket mengalir deras. Terapkan backpressure buffer, cleanup `AbortController`, dan `React.lazy()` untuk laporan berat.
- **NusaMarket (`PT Nusa Niaga Digital`, `*.nusamarket.test` — Next.js 16.5 App Router + React 19.3 + TypeScript 7.0 strict):** Pembeli mobile datang dari jaringan 4G fluktuatif menuju halaman katalog publik. Cold load LCP, CLS `<= 0.1`, dan TTFB stabil berdampak langsung pada konversi. Server Components dan Cache Components/PPR unggul di sini, tetapi tim wajib mengaudit ukuran payload RSC dan menekan Client island pada halaman produk agar hemat kuota pengguna.
- **FinCore Portal (`Bank Nusantara Digital`, `*.fincore.test` — Angular 22 Zoneless + TypeScript 6.0 strict):** Portal korporasi Maker-Checker menuntut INP stabil pada tabel transaksi padat dan keamanan sesi ketat. Catatan angka historis README lama (`303.82 kB` raw / `82.99 kB` estimated transfer) hanyalah **estimasi ilustratif arsitektural** build awal yang wajib diukur ulang tiap rilis dengan `ng build --stats-json`. Penegakan `budgets` bawaan di `angular.json`, lazy chunk fitur transfer/approval grid, dan `takeUntilDestroyed()` menjaga performa sekaligus isolasi data saat logout.
- **Realitas tim engineering di Indonesia:** Selain keragaman perangkat Android RAM 3–4 GB dan variasi latensi seluler antar-pulau, biaya egress CDN serta compute SSR dihitung nyata dalam rupiah. Penambahan 200 kB aset JavaScript yang tidak di-tree-shake atau kesalahan menonaktifkan cache SSR pada trafik jutaan kunjungan per bulan langsung menekan margin infrastruktur. Karena itu, budaya review arsitektur berbasis bukti terukur—membedakan target operasional dari **estimasi ilustratif arsitektural**—jauh lebih bernilai daripada sekadar mengikuti tren pergantian framework setiap tahun.

## Latihan

1. **`[Dasar]` Audit raw vs transfer size dan budget CI**
   Jalankan production build pada satu proyek Vite 8, Next.js 16.5, atau Angular 22 milik Anda. Catat raw size dan transfer size Gzip/Brotli untuk initial chunk dan minimal dua lazy chunk, lalu pasang satu aturan budget otomatis.
   - *Kriteria selesai:* Tersedia tabel pengukuran lokal lengkap dengan perintah build dan versi dependensi, serta bukti aturan budget gagal ketika ambang sengaja diturunkan.

2. **`[Menengah]` Diagnosis LCP cepat tetapi INP lambat**
   Analisis skenario halaman dengan LCP < 2,5 detik namun INP > 400 ms saat filter tabel diklik. Susun masing-masing satu hipotesis akar masalah beserta rencana verifikasi trace dan perbaikan arsitektural untuk React 19.3, Next.js 16.5, dan Angular 22 Zoneless.
   - *Kriteria selesai:* Tiap hipotesis menyebut indikator trace DevTools yang konkret (Long Task, Layout/Reflow, Hydration, atau commit render berulang) serta satu perbaikan terukur (virtualization, `useTransition`, penyempitan `"use client"`, atau `@defer`).

3. **`[Menengah]` Audit retensi memori tiga Heap Snapshot**
   Jalankan 10–20 siklus navigasi berulang pada halaman bertabel atau stream real-time memakai prosedur tiga Heap Snapshot di Chrome DevTools dengan garbage collection manual.
   - *Kriteria selesai:* Tercatat angka heap Snapshot 1, 2, dan 3, daftar tipe objek yang bertahan (detached DOM, closure, listener, atau subscription), serta rekomendasi cleanup sesuai framework yang diuji.

4. **`[Tantangan]` ADR arsitektur performa lintas tiga stack**
   Tulis [ADR](../../05-lampiran/glosarium.md#adr) 1–2 halaman untuk satu produk baru dengan menyandingkan React 19.3 + Vite 8, Next.js 16.5, dan Angular 22 Zoneless, lengkap dengan target CWV p75, strategi cache, batas transfer bundle, dan pemisahan jelas antara target operasional vs **estimasi ilustratif arsitektural**.
   - *Kriteria selesai:* ADR mencakup Konteks, Opsi yang Dipertimbangkan, Keputusan & Trade-off, Rencana Pengukuran Reproduksibel (Lighthouse/WebPageTest/CrUX/analyzer), serta minimal satu risiko performa dan mitigasinya.

## Ringkasan

- Semua angka bundle size, skor CWV, dan memori dalam modul ini adalah **estimasi ilustratif arsitektural**; keputusan rilis harus bersumber dari pengukuran ulang production build aktual.
- Benchmark jujur mengevaluasi tiga lapisan sekaligus: biaya jaringan (TTFB, transfer Brotli/Gzip, payload RSC/API), biaya CPU (parse, hydration, INP), dan retensi memori jangka panjang.
- React 19.3 + Vite 8 unggul pada shell fleksibel dan warm navigation cepat, tetapi total bundle enterprise-nya cepat mendekati Angular 22 begitu library pendukung ditambahkan.
- Next.js 16.5 unggul pada cold load LCP publik via Server Components dan SSR/PPR, dengan syarat TTFB server, payload RSC, dan batas `"use client"` dijaga disiplin.
- Angular 22 Zoneless memangkas `Zone.js` untuk baseline lebih ringan, INP kompetitif lewat Signals, dan `budgets` bawaan `angular.json`.
- Metodologi reproduksibel menggabungkan visualizer resmi tiap stack, median Lighthouse/WebPageTest pada profil 4G, data lapangan CrUX/RUM p75, serta uji tiga Heap Snapshot.
- Mayoritas masalah performa di production berasal dari barrel file, waterfall API, media tanpa dimensi, dan ketiadaan cleanup, bukan batas keras framework.

## Referensi resmi

- [web.dev: Core Web Vitals](https://web.dev/articles/vitals)
- [Chrome for Developers: Chrome User Experience Report (CrUX)](https://developer.chrome.com/docs/crux)
- [Chrome for Developers: Fix Memory Problems with DevTools](https://developer.chrome.com/docs/devtools/memory-problems)
- [MDN Web Docs: Web Performance](https://developer.mozilla.org/en-US/docs/Web/Performance)
- [React Docs: Render and Commit](https://react.dev/learn/render-and-commit)
- [Vite Docs: Building for Production](https://vite.dev/guide/build)
- [Next.js Docs: Package Bundling & Bundle Analyzer](https://nextjs.org/docs/app/guides/package-bundling)
- [Next.js Docs: Analytics & Speed Insights](https://nextjs.org/docs/app/guides/analytics)
- [Angular Docs: Configuring Size Budgets](https://angular.dev/tools/cli/build#configuring-size-budgets)
- [Angular Docs: Runtime Performance](https://angular.dev/best-practices/runtime-performance)

---

**Navigasi:** [← P07 · Testing, DX & Build Toolchain](../P07-testing-dx-dan-build-toolchain/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P09 · Scorecard & ADR: Kapan Memilih yang Mana →](../P09-scorecard-dan-adr-kapan-memilih-yang-mana/README.md)
