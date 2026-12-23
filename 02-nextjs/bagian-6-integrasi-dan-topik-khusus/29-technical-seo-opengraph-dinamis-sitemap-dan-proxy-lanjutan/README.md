# Modul 29 · Technical SEO, OpenGraph Dinamis, Sitemap & Proxy Lanjutan

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±4 jam  
> **Prasyarat:** Memahami Metadata API dasar dan `proxy.ts` pada Bagian I–III.

Modul ini membedah arsitektur Technical SEO menyeluruh di Next.js 16.5 App Router untuk storefront NusaMarket: mulai dari `generateMetadata` dinamis, serialisasi JSON-LD Schema.org (`Product`) yang aman terhadap [XSS](../../../05-lampiran/glosarium.md#xss), rendering gambar OpenGraph dinamis (`opengraph-image.tsx`), hingga orkestrasi `sitemap.ts`, `robots.ts`, dan pola lanjutan [Proxy](../../../05-lampiran/glosarium.md#proxy-nextjs) (`proxy.ts`) untuk canonical redirect SEO-safe serta A/B split header deterministik. Seluruh keputusan rancangan ditinjau dari kacamata engineering production: keamanan parser HTML, efisiensi crawl budget, stabilitas [Cache-Control](../../../05-lampiran/glosarium.md#cache-control), dan konsistensi sinyal indeks lintas domain.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** hierarki `generateMetadata` dinamis di App Router yang menggabungkan judul, deskripsi, URL canonical, dan sinyal OpenGraph per slug produk tanpa duplikasi tag `<meta>`.
2. **Mengimplementasikan** pembangun payload JSON-LD Schema.org (`Product` dan `Offer`) beserta serialisasi anti-XSS yang meng-escape karakter berbahaya sebelum disisipkan ke `<script type="application/ld+json">`.
3. **Membuat** generator gambar pratinjau sosial dinamis memakai konvensi `opengraph-image.tsx` dan `ImageResponse` dari `next/og` sesuai batasan tata letak engine Satori.
4. **Mengonfigurasi** `sitemap.ts` dan `robots.ts` bertipe aman (`MetadataRoute`) untuk memandu crawler mesin pencari ke katalog publik sambil mengecualikan rute privat seperti `/checkout`, `/account`, dan `/api/`.
5. **Menulis** aturan lanjutan `proxy.ts` untuk canonical redirect permanen (`308`), propagasi query string, pembacaan identitas pengunjung, dan penetapan header bucket A/B testing deterministik.
6. **Menguji** seluruh kontrak Technical SEO—termasuk ketahanan terhadap injeksi `</script>`, kelengkapan entri sitemap, kebijakan disallow robots, normalisasi trailing slash, dan determinisme A/B bucket—dengan Vitest 5.

---

## Konsep

### Masalah yang diselesaikan

Platform e-commerce dan editorial consumer seperti NusaMarket (`https://nusamarket.test`) bergantung pada dua kanal organik yang bekerja sebelum pengguna membuka aplikasi: mesin pencari (Googlebot, Bingbot) dan bot pratinjau media sosial (WhatsApp, Telegram, X, LinkedIn, Slack). Bot media sosial umumnya tidak mengeksekusi JavaScript sama sekali; mereka hanya mengunduh HTML awal, membaca `<title>`, `<meta property="og:*">`, `<link rel="canonical">`, lalu mengambil gambar `og:image`. Mesin pencari modern memang memiliki antrean rendering JavaScript, tetapi tahap itu tertunda, menguras crawl budget, dan rawan tidak konsisten jika metadata baru muncul setelah hydration.

Tanpa arsitektur Technical SEO di server, empat masalah muncul saat katalog tumbuh menjadi ribuan SKU. Pertama, duplikasi URL akibat trailing slash (`/products/kopi-gayo/` vs `/products/kopi-gayo`) atau parameter UTM memecah sinyal peringkat ke banyak entri indeks. Kedua, tautan produk di WhatsApp dan Rich Snippets Google menampilkan harga usang karena gambar OpenGraph dibuat manual. Ketiga, menyisipkan objek produk ke `<script type="application/ld+json">` via `JSON.stringify` mentah membuka celah XSS bila input merchant memuat `</script>`. Keempat, crawler menghabiskan kuota kunjungan pada rute privat seperti `/checkout`, `/account`, dan `/api/`.

App Router pada Next.js 16 menyelesaikan persoalan tersebut lewat konvensi file yang terpadu dengan TypeScript, [Server Component](../../../05-lampiran/glosarium.md#server-component), dan siklus hidup request: `proxy.ts` menjaga batas HTTP, `generateMetadata` menyusun metadata dokumen, Server Component me-render JSON-LD aman, `opengraph-image.tsx` menghasilkan aset pratinjau PNG, serta `sitemap.ts` dan `robots.ts` memandu crawler.

```mermaid
flowchart LR
    A["Crawler / Bot Sosial / Browser"] -->|"GET /products/kopi-gayo/"| B["proxy.ts (Canonical & A/B Header)"]
    B -->|"308 Permanent Redirect"| A
    B -->|"x-nusamarket-ab: A/B"| C["Server Component (products/[slug])"]
    C --> D["generateMetadata + Canonical URL"]
    C --> E["JSON-LD Product (Safe Escape)"]
    A -->|"GET .../opengraph-image"| F["opengraph-image.tsx (ImageResponse 1200x630)"]
    A -->|"GET /sitemap.xml"| G["sitemap.ts (MetadataRoute.Sitemap)"]
    A -->|"GET /robots.txt"| H["robots.ts (MetadataRoute.Robots)"]
```

### Arsitektur Metadata API dan streaming metadata di App Router

Next.js App Router tidak memperlakukan `<head>` sebagai efek samping imperatif yang diubah komponen saat render. Framework ini menyelesaikan metadata secara deklaratif dari segmen root (`layout.tsx`) turun ke leaf (`page.tsx`) lalu melakukan shallow merge deterministik. Properti di segmen lebih dalam—seperti `title` atau `description` pada `src/app/products/[slug]/page.tsx`—meng-override properti serupa di root layout, mencegah tag `<title>` atau `<link rel="canonical">` ganda.

Next.js 16 mendukung dua mode eksekusi `generateMetadata`: blocking metadata dan streaming metadata. Untuk browser modern, kerangka HTML dapat mengalir duluan sementara promise metadata selesai agar [TTFB](../../../05-lampiran/glosarium.md#ttfb) terasa lebih cepat. Untuk bot HTML-limited seperti WhatsApp, Slack, dan Twitterbot yang hanya membaca `<head>` di awal dokumen, Next.js menahan respons hingga seluruh metadata selesai di-resolve. Meski begitu, pastikan pembacaan data di dalam `generateMetadata` tetap cepat dan ter-cache.

Saat `generateMetadata` dan `ProductSeoPage` sama-sama mengambil produk berdasarkan `slug`, bungkus fungsi pembaca katalog pada [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) dengan `React.cache()` atau `"use cache"` agar query database hanya berjalan sekali per request. Di Next.js 15–16, `params` bertipe `Promise` sehingga wajib di-`await`. Menambahkan `generateStaticParams` memungkinkan slug populer di-prerender statis ([SSG](../../../05-lampiran/glosarium.md#ssg)) saat build. Untuk kebutuhan dwibahasa ([i18n](../../../05-lampiran/glosarium.md#i18n)), tetapkan `metadataBase: new URL('https://nusamarket.test')` di root layout agar path relatif pada `canonical`, `openGraph.images`, dan `alternates.languages` (`hreflang`) selalu terkonversi menjadi URL absolut.

### JSON-LD Schema.org dan sanitasi anti-XSS pada tag script

Mesin pencari memerlukan data terstruktur eksplisit—seperti nama, harga, mata uang, dan status stok—lewat JSON-LD (`application/ld+json`) berbasis kosakata Schema.org. Dibandingkan Microdata, JSON-LD memisahkan metadata mesin dari markup JSX sehingga perubahan tata letak UI tidak merusak struktur SEO.

Namun, penyisipan JSON-LD menyimpan risiko XSS karena parser HTML5 tidak mengenal sintaks JSON di dalam `<script>`. Parser hanya mencari urutan karakter penutup `</script>` (case-insensitive). Jika nama produk merchant memuat `Kopi </script><script>alert(1)</script>`, fungsi `JSON.stringify()` biasa tetap mengeluarkan `<` dan `>` apa adanya, sehingga browser menutup blok JSON-LD lebih awal dan mengeksekusi skrip injeksi tersebut.

Fungsi `serializeSafeJsonLd` mencegah celah ini dengan mengubah `<` menjadi `\u003c` dan `>` menjadi `\u003e`. Keluarannya tetap 100% valid menurut spesifikasi JSON (RFC 8259), tetapi parser HTML tidak pernah melihat penutup tag. Untuk sistem berisiko tinggi, tambahkan pula escape `\u2028`, `\u2029`, dan `&` (`\u0026`).

```ts
// Ilustrasi mengapa JSON.stringify() biasa tidak cukup untuk HTML parser
const unsafeInput = { name: 'Kopi </script><script>alert(1)</script>' };

// BERBAHAYA: string tetap memuat token penutup tag HTML
const raw = JSON.stringify(unsafeInput);
// => {"name":"Kopi </script><script>alert(1)</script>"}

// AMAN: valid sebagai JSON, tidak pernah menutup tag <script>
const safe = raw.replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
// => {"name":"Kopi \u003c/script\u003e\u003cscript\u003ealert(1)\u003c/script\u003e"}
```

Perhatikan pula kontrak tipe data Schema.org `Offer` pada modul ini. Di NusaMarket, harga selalu disimpan dan dihitung sebagai integer Rupiah (`priceIdr: 85000`, tanpa floating-point) untuk mencegah galat pembulatan finansial. Dalam JSON-LD `Product`, properti `offers.price` menerima angka mentah (`85000`) berpasangan dengan `priceCurrency: 'IDR'`, bukan string berformat tampilan seperti `"Rp 85.000"`. Pemformatan mata uang untuk manusia dilakukan terpisah di lapisan UI memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.

### Gambar OpenGraph dinamis dengan ImageResponse dan batas Satori

Gambar pratinjau `1200×630` piksel (`og:image`) menentukan kualitas tampilan tautan saat dibagikan di WhatsApp maupun media sosial. Konvensi `opengraph-image.tsx` memanfaatkan `ImageResponse` dari `next/og` untuk me-render PNG dinamis dari JSX di server sekaligus menyuntikkan `<meta property="og:image">`, `width`, `height`, dan `type` secara otomatis.

Di balik layar, `ImageResponse` tidak menjalankan Chromium yang berat, melainkan menggabungkan dua library ringan: Satori (JSX ke SVG) dan Resvg (SVG ke PNG). Implikasi teknisnya penting:

- **Layout berbasis Flexbox:** Satori tidak mendukung CSS Grid, `float`, atau seluruh properti layout modern browser. Setiap elemen kontainer yang menampung lebih dari satu node anak wajib menyertakan `display: 'flex'` secara eksplisit, beserta arah sumbu (`flexDirection: 'row'` atau `'column'`).
- **Styling inline dan font eksplisit:** Class Tailwind eksternal dan stylesheet global tidak dimuat otomatis ke pipeline Satori. Gaya visual ditulis lewat prop `style`, dan untuk tipografi brand yang tajam di production kita memuat file font `.ttf`/`.otf`/`.woff` sebagai `ArrayBuffer` (hindari `woff2` jika versi engine rasterizer belum mendukungnya penuh).
- **Tanpa efek samping interaktif atau hook React:** `opengraph-image.tsx` hanya berjalan sekali di server untuk menghasilkan byte gambar PNG; tidak ada state browser, event handler, atau hydration.
- **Dimensi tetap dan rasio aspek sosial:** Rasio `1200×630` (`~1.91:1`) merupakan titik aman lintas platform (Facebook, LinkedIn, X large card, WhatsApp, Discord). Jika file diletakkan di rute dinamis `[slug]`, fungsi default menerima `params` bertipe `Promise<{ slug: string }>` seperti `page.tsx`.

Secara default, Next.js berusaha meng-cache hasil `opengraph-image.tsx` sebaik mungkin terutama jika dipasangkan dengan `generateStaticParams` atau header cache CDN yang tepat. Bila gambar menyertakan harga promo atau lencana status stok, pastikan sumber datanya memiliki strategi revalidasi yang selaras dengan halaman produk agar tidak terjadi ketidakcocokan: pengguna melihat teks `Rp 85.000` di halaman tetapi gambar pratinjau masih menampilkan harga lama sebelum promo.

### Orkestrasi sitemap.ts, robots.ts, dan crawl budget katalog besar

Banyak tim pemula menganggap `sitemap.xml` dan `robots.txt` sebagai file statis sederhana yang cukup dibuat sekali lalu dilupakan. Di aplikasi e-commerce yang berkembang pesat, kedua file ini berfungsi sebagai kontrak manajemen lalu lintas crawler yang langsung memengaruhi seberapa cepat halaman baru masuk indeks serta seberapa bersih laporan kesehatan situs di Search Console.

`robots.ts` mengekspor fungsi yang mengembalikan objek `MetadataRoute.Robots`. Saat diakses pada `/robots.txt`, Next.js menyusun teks standar yang mengizinkan user-agent mengindeks jalur publik (`/` dan `/products/`) sekaligus menyarankan crawler untuk tidak menyentuh jalur transaksional dan privat (`/checkout`, `/account`, `/api/`). Hal yang mutlak diingat: `robots.txt` adalah kesepakatan sukarela bagi crawler yang patuh, bukan kontrol keamanan atau autentikasi. Jika endpoint `/api/` atau `/account` tidak dilindungi pengecekan sesi dan otorisasi di server, crawler nakal atau penyerang tetap bisa mengaksesnya langsung.

Sementara itu, `sitemap.ts` mengekspor fungsi yang mengembalikan array `MetadataRoute.Sitemap` berisi URL absolut kanonis lengkap dengan metadata `lastModified` (objek `Date` atau string ISO-8601 UTC), `changeFrequency`, dan `priority`. Dalam arsitektur modern, Googlebot memberi bobot jauh lebih besar pada akurasi `lastModified` dibandingkan `priority` atau `changeFrequency`. Jika Anda mengembalikan `new Date()` yang selalu berubah setiap kali `/sitemap.xml` diminta, mesin pencari segera mendeteksi bahwa timestamp tersebut tidak mencerminkan perubahan konten asli dan akhirnya mengabaikan sinyal `lastModified` sepenuhnya. Di production, `lastModified` selalu diturunkan dari kolom `updated_at` aktual di database yang disimpan dalam UTC ISO-8601 (misalnya `2026-08-17T00:00:00.000Z`).

Batas protokol Sitemap XML standar menetapkan maksimum 50.000 URL atau 50 MB (tidak terkompresi) per file sitemap. Saat katalog SKU dan artikel editorial NusaMarket menembus angka tersebut, Next.js App Router menyediakan fungsi `generateSitemaps()` untuk memecah indeks menjadi banyak shard terstruktur (misalnya `/sitemap/0.xml`, `/sitemap/1.xml`) secara otomatis—masing-masing berisi segmen katalog berdasarkan rentang ID atau kategori tanpa perlu membangun skrip generator XML eksternal.

### Pola lanjutan proxy.ts: canonical redirect 308, geo header, dan A/B split deterministik

Pada Next.js 16, file konvensi `src/proxy.ts` (menggantikan nama lama `middleware.ts`) bertindak sebagai lapisan intersepsi ringan yang berjalan tepat sebelum pencocokan rute dan rendering halaman dimulai. Menempatkan logika Technical SEO tertentu di `proxy.ts` memberikan keunggulan arsitektural besar: permintaan ke URL non-kanonis tidak perlu memicu pembacaan database, eksekusi Server Component, atau biaya compute rendering halaman hanya untuk akhirnya memberi tahu bot bahwa URL tersebut salah alamat.

```mermaid
sequenceDiagram
    participant C as "Client / Crawler"
    participant P as "proxy.ts"
    participant R as "Server Component (products/[slug])"
    participant OG as "opengraph-image.tsx"

    C->>P: "GET /products/kopi-gayo/?utm_source=wa"
    P-->>C: "308 Location: /products/kopi-gayo?utm_source=wa"
    C->>P: "GET /products/kopi-gayo?utm_source=wa"
    P->>P: "Hitung bucket A/B deterministik (nm_vid / header)"
    P->>R: "Forward request + header x-nusamarket-ab"
    R-->>C: "HTML + Metadata + Canonical + JSON-LD Safe"
    C->>OG: "GET /products/kopi-gayo/opengraph-image"
    OG-->>C: "PNG 1200x630 (ImageResponse)"
```

Tiga tanggung jawab lanjutan yang ideal dijalankan di `proxy.ts` pada domain NusaMarket adalah:

1. **Canonical redirect SEO-safe (`308 Permanent Redirect`):** Saat pengguna atau tautan lama mengakses `/products/` atau `/products/kopi-gayo/` dengan trailing slash berlebih, `resolveCanonicalRedirect` menormalkannya menjadi `/products` atau `/products/kopi-gayo` sambil mengecualikan root path `/` agar tidak menimbulkan infinite redirect loop. Kita memilih status HTTP `308` (bukan `302` atau `307`) karena `308` bersifat permanen bagi mesin pencari (meneruskan sinyal ranking ke URL target) sekaligus menjaga metode HTTP request tetap utuh. Kita juga menyalin `request.nextUrl.search` ke objek URL target agar parameter pelacakan kampanye seperti `?utm_source=newsletter` atau filter paginasi tidak hilang di tengah redirect.
2. **Penetapan bucket A/B testing deterministik:** Menjalankan eksperimen UI langsung di browser dengan JavaScript sering memicu kedipan konten (flicker) dan lonjakan [CLS](../../../05-lampiran/glosarium.md#cls) yang buruk bagi Core Web Vitals. Dengan menentukan bucket (`'A'` atau `'B'`) di `proxy.ts` berdasarkan cookie pengunjung (`nm_vid`), header identitas (`x-visitor-id`), atau fallback `'guest'`, lalu menyuntikkannya ke request header internal (`x-nusamarket-ab`), Server Component dapat me-render varian eksperimen yang tepat sejak byte HTML pertama tanpa layout shift. Karena fungsi hash bersifat deterministik, pengunjung yang sama akan selalu mendarat di varian yang sama di setiap refresh.
3. **Konfigurasi `matcher` yang presisi:** Tidak semua request boleh melewati `proxy.ts`. Mengecualikan `/_next/static`, `/_next/image`, dan `favicon.ico` melalui `config.matcher` memastikan aset statis ter-hash serta gambar teroptimasi tetap disajikan langsung oleh CDN atau server file tanpa overhead fungsi proxy.

Selain canonical redirect dan A/B split, `proxy.ts` di production kerap membaca header geolokasi dari CDN/reverse proxy (misalnya wilayah pengiriman atau zona waktu `Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) untuk diteruskan sebagai header internal ke halaman. Prinsip batas arsitektur tetap berlaku ketat: jangan taruh query database berat, validasi otorisasi mendalam, atau logika bisnis checkout di dalam `proxy.ts`. Proxy bertugas melakukan routing optimistik, normalisasi URL, dan propagasi konteks ringan; validasi data serta otorisasi penuh tetap tinggal di Data Access Layer dan Route Handler.

### Interaksi Technical SEO dengan caching, Cache Components, dan Core Web Vitals

Setiap keputusan di `proxy.ts` maupun `generateMetadata` memiliki konsekuensi langsung terhadap efisiensi cache CDN dan metrik [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals). Ini adalah trade-off arsitektur yang paling sering terlewat oleh tim yang hanya melihat SEO sebagai daftar tag `<meta>`.

Ketika sebuah halaman produk membaca header `x-nusamarket-ab` (lewat `await headers()`) untuk memilih varian judul atau tata letak CTA di server, halaman tersebut secara efektif menjadi dinamis per request kecuali kita memisahkannya lewat rewrite ke dua rute statis (`/products/kopi-gayo` vs rute internal varian) atau mengatur strategi caching yang sadar akan header tersebut. Jika Anda tetap meletakkan halaman ber-header kustom di balik CDN publik tanpa memisahkan URL atau menambahkan header [Vary](../../../05-lampiran/glosarium.md#vary-header) yang ketat, risiko yang muncul adalah cache poisoning lintas varian—pengunjung bucket A menerima HTML bucket B atau bahkan bot mesin pencari mengindeks varian eksperimen sementara sebagai konten utama. Di aplikasi berbasis e-commerce SEO-critical, praktik yang paling aman adalah menjaga teks inti, harga, canonical URL, dan JSON-LD tetap identik di antara varian eksperimen (menghindari cloaking) serta menggunakan eksperimen A/B untuk elemen konversi seperti urutan highlight ulasan atau gaya tombol aksi.

Kualitas teknis SEO juga berkaitan erat dengan [LCP](../../../05-lampiran/glosarium.md#lcp) (`<= 2500 ms`), [INP](../../../05-lampiran/glosarium.md#inp) (`<= 200 ms`), dan CLS (`<= 0.1`). Mengirim canonical redirect ganda (misalnya `http://` → `https://` → `www.` → hapus trailing slash dalam tiga lompatan) memperburuk TTFB dan memotong jatah crawl budget. Oleh sebab itu, normalisasi host, protokol, dan trailing slash sebaiknya disatukan dalam satu aturan redirect langsung menuju URL kanonis final.

### Legacy Bridge Note

Tim yang bermigrasi dari Pages Router (`pages/`) di Next.js versi lama umumnya memiliki empat pola legacy yang langsung digantikan oleh arsitektur modul ini:

| Pola legacy (Pages Router / versi lama) | Risiko atau keterbatasan utama | Padanan modern (Next.js 16.5 App Router) |
|---|---|---|
| `<Head>` dari `next/head` atau `next-seo` manual di setiap halaman | Rawan tag `<title>`/`<meta>` ganda, tidak terintegrasi streaming RSC, dan rawan lupa canonical saat refactor | `export const metadata` dan `generateMetadata` terketik dengan merge hierarkis otomatis |
| Skrip build terpisah (`next-sitemap` atau script Node) untuk menulis `public/sitemap.xml` & `public/robots.txt` | Sinkronisasi data tertinggal dari database nyata dan menuntut rebuild penuh saat produk berubah | Konvensi file `src/app/sitemap.ts` (`MetadataRoute.Sitemap`) dan `src/app/robots.ts` (`MetadataRoute.Robots`) |
| `getServerSideProps` yang bertindak sebagai API proxy lama untuk me-render HTML atau mengirim XML sitemap manual (`res.write`) | Memblokir seluruh rendering pada satu request dinamis, tanpa integrasi cache per segmen atau `generateStaticParams` | Server Component + `generateMetadata` + Route Handler/konvensi file metadata bawaan |
| `src/middleware.ts` (atau kombinasi `next.config.js` redirects kaku) | Nama file lama telah digantikan di Next.js 16; sulit mengorkestrasi header A/B dinamis sekaligus preservasi query string | `src/proxy.ts` dengan fungsi ekspor `proxy(request: NextRequest)` dan `config.matcher` selektif |

Bagi aplikasi yang masih menjalankan rute `pages/` dan `app/` berdampingan selama fase migrasi bertahap, pastikan aturan canonical redirect di `src/proxy.ts` tidak menimpa rute legacy API atau aset khusus Pages Router, serta pastikan hanya ada satu sumber kebenaran `sitemap.xml` (gabungkan daftar slug aktif dari kedua area migrasi di `src/app/sitemap.ts` agar crawler tidak menerima indeks yang terpotong). Selain itu, jika Anda sebelumnya memakai koneksi database tanpa singleton pool di `getServerSideProps` untuk membangkitkan sitemap saat dev/serverless, pindahkan query katalog tersebut ke modul Data Access Layer singleton pool seperti yang kita bahas pada Modul 28 agar proses crawling berulang tidak menghabiskan koneksi PostgreSQL.

---

## Praktik

Seluruh berkas kode lab modul ini berada di folder [`kode/`](kode/README.md) menggunakan baseline `next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, dan `vitest@5.1.2`. Mari kita telusuri dan bangun setiap komponen satu per satu dengan merujuk berkas nyata di `./kode/`.

### Langkah 1 · Fondasi skema produk, sanitasi JSON-LD, dan helper proxy

Kita memusatkan seluruh logika murni Technical SEO di `src/lib/seo-schema.ts` agar tidak terikat langsung pada runtime Next.js maupun DOM browser. Pemisahan ini membuat setiap fungsi—mulai dari pembangun JSON-LD, sanitizer anti-XSS, normalisasi URL canonical, hingga penetapan bucket A/B—dapat diuji dalam hitungan milidetik menggunakan Vitest tanpa menyalakan server penuh. Perhatikan tipe `priceIdr` bertipe `number` (integer Rupiah), peng-escape-an `<` dan `>` pada `serializeSafeJsonLd`, serta penjagaan `pathname.length > 1` di `resolveCanonicalRedirect` agar root `/` tidak mengembalikan redirect ke dirinya sendiri.

```ts
// File: src/lib/seo-schema.ts

export interface SeoProduct {
  slug: string;
  name: string;
  description: string;
  priceIdr: number;
}

export const SEO_PRODUCTS: SeoProduct[] = [
  {
    slug: 'kopi-gayo',
    name: 'Kopi Arabika Gayo 250g',
    description: 'Biji kopi spesialti dataran tinggi Aceh.',
    priceIdr: 85000,
  },
  {
    slug: 'tenun-sikka',
    name: 'Tenun Ikat Sikka',
    description: 'Kain tenun pewarna alam pengrajin NTT.',
    priceIdr: 420000,
  },
];

export function buildProductJsonLd(product: SeoProduct) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'IDR',
      price: product.priceIdr,
      availability: 'https://schema.org/InStock',
    },
  };
}

export function serializeSafeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
}

export function resolveCanonicalRedirect(pathname: string): string | null {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.replace(/\/+$/, '') || '/';
  }
  return null;
}

export function assignAbBucketHeader(visitorId: string): 'A' | 'B' {
  let sum = 0;
  for (let i = 0; i < visitorId.length; i += 1) {
    sum += visitorId.charCodeAt(i);
  }
  return sum % 2 === 0 ? 'A' : 'B';
}
```

### Langkah 2 · Root layout, katalog utama, dan metadata dinamis per produk

Selanjutnya kita menyiapkan `src/app/layout.tsx` sebagai pembawa metadata fallback global dan `src/app/page.tsx` sebagai daftar tautan internal ke setiap halaman detail produk. Tautan internal memakai `<Link>` agar crawler dapat menelusuri graf katalog dari root `/` ke seluruh slug produk tanpa bergantung semata pada `sitemap.xml`.

```tsx
// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 29 Technical SEO & OpenGraph',
  description: 'generateMetadata, JSON-LD, opengraph-image, sitemap, dan robots',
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
import Link from 'next/link';
import { SEO_PRODUCTS } from '@/lib/seo-schema';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket Technical SEO</h1>
      <ul>
        {SEO_PRODUCTS.map((p) => (
          <li key={p.slug}>
            <Link href={`/products/${p.slug}`}>{p.name}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
```

Sekarang kita merangkai halaman produk dinamis di `src/app/products/[slug]/page.tsx`. Tiga kontrak penting bekerja bersamaan di file ini: `generateStaticParams` menyiapkan prerender statis untuk katalog awal, `generateMetadata` melakukan `await params` (pola wajib Next.js 16) untuk mengisi `title`, `description`, serta `alternates.canonical`, dan komponen default `ProductSeoPage` memanggil `notFound()` ketika slug tidak ditemukan lalu menyisipkan hasil `serializeSafeJsonLd(buildProductJsonLd(product))` ke tag `<script type="application/ld+json">`.

```tsx
// File: src/app/products/[slug]/page.tsx
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  SEO_PRODUCTS,
  buildProductJsonLd,
  serializeSafeJsonLd,
} from '@/lib/seo-schema';

export function generateStaticParams() {
  return SEO_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = SEO_PRODUCTS.find((p) => p.slug === slug);
  if (!product) return { title: 'Produk Tidak Ditemukan' };
  return {
    title: `${product.name} | NusaMarket`,
    description: product.description,
    alternates: {
      canonical: `https://nusamarket.test/products/${product.slug}`,
    },
  };
}

export default async function ProductSeoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = SEO_PRODUCTS.find((p) => p.slug === slug);
  if (!product) notFound();

  const jsonLd = serializeSafeJsonLd(buildProductJsonLd(product));

  return (
    <main>
      <h1>{product.name}</h1>
      <p>{product.description}</p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
    </main>
  );
}
```

### Langkah 3 · Gambar OpenGraph dinamis per SKU

File `src/app/products/[slug]/opengraph-image.tsx` berada tepat di segmen `[slug]` agar Next.js otomatis menautkannya sebagai `og:image` milik setiap halaman produk. Ekspor konstanta `size` (`1200×630`) dan `contentType` (`image/png`) sekaligus menjadi metadata `<meta property="og:image:width">`, `height`, dan `type`. Di dalam JSX yang diteruskan ke `ImageResponse`, kita menetapkan `display: 'flex'` dan `flexDirection: 'column'` secara eksplisit agar mematuhi aturan engine tata letak Satori.

```tsx
// File: src/app/products/[slug]/opengraph-image.tsx
import { ImageResponse } from 'next/og';
import { SEO_PRODUCTS } from '@/lib/seo-schema';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = SEO_PRODUCTS.find((p) => p.slug === slug);
  const title = product ? product.name : 'NusaMarket Katalog';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 64,
          backgroundColor: '#0f766e',
          color: '#ffffff',
        }}
      >
        <div style={{ fontSize: 28, opacity: 0.9 }}>NusaMarket Storefront</div>
        <div style={{ fontSize: 56, fontWeight: 700, marginTop: 16 }}>{title}</div>
      </div>
    ),
    size
  );
}
```

### Langkah 4 · Konfigurasi sitemap.ts dan robots.ts

Dua berkas metadata tingkat root ini mengelola penemuan halaman oleh crawler. `src/app/sitemap.ts` mengeluarkan URL absolut berdomain `https://nusamarket.test` dengan `lastModified` UTC ISO-8601 yang stabil (`2026-08-17T00:00:00.000Z`), `changeFrequency`, dan `priority` terbedakan antara beranda (`1`) dan halaman produk (`0.8`). Sementara itu, `src/app/robots.ts` mengizinkan akses ke `/` serta `/products/`, memblokir rute sensitif/transaksional (`/checkout`, `/account`, `/api/`), dan menunjuk langsung ke URL absolut `/sitemap.xml`.

