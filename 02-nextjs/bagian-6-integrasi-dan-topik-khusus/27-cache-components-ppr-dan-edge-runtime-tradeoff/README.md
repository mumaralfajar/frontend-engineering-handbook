# Modul 27 · Cache Components, PPR & Edge vs Node Runtime

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±5 jam
>
> **Prasyarat:** Memahami Server Components, `<Suspense>`, dan strategi caching pada Bagian II.

Pada modul ini kita membedah model eksekusi dan caching modern Next.js 16 yang memadukan [Cache Components](../../../05-lampiran/glosarium.md#cache-components) (`"use cache"`, `cacheLife()`, `cacheTag()`, `updateTag()`), arsitektur [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr) berbasis `<Suspense>`, serta pemilihan objektif antara **Node.js runtime** dan **Edge runtime**. Penguasaan ketiga konsep ini menentukan apakah storefront berskala besar seperti NusaMarket (`nusamarket.test`) mampu mempertahankan latensi awal sub-50 ms sekaligus menjaga akurasi harga, stok gudang, dan keamanan transaksi di belakang Data Access Layer.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi `cacheComponents: true` di `next.config.ts` serta merancang boundary `"use cache"`, profil `cacheLife()`, dan skema `cacheTag()`/`updateTag()` yang deterministik pada fungsi maupun komponen server.
2. Merancang komposisi halaman [Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr) yang memisahkan static shell CDN dari dynamic `<Suspense>` hole pemanggil `connection()`, `cookies()`, `headers()`, atau `searchParams`.
3. Membedakan trade-off teknis **Node.js runtime** dan **Edge runtime** berdasarkan dukungan Web Standard vs Node API (`node:fs`, `node:crypto`), kebutuhan koneksi TCP connection pool PostgreSQL/Redis, perilaku cold start, dan latensi jaringan ke region database.
4. Mengklasifikasikan setiap slot UI serta domain data NusaMarket ke dalam strategi caching dan waktu hidup yang tepat tanpa membocorkan data personal lintas pengguna.
5. Memigrasi konfigurasi route segment lama (`export const dynamic`, `export const revalidate`) serta pola `middleware.ts` legacy menuju arsitektur Cache Components Next.js 16 dan `proxy.ts`.
6. Menguji helper pemilihan runtime, klasifikasi slot PPR, pemetaan konfigurasi legacy, serta kontrak modul `"use cache"` secara otomatis menggunakan Vitest dan skrip verifikasi PowerShell.

## Konsep

### Masalah yang diselesaikan

Pada platform e-commerce dan editorial consumer seperti **NusaMarket** (`www.nusamarket.test`), satu URL halaman utama atau halaman kategori sering harus memuaskan dua tuntutan yang saling bertolak belakang. Di satu sisi, header navigasi, daftar produk unggulan, ulasan editorial, serta tautan kategori bersifat publik dan jarang berubah tiap detik; bagian ini menuntut [TTFB](../../../05-lampiran/glosarium.md#ttfb) serendah mungkin agar [LCP](../../../05-lampiran/glosarium.md#lcp) dan peringkat SEO tetap optimal. Di sisi lain, indikator stok gudang real-time, jumlah item keranjang, banner promo flash sale yang berakhir pada detik tertentu dalam zona waktu `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`, serta rekomendasi personalisasi terikat langsung pada cookie sesi dan kondisi terbaru di PostgreSQL.

Jika tim memilih [SSG](../../../05-lampiran/glosarium.md#ssg) murni untuk mengejar kecepatan, data stok dan harga rawan basi sehingga pembeli dapat memesan produk yang sudah habis. Sebaliknya, jika tim memaksa seluruh rute menjadi [SSR](../../../05-lampiran/glosarium.md#ssr) dinamis penuh dengan `export const dynamic = 'force-dynamic'`, setiap kunjungan bot pencari maupun pembaca artikel ikut memicu round-trip ke database hanya untuk me-render navbar dan katalog yang isinya identik bagi jutaan pengunjung. Masalah menjadi semakin rumit ketika muncul anggapan keliru bahwa memindahkan semua rute ke **Edge runtime** otomatis membuat aplikasi lebih cepat; kenyataannya, kode Edge yang kehilangan akses koneksi TCP persisten dan harus melompat melewati proxy HTTP berulang kali ke database di satu region justru sering menghasilkan latensi total yang lebih buruk daripada Node.js runtime yang ditempatkan dekat dengan PostgreSQL.

Model **Cache Components**, **PPR**, dan disiplin pemilihan runtime di Next.js 16 menyelesaikan dilema tersebut di tingkat komponen dan fungsi. Kita tidak lagi dipaksa memilih antara "seluruh halaman statis" atau "seluruh halaman dinamis", melainkan dapat mengomposisikan static shell yang di-cache secara eksplisit bersama lubang dinamis yang di-stream paralel, sambil menempatkan beban komputasi dan akses database pada runtime yang paling sesuai.

### Model mental Cache Components (`cacheComponents: true`)

Pada generasi awal [App Router](../../../05-lampiran/glosarium.md#app-router) (Next.js 13 dan 14), caching berlaku secara implisit dan agresif pada `fetch()` maupun hasil render route segment. Banyak tim enterprise kebingungan karena satu panggilan `cookies()` yang terkubur jauh di komponen anak tiba-tiba mengubah seluruh halaman menjadi dinamis, atau data lama terus muncul padahal mereka tidak pernah meminta caching eksplisit.

Next.js 16 membalik model mental tersebut melalui flag `cacheComponents: true` di `next.config.ts`. Dengan mode ini aktif, perilaku default untuk semua komputasi dan pembacaan data asinkron berubah menjadi **dinamis pada waktu request**. Tidak ada lagi data yang diam-diam di-cache tanpa persetujuan eksplisit dari developer. Anda justru melakukan **opt-in** terhadap bagian yang aman dibagikan lintas pengguna dengan menuliskan direktif `"use cache"`.

Secara internal, saat Anda menjalankan `next build` dengan `cacheComponents: true`, compiler Next.js memetakan pohon [Server Component](../../../05-lampiran/glosarium.md#server-component) setiap rute menjadi dua kategori eksekusi:

- **Statis atau ter-cache (siap masuk shell):** komponen murni sinkron tanpa I/O request-bound serta fungsi atau komponen asinkron yang dibungkus `"use cache"`. Output RSC payload dan HTML bagian ini dapat di-prerender saat build dan disimpan di CDN atau layer cache server.
- **Dinamis (wajib di dalam `<Suspense>`):** komponen yang membaca API terikat request (`cookies()`, `headers()`, `searchParams`), memanggil `connection()` dari `next/server` untuk menunda render hingga ada permintaan masuk, atau mengakses database tanpa direktif `"use cache"`.

Konsekuensi paling penting dari aturan tersebut adalah keamanan arsitektural yang ditegakkan sejak waktu build. Jika sebuah halaman memanggil API dinamis di luar batas `<Suspense>`, proses `next build` langsung gagal alih-alih diam-diam menurunkan performa seluruh halaman di production. Selain itu, karena Next.js membentuk **cache key** otomatis dari hash lokasi fungsi, seluruh argumen yang diteruskan ke fungsi `"use cache"`, serta variabel yang ditangkap dari closure luar, semua argumen maupun nilai kembalian fungsi `"use cache"` wajib dapat di-serialisasi oleh mekanisme RSC. Anda tidak boleh melempar instance koneksi database, stream mentah, atau fungsi callback sebagai argumen fungsi ter-cache.

### Direktif `"use cache"`, profil `cacheLife()`, dan tagging granular

Direktif `"use cache"` dapat diletakkan di tiga level cakupan sesuai kebutuhan komposisi aplikasi Anda:

1. **Level file** (baris paling atas sebuah modul `.ts` atau `.tsx`), sehingga seluruh fungsi ekspor di file tersebut otomatis menjadi cacheable.
2. **Level komponen** (di baris pertama tubuh fungsi async Server Component), cocok ketika Anda ingin meng-cache potongan JSX yang sudah dirakit beserta hasil formatting-nya.
3. **Level fungsi data** (di baris pertama fungsi async pada [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer)), yang merupakan pola paling fleksibel karena output DTO mentahnya dapat dipakai ulang lintas beberapa halaman maupun `generateMetadata`.

Untuk mengendalikan berapa lama entri cache bertahan, Next.js 16 menyediakan API `cacheLife()` dari `next/cache`. Anda bisa memakai profil bawaan seperti `'seconds'`, `'minutes'`, `'hours'`, `'days'`, `'weeks'`, atau `'max'`, maupun objek konfigurasi kustom. Di balik layar, setiap profil `cacheLife()` mengatur tiga ambang siklus hidup cache secara terpisah:

- **`stale`:** durasi data masih dianggap cukup segar di sisi router cache client tanpa memicu pemeriksaan ulang saat navigasi.
- **`revalidate`:** jendela waktu di sisi server sebelum request berikutnya tetap menerima nilai lama terlebih dahulu (stale-while-revalidate) sembari regenerasi berjalan di latar belakang.
- **`expire`:** batas usia mutlak ketika entri cache dianggap terlalu usang sehingga request berikutnya wajib menunggu hasil komputasi segar secara sinkron.

```ts
// Contoh ilustratif: profil cacheLife kustom dengan objek waktu (detik)
import { cacheLife, cacheTag } from 'next/cache';

export interface PromoSnapshot {
  code: string;
  discountIdr: number;
  endsAtIso: string; // Selalu UTC ISO-8601
}

export async function getActiveFlashPromo(regionCode: 'WIB' | 'WITA' | 'WIT'): Promise<PromoSnapshot> {
  'use cache';
  cacheLife({ stale: 15, revalidate: 30, expire: 120 });
  cacheTag('nusamarket-promo', `nusamarket-promo:${regionCode}`);

  return {
    code: 'NUSAMARKET11',
    discountIdr: 25000,
    endsAtIso: '2026-12-23T16:59:59.000Z',
  };
}
```

Perhatikan bagaimana parameter `regionCode` otomatis menjadi bagian dari cache key, sedangkan `discountIdr` disimpan sebagai integer Rupiah murni (sesuai konvensi tanpa floating-point) dan `endsAtIso` memakai format UTC ISO-8601. Format tampilan ke mata uang Rupiah dilakukan via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`, sedangkan waktu dikonversi ke zona waktu target (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) saat di-render di lapisan UI agar cache lintas node container tidak bergantung pada setting timezone lokal OS server.

Selain kedaluwarsa berbasis waktu, aplikasi e-commerce membutuhkan **invalidasi berbasis event** ketika editor mengubah harga atau merchant menutup promo lebih awal. Di sinilah `cacheTag()` berpasangan dengan dua mekanisme pembatalan:

- **`revalidateTag(tag, profile)`:** menandai entri cache bertag tertentu agar di-revalidate dengan pola stale-while-revalidate (pengunjung berikutnya menerima respons cepat sambil server memperbarui entri di belakang layar). Pola ini ideal untuk dipanggil dari Route Handler webhook CMS, webhook ERP gudang, atau pembaruan katalog masal.
- **`updateTag(tag)`:** khusus dipakai di dalam [Server Actions](../../../05-lampiran/glosarium.md#server-actions) untuk kebutuhan **read-your-own-writes**. Ketika admin NusaMarket baru saja menyimpan perubahan harga produk `nm-01` dari dashboard, `updateTag('nusamarket-catalog')` langsung kedaluwarsakan entri tersebut agar redirect atau render ulang berikutnya seketika menampilkan harga baru—bukan harga lama yang tertahan oleh jendela stale.

Hindari menggabungkan terlalu banyak entitas ke satu tag raksasa apabila lalu lintas Anda tinggi. Untuk domain NusaMarket, memisahkan tag hierarkis seperti `'nusamarket-catalog'`, `'nusamarket-editorial'`, dan `'nusamarket-promo'`—serta menambahkan tag spesifik entitas seperti `'product:nm-01'` bila katalog membesar—membuat invalidasi tetap presisi dan menekan risiko [thundering herd](../../../05-lampiran/glosarium.md#thundering-herd) ketika satu produk berubah harga.

### Arsitektur Partial Prerendering (PPR): static shell vs `<Suspense>` dynamic hole

[Partial Prerendering (PPR)](../../../05-lampiran/glosarium.md#ppr) adalah model eksekusi rendering yang lahir secara alami dari kombinasi Cache Components dan [Streaming SSR / Suspense](../../../05-lampiran/glosarium.md#streaming-ssr). Alih-alih menunggu seluruh data dinamis selesai diambil dari PostgreSQL sebelum mengirim byte HTML pertama, server mengirim **static shell** yang telah disiapkan sejak waktu build (atau sudah di-cache lewat `"use cache"`) secara instan dalam satu respons HTTP.

Slot UI yang dibungkus `<Suspense fallback={...}>` bertindak sebagai **dynamic hole** di dalam shell tersebut. Saat build, React me-render fallback skeleton `<Suspense>` tepat di lokasi lubang tersebut sehingga struktur tata letak halaman sudah utuh dan [CLS](../../../05-lampiran/glosarium.md#cls) tetap terjaga jika fallback dirancang dengan tinggi dimensi setara konten aslinya. Ketika permintaan nyata dari browser tiba di server:

1. Server atau edge CDN langsung mengalirkan chunk pertama berupa HTML static shell (termasuk navigasi, tipografi hero, daftar produk unggulan dari `"use cache"`, dan fallback skeleton untuk area stok/keranjang).
2. Di sisi server secara paralel, komponen di dalam `<Suspense>` hole mulai dijalankan (misalnya memanggil `await connection()`, membaca cookie sesi, lalu mengambil stok real-time dari database atau microservice inventaris).
3. Segera setelah Promise komponen dinamis selesai, React mengirimkan potongan HTML tersembunyi beserta instruksi inline script ringkas ke aliran respons HTTP yang sama, lalu browser menukar fallback skeleton menjadi konten asli tanpa menunggu siklus JavaScript bundle penuh terunduh.

```mermaid
flowchart LR
    A["Request GET / (Browser)"] --> B["CDN / Next.js Server"]
    B --> C["Static Shell: Header & Katalog ('use cache')"]
    B --> D["Dynamic Hole: <Suspense> & connection()"]
    C --> E["Kirim HTML Shell + Fallback Instan"]
    D --> F["Baca Stok Real-time / Cookie Sesi"]
    F --> G["Stream Chunk Pengganti via HTTP"]
    E --> H["Layar Awal Utuh (TTFB & LCP Cepat)"]
    G --> H
```

Satu hal krusial yang sering disalahpahami adalah posisi batas `<Suspense>`. Jika Anda membungkus **seluruh** halaman di satu `<Suspense>` tunggal di level `layout.tsx`, Anda kehilangan manfaat PPR karena hampir seluruh konten terlihat akan tertahan sebagai fallback loading. Sebaliknya, praktik yang benar menempatkan `<Suspense>` serendah mungkin—tepat mengelilingi komponen terkecil yang memanggil API dinamis (seperti `DynamicStockBanner` atau badge jumlah item keranjang). Pola lain yang tidak kalah penting adalah `await connection()` pada komponen yang tampak tidak membaca `cookies()` tetapi tetap membutuhkan data segar per request (seperti kuota stok flash sale atau `Math.random()` untuk uji urutan tampilan). Tanpa `connection()`, saat `cacheComponents: true` aktif, Next.js akan memperlakukan akses waktu atau generator nilai acak di luar `"use cache"` sebagai sumber instabilitas prerender.

Jangan lupakan pula hubungan PPR dengan `loading.tsx` dan error isolation. File `loading.tsx` secara efektif membungkus seluruh `page.tsx` di dalam sebuah `<Suspense>` boundary rute, yang bagus untuk navigasi antar-halaman penuh, tetapi tidak menggantikan kebutuhan `<Suspense>` mikro di dalam `page.tsx` untuk menjaga static shell tetap kaya konten. Sementara itu, bila dynamic hole berpotensi gagal karena timeout layanan stok eksternal, bungkus boundary `<Suspense>` tersebut dengan Error Boundary khusus agar kegagalan satu widget personalisasi tidak meruntuhkan katalog utama yang sudah tampil mulus dari static shell.

### Trade-off Node.js Runtime vs Edge Runtime

Setelah memahami di mana kode di-cache dan di-stream, pertanyaan arsitektural berikutnya adalah: **di runtime mana kode server kita harus dijalankan?** Next.js menyediakan dua lingkungan eksekusi server utama, yaitu **Node.js runtime** dan **Edge runtime**.

Edge runtime dibangun di atas V8 Isolate ringan yang mengimplementasikan Web Standard API (`fetch`, `Request`, `Response`, `ReadableStream`, `crypto.subtle`, `URLPattern`), tanpa lapisan kompatibilitas penuh ekosistem Node.js. Keunggulannya adalah ukuran jejak memori sangat kecil, waktu startup (cold start) sangat cepat dalam hitungan milidetik, serta kemudahan distribusi ke banyak titik kehadiran geografis (Points of Presence / PoP) dekat pengguna. Namun, keterbatasannya tegas dan fundamental: Edge runtime **tidak mendukung** `node:fs`, `node:child_process`, addon native C++, maupun **socket TCP mentah** yang dibutuhkan driver standar PostgreSQL (`pg`), MySQL, dan Redis klasik.

Sebaliknya, Node.js runtime menjalankan proses penuh Node.js dengan dukungan seluruh ekosistem npm, library kriptografi lengkap (`node:crypto`), pemrosesan berkas/PDF/gambar, OpenTelemetry SDK penuh, dan **connection pool TCP persisten** ke PostgreSQL serta Redis. Memang ukuran image lebih besar dan cold start container serverless tradisional sedikit lebih lama dibanding isolate Edge, tetapi begitu server hangat atau berjalan sebagai container `output: "standalone"` yang hidup terus-menerus, eksekusi query database lokal sangat cepat dan stabil.

```mermaid
flowchart TD
    A["Evaluasi Route / Handler Next.js"] --> B{"Perlu TCP DB Pool (PostgreSQL/Redis)?"}
    B -- "Ya" --> N["Pilih Node.js Runtime"]
    B -- "Tidak" --> C{"Perlu API Node (node:fs, node:crypto, SDK berat)?"}
    C -- "Ya" --> N
    C -- "Tidak" --> D{"Murni Stateless Gateway (redirect, header, JWT)?"}
    D -- "Ya" --> E["Pertimbangkan Edge Runtime"]
    D -- "Tidak" --> N
```

Diagram keputusan di atas menyoroti jebakan latensi tersembunyi yang sangat sering terjadi di sistem produksi Indonesia. Bayangkan seorang pengguna di Surabaya membuka halaman checkout NusaMarket. Jika endpoint checkout diletakkan di Edge PoP Singapura sedangkan PostgreSQL utama berada di region Jakarta, atau lebih parah lagi di beberapa PoP berbeda di luar negeri yang harus melewati HTTP proxy tambahan per query, setiap rangkaian 5 query berurutan akan membayar penalti network round-trip lintas batas negara berkali-kali. Pada kasus tersebut, Edge runtime justru **lebih lambat** dibanding Node.js runtime yang duduk satu VPC dengan database dan mengirimkan satu respons HTML/JSON terkompresi langsung ke pengguna!

| Dimensi Evaluasi | Node.js Runtime (Default) | Edge Runtime (Selektif) |
| :--- | :--- | :--- |
| Lingkungan eksekusi | Proses Node.js penuh | V8 Isolate ringan (subset Web Standard API) |
| Akses API sistem | Penuh (`node:fs`, `node:crypto`, `node:stream`, native addon) | Web Standard API saja (`fetch`, Web Crypto, Web Streams) |
| Koneksi database & cache | Connection pool TCP langsung ke PostgreSQL / Redis | Wajib via HTTP/WebSocket driver atau connection proxy eksternal |
| Risiko latensi tersembunyi | Cold start lebih besar pada scale-to-zero tanpa instance hangat | Round-trip chaining ke database satu region bila query banyak |
| Ukuran & kompatibilitas paket | Mendukung hampir seluruh paket ekosistem npm | Sangat terbatas; library Node klasik gagal di-bundle |
| Kasus ideal di NusaMarket | Halaman PDP/katalog dengan DAL, checkout QRIS BFF, ORM PostgreSQL, webhook payment, generasi PDF/invoice | Redirect geografis ringan, manipulasi header keamanan, pembacaan flag A/B stateless, verifikasi JWT publik |

Dengan fakta tersebut, standar industri yang paling sehat untuk aplikasi Next.js modern adalah **Node.js runtime sebagai default mutlak**, bukan karena Edge buruk, melainkan karena mayoritas logika BFF dan rendering SSR di aplikasi e-commerce maupun enterprise tetap bergantung pada akses data transaksional, validasi server kompleks, dan library Node. Gunakan Edge runtime hanya setelah profil latensi geografis membuktikan keuntungan nyata pada operasi yang benar-benar stateless.

### Dampak ke infrastruktur multi-replica dan observability

Ketika aplikasi NusaMarket di-deploy secara horizontal menjadi beberapa container Node.js di balik load balancer, perilaku Cache Components memiliki implikasi operasional yang tidak boleh diabaikan. Secara default, Next.js menyimpan hasil `"use cache"` pada cache handler in-memory atau filesystem lokal milik instance container tersebut. Artinya, jika Pod A dan Pod B sama-sama menyimpan cache katalog, pemanggilan `revalidateTag('nusamarket-catalog')` pada webhook yang kebetulan mendarat di Pod A hanya akan membersihkan cache Pod A, sementara pengguna yang dialihkan ke Pod B tetap melihat harga lama hingga `revalidate` atau `expire` tercapai.

Untuk mengatasi ketidakkonsistenan tersebut pada arsitektur multi-replica, Anda perlu mengonfigurasi **distributed cache handler** (misalnya berbasis Redis) agar entri `"use cache"` dan event invalidasi `cacheTag` dibagi secara konsisten lintas seluruh instance. Selain itu, selalu pantau empat indikator kesehatan melalui OpenTelemetry dan [RUM](../../../05-lampiran/glosarium.md#rum):

1. **Cache hit ratio per tag:** jika rasio hit tag `nusamarket-catalog` turun drastis, curigai adanya parameter dinamis yang tak sengaja memperbanyak variasi cache key (high cardinality).
2. **TTFB p75 untuk static shell vs durasi dynamic hole:** static shell yang di-cache idealnya selesai dalam puluhan milidetik, sementara lonjakan durasi `<Suspense>` hole segera menunjukkan bottleneck database atau layanan inventaris.
3. **Laju invalidasi tag:** invalidasi yang terlalu sering (misalnya tiap perubahan stok satu unit menghapus tag global `nusamarket-catalog`) akan membuat caching kehilangan manfaatnya dan memicu lonjakan beban CPU/database.
4. **Durasi query dari sisi runtime:** pisahkan metrik antara waktu komputasi RSC, waktu menunggu connection pool database, dan latensi serialisasi streaming.

### Legacy Bridge Note

Tim yang memelihara repositori Next.js lintas generasi umumnya akan menemui tiga lapisan sejarah konfigurasi caching dan runtime sekaligus:

1. **Pages Router (`pages/`):** mengandalkan `getStaticProps` (dengan properti `revalidate`), `getServerSideProps` (rendering dinamis penuh per request), serta `middleware.ts` berbasis Edge untuk rewrite dan autentikasi awal. Pada era ini, tidak ada mekanisme streaming HTML parsial tingkat komponen—satu data lambat di `getServerSideProps` menahan seluruh respons HTTP hingga selesai.
2. **App Router awal (Next.js 13–15 tanpa `cacheComponents`):** mengganti API data Pages Router dengan **route segment config** seperti `export const dynamic = 'force-dynamic'`, `export const dynamic = 'force-static'`, `export const revalidate = 60`, atau `export const fetchCache = 'force-no-store'`, serta opsi per-request `fetch(url, { next: { revalidate: 60, tags: ['...'] } })`. Walaupun lebih baik, granularity-nya masih kasar di tingkat segmen rute atau terikat erat pada fungsi `fetch()`, sehingga tidak praktis untuk membungkus query ORM PostgreSQL langsung.
3. **Next.js 16 (Cache Components + `proxy.ts`):** memperkenalkan `cacheComponents: true` yang membuat konfigurasi segment lama tidak lagi menjadi pusat kendali utama, digantikan `"use cache"` + `cacheLife()` + `cacheTag()` yang bekerja pada **sembarang fungsi async** (termasuk ORM database dan SDK internal). Di layer gateway request, peran `middleware.ts` juga berevolusi menjadi konvensi [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) yang tetap difokuskan pada redirect optimistik, rewrite, dan injeksi header keamanan seperti CSP nonce—bukan tempat menaruh logika caching bisnis atau query database berat.

| Pola Legacy (Pages Router / Next.js 13–15) | Padanan Modern Next.js 16 (`cacheComponents: true`) |
| :--- | :--- |
| `getServerSideProps` / `export const dynamic = 'force-dynamic'` | Hapus konfigurasi segment; bungkus akses dinamis (`cookies()`, `connection()`) di dalam `<Suspense>` |
| `getStaticProps` + `revalidate: 60` / `export const revalidate = 60` | Bungkus fungsi/komponen data dengan `"use cache"` dan `cacheLife('minutes')` atau objek profil kustom |
| `fetch(url, { cache: 'no-store' })` / `revalidate = 0` | Hapus opsi segment `revalidate = 0`; biarkan di luar `"use cache"` dan lindungi dalam `<Suspense>` |
| `export const dynamic = 'force-static'` | Pertahankan di static shell default tanpa pemanggilan API dinamis di luar `<Suspense>` |
| `middleware.ts` (Edge) untuk auth berat & redirect | [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs) tipis untuk redirect/CSP nonce; verifikasi sesi & izin penuh di Data Access Layer (Node.js) |

Strategi migrasi paling aman pada codebase enterprise adalah bertahap rute demi rute: mulai dari rute publik bertrafik tinggi (halaman depan, katalog, artikel editorial), petakan setiap `export const dynamic` dan `revalidate` menggunakan helper pemetaan seperti di lab modul ini, pindahkan pemanggil API request-bound ke komponen anak di dalam `<Suspense>`, lalu verifikasi menggunakan `next build` agar setiap batas dinamis yang terlewat langsung tertangkap compiler sebelum masuk ke production.

## Praktik

Pada bagian praktik ini, kita membedah kode nyata di folder `./kode/` untuk membangun fondasi Cache Components, komposisi PPR, helper pemilihan runtime, serta pengujian unit menggunakan Vitest. Pastikan Anda menggunakan Node.js `>= 26` dan pnpm `>= 10`. Dependensi utama yang ter-pin di `kode/package.json` adalah `next@16.5.1`, `react@19.3.1`, `react-dom@19.3.1`, `typescript@7.0.2`, dan `vitest@5.1.2`.

### Langkah 1 · Memeriksa konfigurasi Next.js, TypeScript, dan Vitest

Langkah pertama adalah mengaktifkan mode Cache Components di `next.config.ts`. Tanpa properti `cacheComponents: true`, Next.js 16 tidak akan mengaktifkan aturan analisis prerender static shell maupun mengizinkan direktif `"use cache"` secara penuh.

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  cacheComponents: true,
};

export default nextConfig;
```

Karena pengujian unit di Vitest berjalan di luar runtime build Next.js, impor `'next/cache'` pada fungsi server perlu diarahkan ke stub ringan selama test runner berjalan. Alias `@` dan `'next/cache'` didefinisikan di `vitest.config.ts`.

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
      'next/cache': path.resolve(import.meta.dirname, 'test/next-cache-mock.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
```

Selanjutnya, root layout minimal menetapkan metadata halaman berbahasa Indonesia serta membungkus seluruh rute aplikasi tanpa membaca header atau cookie secara global sehingga static shell halaman anak tetap bisa di-prerender.

```tsx
// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 27 Cache Components & PPR',
  description: 'use cache, Partial Prerendering, dan Node.js vs Edge runtime',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

### Langkah 2 · Membuat modul data katalog ter-cache

Kita mengisolasi pembacaan data katalog unggulan di dalam `src/server/catalog-cache.ts`. Di baris pertama fungsi `getCachedCatalogHighlights`, kita menyertakan direktif `"use cache"`, diikuti profil umur `'minutes'` melalui `cacheLife('minutes')` dan label invalidasi `'nusamarket-catalog'` melalui `cacheTag('nusamarket-catalog')`. Perhatikan juga bahwa `priceIdr` disimpan sebagai integer Rupiah (`85000` dan `420000`) sehingga aman untuk kalkulasi server tanpa galat floating-point.

```ts
// File: src/server/catalog-cache.ts
import { cacheLife, cacheTag } from 'next/cache';

export interface CachedCatalogHighlight {
  id: string;
  name: string;
  priceIdr: number;
}

export async function getCachedCatalogHighlights(): Promise<CachedCatalogHighlight[]> {
  'use cache';
  cacheLife('minutes');
  cacheTag('nusamarket-catalog');

  return [
    { id: 'nm-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 },
    { id: 'nm-02', name: 'Tenun Ikat Sikka', priceIdr: 420000 },
  ];
}
```

Pada skenario database sungguhan (yang akan kita sambungkan ke PostgreSQL di Modul 28), fungsi di atas menjadi tempat paling bersih untuk memanggil Data Access Layer tanpa menyentuh `cookies()` atau `headers()`, sehingga hasil daftar produk dapat dipakai ulang lintas ribuan pengunjung sekaligus bisa di-invalidate sewaktu-waktu dari Server Action admin menggunakan `updateTag('nusamarket-catalog')`.

### Langkah 3 · Menggabungkan static shell dan `<Suspense>` hole di `page.tsx`

Sekarang kita merakit halaman utama di `src/app/page.tsx`. Fungsi `HomePage` memanggil `getCachedCatalogHighlights()` secara langsung untuk mengisi bagian `<section data-slot="static-shell">`. Karena sumber datanya ter-cache dan tidak bergantung pada konteks request, elemen judul beserta daftar produk langsung dipanggang ke static shell saat `next build`.

Sementara itu, banner stok gudang (`DynamicStockBanner`) memanggil `await connection()` dari `next/server` untuk menandai bahwa blok tersebut wajib di-render dinamis pada tiap request masuk. Pemanggilan `DynamicStockBanner` dibungkus `<Suspense fallback={<p>Memuat stok real-time...</p>}>` agar shell katalog tetap dapat dikirim instan oleh CDN tanpa tertahan oleh eksekusi stok dinamis.

```tsx
// File: src/app/page.tsx
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getCachedCatalogHighlights } from '@/server/catalog-cache';

async function DynamicStockBanner() {
  await connection();
  return <p data-slot="dynamic-suspense">Stok gudang diperbarui real-time per request.</p>;
}

export default async function HomePage() {
  const highlights = await getCachedCatalogHighlights();

  return (
    <main>
      <h1>NusaMarket Cache Components &amp; PPR</h1>
      <section data-slot="static-shell">
        <h2>Katalog Ter-cache</h2>
        <ul>
          {highlights.map((item) => (
            <li key={item.id}>
              {item.name} — Rp {item.priceIdr}
            </li>
          ))}
        </ul>
      </section>
      <Suspense fallback={<p>Memuat stok real-time...</p>}>
        <DynamicStockBanner />
      </Suspense>
    </main>
  );
}
```

> Catatan tampilan uang: pada contoh lab minimal di atas, `Rp {item.priceIdr}` dipertahankan verbatim agar selaras dengan file `./kode/src/app/page.tsx`. Saat memperluas tampilan produk untuk produksi NusaMarket, formatlah `item.priceIdr` melalui `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(item.priceIdr)` agar pemisah ribuan tampil benar (`Rp 85.000`).

### Langkah 4 · Menyusun utilitas keputusan runtime, slot PPR, dan migrasi legacy

Agar aturan arsitektur tim tidak berhenti sebagai dokumen tertulis, `src/lib/runtime-selector.ts` mengodekan tiga pure function yang dapat diuji secara deterministik:

- `chooseNextRuntime(req)`: mengembalikan `'nodejs'` segera jika fitur membutuhkan TCP database pool atau Node API (`node:fs`, `node:crypto`), dan hanya mengembalikan `'edge'` apabila `statelessGatewayOnly` bernilai `true`.
- `classifyPprSlot(usesDynamicRequestApi, usesUseCache)`: menempatkan blok yang memanggil API dinamis tanpa `"use cache"` ke `'dynamic-suspense'`, dan sisanya ke `'static-shell'`.
- `mapLegacySegmentConfig(legacy)`: menerjemahkan konfigurasi segment Next.js 13–15 (`dynamic`, `revalidate`) menjadi instruksi migrasi Cache Components Next.js 16 yang akurat.

```ts
// File: src/lib/runtime-selector.ts

export interface RuntimeRequirements {
  needsTcpDatabasePool: boolean;
  needsNodeFsOrCrypto: boolean;
  statelessGatewayOnly: boolean;
}

export function chooseNextRuntime(req: RuntimeRequirements): 'nodejs' | 'edge' {
  if (req.needsTcpDatabasePool || req.needsNodeFsOrCrypto) {
    return 'nodejs';
  }
  return req.statelessGatewayOnly ? 'edge' : 'nodejs';
}

export function classifyPprSlot(
  usesDynamicRequestApi: boolean,
  usesUseCache: boolean
): 'static-shell' | 'dynamic-suspense' {
  if (usesDynamicRequestApi && !usesUseCache) {
    return 'dynamic-suspense';
  }
  return 'static-shell';
}

export function mapLegacySegmentConfig(legacy: {
  dynamic?: 'force-dynamic' | 'force-static';
  revalidate?: number | false;
}): string {
  if (legacy.dynamic === 'force-dynamic' || legacy.revalidate === 0) {
    return 'Hapus dynamic/revalidate=0; bungkus akses dinamis di <Suspense>.';
  }
  if (typeof legacy.revalidate === 'number' && legacy.revalidate > 0) {
    return 'Ganti dengan direktif "use cache" + cacheLife() di komponen atau fungsi.';
  }
  return 'Pertahankan di static shell default Cache Components.';
}
```

### Langkah 5 · Menyiapkan mock `next/cache` dan pengujian otomatis

Untuk memisahkan logika bisnis dari runtime internal Next.js ketika menjalankan unit test, `test/next-cache-mock.ts` menyediakan ekspor tiruan untuk `cacheLife`, `cacheTag`, dan `updateTag`.

```ts
// File: test/next-cache-mock.ts
export function cacheLife(_profile: string) {}
export function cacheTag(..._tags: string[]) {}
export function updateTag(_tag: string) {}
```

Berkas pengujian `test/cache-components-ppr.test.ts` memvalidasi keputusan runtime, klasifikasi slot PPR, pemetaan konfigurasi legacy, eksekusi `getCachedCatalogHighlights()`, sekaligus melakukan pemeriksaan statis bahwa `next.config.ts` benar-benar mengaktifkan `cacheComponents: true`.

```ts
// File: test/cache-components-ppr.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  chooseNextRuntime,
  classifyPprSlot,
  mapLegacySegmentConfig,
} from '../src/lib/runtime-selector';
import { getCachedCatalogHighlights } from '../src/server/catalog-cache';

describe('Modul 27 — Cache Components, PPR & Edge vs Node Runtime', () => {
  it('memilih Node.js runtime untuk TCP DB pool dan Edge untuk gateway stateless', () => {
    expect(
      chooseNextRuntime({
        needsTcpDatabasePool: true,
        needsNodeFsOrCrypto: false,
        statelessGatewayOnly: false,
      })
    ).toBe('nodejs');

    expect(
      chooseNextRuntime({
        needsTcpDatabasePool: false,
        needsNodeFsOrCrypto: false,
        statelessGatewayOnly: true,
      })
    ).toBe('edge');
  });

  it('mengklasifikasikan slot PPR dan memetakan segment config lama', () => {
    expect(classifyPprSlot(false, true)).toBe('static-shell');
    expect(classifyPprSlot(true, false)).toBe('dynamic-suspense');
    expect(mapLegacySegmentConfig({ revalidate: 60 })).toContain('"use cache"');
  });

  it('memuat katalog ter-cache dan memastikan next.config.ts mengaktifkan cacheComponents', async () => {
    const items = await getCachedCatalogHighlights();
    expect(items).toHaveLength(2);

    const cfg = fs.readFileSync(
      path.resolve(__dirname, '../next.config.ts'),
      'utf8'
    );
    expect(cfg).toContain('cacheComponents: true');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah PowerShell berikut dari direktori `kode/` modul ini untuk memasang dependensi (bila `node_modules` belum tersedia), menjalankan pengujian unit Vitest, lalu mengeksekusi suite verifikasi lengkap `./uji.ps1` yang turut memeriksa `next build`, `tsc --noEmit`, header `File:`, encoding bebas BOM, keberadaan `pnpm-lock.yaml`, serta seluruh `solusi/latihan-1..4`:

```powershell
Set-Location 02-nextjs\bagian-6-integrasi-dan-topik-khusus\27-cache-components-ppr-dan-edge-runtime-tradeoff\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 27 Next.js · Cache Components, PPR & Edge vs Node Runtime ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Cache Components, PPR Suspense & runtime selector terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 27 Next.js).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Pertahankan **Node.js runtime** sebagai default mutlak untuk seluruh rute, Server Action, dan Route Handler yang berinteraksi dengan database relasional, Redis, SDK server, atau operasi kriptografi Node; aktifkan Edge runtime secara selektif hanya setelah benchmark latensi geografis di layer gateway membuktikan keuntungan yang terukur tanpa menambah hop jaringan ke database.

Selain prinsip pemilihan runtime di atas, terapkan disiplin operasional berikut agar Cache Components dan PPR tetap aman saat trafik melonjak:

1. **Pusatkan `cacheTag` dalam registry konstan bersama.** Jangan menulis string tag mentah seperti `'nusamarket-catalog'` tersebar di belasan file karena satu typo (`'nusamarket-katalog'`) menyebabkan `updateTag()` diam-diam gagal membatalkan cache tanpa error TypeScript.
2. **Desain skeleton `<Suspense>` dengan dimensi tetap.** Dynamic hole yang mengisi teks harga, badge stok, atau keranjang wajib memiliki tinggi minimum (`min-h`) atau rasio aspek setara konten final agar proses streaming masuk ke halaman tidak menggeser tata letak dan merusak skor [CLS](../../../05-lampiran/glosarium.md#cls) (`<= 0.1`).
3. **Pisahkan cache data publik dari otorisasi pengguna.** Data yang dibungkus `"use cache"` hanya boleh berisi DTO publik (nama produk, harga dasar integer Rupiah, slug, spesifikasi). Jangan pernah menaruh alamat rumah, riwayat transaksi, atau status peran (`CUSTOMER`, `MERCHANT_ADMIN`) di dalam fungsi ter-cache kecuali kunci cache-nya memang terisolasi ketat—dan untuk data personal sensitif, selalu lakukan fetch dinamis di dalam `<Suspense>` melalui Data Access Layer yang memverifikasi ulang sesi.
4. **Normalisasi zona waktu dan angka di luar layer penyimpanan cache.** Simpan seluruh timestamp dalam UTC ISO-8601 dan nominal uang dalam integer Rupiah. Hindari memanggil `new Date().toLocaleString()` tanpa argumen timezone eksplisit di dalam `"use cache"` karena output HTML bisa ter-cache menggunakan zona waktu UTC server alih-alih `Asia/Jakarta`.
5. **Gunakan shared cache handler untuk deployment multi-replica.** Bila aplikasi berjalan lebih dari satu container Next.js di Kubernetes atau platform container lain, konfigurasikan cache handler terdistribusi (Redis) agar `revalidateTag()` dan `updateTag()` menyinkronkan invalidasi di semua pod secara serentak.
6. **Pantau metrik `next build` route output sebelum merge.** Setiap pull request yang menyentuh rute SEO-critical sebaiknya memastikan indikator rute PPR/partial prerender tetap aktif, ukuran dynamic hole tidak membengkak, dan tidak ada komponen dinamis yang naik tak sengaja ke `layout.tsx`.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengakses `cookies()`, `headers()`, atau `connection()` langsung di tubuh atas `page.tsx` atau `layout.tsx` tanpa membungkus komponen pemanggilnya di dalam `<Suspense>` akan menggagalkan `next build` saat `cacheComponents: true` aktif, karena static shell PPR tidak dapat dibentuk secara utuh.

Berikut empat anti-pattern paling sering terjadi saat tim mengadopsi Cache Components, PPR, dan pemilihan runtime di proyek Next.js produksi:

### 1. Memanggil API dinamis langsung di komponen induk tanpa `<Suspense>`

**Kode salah:**

```tsx
// Contoh anti-pattern: connection() memblokir seluruh halaman
import { connection } from 'next/server';
import { getCachedCatalogHighlights } from '@/server/catalog-cache';

export default async function HomePage() {
  await connection();
  const highlights = await getCachedCatalogHighlights();
  return <main>{highlights.length} produk siap dikirim</main>;
}
```

**Akibatnya:** `next build` menolak membuat static shell ketika `cacheComponents: true` aktif (atau jika dipaksa dinamis di konfigurasi lama, seluruh konten katalog menunggu request baru sebelum satu byte HTML pertama dikirim ke browser).

**Kode benar:** Pindahkan `await connection()` ke komponen anak terkecil yang memang membutuhkan kesegaran per request, lalu bungkus dengan `<Suspense>` agar bagian katalog ter-cache tetap masuk static shell seperti pada `src/app/page.tsx`.

```tsx
// Contoh benar: isolasi dinamis di dalam <Suspense>
import { Suspense } from 'react';
import { connection } from 'next/server';
import { getCachedCatalogHighlights } from '@/server/catalog-cache';

async function DynamicStockNotice() {
  await connection();
  return <p>Stok gudang diperbarui real-time per request.</p>;
}

export default async function HomePage() {
  const highlights = await getCachedCatalogHighlights();
  return (
    <main>
      <p>{highlights.length} produk unggulan</p>
      <Suspense fallback={<p>Memuat stok...</p>}>
        <DynamicStockNotice />
      </Suspense>
    </main>
  );
}
```

### 2. Membaca `cookies()` atau `headers()` di dalam blok `"use cache"`

**Kode salah:**

```ts
// Contoh anti-pattern: membaca cookie sesi di dalam "use cache"
import { cookies } from 'next/headers';
import { cacheLife } from 'next/cache';

export async function getCartSummary() {
  'use cache';
  cacheLife('minutes');
  const session = (await cookies()).get('nm_session')?.value;
  return { session, itemCount: 3 };
}
```

**Akibatnya:** Next.js melarang pembacaan request-bound API di dalam cakupan `"use cache"` dan melempar build/runtime error karena hasil fungsi berisiko terbagi lintas pengguna (cross-user data leak atau cache poisoning).

**Kode benar:** Ambil nilai kontekstual dari luar boundary `"use cache"` (di dalam komponen `<Suspense>`), lalu hanya teruskan identifier publik atau aman yang memang perlu masuk cache key—atau untuk keranjang belanja personal, biarkan fungsi berjalan dinamis tanpa `"use cache"`.

```ts
// Contoh benar: baca session di luar "use cache" dan jangan cache data keranjang personal
import { cookies } from 'next/headers';

export async function getDynamicCartSummary() {
  const sessionId = (await cookies()).get('nm_session')?.value;
  if (!sessionId) return { itemCount: 0 };
  return { itemCount: 3 };
}
```

### 3. Memaksa rute transaksi database ke Edge runtime

**Kode salah:**

```ts
// Contoh anti-pattern: memaksa Route Handler ORM PostgreSQL berjalan di Edge
export const runtime = 'edge';

import { Pool } from 'pg';

export async function GET() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const { rows } = await pool.query('SELECT id, price_idr FROM products LIMIT 10');
  return Response.json(rows);
}
```

**Akibatnya:** Build atau eksekusi runtime gagal karena driver `pg` bergantung pada socket TCP mentah dan modul inti Node.js yang tidak tersedia di V8 Isolate Edge. Bahkan bila diganti driver HTTP proxy, rangkaian query checkout transaksional kehilangan keuntungan pooling TCP dan membayar tambahan latensi antar-region.

**Kode benar:** Biarkan rute transaksi database dan checkout BFF menggunakan **Node.js runtime** default (gunakan singleton connection pool sesuai pola Modul 28), sementara Edge hanya dipakai pada operasi stateless ringan seperti redirect atau inspeksi header di gateway.

```ts
// Contoh benar: gunakan default Node.js runtime untuk database TCP pool
export const runtime = 'nodejs';

export async function GET() {
  return Response.json({ ok: true, runtime: 'nodejs' });
}
```

### 4. Mengandalkan `cacheLife('hours')` tanpa `cacheTag` untuk promo dan harga

**Kode salah:**

```ts
// Contoh anti-pattern: cache panjang tanpa tag invalidasi
import { cacheLife } from 'next/cache';

export async function getPromoProducts() {
  'use cache';
  cacheLife('hours');
  return [{ id: 'nm-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 }];
}
```

**Akibatnya:** Saat tim operasional menurunkan atau membatalkan diskon flash sale karena stok menipis, storefront masih menampilkan harga promo lama hingga berjam-jam kemudian. Ketidakcocokan antara harga yang dilihat pengguna di browser dan harga yang dihitung ulang server saat checkout (sesuai aturan bisnis `BR-01`) memicu lonjakan komplain serta pembatalan pesanan.

**Kode benar:** Selalu pasangkan profil `cacheLife()` sesuai tingkat volatilitas domain (misalnya `'seconds'` untuk promo flash sale, `'minutes'` untuk katalog, `'hours'` untuk editorial) sekaligus deklarasikan `cacheTag()` eksplisit agar Server Action admin dapat langsung memanggil `updateTag()`.

```ts
// Contoh benar: profil pendek + tag eksplisit untuk invalidasi cepat
import { cacheLife, cacheTag } from 'next/cache';

export async function getPromoProducts() {
  'use cache';
  cacheLife('seconds');
  cacheTag('nusamarket-promo', 'nusamarket-catalog');
  return [{ id: 'nm-01', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000 }];
}
```

## Di dunia nyata

Bayangkan lonjakan trafik pada malam kampanye **Promo Kembar 11.11** di **NusaMarket** (`shop.nusamarket.test`). Puluhan ribu pembeli dari Sumatra hingga Papua membuka halaman utama dan halaman produk yang sama secara serentak tepat pukul `2026-11-10T17:00:00.000Z` (tengah malam `00.00 WIB` di `Asia/Jakarta`, pukul `01.00 WITA` di `Asia/Makassar`, dan pukul `02.00 WIT` di `Asia/Jayapura`). Pada menit-menit puncak tersebut, rasio traffic antara pembaca anonim dari tautan media sosial dan pembeli yang benar-benar membuka laci keranjang biasanya sangat timpang.

Dengan arsitektur **Cache Components + PPR**, lebih dari 90% beban halaman utama—layout, navigasi, banner kategori, foto hero, serta ulasan editorial terkurasi—tersaji langsung dari static shell CDN dengan [TTFB](../../../05-lampiran/glosarium.md#ttfb) di bawah 50 ms tanpa menyentuh PostgreSQL sama sekali. Sementara itu, dua `<Suspense>` hole kecil yang berjalan di **Node.js runtime** menangani data paling sensitif: sisa stok gudang per varian dan ringkasan keranjang terautentikasi. Ketika editor memperbarui satu harga produk atau menutup satu flash sale, dashboard merchant memicu Server Action yang memanggil `updateTag('nusamarket-promo')`—membatalkan tepat potongan data promo tanpa membuang cache artikel editorial yang berumur jam.

Di lapisan depan, `proxy.ts` bekerja tipis untuk mengarahkan kode wilayah atau menyuntikkan header CSP nonce dan pengamatan `traceparent` untuk [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry). Namun validasi akhir sesi, otorisasi role `MERCHANT_ADMIN`, pembacaan koneksi pool PostgreSQL, serta perhitungan ulang harga integer Rupiah dan pembuatan transaksi QRIS idempotent (`BR-01`, `BR-02`, `BR-03`) tetap berjalan kokoh di atas **Node.js runtime** tepat di satu VPC dengan database. Kombinasi pemisahan shell, dynamic hole, dan runtime yang disiplin menjaga biaya infrastruktur tetap datar meski trafik kampanye melonjak berkali-kali lipat, sekaligus memenuhi target Core Web Vitals di perangkat mobile berjaringan lambat.

## Latihan

Empat latihan mandiri di bawah ini memiliki solusi referensi terverifikasi di folder [`solusi/`](solusi/). Kerjakan terlebih dahulu tanpa membuka kunci jawaban, lalu cocokkan dan jalankan `pnpm test` di masing-masing subfolder solusi.

1. **[Dasar] Selektor Runtime Node.js vs Edge (`solusi/latihan-1/`):**
   Implementasikan fungsi `chooseNextRuntime(req)` pada `src/runtime-choice.ts` yang menerima `{ needsTcpDb: boolean; needsNodeFs: boolean; statelessOnly: boolean }` dan mengembalikan `'nodejs'` atau `'edge'`. Pastikan kebutuhan database TCP atau API Node selalu menang atas flag `statelessOnly`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1/` lulus seluruh skenario (`needsTcpDb: true, statelessOnly: true` menghasilkan `'nodejs'`; `needsTcpDb: false, needsNodeFs: false, statelessOnly: true` menghasilkan `'edge'`), dan `pnpm run typecheck` bersih tanpa error.

2. **[Dasar] Klasifikasi Slot PPR (`solusi/latihan-2/`):**
   Buat fungsi `classifyPprSlot(usesDynamicRequestApi, usesUseCache)` pada `src/ppr-slot.ts` untuk memisahkan komponen yang wajib masuk `'dynamic-suspense'` dari komponen yang aman berada di `'static-shell'`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-2/` lulus uji kombinasi `(false, true) -> 'static-shell'` dan `(true, false) -> 'dynamic-suspense'`, serta kode lulus `tsc --noEmit` dalam mode strict.

3. **[Menengah] Perencana Cache Tag & Life (`solusi/latihan-3/`):**
   Tulis fungsi `buildCacheTagPlan(domain)` pada `src/cache-plan.ts` yang menerima `'catalog' | 'editorial' | 'promo'` dan mengembalikan objek `{ life, tags }` sesuai tingkat volatilitas domain NusaMarket (`promo` berumur `'seconds'` dengan tag `'nusamarket-promo'`, `editorial` berumur `'hours'` dengan tag `'nusamarket-editorial'`, dan `catalog` berumur `'minutes'` dengan tag `'nusamarket-catalog'`).
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3/` memverifikasi pemetaan `catalog` dan `promo` (serta Anda menambahkan/memastikan cabang `editorial` mengembalikan `'hours'` dan `['nusamarket-editorial']`), dengan `pnpm run typecheck` lulus 100%.

4. **[Tantangan] Migrasi Segment Config Lama (`solusi/latihan-4/`):**
   Implementasikan fungsi `mapLegacySegmentConfig(legacy)` pada `src/legacy-mapper.ts` yang menerjemahkan opsi Next.js 13–15 (`dynamic?: 'force-dynamic' | 'force-static'`, `revalidate?: number | false`) menjadi rekomendasi migrasi Cache Components Next.js 16 yang menyebutkan `<Suspense>`, `"use cache"` + `cacheLife()`, atau static shell default secara akurat.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4/` lulus seluruh assertion (`force-dynamic` mengandung `'<Suspense>'`, `revalidate: 60` mengandung `'"use cache"'`), `pnpm run typecheck` lulus, dan Anda mampu menjelaskan mengapa `revalidate: 0` diperlakukan setara `force-dynamic`.

## Ringkasan

- Mengaktifkan `cacheComponents: true` di `next.config.ts` mengubah caching Next.js 16 menjadi eksplisit (opt-in): segala sesuatu bersifat dinamis secara default kecuali berada dalam fungsi/komponen sinkron statis atau berlabel `"use cache"`.
- Kombinasi `cacheLife()` (dengan parameter `stale`, `revalidate`, dan `expire`) serta `cacheTag()` memberi kendali halus per domain data; gunakan `revalidateTag()` untuk pembaruan stale-while-revalidate dan `updateTag()` di Server Actions untuk kebutuhan read-your-own-writes.
- Partial Prerendering (PPR) menggabungkan static shell yang disajikan instan oleh CDN dengan dynamic `<Suspense>` hole pemanggil `cookies()`, `headers()`, `searchParams`, atau `connection()` dalam satu respons HTTP streaming.
- Posisikan `<Suspense>` serendah mungkin di sekitar komponen dinamis dan berikan skeleton berdimensi stabil agar TTFB/LCP tetap cepat tanpa mengorbankan CLS.
- **Node.js runtime** adalah pilihan default untuk aplikasi full-stack karena mendukung penuh ekosistem npm, `node:crypto`/`node:fs`, serta connection pool TCP PostgreSQL/Redis; **Edge runtime** hanya cocok untuk operasi gateway stateless ringan yang terbukti diuntungkan latensi geografis.
- Pada deployment multi-replica, cache lokal per container tidak otomatis tersinkronisasi saat `updateTag()`/`revalidateTag()` berjalan; gunakan shared cache handler terdistribusi dan pantau rasio cache hit melalui OpenTelemetry.
- Konfigurasi segment lama (`export const dynamic`, `export const revalidate`) dan `middleware.ts` dapat dimigrasikan bertahap ke `"use cache"`, `<Suspense>`, serta `proxy.ts` dengan validasi otomatis melalui `next build`.

## Referensi resmi

- [Next.js Docs: `use cache` Directive](https://nextjs.org/docs/app/api-reference/directives/use-cache)
- [Next.js Docs: `cacheLife` Function](https://nextjs.org/docs/app/api-reference/functions/cacheLife)
- [Next.js Docs: `cacheTag` Function](https://nextjs.org/docs/app/api-reference/functions/cacheTag)
- [Next.js Docs: `updateTag` Function](https://nextjs.org/docs/app/api-reference/functions/updateTag)
- [Next.js Docs: Edge and Node.js Runtimes](https://nextjs.org/docs/app/building-your-application/rendering/edge-and-nodejs-runtimes)
- [React Docs: `<Suspense>`](https://react.dev/reference/react/Suspense)

## Checkpoint capstone

- [x] Strategi Cache Components (`"use cache"`, `cacheTag`), PPR `<Suspense>`, dan pemilihan runtime Node.js untuk DAL database konsisten pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).
- [ ] Pastikan seluruh widget harga dan stok real-time pada halaman produk NusaMarket telah dipisahkan ke dalam `<Suspense>` hole tersendiri dan tetap menjaga integritas harga integer Rupiah di server (`BR-01`, `BR-02`, `BR-04`).

---

**Navigasi:** [← Modul 26: Integrasi AI/LLM di Frontend](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Modul 28: Next.js sebagai BFF Penuh dengan PostgreSQL & ORM →](../28-nextjs-sebagai-bff-penuh-postgresql-dan-orm/README.md) · [Silabus](../../../SILABUS.md)
