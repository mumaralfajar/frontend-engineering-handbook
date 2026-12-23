# Modul 21 · Micro-Frontends & Migrasi Legacy (Strangler Fig)

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam
> **Prasyarat:** Memahami routing App Router, `proxy.ts`, dan arsitektur monorepo pada Bagian I–IV.

Modul ini memandu Anda merancang pemecahan aplikasi Next.js berskala besar memakai [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones) dan mengeksekusi migrasi bertahap dari sistem legacy melalui pola [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig) tanpa menghentikan trafik bisnis. Anda akan membedah trade-off isolasi deployment, navigasi lintas-zone, berbagi cookie sesi antar-subdomain, hingga mekanisme rollback rute instan yang aman untuk platform consumer e-commerce seperti NusaMarket.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membedakan arsitektur monorepo, [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones), [Module Federation](../../../05-lampiran/glosarium.md#module-federation), dan [Web Components](../../../05-lampiran/glosarium.md#web-components) berdasarkan kebutuhan siklus rilis, SEO, serta kompatibilitas React Server Components.
2. Mengonfigurasi aturan `rewrites` dan `assetPrefix` unik pada aplikasi Next.js 16 agar beberapa deployment independen tampil menyatu di bawah satu origin tanpa bentrokan aset `/_next/static/*`.
3. Mengimplementasikan komponen navigasi lintas-zone yang memisahkan soft navigation (`<Link>`) intra-zone dari hard navigation (`<a>`) lintas-zone untuk mencegah kerusakan pohon router client.
4. Memvalidasi atribut keamanan [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) dan [SameSite cookie](../../../05-lampiran/glosarium.md#samesite-cookie) (`HttpOnly`, `SameSite=Lax`, `Path=/`, dan `Domain=.nusamarket.test`) guna menyatukan sesi pengguna antar-zone secara aman.
5. Merancang strategi migrasi [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig) rute demi rute dari Pages Router atau SPA legacy menuju Next.js [App Router](../../../05-lampiran/glosarium.md#app-router) lengkap dengan mekanisme rollback instan.
6. Menguji seluruh kontrak konfigurasi, navigasi, cookie, dan routing migrasi secara otomatis memakai Vitest 5 serta skrip verifikasi `uji.ps1`.

## Konsep

### Masalah yang diselesaikan

Pada awal pertumbuhan sebuah produk digital, menyimpan seluruh fitur ke dalam satu aplikasi Next.js tunggal adalah keputusan yang paling masuk akal. Waktu build masih hitungan detik, hanya ada satu pipeline CI/CD, berbagi komponen UI semudah mengimpor file lokal, dan navigasi antar-halaman memanfaatkan perpindahan SPA instan. Namun ketika organisasi bertumbuh menjadi beberapa squad otonom dengan target bisnis yang berbeda — di NusaMarket misalnya tim Storefront yang mengejar SEO katalog, tim Editorial yang menerbitkan artikel ulasan harian, dan tim Checkout yang menjaga ketersediaan pembayaran QRIS — satu aplikasi monolitik mulai menciptakan hambatan struktural yang nyata.

Hambatan pertama adalah **radius ledakan (blast radius)** dan **kopling rilis**. Sebuah perubahan kecil pada komponen editor artikel atau pembaruan dependency analitik di halaman ulasan ikut memaksa tim Checkout menjalankan build ulang, regresi test penuh, dan menunggu antrean deploy produksi. Lebih buruk lagi, bug runtime pada rute minor atau kegagalan konfigurasi header di satu fitur berpotensi menjatuhkan build seluruh platform sehingga kampanye promo utama ikut tertunda. Di organisasi yang sibuk, antrean merge request di satu branch utama juga memicu konflik berkala pada berkas bersama seperti `next.config.ts`, `layout.tsx`, atau manifest dependency.

Hambatan kedua adalah **ketidakseimbangan ritme migrasi teknologi**. Banyak perusahaan di industri memiliki ratusan halaman legacy — entah berbasis Next.js Pages Router lama maupun Single-Page Application (SPA) — yang terus menghasilkan transaksi setiap hari. Menghentikan pengembangan fitur selama enam hingga dua belas bulan untuk melakukan penulisan ulang total (big-bang rewrite) hampir selalu berakhir mahal: kebutuhan bisnis berubah di tengah jalan, bug lama yang sudah terpecahkan tanpa sengaja muncul kembali, dan hari peluncuran ulang berubah menjadi pertaruhan berisiko tinggi terhadap pendapatan harian.

[Micro-frontends](../../../05-lampiran/glosarium.md#micro-frontends) hadir bukan sebagai tren arsitektur untuk terlihat canggih, melainkan sebagai jawaban atas **masalah koordinasi organisasi dan risiko operasional** sesuai hukum Conway: struktur perangkat lunak cenderung mencerminkan struktur komunikasi tim yang membangunnya. Di sisi lain, memecah aplikasi terlalu dini justru memindahkan kerumitan dari kode ke infrastruktur. Biaya operasional multi-deployment, duplikasi konfigurasi keamanan, pemantauan error lintas-layanan, serta konsistensi desain visual akan membebani tim kecil secara drastis. Oleh sebab itu, sebelum memutus satu monolith menjadi beberapa unit terpisah, Anda wajib memastikan bahwa hambatan yang Anda selesaikan benar-benar berupa kebutuhan *siklus rilis independen antar-domain bisnis*, bukan sekadar kerapian folder. Untuk tim kecil hingga menengah yang masih bisa berkoordinasi dalam satu jadwal rilis, [monorepo](../../../05-lampiran/glosarium.md#monorepo) dengan Turborepo dan boundary paket ketat seperti pada Modul 20 jauh lebih murah untuk dipelihara.

### Taksonomi micro-frontends: Multi-Zones vs Module Federation vs Web Components

Istilah micro-frontends sering dianggap sinonim dengan satu teknologi tertentu, padahal ada beberapa strategi integrasi dengan titik komposisi yang berbeda. Pilihan strategi sangat memengaruhi kinerja [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals), kemudahan caching, pengalaman developer, dan kecocokannya dengan ekosistem React 19 serta Next.js 16 App Router.

1. **Integrasi build-time (Monorepo + paket modular):** Secara teknis bukan micro-frontends sejati karena masih menghasilkan satu artefak deployment tunggal, tetapi memberi isolasi kepemilikan kode lewat paket seperti `@nusamarket/ui` dan `@nusamarket/catalog`. Cocok bila bottleneck Anda berada pada struktur kode dan kecepatan CI parsial, namun rilis tetap bisa disatukan.
2. **Integrasi server/routing-time (Next.js Multi-Zones):** Setiap domain bisnis adalah aplikasi Next.js independen dengan repo (atau app di dalam monorepo), pipeline build, dan deployment terpisah. Satu titik masuk — zone utama atau reverse proxy/CDN di depannya — mengarahkan permintaan HTTP berdasarkan awalan path URL. Pendekatan ini mempertahankan seluruh kekuatan Server-Side Rendering (SSR), streaming `<Suspense>`, React Server Components (RSC), dan optimasi [LCP](../../../05-lampiran/glosarium.md#lcp) per zone tanpa mencampurkan bundle JavaScript lintas tim di satu halaman yang sama.
3. **Integrasi runtime JavaScript (Module Federation / Native Federation):** Aplikasi host shell memuat modul UI terkompilasi dari aplikasi remote secara dinamis saat runtime di browser melalui manifest seperti `remoteEntry.js`. Pola ini kuat ketika beberapa tim harus menyusun *satu layar yang sama* (misalnya dashboard internal padat widget dengan siklus rilis independen). Namun di ekosistem Next.js App Router, Module Federation runtime membawa gesekan besar: model RSC, server action ID, CSS scoping, dan versi React singleton sulit dijaga stabil lintas build terpisah, serta menambah latensi waterfall jaringan sebelum [LCP](../../../05-lampiran/glosarium.md#lcp) selesai.
4. **Integrasi DOM standar (Web Components / `customElements`):** Sub-aplikasi dibungkus sebagai tag HTML kustom yang berkomunikasi lewat atribut dan `CustomEvent`. Berguna ketika Anda terpaksa menyatukan dua framework yang benar-benar berbeda selama masa transisi (misalnya widget keranjang React di atas halaman Angular atau Blade lama), tetapi membutuhkan jembatan tambahan untuk sinkronisasi SSR, aksesibilitas, dan design tokens.

Tabel berikut merangkum trade-off keempat pendekatan tersebut dalam konteks platform consumer e-commerce SEO-critical seperti NusaMarket:

| Dimensi evaluasi | Monorepo (1 deploy) | Next.js Multi-Zones | Module Federation (runtime) | Web Components |
|---|---|---|---|---|
| **Siklus rilis independen** | Tidak (satu deploy) | Ya, per zone/domain | Ya, per remote module | Ya, per bundle komponen |
| **Granularitas integrasi** | Paket & modul internal | Level halaman / prefix URL | Level widget di satu halaman | Level elemen DOM |
| **Dukungan RSC & SSR Next.js 16** | Penuh dan natif | Penuh dan natif per zone | Terbatas / kompleks tinggi | Terbatas pada SSR (Client heavy) |
| **Risiko degradasi LCP & bundle** | Rendah (optimasi global) | Rendah (bundle per zone terpisah) | Sedang–tinggi (runtime waterfall) | Sedang (duplikasi runtime) |
| **Konsistensi navigasi** | Soft `<Link>` di seluruh app | Soft `<Link>` intra-zone, `<a>` lintas-zone | Soft navigation satu shell | Tergantung host router |
| **Beban operasional Infra/Ops** | Paling rendah | Sedang (routing, cookie, observability) | Tinggi (sinkronisasi versi & CORS) | Sedang–tinggi (styling & a11y bridge) |

Kesimpulan arsitekturalnya jelas: untuk aplikasi consumer publik yang bertumpu pada performa halaman awal, SEO, dan Server Components, **Next.js Multi-Zones** adalah titik keseimbangan paling sehat ketika Anda memang membutuhkan otonomi deployment penuh. Multi-Zones memberi isolasi kegagalan yang nyata — bila deploy tim Editorial bermasalah, halaman produk dan checkout QRIS tetap berjalan — tanpa memaksa browser menanggung beban orkestrasi runtime lintas bundle yang rapuh.

### Arsitektur Next.js Multi-Zones: rewrites, assetPrefix, dan batas domain

Dalam pola [Next.js Multi-Zones](../../../05-lampiran/glosarium.md#nextjs-multi-zones), pengguna selalu melihat satu domain tunggal yang konsisten di address bar browser, yaitu `https://nusamarket.test`. Di belakang layar, platform tersebut sesungguhnya tersusun atas beberapa deployment Next.js terpisah yang dikelola oleh tim berbeda:

- **Zone utama (`storefront`):** Melayani rute inti seperti `/`, `/products`, dan `/products/[slug]`. Zone ini bertindak sebagai pintu masuk utama sekaligus menyimpan konfigurasi `rewrites()` untuk meneruskan prefix tertentu ke zone sekunder.
- **Zone sekunder (`editorial`):** Berjalan pada origin internal `https://editorial.nusamarket.test` dan memiliki tanggung jawab penuh atas rute `/editorial/:path*`.
- **Zone sekunder (`checkout`):** Berjalan pada origin internal `https://checkout.nusamarket.test` dan mengelola alur transaksi bernilai tinggi di `/checkout/:path*`.

Mekanisme `rewrites` bekerja berbeda dari `redirects`. Pada redirect HTTP (`301`/`302`/`307`), server menyuruh browser berpindah URL sehingga address bar berubah dan browser harus melakukan round-trip baru. Pada rewrite, server zone utama (atau lapisan CDN/edge proxy) mem-fetch respons HTML maupun aset dari server zone sekunder secara transparan lalu mengembalikannya kepada browser di bawah origin `nusamarket.test`. Bagi mesin pencari maupun pengguna akhir, semua halaman tampak hidup pada satu situs utuh.

```mermaid
flowchart TD
    User["Browser (nusamarket.test)"] -->|"GET /products"| Storefront["Zone Utama: Storefront (/)"]
    User -->|"GET /editorial/*"| RewriteEd["rewrites() -> editorial.nusamarket.test"]
    User -->|"GET /editorial-static/_next/*"| AssetEd["Zone Editorial (assetPrefix: /editorial-static)"]
    User -->|"GET /checkout/*"| RewriteCo["rewrites() -> checkout.nusamarket.test"]
    RewriteEd -.->|"Cookie Domain=.nusamarket.test (HttpOnly)"| Storefront
    RewriteCo -.->|"Cookie Domain=.nusamarket.test (HttpOnly)"| Storefront
```

Mengapa setiap zone sekunder **wajib** memiliki `assetPrefix` unik seperti `/editorial-static` atau `/checkout-static`? Perhatikan bagaimana Next.js menamai aset build-nya secara default. Seluruh file JavaScript chunk, CSS, dan runtime manifest di-emit ke jalur relatif `/_next/static/...`. Apabila zone Storefront dan zone Editorial sama-sama memakai path default tersebut, ketika browser menerima HTML halaman `/editorial/jejak-kopi-gayo` melalui `nusamarket.test`, browser akan meminta `/_next/static/chunks/app-editorial-abc123.js` ke `nusamarket.test`. Zone utama tidak mengenali hash chunk milik zone Editorial karena kode itu di-build di pipeline terpisah, sehingga server membalas `404 Not Found` dan halaman tampil tanpa gaya maupun interaktivitas.

Dengan menetapkan `assetPrefix: '/editorial-static'` pada `next.config.ts` di zone Editorial serta menambahkan aturan rewrite `/editorial-static/:path*` di zone utama, setiap HTML yang di-render zone Editorial otomatis menuliskan referensi skrip ke `/editorial-static/_next/static/...`. Saat browser mengunduhnya, zone utama langsung meneruskan permintaan aset tersebut tepat ke server zone Editorial. Tidak ada tabrakan namespace, bahkan jika dua zone kebetulan menggunakan versi Next.js minor yang berbeda atau menghasilkan nama chunk yang sama.

Hal serupa perlu diperhatikan pada **batas invalidasi cache dan CDN**. Karena setiap zone memiliki siklus deploy independen, tag cache yang diterbitkan oleh [Cache Components](../../../05-lampiran/glosarium.md#cache-components) (seperti `cacheTag('editorial-home')` atau `cacheTag('product-detail-kopi-gayo')`) bersifat lokal pada runtime cache masing-masing zone, kecuali Anda menyambungkannya ke penyimpanan cache terdistribusi atau CDN bersama yang mendukung `Surrogate-Key` / cache tag per zone. Pastikan prefix header dan tag cache di-namespace menurut nama zone (misalnya `editorial:article-42`, `storefront:product-88`) agar invalidasi massal dari CMS editorial tidak secara tidak sengaja mengosongkan cache katalog produk yang sedang padat trafik.

### Hard navigation vs soft navigation dan berbagi state antar-zone

Salah satu konsekuensi teknis terbesar dari pemisahan aplikasi ke beberapa zone adalah **isolasi pohon router di browser**. Ketika pengguna membuka halaman `/` di zone Storefront, browser mengunduh runtime App Router milik zone Storefront beserta manifest rute-rute yang hanya dikenal oleh aplikasi Storefront (seperti `/` dan `/products`). Router client tersebut tidak mengetahui keberadaan komponen Server/Client maupun segmen halaman yang tinggal di server Editorial atau Checkout.

Dari prinsip ini lahir aturan navigasi fundamental pada Multi-Zones:

- **Intra-zone (`/` menuju `/products`):** Asal dan tujuan berada di dalam satu deployment Next.js yang sama. Gunakan komponen `<Link>` dari `next/link` untuk menikmati soft navigation: Next.js melakukan prefetch payload RSC di latar belakang, mempertahankan state layout yang sudah terpasang, dan menukar konten tanpa memuat ulang dokumen HTML penuh.
- **Cross-zone (`/` menuju `/editorial/jejak-kopi-gayo` atau `/checkout`):** Asal dan tujuan berada di deployment yang berbeda. Anda **wajib** memakai elemen HTML native `<a>` agar browser melakukan hard navigation (full document request) ke server. Dengan cara ini, zone utama memicu aturan `rewrites()`, browser menerima HTML utuh beserta skrip runtime milik zone tujuan, dan siklus hidup aplikasi lama di memori browser dibersihkan dengan rapi.

Apabila tim secara tidak sengaja memakai `<Link>` untuk tautan lintas-zone, Next.js akan mencoba melakukan prefetch payload RSC ke server yang salah. Pada beberapa kondisi, router memang dapat jatuh kembali ke navigasi penuh setelah request pertama gagal atau mengembalikan header tidak cocok — tetapi sebelum fallback itu terjadi, pengguna mengalami jeda tambahan, log error server membengkak oleh permintaan 404 prefetch, dan metrik [INP](../../../05-lampiran/glosarium.md#inp) terasa tersendat. Membungkus keputusan ini dalam satu komponen khusus seperti `<ZoneLink>` menghilangkan beban menghafal batas zone dari bahu developer fitur.

Bagaimana dengan **state yang harus tetap konsisten lintas-zone**, misalnya identitas pengguna yang sedang login atau jumlah item di keranjang belanja? Karena setiap navigasi lintas-zone melakukan reload dokumen penuh, seluruh state memori JavaScript (Context, Zustand, React Query cache) akan hilang seketika saat pengguna menyeberang dari Storefront ke Checkout. Selain itu, walaupun browser melihat URL `nusamarket.test`, jika suatu saat zone diakses lewat subdomain langsung (`editorial.nusamarket.test`), [Same-Origin Policy (SOP)](../../../05-lampiran/glosarium.md#sop) melarang `localStorage` dibaca lintas-subdomain.

Solusi paling aman dan deterministik adalah menjadikan **server sebagai sumber kebenaran tunggal** yang diikat oleh cookie sesi terpadu:

- Saat pengguna login melalui endpoint autentikasi [BFF](../../../05-lampiran/glosarium.md#bff), server mengirim header `Set-Cookie` dengan atribut `Domain=.nusamarket.test; HttpOnly; SameSite=Lax; Secure; Path=/`.
- `Domain=.nusamarket.test` mengizinkan browser menyertakan cookie tersebut baik pada domain induk `nusamarket.test` maupun seluruh subdomain resminya seperti `editorial.nusamarket.test` dan `checkout.nusamarket.test`.
- `HttpOnly` menutup celah pencurian token sesi lewat `document.cookie` apabila suatu zone mengalami celah [XSS](../../../05-lampiran/glosarium.md#xss).
- `SameSite=Lax` meredam risiko [CSRF](../../../05-lampiran/glosarium.md#csrf) pada permintaan mutasi lintas-situs sambil tetap mengizinkan pengiriman cookie ketika pengguna membuka tautan GET normal dari email promo atau mesin pencari ke situs Anda.
- `Path=/` memastikan cookie selalu terkirim ke seluruh prefix rute (`/products`, `/editorial`, `/checkout`), bukan terkunci pada satu sub-path login saja.
- Nilai uang seperti subtotal keranjang atau estimasi ongkos kirim tetap disimpan sebagai integer Rupiah di backend dan di-format seragam pada layer UI memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar tidak terjadi selisih tampilan angka antara zone Storefront dan zone Checkout.

### Pola Strangler Fig: migrasi bertahap dari Pages Router / SPA legacy

Nama **Strangler Fig** terinspirasi dari pohon ara pencekik di hutan tropis: benihnya tumbuh di atas cabang pohon tua, lalu perlahan menjulurkan akar menuju tanah hingga membentuk struktur baru yang mandiri; ketika struktur baru sudah cukup kuat menopang beban, pohon lama pun dapat dipensiunkan dengan aman. Dalam rekayasa perangkat lunak, pola ini menggantikan strategi big-bang rewrite yang rapuh dengan migrasi **rute demi rute** di balik lapisan perantara routing (`rewrites`, [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs), atau reverse proxy Nginx/CDN).

Alur kerjanya terdiri atas empat fase berulang yang rendah risiko:

1. **Intercept (Pasang fasad proxy):** Tempatkan proxy tunggal di depan aplikasi legacy tanpa mengubah perilaku satu rute pun. Seluruh trafik masih bermuara ke sistem lama, tetapi tim Anda kini memegang kendali penuh atas tabel pemetaan rute.
2. **Coexist (Bangun irisan vertikal pertama):** Pilih satu rute bernilai tinggi namun dengan blast radius terkendali — misalnya halaman katalog `/products` untuk mengejar SEO atau halaman promo statis. Bangun rute tersebut di aplikasi Next.js 16 App Router baru, selaraskan sesi cookie dan header desainnya, lalu daftarkan prefix `/products` ke daftar `migratedPrefixes`.
3. **Migrate & Verify (Geser trafik bertahap):** Di produksi, trafik untuk `/products` dan turunannya otomatis diarahkan ke App Router, sementara rute lain seperti `/legacy-promo` atau `/akun-lama` tetap dilayani aplikasi legacy. Pantau metrik error rate, konversi, serta [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) (khususnya LCP dan INP) melalui [RUM](../../../05-lampiran/glosarium.md#rum) dan [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry). Bila skala risiko tinggi, Anda dapat memadukannya dengan feature flag berstandar [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) untuk membuka rute baru hanya bagi 5% trafik internal lebih dulu.
4. **Retire (Pensiunkan kode lama):** Setelah seluruh rute terserap dan tidak lagi menerima trafik dari log proxy selama periode pengamatan yang aman, matikan deployment legacy beserta pipeline CI-nya.

```mermaid
flowchart LR
    Req["Request HTTP Masuk"] --> Router["Strangler Proxy (migratedPrefixes)"]
    Router -->|"Cocok: /products/*"| NewApp["Next.js 16 App Router"]
    Router -->|"Belum cocok / rollback"| Legacy["Legacy SPA / Pages Router"]
    Flag["Config Rollback Instan"] -.->|"Hapus prefix"| Router
```

Keunggulan paling berharga dari arsitektur ini adalah **rollback instan tanpa deploy ulang**. Ketika sebuah regresi kritis muncul pada halaman `/products` saat jam sibuk belanja, tim on-call tidak perlu buru-buru membuat commit `git revert`, menunggu build Docker selesai, atau menguji ulang artifact lama. Mereka cukup mencabut string `/products` dari konfigurasi `migratedPrefixes` di lapisan routing/edge. Dalam hitungan detik, permintaan baru kembali mengalir ke sistem legacy yang sudah teruji stabil, sementara tim engineering bisa menyelidiki akar masalah dengan tenang tanpa tekanan downtime.

Selama masa koeksistensi ini, satu syarat mutlak tidak boleh ditawar: **kontrak data dan autentikasi harus setara**. Jika aplikasi legacy menyimpan sesi di `localStorage` sedangkan App Router memvalidasi cookie `HttpOnly` di Data Access Layer (DAL), pengguna akan terlihat ter-logout setiap kali berpindah dari halaman baru ke halaman lama. Solusinya adalah menyelesaikan auth bridge (BFF cookie terpadu) terlebih dahulu sebelum memindahkan rute halaman transaksi pertama.

### Legacy Bridge Note

Mayoritas tim yang mengadopsi modul ini tidak berangkat dari repositori kosong, melainkan dari aplikasi produksi dengan sejarah panjang. Berikut adalah pola jembatan praktis untuk kondisi legacy yang paling sering ditemui di ekosistem Next.js Indonesia:

- **Migrasi dari Pages Router (`pages/`):** Next.js mendukung koeksistensi `pages/` dan `app/` dalam satu proyek, sehingga untuk skala tim kecil–menengah Anda dapat memigrasikan satu rute per sprint di dalam repo yang sama. Namun pada monolith `pages/` raksasa dengan ratusan halaman, waktu build 20+ menit, dan konflik merge harian, pendekatan koeksistensi satu repo tidak lagi memadai. Pecahlah domain besar menjadi zone terpisah memakai Multi-Zones atau letakkan aplikasi App Router baru di samping monolith lama dengan Strangler Fig proxy.
- **Komponen `components/` tanpa pemisahan Server/Client:** Pada codebase lama, seluruh komponen diasumsikan berjalan di browser dan bebas memanggil `window`, `localStorage`, maupun hook state di mana saja. Saat memindahkan rute ke App Router, jangan menempelkan `"use client"` di file `layout.tsx` atau halaman teratas karena itu mematikan manfaat RSC dan membengkakkan JavaScript bundle. Ekstrak hanya pulau interaktif kecil (tombol keranjang, dropdown filter, modal) ke Client Component, lalu biarkan kerangka halaman, fetch katalog, dan SEO metadata di Server Component.
- **Monolith repo lama dan multi-zone tanpa batas jelas:** Kesalahan klasik tim yang baru beralih ke micro-frontends adalah memecah aplikasi menurut *lapisan teknis* atau *jenis halaman* acak — misalnya satu zone khusus form, satu zone khusus tabel — yang justru membuat satu alur pengguna melompat-lompat melewati tiga deployment berbeda. Selalu tarik batas zone menurut bounded context bisnis (Storefront, Editorial, Checkout) sehingga 90% perjalanan pengguna di dalam satu tugas tetap berlangsung intra-zone memakai soft navigation.
- **Dockerfile single-stage root dan caching CDN tanpa invalidasi tag:** Sistem legacy sering di-deploy sebagai container besar tanpa mode `output: 'standalone'` (yang akan dibahas tuntas pada Modul 22) dan disajikan di belakang CDN dengan aturan cache statis panjang tanpa tag invalidasi. Sebelum memigrasikan rute promo atau katalog ke Multi-Zones, pastikan strategi header `Cache-Control` dan invalidasi tag sudah terisolasi per zone agar tidak ada harga usang yang tertahan di CDN setelah tim merchant memperbarui harga di dashboard admin.

## Praktik

Pada bagian ini kita menelusuri seluruh kode nyata di folder `./kode/` untuk membangun fondasi Next.js Multi-Zones (`nusamarket-m21-multi-zones-strangler`), komponen navigasi pintar `ZoneLink`, serta fungsi penentu rute Strangler Fig. Pastikan Anda berada di direktori `kode/` dan menggunakan Node.js 26+ serta pnpm 10+ sesuai kontrak stack modul ini (`next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, `vitest@5.1.2`).

### Langkah 1 · Memahami kontrak Multi-Zones dan Strangler Fig di `src/lib/multi-zones.ts`

Seluruh logika murni routing, klasifikasi navigasi, pembangun aturan `rewrites`, dan penentuan target Strangler Fig dipusatkan di `src/lib/multi-zones.ts` agar mudah diuji secara unit tanpa harus menjalankan server HTTP sungguhan.

```ts
// File: src/lib/multi-zones.ts
export interface RewriteRule {
  readonly source: string;
  readonly destination: string;
}

export function getZoneName(pathname: string): 'storefront' | 'editorial' | 'checkout' {
  if (pathname.startsWith('/editorial')) return 'editorial';
  if (pathname.startsWith('/checkout')) return 'checkout';
  return 'storefront';
}

export function classifyZoneNavigation(fromPath: string, toPath: string): 'soft-link' | 'hard-anchor' {
  return getZoneName(fromPath) === getZoneName(toPath) ? 'soft-link' : 'hard-anchor';
}

export function buildMultiZoneRewrites(
  editorialOrigin: string,
  checkoutOrigin: string,
): RewriteRule[] {
  return [
    { source: '/editorial/:path*', destination: `${editorialOrigin}/editorial/:path*` },
    {
      source: '/editorial-static/:path*',
      destination: `${editorialOrigin}/editorial-static/:path*`,
    },
    { source: '/checkout/:path*', destination: `${checkoutOrigin}/checkout/:path*` },
  ];
}

export function resolveStranglerTarget(
  pathname: string,
  migratedPrefixes: readonly string[],
): 'app-router' | 'legacy-spa' {
  const matched = migratedPrefixes.some((prefix) => pathname.startsWith(prefix));
  return matched ? 'app-router' : 'legacy-spa';
}
```

Perhatikan bagaimana setiap fungsi memiliki satu tanggung jawab yang jelas dan tipe kembalian literal yang ketat (`'storefront' | 'editorial' | 'checkout'`, `'soft-link' | 'hard-anchor'`, serta `'app-router' | 'legacy-spa'`). Pada `buildMultiZoneRewrites`, aturan `/editorial-static/:path*` sengaja disandingkan bersama `/editorial/:path*` agar aset statis milik zone Editorial yang memakai `assetPrefix: '/editorial-static'` tidak tersasar ke server Storefront. Sementara itu, `resolveStranglerTarget` mengevaluasi apakah sebuah path sudah masuk ke dalam daftar `migratedPrefixes`; mencabut satu elemen dari array tersebut langsung mengembalikan hasil ke `'legacy-spa'`.

### Langkah 2 · Menghubungkan `rewrites` pada konfigurasi Next.js

Berkas `next.config.ts` di zone utama memanggil `buildMultiZoneRewrites` untuk mendaftarkan origin zone Editorial dan zone Checkout pada pipeline routing Next.js.

```ts
// File: next.config.ts
import type { NextConfig } from 'next';
import { buildMultiZoneRewrites } from './src/lib/multi-zones';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Pada zone sekunder (editorial), atur assetPrefix: '/editorial-static'.
  async rewrites() {
    return buildMultiZoneRewrites(
      'https://editorial.nusamarket.test',
      'https://checkout.nusamarket.test',
    );
  },
};

export default nextConfig;
```

Di lingkungan nyata, URL origin sekunder seperti `https://editorial.nusamarket.test` umumnya disuntikkan melalui variabel environment server (agar build yang sama dapat diarahkan ke cluster staging maupun produksi). Komentar di dalam berkas mengingatkan satu pasangan kontrak wajib: pada proyek zone sekunder Editorial yang terpisah, Anda harus menyetel `assetPrefix: '/editorial-static'` — dan untuk zone Checkout pada produksi penuh, tambahkan pasangan `assetPrefix: '/checkout-static'` beserta rule rewrite `/checkout-static/:path*` agar aset kedua zone sekunder tidak pernah saling menimpa.

### Langkah 3 · Merakit komponen navigasi pintar di `src/components/zone-link.tsx`

Untuk memastikan seluruh developer di tim Storefront tidak pernah keliru memakai `<Link>` saat menautkan ke halaman milik zone lain, kita membungkus keputusan tersebut ke dalam komponen `ZoneLink`.

```tsx
// File: src/components/zone-link.tsx
import Link from 'next/link';
import type { ReactNode } from 'react';
import { classifyZoneNavigation } from '../lib/multi-zones';

export function ZoneLink({
  currentPath,
  href,
  children,
}: {
  currentPath: string;
  href: string;
  children: ReactNode;
}) {
  const navMode = classifyZoneNavigation(currentPath, href);
  if (navMode === 'hard-anchor') {
    return (
      <a href={href} data-nav-mode="hard-anchor">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} data-nav-mode="soft-link">
      {children}
    </Link>
  );
}
```

Atribut `data-nav-mode` pada kedua cabang render sangat membantu proses observabilitas dan pengujian otomatis: tes unit maupun E2E Playwright dapat memastikan dengan presisi apakah tautan ke `/products` benar-benar di-render sebagai `soft-link` dan tautan ke `/editorial/jejak-kopi-gayo` di-render sebagai `hard-anchor`. Komponen ini juga tetap berjalan bersih sebagai Server Component maupun di dalam Client Component karena tidak menggunakan hook state maupun API browser apa pun.

### Langkah 4 · Menyajikan root layout dan halaman utama App Router

Kedua berkas App Router di `src/app/` menunjukkan bagaimana `ZoneLink` dipakai langsung pada halaman beranda zone Storefront tanpa mencampurkan logika routing lintas-zone ke JSX halaman.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 21 Next.js — Multi-Zones & Strangler Fig',
  description: 'Next.js Multi-Zones rewrites, assetPrefix, dan Strangler Fig migration',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

```tsx
// File: src/app/page.tsx
import { ZoneLink } from '../components/zone-link';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Multi-Zones & Strangler Fig (M21)</h1>
      <nav>
        <ZoneLink currentPath="/" href="/products">
          Katalog (Soft Link)
        </ZoneLink>{' '}
        |{' '}
        <ZoneLink currentPath="/" href="/editorial/jejak-kopi-gayo">
          Editorial (Hard Anchor)
        </ZoneLink>
      </nav>
    </main>
  );
}
```

Perhatikan betapa tipis dan deklaratifnya `HomePage`: developer fitur cukup mengirimkan `currentPath` dan `href`, lalu kontrak isolasi zone dijaga secara terpusat oleh `ZoneLink` dan `multi-zones.ts`.

### Langkah 5 · Memverifikasi perilaku lewat unit dan component test Vitest

Konfigurasi Vitest 5 pada `vitest.config.ts` memakai environment `jsdom` sehingga kita dapat menguji logika murni sekaligus hasil render DOM komponen `ZoneLink` dalam satu eksekusi cepat.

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

```tsx
// File: test/multi-zones-strangler.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ZoneLink } from '../src/components/zone-link';
import {
  buildMultiZoneRewrites,
  classifyZoneNavigation,
  resolveStranglerTarget,
} from '../src/lib/multi-zones';

afterEach(() => cleanup());

describe('Modul 21 Next.js — Multi-Zones & Strangler Fig', () => {
  it('membangun rewrites Multi-Zones termasuk assetPrefix static zone sekunder', () => {
    const rules = buildMultiZoneRewrites(
      'https://editorial.nusamarket.test',
      'https://checkout.nusamarket.test',
    );
    expect(rules.some((r) => r.source === '/editorial/:path*')).toBe(true);
    expect(rules.some((r) => r.source === '/editorial-static/:path*')).toBe(true);
  });

  it('membedakan soft-link intra-zone dan hard-anchor lintas-zone di ZoneLink', () => {
    expect(classifyZoneNavigation('/', '/products')).toBe('soft-link');
    expect(classifyZoneNavigation('/', '/editorial/kopi')).toBe('hard-anchor');

    render(
      <>
        <ZoneLink currentPath="/" href="/products">
          Produk
        </ZoneLink>
        <ZoneLink currentPath="/" href="/editorial/kopi">
          Editorial
        </ZoneLink>
      </>,
    );

    expect(screen.getByRole('link', { name: 'Produk' }).getAttribute('data-nav-mode')).toBe('soft-link');
    expect(screen.getByRole('link', { name: 'Editorial' }).getAttribute('data-nav-mode')).toBe('hard-anchor');
  });

  it('mengarahkan rute Strangler Fig dan mendukung rollback instan', () => {
    expect(resolveStranglerTarget('/products/kopi', ['/products'])).toBe('app-router');
    expect(resolveStranglerTarget('/legacy-promo', ['/products'])).toBe('legacy-spa');
  });
});
```

Tiga kasus uji tersebut memverifikasi tiga pilar utama arsitektur ini: keberadaan aturan rewrite untuk aset statis zone sekunder, perilaku render `ZoneLink` untuk navigasi intra-zone vs lintas-zone, serta ketepatan pengalihan dan fallback `resolveStranglerTarget`.

### Langkah 6 · Meninjau script verifikasi menyeluruh `uji.ps1`

Skrip `kode/uji.ps1` menjalankan tujuh gerbang pemeriksaan berurutan agar seluruh materi di `kode/` dan `solusi/latihan-1..4/` tetap konsisten:

1. Memeriksa versi Node.js (`>= 26`) dan pnpm (`>= 10`).
2. Menjalankan `pnpm run build`, `pnpm run typecheck`, dan `pnpm test` di dalam `kode/`.
3. Menjalankan `pnpm run typecheck` dan `pnpm test` pada keempat folder `solusi/latihan-1` hingga `solusi/latihan-4`.
4. Memvalidasi header `File:` pada baris pertama setiap berkas sumber dan test (kecuali `next-env.d.ts`).
5. Memastikan tidak ada UTF-8 BOM maupun byte NUL di seluruh berkas proyek.
6. Memeriksa kelengkapan `pnpm-lock.yaml` di `kode/` dan di keempat folder solusi.
7. Memverifikasi keberadaan konfigurasi `rewrites`, `hard-anchor`, serta `resolveStranglerTarget` sebagai penanda arsitektur inti modul.

### Menjalankan dan menguji

Buka PowerShell di dalam direktori `kode/` modul ini lalu jalankan rangkaian perintah berikut:

```powershell
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan pada Vitest 5.1.2 tampak seperti berikut:

```text
> nusamarket-m21-multi-zones-strangler@1.0.0 test
> vitest run

 RUN  v5.1.2 .../21-micro-frontends-dan-migrasi-legacy-strangler-fig/kode

 ✓ test/multi-zones-strangler.test.tsx (3 tests) 211ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

Sedangkan keluaran akhir `pwsh -NoProfile -File .\uji.ps1` yang lulus seluruh pemeriksaan berbunyi:

```text
=== Menguji Modul 21 Next.js · Multi-Zones & Strangler Fig ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Next.js Multi-Zones, ZoneLink & Strangler Fig terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 21 Next.js).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Pertimbangkan Multi-Zones hanya jika tim benar-benar membutuhkan siklus rilis independen antar-domain bisnis. Untuk tim kecil atau menengah yang masih merilis fitur bersama, satu repository Turborepo (Modul 20) jauh lebih sederhana, lebih murah secara operasional, dan bebas kerumitan propagasi cookie maupun sinkronisasi navigasi antar-deployment Next.js terpisah.

Ketika arsitektur Multi-Zones atau Strangler Fig benar-benar diperlukan oleh skala organisasi, terapkan konvensi operasional berikut agar sistem tetap sehat dalam jangka panjang:

- **Satu zone sama dengan satu domain bisnis jelas:** Tetapkan kepemilikan tegas di `CODEOWNERS` dan dokumentasikan kontrak prefix URL (`storefront` untuk `/` dan `/products`, `editorial` untuk `/editorial`, `checkout` untuk `/checkout`). Hindari membiarkan dua tim sama-sama mendaftarkan rute di bawah awalan path yang saling beririsan.
- **Standarisasi shell desain dan token CSS:** Meskipun deployment terpisah, pengguna tidak boleh merasakan perpindahan situs ketika mengklik menu Editorial dari Storefront. Bagikan paket design tokens dan komponen navigasi header/footer berversi (lewat private registry atau paket monorepo) disertai strategi rollout bertahap dan batas toleransi perbedaan versi minor.
- **Header keamanan dan cookie konsisten lintas zone:** Terapkan kebijakan [CSP](../../../05-lampiran/glosarium.md#csp), HSTS, `X-Content-Type-Options: nosniff`, dan atribut cookie sesi (`Domain=.nusamarket.test; HttpOnly; SameSite=Lax; Secure; Path=/`) secara seragam di semua zone maupun pada reverse proxy di depannya. Celah [XSS](../../../05-lampiran/glosarium.md#xss) pada satu zone sekunder berpotensi menggerus kepercayaan terhadap seluruh domain induk karena keduanya berbagi origin yang sama di mata browser.
- **Isolasi caching dan invalidasi tag:** Beri awalan namespace pada setiap tag cache dan kunci CDN berdasarkan nama zone (`storefront:catalog`, `editorial:article`). Pisahkan aturan `Cache-Control` untuk aset statis immutable (`/_next/static/*` maupun `/editorial-static/_next/static/*`) dari respons HTML dinamis yang mengandung data pengguna atau status stok.
- **Observabilitas terdistribusi dan budget Core Web Vitals:** Sertakan tag `zone` pada seluruh span [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry), log server, dan laporan [RUM](../../../05-lampiran/glosarium.md#rum). Dengan label tersebut, lonjakan [LCP](../../../05-lampiran/glosarium.md#lcp), [CLS](../../../05-lampiran/glosarium.md#cls), atau error HTTP 5xx dapat langsung diatribusikan ke tim pemilik zone dalam hitungan menit tanpa saling lempar tanggung jawab.
- **Latih prosedur rollback Strangler Fig secara berkala:** Konfigurasi daftar `migratedPrefixes` harus bisa diubah lewat konfigurasi edge/environment tanpa menjalankan build ulang aplikasi penuh, serta diuji dalam simulasi insiden (game day) agar tim on-call hafal langkah pemulihan di bawah tekanan.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Jangan lupa mengatur `assetPrefix` unik (misalnya `/editorial-static`) pada setiap zone sekunder sekaligus mendaftarkan rewrite untuk prefix statis tersebut di zone utama! Tanpa `assetPrefix` terpisah, permintaan chunk `/_next/static/*` milik zone Editorial akan nyasar ke server zone utama, mengembalikan 404, dan melumpuhkan seluruh JavaScript serta CSS di halaman tersebut.

### 1. Lupa mengatur `assetPrefix` unik pada zone sekunder

**Kode salah:** Zone Editorial di-build dengan konfigurasi default Next.js tanpa `assetPrefix`, dan zone utama hanya menulis rewrite untuk halaman HTML-nya saja.

```ts
// Salah: aset statis /_next/static/* Editorial akan bertabrakan dengan Storefront
export function buildBrokenRewrites(editorialOrigin: string) {
  return [{ source: '/editorial/:path*', destination: `${editorialOrigin}/editorial/:path*` }];
}
```

**Akibatnya:** Permintaan HTML `/editorial/jejak-kopi-gayo` berhasil dengan status `200`, tetapi tag `<script>` di dalam HTML meminta `/_next/static/chunks/main-xyz.js` dari `nusamarket.test`. Server zone utama tidak memiliki file hash itu sehingga browser menerima `404 Not Found` dan halaman gagal di-hydrate.

**Kode benar:** Setel `assetPrefix: '/editorial-static'` pada `next.config.ts` zone Editorial, lalu teruskan prefix statis tersebut pada konfigurasi `rewrites` zone utama seperti yang diimplementasikan di `src/lib/multi-zones.ts`.

```ts
// Benar: pisahkan namespace aset statis setiap zone sekunder
export function buildSafeRewrites(editorialOrigin: string) {
  return [
    { source: '/editorial/:path*', destination: `${editorialOrigin}/editorial/:path*` },
    {
      source: '/editorial-static/:path*',
      destination: `${editorialOrigin}/editorial-static/:path*`,
    },
  ];
}
```

### 2. Memakai `<Link>` Next.js untuk tautan lintas-zone

**Kode salah:** Tim Storefront menyamakan seluruh tautan navigasi internal memakai komponen `<Link>` tanpa memeriksa batas zone tujuan.

```tsx
// Salah: router client Storefront tidak memiliki manifest rute zone Editorial
import Link from 'next/link';

export function NavMenu() {
  return <Link href="/editorial/jejak-kopi-gayo">Baca Ulasan Kopi</Link>;
}
```

**Akibatnya:** Saat pengguna mengarahkan kursor atau menggulir ke tautan tersebut, Next.js menembakkan prefetch RSC lintas-zone yang tidak dikenali oleh router client. Log produksi dipenuhi error fetch gagal, perpindahan halaman mengalami jeda tunggu sebelum fallback ke hard reload, dan state layout yang tidak kompatibel berisiko muncul sesaat.

**Kode benar:** Gunakan komponen pembungkus seperti `ZoneLink` yang me-render `<Link>` hanya untuk navigasi intra-zone dan `<a>` native untuk perpindahan lintas-zone.

```tsx
// Benar: serahkan navigasi lintas-zone ke hard navigation browser
import { ZoneLink } from '../components/zone-link';

export function NavMenu() {
  return (
    <ZoneLink currentPath="/" href="/editorial/jejak-kopi-gayo">
      Baca Ulasan Kopi
    </ZoneLink>
  );
}
```

### 3. Menerbitkan cookie sesi tanpa atribut keamanan dan cakupan lintas-zone

**Kode salah:** Layanan autentikasi hanya menetapkan cookie sesi minimal tanpa `HttpOnly`, `SameSite=Lax`, atau `Domain` yang benar.

```ts
// Salah: rentan dicuri XSS dan tidak terbagi konsisten antar-subdomain zone
const setCookieHeader = 'sid=nm_session_9812; Path=/editorial';
```

**Akibatnya:** Karena `Path` terkunci di `/editorial`, pengguna tiba-tiba dianggap belum login saat kembali ke `/` atau masuk ke `/checkout`. Tanpa `HttpOnly`, satu script pihak ketiga yang disusupi [XSS](../../../05-lampiran/glosarium.md#xss) dapat membaca token sesi melalui `document.cookie`. Tanpa `SameSite=Lax`, endpoint mutasi semakin rentan terhadap serangan [CSRF](../../../05-lampiran/glosarium.md#csrf).

**Kode benar:** Pastikan cookie sesi selalu memakai domain induk bertitik di depan beserta atribut keamanan wajib.

```ts
// Benar: terbagi aman ke seluruh zone di *.nusamarket.test
const setCookieHeader =
  'sid=nm_session_9812; Domain=.nusamarket.test; HttpOnly; SameSite=Lax; Secure; Path=/';
```

### 4. Pencocokan prefix Strangler Fig yang terlalu longgar

**Kode salah:** Pengalihan Strangler Fig mencocokkan string awalan mentah seperti `'/product'` tanpa mempertimbangkan batas segmen URL.

```ts
// Salah: '/product' ikut menangkap '/products-legacy' dan '/product-guide'
const target = pathname.startsWith('/product') ? 'app-router' : 'legacy-spa';
```

**Akibatnya:** Rute legacy yang belum selesai dimigrasi seperti `/product-guide` atau `/product-claim` ikut terlempar ke aplikasi App Router baru dan menampilkan halaman `404`. Lebih berbahaya lagi, saat pengurutan aturan `rewrites` salah, halaman statis atau endpoint webhook pembayaran lama ikut tertelan oleh rute dinamis baru.

**Kode benar:** Gunakan pencocokan batas segmen yang eksplisit (`pathname === prefix || pathname.startsWith(`${prefix}/`)`) atau awalan lengkap yang telah dinormalisasi tanpa trailing slash ambigu, serta selalu sertakan unit test untuk kasus URL yang mirip seperti `/products` vs `/products-legacy`.

```ts
// Benar: periksa kesamaan eksak atau batas segmen '/'
export function matchRoutePrefix(pathname: string, prefix: string): boolean {
  const normalized = prefix.endsWith('/') ? prefix.slice(0, -1) : prefix;
  return pathname === normalized || pathname.startsWith(`${normalized}/`);
}
```

## Di dunia nyata

Bayangkan **NusaMarket** (`*.nusamarket.test`) yang dikelola oleh tim engineering PT Nusa Niaga Digital (perusahaan fiktif) menghadapi kenyataan klasik setelah tiga tahun beroperasi: monolith Pages Router mereka telah berkembang menjadi lebih dari 300 halaman, waktu build CI menyentuh 22 menit, dan setiap perubahan artikel review oleh tim Editorial berisiko menahan rilis fitur promo akhir pekan oleh tim Storefront.

Tim platform tidak memilih penulisan ulang besar-besaran. Mereka menyusun [ADR](../../../05-lampiran/glosarium.md#adr) yang membagi platform menjadi tiga domain bisnis jelas di bawah satu domain induk `nusamarket.test`: zone `storefront` untuk beranda dan katalog produk SEO-critical, zone `editorial` (`editorial.nusamarket.test`, `assetPrefix: '/editorial-static'`) untuk majalah ulasan, serta zone `checkout` (`checkout.nusamarket.test`, `assetPrefix: '/checkout-static'`) untuk alur keranjang dan pembayaran QRIS sandbox. Sebelum satu halaman pun dipindahkan, tim memastikan kontrak sesi cookie `Domain=.nusamarket.test; HttpOnly; SameSite=Lax; Path=/` serta kalkulasi harga server dalam integer Rupiah yang diformat memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` identik di aplikasi lama maupun baru.

Migrasi dijalankan dengan pola Strangler Fig selama beberapa sprint. Rute `/editorial` dipindahkan lebih dahulu karena tidak menyentuh transaksi finansial; begitu metrik LCP dan error rate terbukti stabil di RUM selama dua pekan, tim mulai memindahkan `/products` dan terakhir `/checkout`. Pada suatu malam kampanye tanggal kembar, anomali muncul di rute `/checkout/qris` akibat ketidaksesuaian konfigurasi header timeout saat lonjakan trafik QRIS. Karena batas rute dipegang oleh Strangler Fig proxy, tim on-call langsung mencabut prefix `/checkout/qris` dari daftar `migratedPrefixes` dalam hitungan detik sehingga transaksi pembeli kembali mengalir lancar ke halaman checkout lama sambil tim engineering memperbaiki masalah di App Router tanpa mengorbankan pendapatan malam itu.

## Latihan

Seluruh latihan berikut selaras dengan subfolder referensi pada `./solusi/`. Kerjakan sendiri terlebih dahulu sebelum membandingkannya dengan berkas solusi dan pastikan seluruh pemeriksaan `tsc --noEmit` serta `vitest run` lulus di masing-masing folder.

1. **`[Dasar]` Latihan 1 — Detector konflik `rewrites` & `assetPrefix` (`solusi/latihan-1`):**
   Implementasikan fungsi `findZonesMissingAssetPrefix` di `src/zone-config-check.ts` yang menerima daftar `ZoneManifest` (`name`, `isPrimary`, `assetPrefix?`) dan mengembalikan nama seluruh zone sekunder yang belum memiliki `assetPrefix` valid berawalan `/`.
   - *Kriteria selesai:* Zone primer (`isPrimary: true`) diabaikan, zone sekunder tanpa `assetPrefix` atau yang tidak diawali `/` terdeteksi, dan seluruh test di `solusi/latihan-1/test/zone-config-check.test.ts` serta `pnpm run typecheck` lulus tanpa error.

2. **`[Dasar]` Latihan 2 — Klasifikasi soft `<Link>` vs hard `<a>` (`solusi/latihan-2`):**
   Implementasikan fungsi `pickLinkTag(fromZone, toZone)` di `src/nav-classifier.ts` untuk memilih `'Link'` ketika navigasi terjadi di dalam zone yang sama dan `'a'` ketika melompati batas zone.
   - *Kriteria selesai:* `pickLinkTag('storefront', 'storefront')` mengembalikan `'Link'`, `pickLinkTag('storefront', 'editorial')` mengembalikan `'a'`, dan `solusi/latihan-2/test/nav-classifier.test.ts` beserta `pnpm run typecheck` lulus seluruhnya.

3. **`[Menengah]` Latihan 3 — Validator cookie sesi subdomain (`solusi/latihan-3`):**
   Implementasikan fungsi `isValidSharedZoneCookie(header)` di `src/shared-cookie-check.ts` yang memverifikasi bahwa header `Set-Cookie` antar-zone wajib memuat atribut `HttpOnly`, `SameSite=Lax`, dan `Path=/`.
   - *Kriteria selesai:* Header lengkap seperti `'sid=x; Domain=.nusamarket.test; HttpOnly; SameSite=Lax; Path=/'` menghasilkan `true`, header yang kehilangan salah satu atribut wajib menghasilkan `false`, dan seluruh pengujian di `solusi/latihan-3/test/shared-cookie-check.test.ts` lulus.

4. **`[Tantangan]` Latihan 4 — Router Strangler Fig & rollback (`solusi/latihan-4`):**
   Implementasikan fungsi `routeWithStrangler(path, migrated)` di `src/strangler-router.ts` yang mengembalikan `'app-router'` jika path cocok dengan salah satu prefix termigrasi dan `'legacy'` jika tidak cocok atau saat prefix dicabut untuk rollback instan. Perluas pemikiran Anda dengan menguji juga kasus batas segmen seperti `/products` vs `/products-legacy` pada eksperimen lokal.
   - *Kriteria selesai:* `routeWithStrangler('/products/kopi', ['/products'])` mengembalikan `'app-router'`, `routeWithStrangler('/products/kopi', [])` mengembalikan `'legacy'`, dan `solusi/latihan-4/test/strangler-router.test.ts` serta `pnpm run typecheck` lulus seluruhnya.

## Ringkasan

- Gunakan **Next.js Multi-Zones** hanya ketika tim benar-benar memerlukan siklus rilis independen antar-domain bisnis; untuk tim kecil atau menengah, satu monorepo Turborepo tetap jauh lebih efisien.
- Dibandingkan Module Federation runtime yang membawa kompleksitas tinggi terhadap React Server Components dan potensi waterfall bundle, Multi-Zones mempertahankan keunggulan SSR, RSC, dan Core Web Vitals per zone.
- Setiap zone sekunder wajib mengatur `assetPrefix` unik (misalnya `/editorial-static`) dan memiliki pasangan aturan `rewrites` di zone utama agar aset `/_next/static/*` tidak bentrok atau gagal `404`.
- Terapkan disiplin navigasi ketat lewat pembungkus seperti `ZoneLink`: `<Link>` hanya untuk perpindahan intra-zone (soft navigation), sedangkan `<a>` native wajib untuk perpindahan lintas-zone (hard navigation).
- Satukan sesi lintas-zone di sisi server dengan cookie berdomain induk bertitik (`Domain=.nusamarket.test; HttpOnly; SameSite=Lax; Secure; Path=/`), bukan `localStorage` yang terisolasi oleh Same-Origin Policy.
- Pola **Strangler Fig** menghilangkan risiko big-bang rewrite dengan memindahkan rute satu per satu di balik lapisan proxy sehingga rollback cukup dilakukan dengan mencabut prefix dari daftar `migratedPrefixes`.
- Pastikan kesetaraan kontrak autentikasi, header keamanan CSP, format uang integer Rupiah, dan namespace tag cache sebelum memigrasikan rute transaksi bernilai tinggi.

## Referensi resmi

- [Next.js Documentation — Multi-Zones Guide](https://nextjs.org/docs/app/guides/multi-zones)
- [Next.js Documentation — `rewrites` Configuration](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites)
- [Next.js Documentation — `assetPrefix` Configuration](https://nextjs.org/docs/app/api-reference/config/next-config-js/assetPrefix)
- [Module Federation Documentation](https://module-federation.io/)
- [MDN Web Docs — Using HTTP Cookies (`HttpOnly`, `SameSite`, `Domain`)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)
- [OpenFeature Documentation — Standard Feature Flagging](https://openfeature.dev/docs/reference/intro/)

## Checkpoint capstone

- [x] Strategi batas arsitektur antar-domain, kesiapan integrasi Multi-Zones, serta panduan pemecahan modul tanpa bottleneck tim disiapkan pada [Capstone NusaMarket Milestone M4](../../capstone-nusamarket/README.md).
- [ ] Uji mandiri apakah seluruh tautan navigasi lintas-domain pada implementasi capstone Anda telah memisahkan navigasi intra-zone dari hard navigation lintas-zone serta memiliki kontrak cookie sesi seragam (`HttpOnly`, `SameSite=Lax`, `Path=/`).

---

← [20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [22 · Containerization, multi-stage Docker & runtime config](../../bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/README.md) →