```ts
// File: src/app/sitemap.ts
import type { MetadataRoute } from 'next';
import { SEO_PRODUCTS } from '@/lib/seo-schema';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date('2026-08-17T00:00:00.000Z');
  return [
    {
      url: 'https://nusamarket.test',
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    ...SEO_PRODUCTS.map((p) => ({
      url: `https://nusamarket.test/products/${p.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];
}
```

```ts
// File: src/app/robots.ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/products/'],
        disallow: ['/checkout', '/account', '/api/'],
      },
    ],
    sitemap: 'https://nusamarket.test/sitemap.xml',
  };
}
```

### Langkah 5 · Canonical redirect 308 dan A/B bucket header di proxy.ts

Berkas `src/proxy.ts` mencegat permintaan halaman sesuai pola `config.matcher` (mengabaikan aset statis Next.js dan favicon). Jika `resolveCanonicalRedirect` mendeteksi trailing slash berlebih, proxy langsung mengembalikan `NextResponse.redirect(target, 308)` dengan menyalin `request.nextUrl.search` agar query string kampanye tetap utuh. Jika path sudah kanonis, proxy menentukan identitas pengunjung dari cookie `nm_vid`, header `x-visitor-id`, atau fallback `'guest'`, menghitung varian melalui `assignAbBucketHeader`, lalu meneruskannya ke Server Component lewat `NextResponse.next({ request: { headers: reqHeaders } })`.

```ts
// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import {
  assignAbBucketHeader,
  resolveCanonicalRedirect,
} from '@/lib/seo-schema';

