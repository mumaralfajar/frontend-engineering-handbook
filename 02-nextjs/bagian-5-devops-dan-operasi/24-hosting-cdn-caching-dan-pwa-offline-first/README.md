# Modul 24 · Hosting, CDN Caching & PWA Offline-First

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian V:** DevOps & operasi · **Level:** Lanjut · **Estimasi:** ±5 jam
> **Prasyarat:** Memahami containerization `standalone` (Modul 22) serta strategi caching Next.js.

Modul ini memandu Anda merancang topologi hosting Next.js 16 (platform terkelola dibanding kontainer Node.js `standalone` di balik reverse proxy dan CDN), menyetel header [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) yang akurat bagi katalog publik maupun rute sensitif, serta membangun arsitektur [PWA](../../../05-lampiran/glosarium.md#pwa) offline-first berbasis [Service Worker](../../../05-lampiran/glosarium.md#service-worker) (pola Serwist) yang ketat mengecualikan data terautentikasi.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membandingkan topologi hosting Next.js (platform terkelola seperti Vercel dibanding klaster kontainer Node.js `standalone` di balik Nginx, Cloudflare, atau CloudFront) beserta implikasinya terhadap konsistensi cache, [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr), dan invalidasi lintas replika.
2. Mengonfigurasi header [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) (`public, max-age=31536000, immutable`, `public, s-maxage, stale-while-revalidate`, dan `private, no-store`) serta memahami interaksinya dengan [ETag](../../../05-lampiran/glosarium.md#etag) dan [Vary header](../../../05-lampiran/glosarium.md#vary-header).
3. Merancang dan menerapkan [PWA](../../../05-lampiran/glosarium.md#pwa) offline-first di App Router melalui `src/app/manifest.ts`, halaman cadangan `/offline`, registrasi [Service Worker](../../../05-lampiran/glosarium.md#service-worker) sisi client, dan aturan routing ala Serwist/[Workbox](../../../05-lampiran/glosarium.md#workbox) yang mem-bypass `/api/auth`, `/checkout`, `/api/private`, serta seluruh request non-`GET`.
4. Mengamankan batas cache bersama terhadap risiko cache poisoning dan kebocoran data pribadi (PII) ketika sebuah respons mengandung `Set-Cookie` atau bergantung pada header `Authorization`.
5. Mengaudit konfigurasi kebijakan cache CDN, validitas Web App Manifest, dan ketahanan alur offline fallback secara otomatis menggunakan Vitest.

## Konsep

### Masalah yang diselesaikan

Pada development lokal, kompleksitas jaringan tersembunyi di balik `localhost:3000`: satu proses Node.js, latensi hampir nol, tanpa proxy bersama, dan koneksi yang jarang terputus. Saat aplikasi seperti NusaMarket (`www.nusamarket.test`) dibuka ke publik, tiga masalah struktural langsung muncul.

Pertama, lonjakan trafik pada katalog SEO-critical dan artikel review dapat membebani origin Node.js jika setiap request me-render ulang Server Component dari nol. Tanpa CDN caching yang tepat, [TTFB](../../../05-lampiran/glosarium.md#ttfb) dan [LCP](../../../05-lampiran/glosarium.md#lcp) memburuk. Sebaliknya, caching agresif tanpa batas jelas dapat menyimpan sesi pengguna A di edge lalu menyajikannya ke pengguna B.

Kedua, perilaku platform terkelola berbeda dari self-hosted. Di platform terkelola, [ISR](../../../05-lampiran/glosarium.md#isr), [Cache Components](../../../05-lampiran/glosarium.md#cache-components), dan invalidasi tag otomatis tersambung ke edge. Pada kontainer Docker `standalone`, Nginx atau Cloudflare hanya mematuhi header HTTP standar yang dikirim aplikasi Anda.

Ketiga, kualitas jaringan pengguna di Indonesia tidak seragam. Tanpa arsitektur PWA offline-first yang terkendali, gangguan sinyal memunculkan layar error browser. Namun jika Service Worker ditulis sembarangan, ia bisa menahan HTML `/checkout` lama atau status login usang setelah logout. Modul ini menyatukan ketiganya dalam kebijakan caching berlapis yang eksplisit dan dapat diuji.

### Topologi hosting: Platform terkelola vs self-hosted `standalone`

Keputusan hosting untuk Next.js 16 bukanlah sekadar perbandingan harga komputasi per jam, melainkan keputusan arsitektur tentang siapa yang mengelola koordinasi cache, routing edge, dan siklus hidup deployment.

Pada **platform terkelola** (seperti Vercel), CDN, fungsi server, dan invalidasi terdistribusi berada dalam satu bidang kontrol. Pemanggilan `revalidateTag()` atau `updateTag()` otomatis tersebar ke seluruh edge PoP, sementara kompresi [Brotli](../../../05-lampiran/glosarium.md#brotli), [HTTP/3](../../../05-lampiran/glosarium.md#http-3)/[QUIC](../../../05-lampiran/glosarium.md#quic), [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr), dan [PPR](../../../05-lampiran/glosarium.md#ppr) aktif secara bawaan. Trade-off-nya adalah vendor lock-in, biaya bandwidth pada skala besar, serta keterbatasan residensi server domestik.

Pada **self-hosted `standalone`** di dalam Docker (Modul 22), Anda memperoleh kendali penuh atas lokasi data center, jaringan privat, dan biaya, tetapi tiga tanggung jawab operasional berpindah ke tim Anda:

1. **Konsistensi cache antar replika.** Secara default, Next.js menyimpan ISR dan Data Cache di sistem berkas lokal tiap kontainer. Pada klaster multi-replika, invalidasi di pod A tidak diketahui pod B–D sehingga pengguna bisa melihat harga berbeda. Gunakan custom `cacheHandler` bersama (misalnya Redis) di production.
2. **Buffering reverse proxy.** [Streaming SSR](../../../05-lampiran/glosarium.md#streaming-ssr) bergantung pada pengiriman chunk bertahap. Matikan buffering Nginx (`X-Accel-Buffering: no`) agar kerangka UI tidak tertahan sampai komponen terlambat selesai.
3. **Header cache eksplisit untuk CDN.** Cloudflare, CloudFront, atau Fastly tidak membaca `.next/cache`; mereka hanya mematuhi `Cache-Control`, `CDN-Cache-Control`, `ETag`, `Vary`, serta API purge tag.

| Aspek Arsitektur | Platform Terkelola | Self-Hosted `standalone` + CDN Eksternal |
| :--- | :--- | :--- |
| Invalidasi tag & ISR | Terdistribusi otomatis lintas edge PoP | Membutuhkan shared `cacheHandler` (misalnya Redis) dan API purge CDN |
| Header `Cache-Control` | Diatur otomatis oleh framework, bisa di-override | Wajib eksplisit pada `next.config.ts` dan setiap [Route Handler](../../../05-lampiran/glosarium.md#route-handler) |
| Streaming SSR / Suspense | Didukung tanpa konfigurasi proxy manual | Wajib memastikan reverse proxy tidak mem-buffer chunk HTML |
| Optimasi gambar & font | Terkelola bawaan | Perlu kapasitas CPU/memori memadai atau CDN gambar terpisah |
| Kepatuhan jaringan privat & biaya | Terbatas opsi VPC / biaya berbasis pemakaian | Kendali penuh atas residensi data, VPC privat, dan anggaran tetap |
| Beban operasional tim | Rendah | Tinggi (patching runtime, TLS, autoscaling, observabilitas cache) |

Sebagai aturan praktis bagi NusaMarket, pilih platform terkelola apabila fokus tim masih memvalidasi fitur produk dan tidak ada kewajiban residensi data ketat. Pilih arsitektur self-hosted `standalone` di balik CDN apabila trafik sudah stabil berskala besar, membutuhkan akses langsung ke jaringan internal pembayaran, atau menuntut isolasi infrastruktur penuh.

### Arsitektur cache berlapis dan semantik header HTTP

Kesalahan paling sering saat melakukan debugging performa atau bug data usang adalah menganggap "cache" sebagai satu kotak tunggal. Pada kenyataannya, setiap request HTTP di aplikasi Next.js modern melewati hingga empat lapisan cache berbeda sebelum benar-benar menyentuh layanan backend atau database.

```mermaid
flowchart LR
    U["Browser Pengguna"] --> SW["Service Worker (Cache Storage)"]
    SW -->|"Bypass auth/checkout atau cache miss"| BC["Browser HTTP Cache"]
    BC -->|"Stale / miss"| CDN["CDN Edge Cache (Cloudflare / CloudFront)"]
    CDN -->|"Origin miss"| NX["Next.js Server (Standalone / Route Handler)"]
    NX --> DC["Shared Cache / Backend API"]
    NX -->|"Cache-Control + ETag + Vary"| CDN
    CDN --> BC
    BC --> SW
    SW --> U
```

Setiap lapisan memiliki pemilik, cakupan berbagi (shared vs private), dan mekanisme invalidasi yang berbeda. Memahami perbedaan ini mencegah Anda men-debug lapisan yang salah saat harga kopi Arabika Gayo di layar masih menampilkan angka lama padahal API backend sudah diperbarui.

- **Service Worker Cache Storage** hidup di sisi browser pengguna, sepenuhnya dikendalikan oleh kode JavaScript Anda (`public/sw.js`). Cache ini tidak otomatis tunduk pada `Cache-Control` HTTP kecuali Anda menulis logika untuk membacanya. Karena bersifat programatis, lapisan inilah yang memungkinkan halaman `/offline` tampil bahkan ketika kabel jaringan terputus.
- **Browser HTTP Cache** dikelola langsung oleh mesin browser per pengguna (private cache). Ia menghormati direktif `max-age`, `immutable`, `no-cache`, dan `no-store`, serta dapat melakukan revalidasi bersyarat menggunakan [ETag](../../../05-lampiran/glosarium.md#etag) dan header `If-None-Match` agar server cukup membalas `304 Not Modified` tanpa tubuh respons penuh.
- **CDN Edge Cache** adalah **shared cache** yang melayani jutaan pengguna berbeda sekaligus dari lokasi geografis terdekat. Karena dipakai bersama, direktif `s-maxage` (shared max-age) berlaku di sini dan menimpa nilai `max-age` khusus bagi CDN. Inilah alasan mengapa `public, max-age=0, s-maxage=60, stale-while-revalidate=300` atau `public, s-maxage=60, stale-while-revalidate=300` sangat kuat: CDN boleh menyimpan salinan selama 60 detik, sementara browser dapat lebih agresif memvalidasi perubahan.
- **Server / Framework Cache** berada di belakang CDN (Data Cache, `use cache` di Next.js 16, atau Redis internal). Invalidasi di lapisan ini sangat cepat dikendalikan aplikasi lewat tag, tetapi tidak berguna apabila CDN di depannya tetap menyimpan salinan lama hingga TTL habis.

Mari kita bedah arti persis setiap direktif [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) yang relevan bagi NusaMarket:

| Kategori Rute / Aset | Header `Cache-Control` | Perilaku di Browser & CDN |
| :--- | :--- | :--- |
| `/_next/static/*` | `public, max-age=31536000, immutable` | Nama berkas mengandung hash isi (content hash). Browser dan CDN menyimpannya selama 1 tahun penuh dan tidak pernah mengirim request revalidasi meski pengguna menekan tombol refresh. |
| `/api/v1/public-catalog` | `public, s-maxage=60, stale-while-revalidate=300` | CDN menyimpan respons katalog publik sebagai fresh selama 60 detik. Pada detik ke-61 hingga ke-360, CDN tetap langsung menyajikan salinan lama agar TTFB rendah sambil mengambil pembaruan dari origin di latar belakang. |
| Halaman editorial / katalog default | `public, s-maxage=30, stale-while-revalidate=120` | Memberikan kompromi seimbang antara kesegaran stok/artikel dan perlindungan origin terhadap lonjakan trafik serentak. |
| `/sw.js` | `no-cache, no-store, must-revalidate` | Mencegah browser maupun CDN mengunci pengguna pada script Service Worker usang yang berpotensi rusak. |
| `/api/auth/*`, `/checkout/*`, `/api/private/*` | `private, no-store` | Melarang keras CDN maupun cache disk browser menyimpan salinan respons karena mengandung sesi, data pribadi, atau nominal transaksi pengguna. |

Perbedaan penting yang sering disalahpahami adalah `no-cache` vs `no-store`. Direktif `no-cache` tetap boleh menyimpan salinan asalkan selalu divalidasi ulang (misalnya via `ETag`) sebelum dipakai. Sebaliknya, `no-store` melarang penyimpanan salinan di mana pun—memori CDN, proxy, maupun disk browser—sehingga wajib bagi pembayaran QRIS, riwayat pesanan, dan token sesi.

Direktif `stale-while-revalidate` (SWR) juga meredam risiko [thundering herd](../../../05-lampiran/glosarium.md#thundering-herd). Saat cache katalog kedaluwarsa di detik ke-61, CDN tetap menyajikan salinan lama secara instan sementara satu request pembaruan di latar belakang dikirim ke origin (request coalescing). Sementara itu, header [Vary](../../../05-lampiran/glosarium.md#vary-header) aman dipakai untuk `Accept-Encoding` atau `Origin`, namun hindari `Vary: Cookie` atau `Vary: User-Agent` karena kardinalitas tingginya menghancurkan cache hit ratio. Pisahkan data publik bebas cookie dari endpoint privat bertanda `private, no-store`.

### Batas keamanan cache dan kepatuhan UU PDP

Pada aplikasi e-commerce yang memproses identitas pengguna dan transaksi Rupiah, kesalahan konfigurasi cache bukan sekadar bug fungsional—ia adalah insiden keamanan dan pelanggaran kepatuhan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (Undang-Undang Perlindungan Data Pribadi).

Ada dua mekanisme kegagalan klasik yang wajib dipahami seluruh engineer frontend dan DevOps:

1. **Web Cache Poisoning di CDN.** Jika sebuah [Route Handler](../../../05-lampiran/glosarium.md#route-handler) membaca `Cookie` atau `Authorization` namun mewarisi `Cache-Control: public, s-maxage=60`, CDN menganggap URL `/api/cart` sama untuk semua orang. Data alamat dan tagihan Budi bisa disajikan kepada Siti. Prinsip mutlaknya: **respons dengan `Set-Cookie`, `cookies()`, atau `Authorization` dilarang memakai `Cache-Control: public`.**
2. **Stale Auth State di Cache Lokal / Service Worker.** Bahkan tanpa CDN, cache lokal pada perangkat bersama dapat mengekspos data pribadi jika `/checkout`, `/akun`, atau `/api/auth/session` tersimpan di Cache Storage. Saat logout, bersihkan juga cache dinamis dan entri sensitif di [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb).

Untuk mengurangi beban audit manusia, kita dapat menegakkan kontrak ini secara otomatis lewat dua lapis pertahanan:
- **Invarian kode di level policy:** satu fungsi terpusat (seperti `resolveCdnCacheControl` dan `isAuthBypassRoute`) menentukan header dan aturan bypass, bukan string literal yang tersebar di puluhan file.
- **Safety gate di test dan pipeline CI:** fungsi pemeriksa (seperti `assertSafeCacheHeaders` pada Latihan 4) menggagalkan test atau smoke check jika ada endpoint yang mengombinasikan `Set-Cookie` dengan direktif `public`.

### Arsitektur PWA offline-first di App Router (pola Serwist)

Progressive Web App ([PWA](../../../05-lampiran/glosarium.md#pwa)) di Next.js 16 App Router bertumpu pada empat pilar:

- **Web App Manifest (`src/app/manifest.ts`)** menghasilkan `/manifest.webmanifest` terketik `MetadataRoute.Manifest` dengan `name`, `start_url`, `display: 'standalone'`, warna tema, serta ikon `192x192` dan `512x512`.
- **Halaman cadangan `/offline` (`src/app/offline/page.tsx`)** yang ringan, bebas fetch eksternal, dan di-precache saat instalasi Service Worker.
- **Registrasi sisi client (`src/components/service-worker-register.tsx`)** bertanda `'use client'` yang hanya mendaftarkan `/sw.js` pada `NODE_ENV === 'production'` agar tidak mengganggu HMR development.
- **Router strategi (`public/sw.js`)** mengikuti pola Serwist/[Workbox](../../../05-lampiran/glosarium.md#workbox), diimplementasikan secara zero-dependency di lab ini agar alurnya transparan:

```mermaid
flowchart LR
    A["Fetch Event di Browser"] --> B{"Service Worker sw.js"}
    B -->|"Method non-GET"| C["Network-Only (Bypass)"]
    B -->|"/api/auth, /checkout, /api/private"| C
    B -->|"/_next/static/*, /icons/*, /offline"| D["Cache-First (Immutable / Shell)"]
    B -->|"Navigasi Halaman HTML (mode: navigate)"| E["Network-First dengan Fallback /offline"]
```

Setiap strategi memiliki alasan teknis dan trade-off spesifik:

- **`network-only` (Bypass penuh):** wajib menjadi pemeriksaan **paling atas** di handler `fetch`. Digunakan untuk seluruh method mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) karena mutasi tidak idempotent secara default dan tidak boleh dibalas dari cache. Digunakan juga untuk `/api/auth`, `/checkout`, dan `/api/private` agar status sesi, keranjang, dan kode pembayaran QRIS selalu berasal langsung dari server terbaru.
- **`cache-first`:** tepat untuk aset statis yang di-hash (`/_next/static/*`), ikon manifest (`/icons/*`), dan shell `/offline`. Apabila entri sudah tersedia di Cache Storage, Service Worker langsung mengembalikannya tanpa menyentuh jaringan sehingga pemuatan ulang terasa instan.
- **`network-first` dengan fallback `/offline`:** paling cocok untuk navigasi dokumen HTML (`request.mode === 'navigate'`). Pengguna yang sedang online selalu mendapatkan harga produk, stok terbaru, dan artikel editorial terkini. Jika koneksi terputus atau timeout jaringan terjadi, blok `.catch()` menyajikan halaman `/offline` yang telah di-precache.

Ada satu nuansa krusial khusus **Next.js App Router**: navigasi client-side antar-rute `<Link>` tidak selalu memicu `request.mode === 'navigate'` karena Next.js melakukan fetch data [RSC](../../../05-lampiran/glosarium.md#rsc) payload menggunakan header `RSC: 1` dan query string `?_rsc=...`. Apabila Anda menambahkan runtime caching untuk seluruh request `GET` di masa depan (misalnya memakai `StaleWhileRevalidate`), pastikan Anda memperlakukan request RSC payload secara hati-hati dan memisahkan nama cache berdasarkan versi build. Mencampur payload RSC dari deployment versi baru dengan chunk JavaScript versi lama dapat memicu hydration error atau crash di runtime client.

### Koordinasi deployment, versi aset, dan siklus hidup Service Worker

Salah satu penyebab insiden paling membingungkan di arsitektur Next.js + CDN + PWA adalah **version skew** saat proses deployment berlangsung. Bayangkan NusaMarket baru saja merilis versi `v2.4.0` menggantikan `v2.3.0`. Pengguna yang tab browser-nya masih terbuka sejak pagi masih memegang HTML `v2.3.0` yang mereferensikan chunk `/_next/static/chunks/old-hash.js`. Jika CDN atau rolling deployment langsung menghapus berkas statis lama begitu kontainer baru aktif, pengguna tersebut akan mengalami error `404 ChunkLoadError` ketika menekan menu navigasi.

Ada tiga praktik arsitektural untuk mencegah masalah ini:

1. **Pertahankan aset statis lama selama jendela transisi.** Saat mengunggah `/_next/static/*` ke objek penyimpanan CDN (S3/R2/GCS), gunakan mode append alih-alih menghapus folder versi sebelumnya seketika. Karena setiap berkas memiliki content hash unik, aset `v2.3.0` dan `v2.4.0` dapat hidup berdampingan tanpa konflik selama 7–14 hari.
2. **Jangan pernah meng-cache `/sw.js` secara agresif.** File `sw.js` adalah pengendali utama seluruh strategi cache di perangkat pengguna. Dengan header `Cache-Control: no-cache, no-store, must-revalidate`, browser akan selalu memeriksa pembaruan byte-per-byte setiap kali pengguna membuka atau menavigasi situs.
3. **Naikkan nama cache secara deterministik dan bersihkan versi usang.** Pada contoh lab kita memakai `const SHELL_CACHE = 'nusamarket-shell-v1';`. Di production, nama cache sebaiknya menyertakan git SHA atau versi rilis (dan dikelola oleh event `activate` yang menghapus seluruh kunci cache selain versi aktif). Dengan begitu, halaman `/offline` atau shell lama tidak pernah menumpuk memenuhi kuota penyimpanan browser pengguna.

> [!NOTE]
> Jika Anda menggunakan Next.js `proxy.ts` (pengganti `middleware.ts` di Next.js 16) untuk injeksi header keamanan seperti [CSP](../../../05-lampiran/glosarium.md#csp) nonce atau redirect optimistik, pastikan header `Cache-Control` pada `/sw.js` dan `/checkout/:path*` tidak tertimpa secara tidak sengaja. Simpan kebijakan cache eksplisit pada `next.config.ts` atau langsung pada response handler agar mudah dilacak dan diuji.

### Legacy Bridge Note

Tim yang memodernisasi aplikasi Next.js lama di dunia nyata jarang memulai dari repositori kosong. Pada ekosistem warisan, beberapa pola berikut sering menjadi penghambat langsung saat menerapkan CDN caching dan PWA modern:

- **Migrasi dari Pages Router (`pages/`) dan `next-pwa` lama:** Di era Pages Router, banyak tim mengandalkan `next-pwa` generasi lama yang membungkus konfigurasi Webpack kustom. Paket tersebut tidak dirancang untuk memahami payload RSC App Router (`?_rsc=`), Turbopack, maupun pemisahan ketat antara Server Component dan Client Component (`components/` tanpa direktif eksplisit `'use client'`). Jembatan migrasinya adalah memindahkan konfigurasi manifest ke `src/app/manifest.ts`, mengganti plugin usang dengan pola **Serwist** (atau Service Worker minimal terkontrol seperti pada modul ini), serta mendaftarkannya lewat satu Client Component kecil seperti `ServiceWorkerRegister`.
- **Monolith repo lama & multi-zone tanpa batas jelas:** Ketika beberapa sub-aplikasi (misalnya katalog editorial dan checkout) digabung lewat [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones) atau reverse proxy tanpa kepemilikan header yang seragam, satu zona bisa mengaktifkan `public, s-maxage` global sementara zona lain berbagi domain cookie sesi yang sama. Tetapkan peta prefix rute kanonis (`/api/auth`, `/checkout`, `/api/private`, `/_next/static`, `/api/v1/public-catalog`) di satu dokumen arsitektur bersama sebelum mengaktifkan caching edge.
- **Dockerfile single-stage root tanpa pemisahan aset statis:** Image kontainer lama yang dijalankan sebagai root dan tidak memakai `output: 'standalone'` membuat waktu startup lambat serta memboroskan ukuran image, sehingga rolling deployment lebih lama dan rawan memicu version skew. Gabungkan migrasi Dockerfile multi-stage non-root (Modul 22) dengan strategi unggah aset `/_next/static/*` yang immutable.
- **Caching CDN tanpa invalidasi tag:** Sistem lama yang hanya mengandalkan TTL panjang di Cloudflare/Varnish sering memaksa tim menekan tombol "Purge Everything" setiap kali ada revisi harga atau promo. Transisi bertahap ke pola [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig) memungkinkan rute baru memakai kombinasi `s-maxage` moderat + `stale-while-revalidate` serta invalidasi berbasis tag/surrogate key sehingga perubahan data cukup memicu purge terarah.

## Praktik

Pada bagian ini kita menelusuri implementasi nyata di folder `./kode/` langkah demi langkah. Setiap blok kode di bawah diambil persis dari repositori lab Modul 24 dan diawali header `File:` yang sesuai dengan jalur relatifnya.

### Langkah 1 · Menetapkan header HTTP untuk `/sw.js` dan `/checkout`

Titik masuk pertama pengendalian header di level aplikasi adalah `next.config.ts`. Di sini kita memastikan dua hal yang tidak boleh dikompromikan: file Service Worker `/sw.js` tidak boleh pernah disimpan di cache browser maupun CDN, dan seluruh sub-rute `/checkout/:path*` wajib membawa `private, no-store`.

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Content-Type',
            value: 'application/javascript; charset=utf-8',
          },
        ],
      },
      {
        source: '/checkout/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'private, no-store',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
```

Header `Content-Type: application/javascript; charset=utf-8` pada `/sw.js` juga melindungi aplikasi dari masalah parsing ketat di beberapa reverse proxy yang tidak otomatis menebak MIME type untuk script worker. Perhatikan juga bahwa pola `/checkout/:path*` mencakup halaman checkout utama maupun langkah turunannya seperti `/checkout/bayar` dan `/checkout/qris`.

### Langkah 2 · Memusatkan kebijakan cache CDN dan strategi Service Worker

Alih-alih menyebarkan kondisi `if (pathname.startsWith(...))` di berbagai file, kita memusatkan aturan klasifikasi di `src/lib/pwa-cache-policy.ts`. Pendekatan ini memberi kita satu sumber kebenaran yang murni (pure function), tanpa efek samping, dan mudah diuji langsung di Vitest tanpa perlu menjalankan server browser.

```ts
// File: src/lib/pwa-cache-policy.ts

export type SwStrategy = 'network-only' | 'cache-first' | 'network-first';

const AUTH_OR_SENSITIVE_PREFIXES = ['/api/auth', '/checkout', '/api/private'];

export function isAuthBypassRoute(pathname: string): boolean {
  return AUTH_OR_SENSITIVE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function resolveSwStrategy(pathname: string, method = 'GET'): SwStrategy {
  if (method.toUpperCase() !== 'GET' || isAuthBypassRoute(pathname)) {
    return 'network-only';
  }
  if (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/icons/') ||
    pathname === '/offline'
  ) {
    return 'cache-first';
  }
  return 'network-first';
}

export function resolveCdnCacheControl(pathname: string): string {
  if (isAuthBypassRoute(pathname) || pathname === '/sw.js') {
    return 'private, no-store';
  }
  if (pathname.startsWith('/_next/static/')) {
    return 'public, max-age=31536000, immutable';
  }
  if (pathname.startsWith('/api/v1/public-catalog')) {
    return 'public, s-maxage=60, stale-while-revalidate=300';
  }
  return 'public, s-maxage=30, stale-while-revalidate=120';
}
```

Perhatikan detail kecil namun penting pada `isAuthBypassRoute`: kita memeriksa `pathname === prefix || pathname.startsWith(`${prefix}/`)`. Pencocokan batas segmen `/` ini mencegah kesalahan klasifikasi pada rute publik yang kebetulan memiliki awalan huruf serupa, misalnya `/checkout-guide` (artikel panduan berbelanja publik) yang tidak sama dengan rute privat `/checkout` atau `/checkout/bayar`.

### Langkah 3 · Menerapkan kebijakan pada Route Handler katalog publik

Selanjutnya, endpoint katalog publik NusaMarket memakai fungsi `resolveCdnCacheControl` agar header respons tetap selaras dengan kebijakan terpusat. Data harga dikirim sebagai integer Rupiah (`priceIdr`) sesuai konvensi domain.

```ts
// File: src/app/api/v1/public-catalog/route.ts
import { NextResponse } from 'next/server';
import { resolveCdnCacheControl } from '@/lib/pwa-cache-policy';

export async function GET() {
  return NextResponse.json(
    {
      items: [
        { id: 'prod-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
        { id: 'prod-02', name: 'Tenun Ikat Sikka', priceIdr: 420000 },
      ],
    },
    {
      status: 200,
      headers: {
        'Cache-Control': resolveCdnCacheControl('/api/v1/public-catalog'),
      },
    }
  );
}
```

Pada layer tampilan UI yang mengonsumsi endpoint ini, nilai integer `priceIdr` tersebut diformat menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` sehingga tidak pernah ada risiko kesalahan presisi floating-point.

### Langkah 4 · Mendefinisikan Web App Manifest dan halaman fallback `/offline`

Next.js App Router menyederhanakan pembuatan manifest lewat file `src/app/manifest.ts`. Tipe `MetadataRoute.Manifest` memastikan seluruh properti standar divalidasi oleh TypeScript 7 pada waktu compile.

```ts
// File: src/app/manifest.ts
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'NusaMarket Storefront',
    short_name: 'NusaMarket',
    description: 'Marketplace UMKM Nusantara dengan app-shell offline-first',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0f766e',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
```

Kedua berkas ikon yang dirujuk di atas tersedia secara nyata di `kode/public/icons/icon-192.png` dan `kode/public/icons/icon-512.png`. Sementara itu, halaman cadangan `/offline` dirancang sebagai Server Component ringan tanpa ketergantungan fetch eksternal:

```tsx
// File: src/app/offline/page.tsx

export default function OfflinePage() {
  return (
    <main>
      <h1>Koneksi Sedang Offline</h1>
      <p>
        Anda dapat kembali menjelajahi halaman yang sudah tersimpan atau
        mencoba muat ulang saat internet pulih.
      </p>
    </main>
  );
}
```

Halaman beranda utama di `src/app/page.tsx` menyajikan tautan deskriptif ke kedua fitur inti lab ini:

```tsx
// File: src/app/page.tsx

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket CDN &amp; PWA Offline-First</h1>
      <p>Katalog publik: /api/v1/public-catalog</p>
      <p>Halaman fallback offline: /offline</p>
    </main>
  );
}
```

### Langkah 5 · Menulis Service Worker aman autentikasi dan mendaftarkannya di production

Implementasi Service Worker di `public/sw.js` sengaja dibuat ringkas dan zero-dependency agar alur kerja dasarnya terlihat transparan. Saat event `install` berjalan, ia mem-precache `/offline` ke dalam `nusamarket-shell-v1`. Saat event `fetch` berjalan, aturan bypass untuk method non-`GET` dan seluruh prefix sensitif dieksekusi lebih dulu sebelum memeriksa `request.mode === 'navigate'`.

```js
// File: public/sw.js
// Pola Serwist/Workbox: bypass ketat rute autentikasi & fallback ke /offline

const SHELL_CACHE = 'nusamarket-shell-v1';
const AUTH_BYPASS_PREFIXES = ['/api/auth', '/checkout', '/api/private'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(['/offline']))
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  if (
    AUTH_BYPASS_PREFIXES.some(
      (prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`)
    )
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/offline'))
    );
  }
});
```

Perlu dicatat sebuah keterbatasan sengaja dari `sw.js` versi lab ini agar Anda tidak kaget saat membandingkannya dengan aplikasi produksi penuh: handler `fetch` di atas tidak menambahkan blok `event.respondWith()` untuk request di luar `navigate` (sehingga aset `/_next/static/*` tetap di-handle browser HTTP cache) dan belum menyertakan listener `activate` untuk menghapus versi `SHELL_CACHE` lama. Di aplikasi produksi, Anda melengkapinya dengan Serwist atau menambahkan rotasi cache pada event `activate`.

Untuk mendaftarkan `sw.js`, kita membuat satu Client Component minimal tanpa elemen visual apa pun (`return null`):

```tsx
// File: src/components/service-worker-register.tsx
'use client';

import { useEffect } from 'react';

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      process.env.NODE_ENV === 'production'
    ) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return null;
}
```

Komponen tersebut kemudian dipasang sekali saja di dalam `src/app/layout.tsx` (yang tetap menjadi Server Component):

```tsx
// File: src/app/layout.tsx
import type { ReactNode } from 'react';
import { ServiceWorkerRegister } from '@/components/service-worker-register';

export const metadata = {
  title: 'NusaMarket · Modul 24 CDN Caching & PWA',
  description: 'Header Cache-Control CDN dan PWA offline-first aman autentikasi',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
```

### Langkah 6 · Mengaudit kebijakan cache, strategi SW, dan manifest dengan Vitest

Seluruh kontrak di atas diverifikasi otomatis di `test/cdn-pwa.test.ts` sehingga regresi kebijakan seperti hilangnya bypass `/checkout` langsung terdeteksi sebelum kode di-merge.

```ts
// File: test/cdn-pwa.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from '../src/app/manifest';
import { GET as publicCatalogGet } from '../src/app/api/v1/public-catalog/route';
import {
  isAuthBypassRoute,
  resolveCdnCacheControl,
  resolveSwStrategy,
} from '../src/lib/pwa-cache-policy';

describe('Modul 24 — CDN Caching & PWA Offline-First', () => {
  it('mengembalikan header Cache-Control CDN yang tepat untuk katalog publik vs rute privat', async () => {
    const response = await publicCatalogGet();
    expect(response.headers.get('Cache-Control')).toBe(
      'public, s-maxage=60, stale-while-revalidate=300'
    );
    expect(resolveCdnCacheControl('/_next/static/chunks/app.js')).toBe(
      'public, max-age=31536000, immutable'
    );
    expect(resolveCdnCacheControl('/checkout/bayar')).toBe('private, no-store');
    expect(resolveCdnCacheControl('/api/auth/session')).toBe('private, no-store');
  });

  it('memastikan Service Worker selalu bypass rute autentikasi dan non-GET', () => {
    expect(isAuthBypassRoute('/api/auth/login')).toBe(true);
    expect(isAuthBypassRoute('/checkout')).toBe(true);
    expect(resolveSwStrategy('/api/auth/session', 'GET')).toBe('network-only');
    expect(resolveSwStrategy('/checkout', 'GET')).toBe('network-only');
    expect(resolveSwStrategy('/api/v1/public-catalog', 'POST')).toBe('network-only');
    expect(resolveSwStrategy('/_next/static/css/main.css', 'GET')).toBe('cache-first');
    expect(resolveSwStrategy('/produk/kopi-gayo', 'GET')).toBe('network-first');
  });

  it('menghasilkan Web App Manifest yang valid dan public/sw.js memiliki auth bypass', () => {
    const mf = manifest();
    expect(mf.name).toBe('NusaMarket Storefront');
    expect(mf.display).toBe('standalone');
    expect(mf.icons?.some((icon) => icon.sizes === '192x192')).toBe(true);

    const swText = fs.readFileSync(
      path.resolve(__dirname, '../public/sw.js'),
      'utf8'
    );
    expect(swText).toContain('/api/auth');
    expect(swText).toContain('/checkout');
    expect(swText).toContain('/offline');
  });
});
```

### Menjalankan dan menguji

Pastikan Anda memakai Node.js `>= 26` dan pnpm `>= 10`. Dari folder `kode/`, Anda dapat memasang dependensi dan menjalankan unit test langsung, atau menjalankan skrip verifikasi lengkap `uji.ps1` yang turut menguji build Next.js, typecheck TypeScript 7, keempat folder solusi latihan, serta pemeriksaan integritas header `File:`.

```powershell
cd 02-nextjs\bagian-5-devops-dan-operasi\24-hosting-cdn-caching-dan-pwa-offline-first\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran akhir yang diharapkan dari skrip `uji.ps1` adalah seluruh 7/7 pemeriksaan lulus tanpa error:

```text
=== Menguji Modul 24 Next.js · Hosting, CDN Caching & PWA Offline-First ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] CDN Cache-Control, manifest.ts & Service Worker auth-safe terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 24 Next.js).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengembalikan `public, s-maxage=...` pada respons yang membaca `cookies()` atau header `Authorization`, maupun respons yang menyertakan `Set-Cookie`. Jika terlanjur di-cache CDN bersama, pengguna A dapat menerima halaman, profil alamat, atau keranjang belanja milik pengguna B (cache poisoning dan kebocoran PII yang melanggar UU PDP).

Gunakan daftar prinsip operasional berikut sebagai standar review PR dan readiness checklist sebelum go-live:

1. **Pisahkan domain atau prefix data publik dari data privat.** Jadikan katalog produk, artikel review, dan aset media bebas cookie sepenuhnya. Endpoint publik seperti `/api/v1/public-catalog` di NusaMarket tidak boleh membaca sesi agar bisa di-cache maksimal oleh CDN. Sebaliknya, keranjang, checkout, dan akun pengguna selalu memakai `private, no-store`.
2. **Gunakan `CDN-Cache-Control` bila perilaku browser dan CDN harus berbeda.** Spesifikasi RFC 9213 memungkinkan Anda mengirim `Cache-Control: public, max-age=0, must-revalidate` untuk browser sekaligus `CDN-Cache-Control: max-age=120, stale-while-revalidate=600` untuk edge server. Pendekatan ini menjaga agar saat tim melakukan purge CDN, pengguna segera mendapat pembaruan tanpa menunggu cache browser lokal habis.
3. **Sediakan mekanisme kill-switch untuk Service Worker.** Bug di Service Worker lebih sulit dipulihkan dibanding bug komponen UI biasa karena script tersebut tetap mengintersep request bahkan ketika tab dibuka ulang. Simpan prosedur darurat untuk menyajikan `/sw.js` versi "bunuh diri" (yang memanggil `self.registration.unregister()` dan menghapus seluruh kunci `caches.keys()`) dengan header `no-cache, no-store, must-revalidate` bila terjadi insiden serius.
4. **Pantau metrik efisiensi cache dari header respons nyata.** Di observability dashboard dan synthetic check Playwright, lacak rasio cache hit CDN (`cf-cache-status`, `x-cache`, atau `Age`), distribusi TTFB per wilayah pengguna, serta ukuran `SHELL_CACHE` di browser. Cache hit ratio katalog publik di bawah 85% saat jam sibuk biasanya menandakan adanya header `Vary` berlebihan, query string tracking (`utm_*`) yang tidak dinormalisasi di kunci cache CDN, atau cookie tidak sengaja menempel pada request publik.
5. **Sinkronkan invalidasi CDN dengan invalidasi framework.** Saat editor memperbarui artikel review atau merchant mengubah stok serta harga produk, jangan hanya mengandalkan waktu kedaluwarsa. Pada self-hosted `standalone`, pastikan aksi mutasi backend memicu pembersihan shared `cacheHandler` terlebih dahulu baru kemudian memanggil API purge tag CDN agar CDN tidak mengambil ulang data lama dari origin.
6. **Hormati privasi dan siklus hidup logout.** Pastikan tombol keluar akun tidak hanya menghapus HttpOnly cookie di server, tetapi juga memicu pembersihan entri dinamis yang mungkin disimpan client di Cache Storage atau [IndexedDB](../../../05-lampiran/glosarium.md#indexeddb) agar perangkat bersama tetap aman.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengaktifkan `cache-first` atau menyimpan seluruh respons HTML tanpa mem-bypass `/checkout` dan `/api/auth` dapat menyebabkan Service Worker menyajikan status sesi usang setelah pengguna melakukan logout (stale auth state). Selalu tempatkan daftar bypass sebagai pemeriksaan paling atas di dalam handler `fetch` Service Worker.

### 1. Memasang `Cache-Control: public` pada endpoint yang mengirim `Set-Cookie`

Banyak tim menaruh aturan caching CDN seragam untuk seluruh `/api/*` di reverse proxy tanpa memeriksa apakah endpoint tersebut membuat atau memperbarui cookie sesi.

```ts
// Salah: mencampur Set-Cookie dengan Cache-Control public
export async function GET() {
  return new Response(JSON.stringify({ user: 'andi@nusamarket.test' }), {
    headers: {
      'Set-Cookie': 'nm_session=token-rahasia; HttpOnly; Secure; SameSite=Lax',
      'Cache-Control': 'public, s-maxage=60',
    },
  });
}
```

**Akibatnya:** CDN dapat menyimpan respons beserta header `Set-Cookie` atau payload identitas pengguna tersebut dan membagikannya ke pengunjung lain yang mengakses URL sama. Ini merupakan kebocoran sesi dan data pribadi kritis.

```ts
// Benar: setiap respons ber-sesi wajib private, no-store
export async function GET() {
  return new Response(JSON.stringify({ user: 'andi@nusamarket.test' }), {
    headers: {
      'Set-Cookie': 'nm_session=token-rahasia; HttpOnly; Secure; SameSite=Lax',
      'Cache-Control': 'private, no-store',
    },
  });
}
```

### 2. Meng-cache seluruh request `GET` tanpa mem-bypass rute sensitif dan non-`GET`

Saat mencoba membuat PWA terasa "cepat untuk segalanya", developer terkadang langsung membungkus seluruh fetch event ke dalam `caches.match()` terlebih dahulu.

```js
// Salah: cache-first global tanpa bypass auth, checkout, dan method
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).then((res) => {
        const clone = res.clone();
        caches.open('all-v1').then((cache) => cache.put(event.request, clone));
        return res;
      });
    })
  );
});
```

**Akibatnya:** Request `POST` ke endpoint checkout atau pembaruan keranjang melempar error di `cache.put()` (karena Cache API hanya mendukung `GET`), sementara halaman `/checkout` dan `/api/auth/session` versi lama ikut tersimpan sehingga pengguna melihat saldo, nominal QRIS, atau status login yang sudah kedaluwarsa.

```js
// Benar: bypass method non-GET dan rute sensitif di baris paling atas
const AUTH_BYPASS_PREFIXES = ['/api/auth', '/checkout', '/api/private'];

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  if (
    AUTH_BYPASS_PREFIXES.some(
      (prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`)
    )
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline')));
  }
});
```

### 3. Meng-cache `/sw.js` dengan `max-age` panjang atau `immutable`

Developer yang menerapkan aturan caching agresif untuk seluruh berkas `*.js` sering lupa bahwa `/sw.js` tidak memiliki content hash pada nama berkasnya.

```ts
// Salah: aturan wildcard *.js ikut mengunci /sw.js selama satu tahun
{
  source: '/:path*.js',
  headers: [
    { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
  ],
}
```

**Akibatnya:** Saat tim menemukan bug fatal pada Service Worker dan mengunggah perbaikan `/sw.js` baru, browser pengguna tidak pernah mengunduh versi perbaikan tersebut hingga masa berlaku satu tahun berakhir. Satu-satunya jalan bagi pengguna hanyalah menghapus data situs secara manual.

```ts
// Benar: hanya /_next/static/* yang immutable; /sw.js wajib divalidasi ulang
[
  {
    source: '/sw.js',
    headers: [
      { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
      { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
    ],
  },
  {
    source: '/_next/static/:path*',
    headers: [
      { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
    ],
  },
];
```

### 4. Meng-cache payload RSC (`?_rsc=`) lintas versi deployment

Ketika sebuah Service Worker atau aturan CDN custom men-cache respons HTML maupun navigasi soft-route Next.js secara sembarangan tanpa memisahkan versi deployment, mismatch struktur terjadi tepat setelah rilis baru.

```js
// Salah: meng-cache semua response tanpa mengecualikan header RSC
if (url.pathname.startsWith('/produk/')) {
  event.respondWith(cacheFirst(request, 'pages-cache'));
}
```

**Akibatnya:** Setelah deployment baru merilis ulang struktur komponen `ProductCard`, pengguna yang masih menerima payload RSC lama atau chunk JS lama mengalami hydration error dan halaman produk gagal interaktif.

```js
// Benar: batasi cache-first untuk aset statis ber-hash dan /offline saja
if (
  url.pathname.startsWith('/_next/static/') ||
  url.pathname.startsWith('/icons/') ||
  url.pathname === '/offline'
) {
  event.respondWith(cacheFirst(request, SHELL_CACHE));
}
```

## Di dunia nyata

Bayangkan tim platform NusaMarket (`www.nusamarket.test`) mempersiapkan kampanye belanja bulanan UMKM yang menggabungkan halaman katalog SEO-critical, artikel review kurasi editorial, keranjang belanja lintas perangkat, serta pembayaran QRIS sandbox. Trafik datang dari seluruh zona waktu Indonesia—mulai pengguna dengan Wi-Fi fiber stabil di kota besar hingga pembaca di daerah dengan sinyal 4G fluktuatif yang sering terputus saat berpindah lokasi.

Pada konfigurasi produksi fiktif ini, arsitektur hosting memisahkan trafik secara tegas di balik subdomain yang bersih: `cdn.nusamarket.test` menyajikan seluruh media produk dan berkas statis ber-hash `/_next/static/*` dengan `public, max-age=31536000, immutable` serta kompresi [Brotli](../../../05-lampiran/glosarium.md#brotli) dan [HTTP/3](../../../05-lampiran/glosarium.md#http-3). Domain utama `www.nusamarket.test` mengarahkan trafik ke CDN yang meneruskan cache miss menuju klaster kontainer Node.js `standalone` di balik load balancer. Sementara itu, panggilan API autentikasi, manajemen keranjang, dan verifikasi status QRIS melalui `api.nusamarket.test` selalu melewati jalur `private, no-store`.

Saat lonjakan kampanye berlangsung—misalnya ratusan pengguna membuka halaman produk `Kopi Arabika Gayo 250g` seharga `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(85000)` (`Rp 85.000`) dan `Tenun Ikat Sikka` (`Rp 420.000`) secara bersamaan—endpoint `/api/v1/public-catalog` menyerap lebih dari sembilan puluh persen beban di edge menggunakan `public, s-maxage=60, stale-while-revalidate=300`. Ketika tim editorial merilis koreksi deskripsi pada artikel review, mereka tidak menekan tombol hapus seluruh cache CDN yang berisiko memicu lonjakan origin mendadak; mereka menjalankan invalidasi terarah berbasis tag sehingga hanya halaman terdampak yang di-refresh secara halus.

Di sisi pengalaman pengguna mobile, pembeli yang memasang PWA NusaMarket lewat manifest `standalone` dapat membuka aplikasi dengan cepat dari layar utama ponsel. Jika sinyal mendadak hilang di tengah kereta saat berpindah dari halaman artikel review menuju halaman katalog lain, Service Worker langsung menampilkan fallback `/offline` yang rapi tanpa membocorkan informasi sensitif. Begitu sinyal pulih, pengguna yang membuka `/checkout` untuk menyelesaikan QRIS sandbox selalu menerima data langsung dari server (`network-only` dan `private, no-store`) karena rute tersebut tidak pernah menyentuh Cache Storage maupun CDN bersama.

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawaban beserta pengujiannya tersedia di [`solusi/`](solusi/). Kerjakan secara mandiri sebelum memeriksa implementasi referensi:

1. **Latihan 1 — Kebijakan Header `Cache-Control` CDN (`[Dasar]` · `solusi/latihan-1/`):**
   Buat fungsi `resolveCdnCacheControl(pathname)` di [`solusi/latihan-1/src/cdn-headers.ts`](solusi/latihan-1/src/cdn-headers.ts) yang mengembalikan header `private, no-store` untuk `/api/auth`, `/checkout`, dan `/api/private`, `public, max-age=31536000, immutable` untuk `/_next/static/`, `public, s-maxage=60, stale-while-revalidate=300` untuk `/api/v1/public-catalog`, serta default `public, s-maxage=30, stale-while-revalidate=120` untuk rute publik lain.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1/` lulus seluruh assertion pada [`test/cdn-headers.test.ts`](solusi/latihan-1/test/cdn-headers.test.ts) dan `pnpm run typecheck` bebas error.

2. **Latihan 2 — Klasifikasi Strategi Service Worker (`[Menengah]` · `solusi/latihan-2/`):**
   Implementasikan `resolveSwStrategy(pathname, method)` di [`solusi/latihan-2/src/sw-strategy.ts`](solusi/latihan-2/src/sw-strategy.ts) yang selalu mengembalikan `'network-only'` untuk method selain `GET` (tidak peka huruf besar/kecil) serta prefix `/api/auth`, `/checkout`, dan `/api/private`, mengembalikan `'cache-first'` untuk `/_next/static/` dan `/offline`, serta `'network-first'` untuk navigasi halaman lainnya.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-2/` lulus seluruh assertion pada [`test/sw-strategy.test.ts`](solusi/latihan-2/test/sw-strategy.test.ts) dan `pnpm run typecheck` bebas error.

3. **Latihan 3 — Validator Web App Manifest (`[Dasar]` · `solusi/latihan-3/`):**
   Tulis utilitas `validateWebManifest(manifest)` di [`solusi/latihan-3/src/manifest-validator.ts`](solusi/latihan-3/src/manifest-validator.ts) yang mengembalikan array pesan error bila `name` kosong, `start_url` tidak diawali `/`, `display` bukan `'standalone'`, atau belum tersedia minimal satu ikon berukuran `'192x192'` atau `'512x512'`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3/` lulus pada [`test/manifest-validator.test.ts`](solusi/latihan-3/test/manifest-validator.test.ts) (mengembalikan array kosong untuk manifest valid dan `>= 4` error untuk manifest tidak lengkap) serta lolos `pnpm run typecheck`.

4. **Latihan 4 — Audit Header Keamanan & Cache Respons (`[Tantangan]` · `solusi/latihan-4/`):**
   Buat fungsi `assertSafeCacheHeaders(headers)` di [`solusi/latihan-4/src/cache-safety-audit.ts`](solusi/latihan-4/src/cache-safety-audit.ts) yang menormalisasi nama dan nilai header menjadi huruf kecil, lalu melempar error deskriptif berisi frasa `cache poisoning` apabila sebuah respons menyertakan `Set-Cookie` sekaligus `Cache-Control` yang memuat `public`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4/` lulus pada [`test/cache-safety-audit.test.ts`](solusi/latihan-4/test/cache-safety-audit.test.ts) (menolak kombinasi `Set-Cookie` + `public` dan meloloskan `Set-Cookie` + `private, no-store`) serta lolos `pnpm run typecheck`.

## Ringkasan

- Pemilihan topologi hosting antara platform terkelola dan kontainer Node.js `standalone` menentukan siapa yang mengelola konsistensi cache lintas replika, proxy buffering pada Streaming SSR, serta propagasi invalidasi tag ke CDN.
- Setiap request melewati beberapa lapisan cache berbeda (Service Worker, Browser HTTP Cache, CDN Edge Cache, dan Server/Framework Cache); debugging yang akurat selalu dimulai dengan memastikan lapisan mana yang menyajikan salinan respons.
- Header `Cache-Control` harus membedakan tegas aset ber-hash (`public, max-age=31536000, immutable`), katalog publik (`public, s-maxage=60, stale-while-revalidate=300`), script pengendali `/sw.js` (`no-cache, no-store, must-revalidate`), dan rute privat (`private, no-store`).
- Respons yang membaca `cookies()`, header `Authorization`, atau mengirimkan `Set-Cookie` dilarang keras memakai direktif `public` demi mencegah cache poisoning dan kebocoran PII sesuai UU PDP.
- Arsitektur PWA offline-first di App Router memadukan `src/app/manifest.ts`, halaman ringan `/offline`, registrasi Service Worker sisi client khusus mode produksi, serta daftar bypass ketat di bagian paling atas handler `fetch`.
- Strategi `cache-first` cocok untuk aset immutable dan app shell `/offline`, `network-first` untuk navigasi HTML dengan fallback `/offline`, dan `network-only` wajib untuk `/api/auth`, `/checkout`, `/api/private`, serta seluruh request non-`GET`.
- Pertahankan berkas statis `/_next/static/*` lama selama masa transisi deployment dan siapkan mekanisme unregister darurat bagi `/sw.js` agar insiden version skew dapat dipulihkan dengan cepat.

## Referensi resmi

- [Next.js Docs: Progressive Web Apps (PWA)](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Next.js Docs: `headers()` Config](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers)
- [Next.js Docs: Self-Hosting & Deployment](https://nextjs.org/docs/app/guides/self-hosting)
- [MDN Web Docs: HTTP `Cache-Control`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
- [MDN Web Docs: Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [web.dev: Progressive Web Apps](https://web.dev/explore/progressive-web-apps)

## Checkpoint capstone

- [x] Offline app-shell dasar via Serwist PWA serta audit header `Cache-Control` lulus di Playwright pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).
- [ ] Konfigurasi `output: 'standalone'` dan reverse proxy production diuji dengan verifikasi bebas `Set-Cookie` pada rute `public`.
- [ ] Prosedur rotasi nama cache `SHELL_CACHE` dan rollback `/sw.js` terdokumentasi di runbook operasional NusaMarket.

---

**Navigasi:** [← Modul 23: CI/CD, Supply Chain Security & Feature Flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Modul 25: Internationalization, Format Indonesia & Multi-Timezone →](../../bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/README.md) · [Silabus](../../../SILABUS.md)