export function proxy(request: NextRequest) {
  const redirectPath = resolveCanonicalRedirect(request.nextUrl.pathname);
  if (redirectPath) {
    const target = new URL(redirectPath, request.url);
    target.search = request.nextUrl.search;
    return NextResponse.redirect(target, 308);
  }

  const visitorId =
    request.cookies.get('nm_vid')?.value ??
    request.headers.get('x-visitor-id') ??
    'guest';
  const reqHeaders = new Headers(request.headers);
  reqHeaders.set('x-nusamarket-ab', assignAbBucketHeader(visitorId));

  return NextResponse.next({
    request: { headers: reqHeaders },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

### Langkah 6 · Verifikasi otomatis dengan Vitest

Berkas pengujian `test/technical-seo.test.ts` mengunci tiga kontrak inti sekaligus: perlindungan terhadap payload XSS `</script><script>alert(1)</script>`, kelengkapan entri `sitemap.ts` dan blokir rute privat di `robots.ts`, serta kebenaran normalisasi canonical redirect dan determinisme A/B bucket. Konfigurasi dasar proyek terpasang di `kode/next.config.ts` (`reactStrictMode: true`), `kode/package.json` (`next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, `vitest@5.1.2`), dan `kode/vitest.config.ts`.

```ts
// File: test/technical-seo.test.ts
import { describe, expect, it } from 'vitest';
import robots from '../src/app/robots';
import sitemap from '../src/app/sitemap';
import {
  assignAbBucketHeader,
  buildProductJsonLd,
  resolveCanonicalRedirect,
  serializeSafeJsonLd,
} from '../src/lib/seo-schema';

describe('Modul 29 — Technical SEO, OpenGraph & Proxy Lanjutan', () => {
  it('menyerialisasi JSON-LD dengan aman dari injeksi </script>', () => {
    const jsonLd = buildProductJsonLd({
      slug: 'test',
      name: 'Kopi </script><script>alert(1)</script>',
      description: 'Aman',
      priceIdr: 50000,
    });
    const serialized = serializeSafeJsonLd(jsonLd);
    expect(serialized).not.toContain('</script>');
    expect(serialized).toContain('\\u003c/script\\u003e');
  });

  it('menghasilkan sitemap.xml dan robots.txt yang mengecualikan rute privat', () => {
    const entries = sitemap();
    expect(entries.some((e) => e.url.endsWith('/products/kopi-gayo'))).toBe(true);

    const rb = robots();
    const rules = Array.isArray(rb.rules) ? rb.rules[0] : rb.rules;
    expect(rules?.disallow).toContain('/checkout');
    expect(rules?.disallow).toContain('/account');
  });

  it('menentukan canonical redirect 308 dan bucket A/B deterministik', () => {
    expect(resolveCanonicalRedirect('/products/')).toBe('/products');
    expect(resolveCanonicalRedirect('/')).toBeNull();
    expect(assignAbBucketHeader('vis-42')).toBe(assignAbBucketHeader('vis-42'));
  });
});
```

### Menjalankan dan menguji

Buka PowerShell di dalam direktori `kode/`, pasang dependensi (bila `node_modules` belum tersedia), jalankan unit test Vitest, lalu eksekusi skrip verifikasi menyeluruh `uji.ps1` yang turut memeriksa `next build`, `tsc --noEmit`, seluruh `solusi/latihan-1..4`, header `File:`, encoding bebas BOM, dan keberadaan `pnpm-lock.yaml`:

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/29-technical-seo-opengraph-dinamis-sitemap-dan-proxy-lanjutan/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 29 Next.js · Technical SEO, OpenGraph, Sitemap & Proxy ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] JSON-LD aman, opengraph-image, sitemap, robots & proxy terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 29 Next.js).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Gunakan status HTTP `308` (atau `301`) untuk canonical redirect SEO di `proxy.ts`, selalu blokir `/checkout`, `/account`, serta `/api/` di `robots.ts`, sanitasi setiap payload JSON-LD sebelum masuk `<script type="application/ld+json">`, dan jangan pernah mengandalkan `robots.ts` maupun `proxy.ts` sebagai pengganti otorisasi di Data Access Layer.

Selain aturan inti tersebut, terapkan daftar standar operasional berikut agar Technical SEO tetap stabil seiring pertumbuhan katalog:

- **Tetapkan `metadataBase` terpusat dan URL kanonis absolut.** Definisikan `metadataBase` pada root layout dari variabel environment domain (misalnya `https://nusamarket.test` di staging atau domain kanonis production) agar URL canonical, `openGraph.images`, dan `hreflang` selalu terbentuk dalam format absolut tanpa ketergantungan pada header `Host` yang rawan dipalsukan.
- **Gunakan fungsi hash terdistribusi untuk A/B bucket production.** Di kode lab, `assignAbBucketHeader` memakai penjumlahan charCode agar ringkas dan mudah ditelusuri secara manual. Pada traffic nyata, gunakan hash non-kriptografis yang merata (seperti FNV-1a atau MurmurHash3) ditambah salt nama eksperimen, lalu simpan cookie sesi eksperimen (`HttpOnly` atau `SameSite=Lax`) agar pengunjung anonim tidak berpindah varian di tengah sesi.
- **Pastikan konsistensi cache CDN terhadap varian dan crawler.** Apabila respons HTML berubah berdasarkan header `x-nusamarket-ab`, konfigurasikan CDN dan `Vary` header secara tepat atau arahkan lewat rewrite internal agar cache publik tidak mencampur varian antar-pengunjung. Jaga pula agar judul produk, harga, canonical, dan JSON-LD tetap identik antar-varian supaya tidak dianggap cloaking oleh mesin pencari.
- **Sharding sitemap dan akurasi timestamp UTC.** Saat katalog melampaui 50.000 URL atau 50 MB, pecah output lewat `generateSitemaps()`. Ambil `lastModified` langsung dari kolom `updated_at` aktual di database berformat UTC ISO-8601; bila tanggal tayang promo ditampilkan ke pengguna Indonesia, konversi hanya pada lapisan tampilan ke `Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`.
- **Optimasi dan privasi gambar `opengraph-image.tsx`.** Simpan font kustom lokal di repo agar `ImageResponse` tidak melakukan network fetch eksternal yang lambat saat cold start. Sesuai prinsip perlindungan data pribadi ([UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)), jangan pernah menyertakan nama pelanggan, email, nomor telepon, atau referensi invoice QRIS ke dalam URL `sitemap.xml`, metadata publik, maupun gambar OpenGraph.
- **Validasi JSON-LD dan ketahanan [CSP](../../../05-lampiran/glosarium.md#csp).** Di CI atau smoke test Playwright, ekstrak setiap blok `<script type="application/ld+json">` lalu jalankan `JSON.parse()` untuk membuktikan tidak ada karakter terpotong atau tipe salah (misalnya `offers.price` wajib number integer Rupiah, bukan string `"Rp 85.000"`). Jika Anda mengaktifkan CSP berbasis nonce ketat di `proxy.ts`, selaraskan kebijakan agar blok JSON-LD terketik tetap lulus aturan keamanan tanpa membuka `'unsafe-inline'` bagi skrip eksekusi biasa.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menyisipkan `JSON.stringify(product)` mentah ke `dangerouslySetInnerHTML` di `<script type="application/ld+json">` tanpa meng-escape `<` menjadi `\u003c` membuka celah XSS penuh apabila nama, deskripsi, atau ulasan produk mengandung rangkaian `</script><script>...`. Di samping itu, kesalahan kecil pada status redirect atau timestamp sitemap dapat mengikis peringkat organik seluruh domain tanpa memunculkan error runtime di browser.

### 1. Serialisasi JSON-LD mentah tanpa escape karakter HTML

Pengembang sering mengira `JSON.stringify` otomatis aman untuk browser karena keluaran berupa string JSON yang valid.

```tsx
// SALAH: rentan XSS jika product.name berisi "</script><script>alert(1)</script>"
<script
  type="application/ld+json"
  dangerouslySetInnerHTML={{ __html: JSON.stringify(buildProductJsonLd(product)) }}
/>
```

**Akibatnya:** HTML parser menutup tag `<script type="application/ld+json">` begitu menjumpai `</script>` di dalam nilai string JSON, lalu mengeksekusi sisa teks sebagai tag `<script>` HTML aktif pada domain NusaMarket. Penyerang dapat mencuri data tampilan atau memalsukan instruksi pembayaran QRIS.

```tsx
// BENAR: escape < dan > menjadi Unicode escape yang tetap valid sebagai JSON
const jsonLd = serializeSafeJsonLd(buildProductJsonLd(product));
<script
  type="application/ld+json"
  dangerouslySetInnerHTML={{ __html: jsonLd }}
/>
```

### 2. Mengandalkan `robots.ts` sebagai perlindungan keamanan rute privat

Sebagian tim menganggap penambahan `disallow: ['/checkout', '/account', '/api/']` di `robots.ts` sudah cukup untuk menyembunyikan endpoint administratif atau halaman transaksi pengguna.

```ts
// SALAH: menganggap disallow di robots.ts memblokir akses HTTP tanpa cek sesi
export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/account', '/api/'] }],
  };
}
// Sementara src/app/api/orders/route.ts tidak memverifikasi sesi pengguna
```

**Akibatnya:** Bot yang mengabaikan `robots.txt` maupun pengguna tak berwenang tetap dapat menembak `/api/orders` secara langsung. Sebaliknya, daftar `disallow` di `robots.txt` bersifat publik sehingga justru memberi tahu penyerang keberadaan jalur sensitif yang perlu mereka uji.

```ts
// BENAR: robots.ts hanya mengatur crawl budget; otorisasi wajib di DAL/Route Handler
// src/app/robots.ts: tetap disallow ['/checkout', '/account', '/api/']
// src/app/api/orders/route.ts:
export async function GET() {
  const session = await verifySessionOrThrow(); // cek sesi & RBAC nyata di server
  return Response.json(await listOrdersForUser(session.userId));
}
```

### 3. Canonical redirect sementara (`302`/`307`), kehilangan query string, atau loop pada `/`

Saat menormalkan trailing slash di `proxy.ts`, kesalahan klasik adalah memanggil `NextResponse.redirect(new URL(cleanPath, request.url))` tanpa status `308` dan tanpa menyalin `request.nextUrl.search`, atau lupa mengecualikan root path `/`.

```ts
// SALAH: default 307 (sementara), membuang query string UTM, dan rawan loop
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.endsWith('/')) {
    const clean = request.nextUrl.pathname.replace(/\/+$/, '');
    return NextResponse.redirect(new URL(clean || '/', request.url));
  }
  return NextResponse.next();
}
```

**Akibatnya:** Permintaan ke `/` memicu infinite redirect loop (`ERR_TOO_MANY_REDIRECTS`), parameter `?utm_source=ig&ref=promo` lenyap sehingga atribusi pemasaran rusak, dan status `307` memberi sinyal sementara sehingga mesin pencari tetap membagi bobot indeks antara URL bertanda slash dan non-slash.

```ts
// BENAR: kecualikan '/', pertahankan search query, dan pakai status permanen 308
const redirectPath = resolveCanonicalRedirect(request.nextUrl.pathname);
if (redirectPath) {
  const target = new URL(redirectPath, request.url);
  target.search = request.nextUrl.search;
  return NextResponse.redirect(target, 308);
}
```

### 4. Format string Rupiah di JSON-LD dan `lastModified: new Date()` palsu di `sitemap.ts`

Dua kesalahan data yang sering lolos build TypeScript terjadi ketika nilai presentasi UI bocor ke lapisan mesin pencari.

```ts
// SALAH: Schema.org menerima string berformat dan timestamp selalu berubah tiap crawl
const badOffer = {
  '@type': 'Offer',
  priceCurrency: 'IDR',
  price: new Intl.NumberFormat('id-ID').format(product.priceIdr), // "85.000"
};
const badSitemapEntry = {
  url: `https://nusamarket.test/products/${product.slug}`,
  lastModified: new Date(), // palsu: selalu hari ini meski produk tidak diedit
};
```

**Akibatnya:** Parser Rich Results Google menganggap `"85.000"` ambigu atau tidak valid (titik ribuan terbaca sebagai desimal `85`!) sehingga rich snippet harga hilang dari hasil pencarian. Sementara itu, timestamp `lastModified` yang terus berubah setiap detik melatih Googlebot untuk tidak memercayai sitemap kita saat benar-benar ada produk baru.

```ts
// BENAR: kirim integer Rupiah mentah di JSON-LD & gunakan timestamp UTC aktual
const goodOffer = {
  '@type': 'Offer',
  priceCurrency: 'IDR',
  price: product.priceIdr, // 85000 (integer)
};
const goodSitemapEntry = {
  url: `https://nusamarket.test/products/${product.slug}`,
  lastModified: new Date(product.updatedAtIsoUtc), // mis. "2026-08-17T00:00:00.000Z"
};
```

---

## Di dunia nyata

Bayangkan NusaMarket sedang menyiapkan kampanye belanja akhir pekan untuk 18.000 SKU produk UMKM dan ratusan artikel review editorial di `https://nusamarket.test`, dengan target peluncuran serentak pada pukul `2026-08-17T02:00:00.000Z` (tampil sebagai `09.00 WIB` di `Asia/Jakarta`, `10.00 WITA` di `Asia/Makassar`, dan `11.00 WIT` di `Asia/Jayapura`). Sebelum promosi disebarkan ke kanal komunitas dan media sosial, tim storefront memverifikasi bahwa setiap halaman produk seperti `kopi-gayo` (`Rp 85.000`, diformat dari integer `85000` dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`) dan `tenun-sikka` (`Rp 420.000`) membangkitkan kartu pratinjau `1200×630` unik lewat `opengraph-image.tsx` sehingga tautan yang dibagikan di grup WhatsApp langsung menampilkan nama barang yang kontras dan terbaca.

Pada saat lonjakan trafik dimulai, tautan kampanye yang terlanjur memakai trailing slash (`/products/kopi-gayo/?utm_source=broadcast`) langsung di-redirect satu lompatan lewat `proxy.ts` dengan status `308` ke `/products/kopi-gayo?utm_source=broadcast` tanpa membuang parameter UTM maupun menyentuh database. Di sisi yang sama, pengunjung yang menguji tata letak kartu produk baru mendapatkan header `x-nusamarket-ab` secara konsisten sejak respons server pertama sehingga tidak terjadi pergeseran layout. Sementara itu, ratusan pembeli yang berpindah ke halaman keranjang dan checkout QRIS sandbox tetap terisolasi dari indeks publik berkat aturan `disallow: ['/checkout', '/account', '/api/']` di `robots.ts`—didukung validasi sesi ketat di Data Access Layer—dan tim keamanan tidur nyenyak karena deskripsi produk buatan merchant yang mengandung karakter HTML berbahaya selalu di-escape oleh `serializeSafeJsonLd`.

---

## Latihan

Seluruh latihan mandiri memiliki paket uji dan kunci jawaban lengkap di subfolder [`solusi/`](solusi/). Kerjakan dengan mengikuti kontrak fungsi pada masing-masing folder sebelum menjalankan `pnpm test` di dalamnya.

1. **`[Dasar]` Latihan 1 — Serialisasi JSON-LD Anti-XSS (`solusi/latihan-1/`):**
   Implementasikan fungsi `serializeSafeJsonLd(data: unknown): string` di `src/jsonld-safe.ts` yang mengubah objek menjadi string JSON dengan meng-escape karakter `<` dan `>` ke Unicode escape (`\u003c`, `\u003e`) agar aman disisipkan ke `<script type="application/ld+json">`.
   - *Kriteria selesai:* `pnpm test` pada `solusi/latihan-1/` lulus (`test/jsonld-safe.test.ts` memastikan output dari `{ name: '</script><script>alert(1)' }` tidak memuat `</script>` literal dan memuat `\u003c/script\u003e`), serta `pnpm run typecheck` bebas error.

2. **`[Dasar]` Latihan 2 — Pembangun Entri `sitemap.ts` (`solusi/latihan-2/`):**
   Buat fungsi `buildSitemapEntries(baseUrl: string, slugs: string[])` di `src/sitemap-builder.ts` yang memetakan daftar slug produk NusaMarket menjadi entri sitemap berisi URL absolut (`${baseUrl}/products/${slug}`), `lastModified` bertipe `Date` UTC ISO-8601 (`2026-08-17T00:00:00.000Z`), dan `priority: 0.8`.
   - *Kriteria selesai:* `pnpm test` pada `solusi/latihan-2/` lulus (`test/sitemap-builder.test.ts` memverifikasi URL `https://nusamarket.test/products/kopi-gayo` dan `priority` bernilai `0.8`), serta `pnpm run typecheck` bebas error.

3. **`[Menengah]` Latihan 3 — Canonical Redirect SEO-Safe (`solusi/latihan-3/`):**
   Tulis fungsi `resolveCanonicalRedirect(pathname: string): string | null` di `src/canonical-redirect.ts` yang menghapus satu atau lebih trailing slash pada path non-root (misalnya `/products/` menjadi `/products`) dan mengembalikan `null` untuk root path `/` maupun path yang sudah kanonis.
   - *Kriteria selesai:* `pnpm test` pada `solusi/latihan-3/` lulus (`test/canonical-redirect.test.ts` memastikan `/products/` mengembalikan `/products` dan `/` mengembalikan `null`), serta `pnpm run typecheck` bebas error.

4. **`[Tantangan]` Latihan 4 — Penentu A/B Bucket Header di `proxy.ts` (`solusi/latihan-4/`):**
   Implementasikan fungsi `assignAbBucketHeader(visitorId: string): 'A' | 'B'` di `src/ab-bucket.ts` yang menghitung jumlah kode karakter `visitorId` secara deterministik dan memetakannya ke varian `'A'` (genap) atau `'B'` (ganjil). Sebagai pengayaan eksplorasi mandiri setelah test lulus, bandingkan sebaran bucket dari algoritma penjumlahan karakter ini terhadap hash FNV-1a pada 10.000 ID berpola berurutan.
   - *Kriteria selesai:* `pnpm test` pada `solusi/latihan-4/` lulus (`test/ab-bucket.test.ts` memverifikasi hasil selalu `'A'` atau `'B'` dan konsisten untuk `'visitor-99'` pada dua pemanggilan berurutan), serta `pnpm run typecheck` bebas error.

---

## Ringkasan

- Metadata API (`generateMetadata` dan `metadataBase`) di App Router menggabungkan `<title>`, deskripsi, canonical URL, dan OpenGraph secara hierarkis tanpa duplikasi tag `<head>`.
- Payload JSON-LD Schema.org (`Product`/`Offer`) wajib menggunakan angka integer Rupiah mentah (`priceCurrency: 'IDR'`) dan diserialisasi lewat `serializeSafeJsonLd` (`<` → `\u003c`, `>` → `\u003e`) agar kebal injeksi `</script>`.
- Konvensi `opengraph-image.tsx` memanfaatkan `ImageResponse` (engine Satori berbasis Flexbox) untuk menghasilkan gambar pratinjau PNG `1200×630` dinamis per SKU langsung di server.
- `sitemap.ts` dan `robots.ts` mengelola efisiensi crawl budget dengan timestamp `lastModified` UTC ISO-8601 yang autentik serta mengecualikan `/checkout`, `/account`, dan `/api/`—tanpa menggantikan kontrol keamanan server.
- `src/proxy.ts` menggantikan `middleware.ts` lama untuk menjalankan canonical redirect permanen `308` (sambil mempertahankan query string dan menghindari loop pada `/`) serta menetapkan header bucket A/B testing deterministik sebelum rendering dimulai.
- Konfigurasi `config.matcher` wajib mengecualikan aset statis Next.js (`_next/static`, `_next/image`, `favicon.ico`), sementara variasi respons A/B di CDN harus diselaraskan agar tidak menimbulkan cache poisoning atau cloaking SEO.
- Pemisahan fungsi murni di `src/lib/seo-schema.ts` memungkinkan pengujian cepat dan menyeluruh di Vitest serta verifikasi terpadu lewat `uji.ps1`.

---

## Referensi resmi

- [Next.js Docs: Metadata & OG Images](https://nextjs.org/docs/app/getting-started/metadata-and-og-images)
- [Next.js Docs: `generateMetadata` API Reference](https://nextjs.org/docs/app/api-reference/functions/generate-metadata)
- [Next.js Docs: `sitemap.xml` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap)
- [Next.js Docs: `robots.txt` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots)
- [Next.js Docs: `proxy.ts` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [Next.js Docs: JSON-LD Guide](https://nextjs.org/docs/app/guides/json-ld)
- [Schema.org: Product & Offer Structured Data](https://schema.org/Product)
- [MDN Web Docs: HTTP 308 Permanent Redirect](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/308)

---

## Checkpoint capstone

- [x] Metadata multilingual, JSON-LD Schema.org aman XSS, `sitemap.ts`, `robots.ts`, dan `opengraph-image.tsx` diterapkan pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).
- [ ] Uji validasi Rich Results dan pratinjau kartu OpenGraph untuk minimal 3 SKU katalog (`kopi-gayo`, `tenun-sikka`, dan satu produk promo baru) dengan timestamp tayang berformat zona waktu Indonesia.
- [ ] Audit header `308`, preservasi query string UTM, dan aturan `Vary` pada staging `nusamarket.test` sebelum merilis eksperimen A/B ke traffic produksi.

---

**Navigasi:** [← Modul 28: Next.js sebagai BFF Penuh dengan PostgreSQL & ORM](../28-nextjs-sebagai-bff-penuh-postgresql-dan-orm/README.md) · [Modul 30: Migrasi Pages Router → App Router & Multi-Zone Scaling →](../30-migrasi-pages-router-ke-app-router-dan-multi-zone-scaling/README.md) · [Silabus](../../../SILABUS.md)
