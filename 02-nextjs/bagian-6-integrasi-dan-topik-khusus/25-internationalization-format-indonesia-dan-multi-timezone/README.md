# Modul 25 · Internationalization (i18n), Format Indonesia & Multi-Timezone

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** Memahami routing dinamis App Router, `proxy.ts`, dan pemisahan Server/Client Component.

Pada modul ini kita membangun fondasi [i18n](../../../05-lampiran/glosarium.md#i18n) untuk Next.js 16 App Router menggunakan segmen dinamis `[locale]` (`id`/`en`), deteksi bahasa di `proxy.ts`, pemisahan kamus terjemahan antara [Server Component](../../../05-lampiran/glosarium.md#server-component) dan [Client Component](../../../05-lampiran/glosarium.md#client-component), serta metadata `hreflang` yang konsisten untuk SEO multilingual. Kita juga merancang pemformatan integer Rupiah dan zona waktu Indonesia (WIB, WITA, WIT) yang deterministik antara server UTC dan browser pengguna agar terhindar dari [Hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang struktur segmen rute `[locale]` (`id` dan `en`) di App Router lengkap dengan `generateStaticParams` untuk pra-render statis dan `generateMetadata` berbasis `alternates.canonical` serta `alternates.languages` (`hreflang`).
2. Mengonfigurasi deteksi preferensi bahasa deterministik di `proxy.ts` dengan prioritas cookie eksplisit sebelum header `Accept-Language`, termasuk meneruskan header `x-nusamarket-locale` ke lapisan render.
3. Membedakan data terjemahan yang cukup hidup di server dari subset kunci UI interaktif sehingga bundle JavaScript browser tetap ramping melalui utilitas `pickClientMessages`.
4. Membuat pemformat mata uang integer Rupiah (`IDR`) dan waktu lintas zona `Asia/Jakarta` (WIB), `Asia/Makassar` (WITA), serta `Asia/Jayapura` (WIT) berbasis `Intl` dari timestamp UTC ISO-8601 yang identik antara server dan client.
5. Menguji logika deteksi locale, isolasi kamus client, konsistensi zona waktu, dan pembentukan URL `hreflang` menggunakan Vitest serta memverifikasi build Next.js melalui skrip `uji.ps1`.
6. Men-debug dan menghindari kesalahan umum i18n modern seperti kebocoran kamus ke bundle `'use client'`, canonical lintas bahasa yang saling menimpa, dan pergeseran tanggal pada batas tengah malam lintas zona waktu.

## Konsep

### Masalah yang diselesaikan

Bayangkan pengunjung **NusaMarket** (`nusamarket.test`) berasal dari tiga kelompok sekaligus: pembeli di Jakarta yang nyaman berbahasa Indonesia dengan waktu WIB, pembeli di Makassar atau Denpasar yang bergantung pada jam batas pengiriman (cut-off) WITA, pembeli di Jayapura dengan waktu WIT, serta wisatawan dan pembaca artikel ulasan dari luar negeri yang mencari katalog dalam bahasa Inggris. Tanpa arsitektur internasionalisasi yang disiplin, tim frontend biasanya menghadapi tiga kegagalan besar yang muncul bersamaan saat trafik tumbuh.

Kegagalan pertama adalah **pembengkakan bundle JavaScript browser**. Di banyak codebase lama, seluruh file terjemahan (`id.json`, `en.json`, ratusan kunci deskripsi produk, teks kebijakan retur, hingga catatan legal) diimpor langsung ke Context di sisi client. Setiap kali tim konten menambah satu bahasa atau seribu baris terjemahan artikel, setiap pengunjung di ponsel 4G harus mengunduh, mem-parse, dan menyimpan seluruh kamus di memori JavaScript meskipun halaman tersebut hanya membutuhkan lima label tombol.

Kegagalan kedua adalah **ketidakkonsistenan render waktu dan mata uang**. Server container produksi hampir selalu berjalan pada zona waktu `UTC`. Ketika komponen menampilkan batas bayar QRIS atau jadwal pengiriman menggunakan `new Date(iso).toLocaleString()` tanpa opsi `timeZone` eksplisit, server menghasilkan string dalam jam UTC (misalnya `03.00`), sementara browser pengguna di Makassar meng-hydrate string yang sama dalam jam WITA (`11.00`). Perbedaan itu langsung memicu peringatan [Hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch) di React 19, dan lebih berbahaya lagi, bisa membuat pembeli mengira batas pembayaran masih delapan jam lagi padahal transaksi segera kedaluwarsa.

Kegagalan ketiga adalah **fragmentasi SEO dan duplikasi URL**. Jika bahasa hanya disimpan di `localStorage` atau state client dengan URL tunggal `https://nusamarket.test/products`, mesin pencari hanya mengindeks satu versi bahasa dan tidak punya cara mengetahui bahwa halaman versi Inggris memang ada. Di sisi lain, jika dua versi URL (`/id/products` dan `/en/products`) diterbitkan tanpa penanda `hreflang` timbal balik dan canonical yang mengarah ke dirinya sendiri, algoritma pencarian bisa menganggapnya duplikat atau menampilkan halaman bahasa yang salah kepada pengguna.

### Arsitektur routing `[locale]` dan siklus request di App Router

Next.js App Router tidak lagi mengandalkan properti `i18n` bawaan di `next.config.ts`. Pendekatan modern memindahkan konsep locale langsung ke struktur sistem file melalui segmen dinamis teratas `src/app/[locale]/`. Strategi ini sejalan dengan mental model [RSC](../../../05-lampiran/glosarium.md#rsc): setiap URL mewakili dokumen HTML kanonis yang lengkap, dapat di-cache CDN secara terpisah per bahasa, dan mudah dipetakan ke `generateStaticParams` saat waktu build.

Pada lab modul ini kita menggunakan implementasi zero-dependency berpola `next-intl` di `src/lib/i18n.ts` agar setiap mekanisme inti—negosiasi locale, pemotongan kamus, pemformatan `Intl`, dan pembuatan `hreflang`—dapat Anda baca dan audit baris demi baris tanpa tertutup abstraksi library. Di codebase produksi berskala besar, pola yang persis sama dapat diperkuat dengan `next-intl` atau `FormatJS` ketika tim membutuhkan pluralisasi ICU kompleks, gender agreement, atau integrasi TMS (Translation Management System).

```mermaid
flowchart LR
    A["Request /"] --> B["proxy.ts (baca cookie & Accept-Language)"]
    B --> C["Redirect 307 ke /id atau /en"]
    C --> D["Request /id/... atau /en/..."]
    D --> E["proxy.ts (set x-nusamarket-locale)"]
    E --> F["Server Component [locale]/page.tsx"]
    F --> G["Muat kamus penuh di server"]
    G --> H["pickClientMessages -> subset kecil"]
    G --> I["generateMetadata (canonical & hreflang)"]
```

Alur di atas memisahkan dua tanggung jawab secara tegas:

- **Lapisan navigasi (`proxy.ts`):** Hanya memutuskan pengalihan awal ketika pengguna membuka rute akar `/` dan menyuntikkan header internal `x-nusamarket-locale` agar lapisan server hilir mengetahui locale aktif tanpa harus membedah ulang URL mentah. Matcher pada `config.matcher` mengecualikan `_next/static`, `_next/image`, dan `favicon.ico` agar aset statis tidak pernah terkena overhead logika proxy.
- **Lapisan render (`src/app/[locale]/page.tsx`):** Menerima `params` sebagai `Promise<{ locale: string }>` (konvensi asinkron di Next.js 16), memvalidasi nilai `locale` menggunakan type guard `isSupportedLocale`, lalu memuat kamus dan merakit HTML serta metadata.

Satu hal krusial tentang [SSG](../../../05-lampiran/glosarium.md#ssg) dan caching: karena `LocalizedHomePage` membaca locale dari segmen `params` dan **tidak** memanggil `headers()` atau `cookies()` langsung di dalam halaman, Next.js dapat melakukan pra-render statis untuk `id` dan `en` melalui `generateStaticParams`. Jika Anda memanggil `headers()` di layout atau halaman untuk membaca `x-nusamarket-locale`, rute tersebut otomatis berubah menjadi dynamic rendering per request. Karena itu, biasakan mengandalkan `params` untuk halaman publik katalog dan artikel agar tetap menikmati kecepatan HTML statis di edge CDN, sementara header `x-nusamarket-locale` berguna untuk Route Handler, logging observabilitas, atau endpoint API BFF yang memang dinamis.

### Deteksi locale deterministik, cookie, dan header `Accept-Language`

Ketika pengguna pertama kali mengetik `https://nusamarket.test/`, browser belum memiliki prefiks `/id` maupun `/en`. Kita perlu menentukan tujuan redirect berdasarkan urutan prioritas yang jelas dan dapat diprediksi:

1. **Pilihan eksplisit pengguna (cookie `nm_locale`):** Jika pengguna pernah mengklik pengalih bahasa ke English sehingga server atau client menyimpan cookie `nm_locale=en`, preferensi itu **selalu menang** atas bahasa sistem operasi browser. Seorang ekspatriat di Jakarta yang memakai browser berbahasa Inggris tetap berhak melihat UI Indonesia bila ia memilihnya secara sadar—begitu pula sebaliknya.
2. **Negosiasi pasif browser (header `Accept-Language`):** Jika cookie belum tersedia atau berisi nilai tidak didukung (misalnya `fr` atau nilai korup), kita membaca header `Accept-Language` yang dikirim otomatis oleh browser.
3. **Fallback default (`'id'`):** Jika keduanya tidak cocok dengan daftar `SUPPORTED_LOCALES`, aplikasi jatuh kembali ke `'id'` sebagai bahasa utama domain NusaMarket.

Perlu dipahami perbedaan antara pendekatan minimal di lab dan parser penuh di production. Di `kode/src/lib/i18n.ts`, fungsi `detectPreferredLocale` memeriksa `acceptLanguage?.toLowerCase().startsWith('en')`. Cara itu sangat jernih untuk kasus dua bahasa dengan urutan prefiks standar seperti `en-US,en;q=0.9` versus `id-ID`. Namun, di skenario nyata browser sering mengirim daftar berbobot q-value yang tidak berurutan, misalnya `fr-FR;q=1.0, id-ID;q=0.8, en-US;q=0.9`. Pada kasus tersebut, pemeriksaan `startsWith('en')` akan keliru memilih `'id'` alih-alih `'en'` yang berbobot lebih tinggi (`0.9` > `0.8`). Untuk mendukung tiga bahasa atau lebih, gunakan parser berbobot (seperti `@formatjs/intl-localematcher` bersama `negotiator`) yang mengurutkan daftar tag berdasarkan nilai `q` dari terbesar ke terkecil lalu mencocokkannya dengan `SUPPORTED_LOCALES`.

Perhatikan pula **kode status HTTP redirect** pada `proxy.ts`. `NextResponse.redirect(...)` secara bawaan menghasilkan `307 Temporary Redirect`. Ini keputusan tepat untuk pengalihan akar berbasis cookie atau `Accept-Language`, karena respons `/` memang bergantung pada konteks pengguna dan tidak boleh di-cache permanen oleh browser atau proxy ISP sebagai `308 Permanent Redirect`. Selain itu, bila Anda memakai CDN di depan origin Next.js, pastikan respons `/` menyertakan `Vary: Accept-Language, Cookie` atau tidak di-cache publik secara agresif agar pengunjung berbahasa Inggris tidak terlempar ke `/id` akibat cache pengunjung sebelumnya.

### Pemisahan kamus Server Component vs bundle Client Component

Di era Pages Router, pola umum i18n adalah membungkus `_app.tsx` dengan Provider React berisi seluruh JSON terjemahan sehingga setiap halaman mengunduh teks untuk seluruh aplikasi. Arsitektur RSC di App Router membalik paradigma tersebut secara mendasar: **secara default, kamus terjemahan seharusnya tidak pernah menyentuh browser.**

Perhatikan klasifikasi kunci pada `DICTIONARIES` di NusaMarket:

- **Kunci khusus server:** `hero.title`, `hero.subtitle`, dan `server.legalNote` hanya di-render menjadi HTML statis oleh [Server Component](../../../05-lampiran/glosarium.md#server-component). Browser menerima teks final di dalam markup HTML; ia sama sekali tidak perlu menerima kunci maupun string mentah tersebut dalam payload JavaScript atau chunk JS.
- **Kunci interaktif client:** `nav.home` dan `nav.cart` mungkin dipakai ulang di dalam pulau [Client Component](../../../05-lampiran/glosarium.md#client-component) seperti drawer keranjang atau navigasi mobile yang dapat dibuka-tutup secara dinamis di browser. Hanya kunci-kunci yang benar-benar diperlukan komponen interaktif itulah yang boleh disaring lewat `pickClientMessages(fullMessages, ['nav.home', 'nav.cart'])` dan diteruskan sebagai props.

```typescript
// Ilustrasi alur pemisahan kamus (bukan file lab)
const fullMessages = getMessages(activeLocale);
// Hanya dua kunci yang diserialisasi ke payload RSC untuk Client Component
const clientMessages = pickClientMessages(fullMessages, ['nav.home', 'nav.cart']);
```

Ada detail keamanan JavaScript yang menarik bila Anda membandingkan `kode/src/lib/i18n.ts` dengan `solusi/latihan-2/src/client-messages.ts`. Di `kode/`, penyaringan memakai operator `key in messages`. Operator `in` menelusuri rantai prototipe objek (`Object.prototype`), sehingga bila suatu saat daftar `allowedKeys` berasal dari sumber dinamis dan memuat string seperti `'toString'` atau `'constructor'`, ekspresi `'toString' in messages` bernilai `true`. Sebaliknya, pada `solusi/latihan-2/src/client-messages.ts`, kita memakai `Object.hasOwn(fullMessages, key)` yang hanya memeriksa properti milik objek itu sendiri. Untuk kode produksi, selalu gunakan `Object.hasOwn` atau struktur `Map` untuk kamus terjemahan dinamis agar kebal terhadap kejutan prototype lookup.

Ketika aplikasi berkembang menjadi puluhan fitur, Anda juga dapat memecah kamus per namespace (`common.json`, `catalog.json`, `checkout.json`, `editorial.json`) lalu memuatnya menggunakan dynamic `import()` berbasis `locale` di dalam modul berpenanda `server-only`. Dengan begitu, bahkan memori server pun tetap hemat dan TypeScript dapat memastikan tidak ada satu pun file `'use client'` yang secara tidak sengaja mengimpor modul kamus server.

### Format Indonesia (Rupiah, angka, dan konvensi ICU/CLDR)

Di NusaMarket (`BR-02` capstone), **seluruh nilai uang disimpan dan dihitung sebagai integer Rupiah** (misalnya `85000`, `125000`), tidak pernah sebagai float desimal. Angka integer ini menghilangkan galat presisi floating-point seperti `0.1 + 0.2 === 0.30000000000000004` saat menjumlahkan keranjang, ongkos kirim, dan diskon voucher. Format tampilan visual baru dilakukan di batas presentasi menggunakan `Intl.NumberFormat`:

```typescript
// Perbandingan keluaran format Rupiah di locale id-ID vs en-ID
const idFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});
const enIdFormatter = new Intl.NumberFormat('en-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});
// id-ID  -> "Rp\u00a0125.000" (pemisah ribuan titik, simbol Rp)
// en-ID  -> "IDR\u00a0125,000" (pemisah ribuan koma, kode ISO IDR)
```

Ada tiga nuansa halus pada `Intl.NumberFormat` yang sering luput saat menulis test maupun styling UI:

1. **Karakter non-breaking space (`\u00A0`):** Mayoritas runtime ICU menyisipkan `\u00A0` (bukan spasi biasa `\u0020`) di antara simbol `Rp` dan digit pertama agar label harga tidak pernah terpotong menjadi dua baris (`Rp` di ujung baris atas, `125.000` di baris bawah). Karena alasan inilah assertion `expect(formatIdr(125000, 'id')).toBe('Rp 125.000')` sering gagal padahal secara visual terlihat identik. Gunakan pemeriksaan seperti `toContain('125.000')` atau normalisasi `/\s+/g` saat membandingkan string penuh dalam unit test.
2. **Pemilihan tag BCP 47 `'id-ID'` vs `'en-ID'`:** Di `kode/src/lib/i18n.ts`, ketika pengguna berada di halaman `/en`, `formatIdr(amount, 'en')` memilih `'en-ID'` sehingga menampilkan kode internasional `IDR` dengan pemisah ribuan koma yang akrab bagi pembaca berbahasa Inggris, tetapi tetap menandai mata uang Indonesia secara akurat. Pastikan konsistensi UX ini disepakati bersama tim produk: beberapa marketplace memilih tetap memakai `'Rp 125.000'` di semua bahasa, sementara platform dengan pembeli lintas negara memilih `'IDR 125,000'` di versi Inggris agar jelas berbeda dari mata uang lokal lain.
3. **Instansiasi formatter berulang:** Membuat objek `new Intl.NumberFormat(...)` atau `new Intl.DateTimeFormat(...)` pada setiap baris dalam daftar 100 kartu produk cukup mahal karena engine harus meresolusi data locale ICU setiap kali konstruktor dipanggil. Pada modul produksi berperforma tinggi, lakukan memoize instance formatter berdasarkan kunci `${locale}:${currency}` atau `${zone}` di level modul agar satu instance dipakai ulang untuk ribuan item.

### Multi-timezone WIB/WITA/WIT tanpa Hydration mismatch

Indonesia memiliki tiga zona waktu resmi tanpa Daylight Saving Time (DST):

| Label | Zona IANA | Offset UTC | Contoh wilayah layanan NusaMarket |
|---|---|---|---|
| `WIB` | `Asia/Jakarta` | `UTC+07:00` | Jakarta, Bandung, Semarang, Surabaya, Medan |
| `WITA` | `Asia/Makassar` | `UTC+08:00` | Denpasar, Makassar, Balikpapan, Banjarmasin |
| `WIT` | `Asia/Jayapura` | `UTC+09:00` | Ambon, Ternate, Jayapura, Sorong |

Aturan emas sistem terdistribusi berlaku mutlak: **seluruh timestamp di database, API, dan payload JSON selalu disimpan dan dikirim dalam format UTC ISO-8601** (contoh: `2026-08-17T03:00:00.000Z`). Konversi ke zona waktu lokal hanya terjadi di batas tampilan UI menggunakan nama zona **IANA**, bukan offset angka mentah. Mengapa IANA lebih aman? Karena kode IANA seperti `Asia/Jakarta` dan `Asia/Makassar` tercatat resmi dalam database tzdata dan didukung penuh oleh `Intl.DateTimeFormat` di Node.js maupun seluruh browser modern, sehingga aman bila suatu wilayah di masa depan mengubah kebijakan zona waktunya.

```mermaid
flowchart TB
    UTC["Timestamp Database / API: 2026-08-17T03:00:00.000Z"]
    UTC --> WIB["Intl timeZone: Asia/Jakarta -> 17/08/2026, 10.00 WIB"]
    UTC --> WITA["Intl timeZone: Asia/Makassar -> 17/08/2026, 11.00 WITA"]
    UTC --> WIT["Intl timeZone: Asia/Jayapura -> 17/08/2026, 12.00 WIT"]
```

Diagram tersebut memperlihatkan satu momen fisik yang sama persis (`03:00:00Z`) di-render menjadi tiga jam berbeda secara deterministik. Baik container server yang berjalan di `TZ=UTC`, laptop developer di Jakarta (`TZ=Asia/Jakarta`), maupun browser pembeli di Papua (`TZ=Asia/Jayapura`) akan menghasilkan string yang **identik bit demi bit** karena opsi `timeZone` dikunci secara eksplisit di dalam `Intl.DateTimeFormat`. Tidak ada lagi tebak-tebakan zona sistem operasi, dan React tidak pernah melempar error [Hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).

Satu jebakan halus di JavaScript `Intl.DateTimeFormat` yang wajib Anda waspadai adalah perilaku `hour12: false` pada jam tengah malam (`00:00`). Di beberapa versi Chromium dan Node.js ICU, `hour12: false` dapat memformat pukul `00:15` sebagai `24.15` alih-alih `00.15` karena mengikuti siklus `h24` (`1`–`24`), bukan `h23` (`0`–`23`). Pada kode produksi di luar ruang lingkup lab minimal ini, tambahkan `hourCycle: 'h23'` untuk menjamin tengah malam selalu tampil sebagai `00.00` secara konsisten di semua browser.

Bagaimana jika di fitur checkout atau profil pengguna Anda benar-benar ingin menampilkan jam mengikuti **zona waktu perangkat pengunjung** (bukan zona gudang kurir seperti WITA)? Ada dua pola aman:

- **Pola 1 (rekomendasi untuk e-commerce):** Tampilkan waktu dalam zona bisnis eksplisit (`WIB` atau zona alamat pengiriman yang sudah tersimpan di profil server), lalu biarkan pengguna mengubah preferensi zona lewat cookie/akun sehingga server dan client sepakat sejak HTML pertama.
- **Pola 2 (khusus timestamp relatif atau lokal browser):** Render waktu netral di server (misalnya UTC atau zona default `WIB`) pada HTML awal, lalu setelah hidrasi (`useEffect` atau `useSyncExternalStore` dengan server snapshot stabil) perbarui ke `Intl.DateTimeFormat().resolvedOptions().timeZone`. Hindari `suppressHydrationWarning` sebagai tambalan malas kecuali untuk satu node teks kecil yang tidak kritis bagi akurasi transaksi.

### SEO multilingual: canonical, `hreflang`, dan `x-default`

Saat NusaMarket menerbitkan katalog dalam dua bahasa (`/id/products` dan `/en/products`), mesin pencari memerlukan sinyal deklaratif agar memahami bahwa kedua URL tersebut bukan halaman duplikat, melainkan versi bahasa alternatif dari entitas produk yang sama. Next.js menyediakan properti `alternates` pada objek `Metadata` yang dihasilkan oleh `generateMetadata`, yang secara otomatis me-render tag `<link rel="canonical">` dan `<link rel="alternate" hreflang="...">` di dalam `<head>`.

Tiga aturan wajib dalam membangun klaster `hreflang`:

1. **Canonical merujuk ke diri sendiri (self-referencing):** Halaman `/id/products` harus memiliki `canonical: 'https://nusamarket.test/id/products'`, sedangkan halaman `/en/products` harus memiliki `canonical: 'https://nusamarket.test/en/products'`. Mengarahkan canonical halaman Inggris ke halaman Indonesia adalah kesalahan fatal karena akan memberi tahu mesin pencari agar tidak mengindeks versi Inggris.
2. **Daftar `hreflang` wajib timbal balik (reciprocal):** Jika versi `id-ID` mencantumkan `en-US`, maka versi `en-US` juga harus mencantumkan `id-ID` dan dirinya sendiri. Ketidaksimetrisan menyebabkan Google mengabaikan seluruh petunjuk `hreflang` pada halaman tersebut.
3. **Sertakan `x-default`:** Nilai `x-default` menunjuk ke URL fallback (`https://nusamarket.test/id/products` untuk NusaMarket) ketika wilayah atau bahasa pencari tidak cocok dengan kode mana pun di dalam peta `languages`.

### Legacy Bridge Note

Jika Anda bergabung dengan tim enterprise yang masih mengelola codebase Next.js lama berbasis **Pages Router**, ada empat perbedaan arsitektur utama yang akan sering Anda temui dibanding pola App Router di modul ini:

1. **Konfigurasi `i18n` di `next.config.js`:** Pages Router mendukung objek `i18n: { locales: ['id', 'en'], defaultLocale: 'id', localeDetection: true }` yang secara otomatis menangani sub-path routing dan pengalihan locale di level server Next.js. Di App Router, opsi ini **tidak didukung dan akan ditolak**; tanggung jawabnya dipindahkan sepenuhnya ke folder `src/app/[locale]/` dan `src/proxy.ts`.
2. **`middleware.ts` menjadi `proxy.ts`:** Pada Next.js 13–15, pencegatan request dan negosiasi header locale ditulis di `src/middleware.ts` dengan fungsi ekspor `middleware()`. Mulai Next.js 16, konvensi resminya beralih ke `src/proxy.ts` dengan fungsi ekspor `proxy()`. Saat memigrasi repo lama, jangan hanya mengganti nama file—tinjau ulang juga apakah header `x-nusamarket-locale` yang diteruskan masih memicu dynamic rendering yang tidak diinginkan pada halaman statis.
3. **`next-seo` / `next/head` manual:** Aplikasi Pages Router menyuntikkan `<link rel="canonical">` dan `<link rel="alternate" hrefLang="...">` secara manual di dalam `<Head>` atau lewat komponen `next-seo` di setiap halaman. Di App Router, seluruh konfigurasi tersebut dipusatkan pada `generateMetadata` bertipe `Metadata` dengan bidang `alternates.canonical` dan `alternates.languages` yang divalidasi langsung oleh TypeScript.
4. **Pengambilan terjemahan di `getServerSideProps` / `getStaticProps`:** Di Pages Router (bersama `next-i18next` lama), fungsi data-fetching mengembalikan seluruh prop kamus `...await serverSideTranslations(locale, ['common'])` yang kemudian diserialisasi penuh ke dalam tag `<script id="__NEXT_DATA__">` di browser. Pola ini membengkakkan HTML sekaligus payload hidrasi. Migrasi ke App Router memberi kesempatan besar untuk memangkas payload tersebut secara drastis karena [Server Component](../../../05-lampiran/glosarium.md#server-component) hanya perlu meneruskan subset kunci via `pickClientMessages`.

## Praktik

Pada bagian praktik ini kita menelusuri implementasi nyata di folder [`kode/`](kode/README.md) dari konfigurasi dasar hingga pengujian otomatis. Setiap berkas TypeScript dan TSX di dalam `kode/` memakai header `// File: ...` di baris pertama yang juga diverifikasi secara otomatis oleh `uji.ps1`.

### Langkah 1 · Konfigurasi project dan toolchain

Pastikan dependensi ter-pin sesuai baseline track di `kode/package.json` (`next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, `vitest@5.1.2`). File `next.config.ts` di App Router tetap bersih tanpa blok `i18n` warisan Pages Router karena routing bahasa sepenuhnya ditangani segmen `[locale]` dan `proxy.ts`.

```typescript
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

Untuk pengujian unit cepat dengan environment `jsdom` dan resolusi alias `@/` ke `src/`, konfigurasi Vitest disiapkan di `vitest.config.ts`:

```typescript
// File: vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
```

### Langkah 2 · Utilitas inti i18n, Rupiah, multi-timezone, dan `hreflang`

Seluruh logika domain internasionalisasi dipusatkan pada modul murni `src/lib/i18n.ts` sehingga dapat dipakai di Server Component, `proxy.ts`, `generateMetadata`, maupun diuji secara terisolasi tanpa menyalakan server Next.js.

Perhatikan pemetaan eksplisit `ZONE_MAP` (`WIB` → `Asia/Jakarta`, `WITA` → `Asia/Makassar`, `WIT` → `Asia/Jayapura`), pemisahan kunci `server.legalNote` dari kunci navigasi `nav.home`/`nav.cart`, serta parameter `activeLocale` pada `buildHreflangAlternates` yang memastikan setiap halaman bahasa mendapatkan canonical mengarah ke dirinya sendiri.

```typescript
// File: src/lib/i18n.ts

export const SUPPORTED_LOCALES = ['id', 'en'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];
export type IndonesiaZone = 'WIB' | 'WITA' | 'WIT';

const ZONE_MAP: Record<IndonesiaZone, string> = {
  WIB: 'Asia/Jakarta',
  WITA: 'Asia/Makassar',
  WIT: 'Asia/Jayapura',
};

const DICTIONARIES: Record<AppLocale, Record<string, string>> = {
  id: {
    'nav.home': 'Beranda',
    'nav.cart': 'Keranjang',
    'hero.title': 'Katalog Kurasi NusaMarket',
    'hero.subtitle': 'Produk UMKM Nusantara dengan pengiriman lintas zona waktu.',
    'server.legalNote': 'Dikelola oleh PT Nusa Niaga Digital di nusamarket.test.',
  },
  en: {
    'nav.home': 'Home',
    'nav.cart': 'Cart',
    'hero.title': 'NusaMarket Curated Catalog',
    'hero.subtitle': 'Indonesian artisan goods shipped across all timezones.',
    'server.legalNote': 'Operated by PT Nusa Niaga Digital at nusamarket.test.',
  },
};

export function isSupportedLocale(value: string | undefined): value is AppLocale {
  return value === 'id' || value === 'en';
}

export function detectPreferredLocale(
  cookieLocale?: string,
  acceptLanguage?: string
): AppLocale {
  if (isSupportedLocale(cookieLocale)) return cookieLocale;
  if (acceptLanguage?.toLowerCase().startsWith('en')) return 'en';
  return 'id';
}

export function getMessages(locale: AppLocale): Record<string, string> {
  return DICTIONARIES[locale];
}

export function pickClientMessages(
  messages: Record<string, string>,
  allowedKeys: string[]
): Record<string, string> {
  const subset: Record<string, string> = {};
  for (const key of allowedKeys) {
    if (key in messages) {
      subset[key] = messages[key]!;
    }
  }
  return subset;
}

export function formatIdr(amount: number, locale: AppLocale = 'id'): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-ID' : 'id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatZonedDateTime(
  isoString: string,
  zone: IndonesiaZone
): string {
  const date = new Date(isoString);
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONE_MAP[zone],
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${formatted} ${zone}`;
}

export function buildHreflangAlternates(
  baseUrl: string,
  pathname = '',
  activeLocale: AppLocale = 'id'
) {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const suffix = cleanPath === '/' ? '' : cleanPath;
  return {
    canonical: `${baseUrl}/${activeLocale}${suffix}`,
    languages: {
      'id-ID': `${baseUrl}/id${suffix}`,
      'en-US': `${baseUrl}/en${suffix}`,
      'x-default': `${baseUrl}/id${suffix}`,
    },
  };
}
```

### Langkah 3 · Deteksi locale dan header request di `proxy.ts`

File `src/proxy.ts` mencegat setiap request rute aplikasi (kecuali aset internal `_next/static`, `_next/image`, dan `favicon.ico`). Saat request masuk ke akar `/`, `proxy` memeriksa cookie `nm_locale` lalu header `Accept-Language` dan melakukan redirect ke `/id` atau `/en`. Untuk request selain akar, `proxy` memvalidasi segmen path pertama dan menyuntikkan header `x-nusamarket-locale` agar layanan server hilir dapat membaca bahasa aktif secara konsisten.

```typescript
// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';
import { detectPreferredLocale, isSupportedLocale } from '@/lib/i18n';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const firstSegment = pathname.split('/')[1];

  if (pathname === '/') {
    const locale = detectPreferredLocale(
      request.cookies.get('nm_locale')?.value,
      request.headers.get('accept-language') ?? undefined
    );
    return NextResponse.redirect(new URL(`/${locale}`, request.url));
  }

  const locale = isSupportedLocale(firstSegment) ? firstSegment : 'id';
  const reqHeaders = new Headers(request.headers);
  reqHeaders.set('x-nusamarket-locale', locale);

  return NextResponse.next({
    request: { headers: reqHeaders },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

### Langkah 4 · Layout root, halaman akar, dan rute dinamis `[locale]`

Pada lab minimal ini, `src/app/layout.tsx` dan `src/app/page.tsx` menyediakan kerangka HTML dan tautan fallback manual jika seseorang membuka akar tanpa mengikuti redirect proxy (misalnya saat pengujian atau crawler khusus):

```tsx
// File: src/app/layout.tsx
import type { ReactNode } from 'react';

export const metadata = {
  title: 'NusaMarket · Modul 25 i18n & Multi-Timezone',
  description: 'Routing [locale] App Router dan format WIB/WITA/WIT deterministik',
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

export default function RootPage() {
  return (
    <main>
      <h1>NusaMarket Multilingual</h1>
      <p>
        Pilih bahasa: <Link href="/id">Bahasa Indonesia</Link> |{' '}
        <Link href="/en">English</Link>
      </p>
    </main>
  );
}
```

Catatan penting untuk aplikasi produksi: karena `RootLayout` berada di atas segmen `[locale]`, atribut `<html lang="id">` pada contoh ringkas di atas bersifat statis. Di proyek produksi NusaMarket, pindahkan elemen `<html>` dan `<body>` ke `src/app/[locale]/layout.tsx` agar `<html lang={activeLocale}>` berubah dinamis mengikuti halaman `/id` maupun `/en`, sehingga pembaca layar (screen reader) melafalkan teks dengan intonasi bahasa yang tepat.

Selanjutnya, `src/app/[locale]/page.tsx` menyatukan semua potongan arsitektur: `generateStaticParams` untuk pra-render statis kedua locale, `generateMetadata` untuk canonical dan `hreflang`, pemisahan kamus `pickClientMessages`, serta pemformatan harga integer Rupiah dan jadwal pengiriman WITA dari timestamp UTC.

```tsx
// File: src/app/[locale]/page.tsx
import type { Metadata } from 'next';
import {
  SUPPORTED_LOCALES,
  buildHreflangAlternates,
  formatIdr,
  formatZonedDateTime,
  getMessages,
  isSupportedLocale,
  pickClientMessages,
} from '@/lib/i18n';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : 'id';
  const dict = getMessages(activeLocale);
  return {
    title: dict['hero.title'],
    alternates: buildHreflangAlternates('https://nusamarket.test', '', activeLocale),
  };
}

export default async function LocalizedHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : 'id';
  const fullMessages = getMessages(activeLocale);
  const clientMessages = pickClientMessages(fullMessages, ['nav.home', 'nav.cart']);

  return (
    <main data-locale={activeLocale} data-client-keys={Object.keys(clientMessages).join(',')}>
      <h1>{fullMessages['hero.title']}</h1>
      <p>{fullMessages['hero.subtitle']}</p>
      <p>Harga contoh: {formatIdr(85000, activeLocale)}</p>
      <p>Jadwal kirim: {formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WITA')}</p>
      <small>{fullMessages['server.legalNote']}</small>
    </main>
  );
}
```

### Langkah 5 · Pengujian unit dengan Vitest

Berkas `test/i18n-timezone.test.ts` mengunci empat kontrak kritis modul ini: prioritas deteksi cookie sebelum `Accept-Language`, pencegahan kebocoran kunci server ke subset client, ketepatan konversi satu timestamp UTC ke `WIB`, `WITA`, dan `WIT` beserta format Rupiah, serta kelengkapan peta `hreflang`.

```typescript
// File: test/i18n-timezone.test.ts
import { describe, expect, it } from 'vitest';
import {
  buildHreflangAlternates,
  detectPreferredLocale,
  formatIdr,
  formatZonedDateTime,
  getMessages,
  pickClientMessages,
} from '../src/lib/i18n';

describe('Modul 25 — i18n, Format Indonesia & Multi-Timezone', () => {
  it('mendeteksi locale dari cookie sebelum Accept-Language dan fallback ke id', () => {
    expect(detectPreferredLocale('en', 'id-ID')).toBe('en');
    expect(detectPreferredLocale(undefined, 'en-US,en;q=0.9')).toBe('en');
    expect(detectPreferredLocale(undefined, 'id-ID')).toBe('id');
  });

  it('memisahkan kamus client minimal dari kamus penuh server', () => {
    const full = getMessages('id');
    const subset = pickClientMessages(full, ['nav.home', 'nav.cart']);
    expect(Object.keys(subset)).toEqual(['nav.home', 'nav.cart']);
    expect(subset['server.legalNote']).toBeUndefined();
  });

  it('memformat Rupiah dan waktu WIB/WITA/WIT secara deterministik dari UTC', () => {
    expect(formatIdr(125000, 'id')).toContain('125.000');
    const wib = formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WIB');
    const wita = formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WITA');
    const wit = formatZonedDateTime('2026-08-17T03:00:00.000Z', 'WIT');
    expect(wib).toContain('10.00 WIB');
    expect(wita).toContain('11.00 WITA');
    expect(wit).toContain('12.00 WIT');
  });

  it('menghasilkan alternates hreflang untuk id-ID, en-US, dan x-default', () => {
    const alt = buildHreflangAlternates('https://nusamarket.test', '/products');
    expect(alt.languages['id-ID']).toBe('https://nusamarket.test/id/products');
    expect(alt.languages['en-US']).toBe('https://nusamarket.test/en/products');
    expect(alt.languages['x-default']).toBe('https://nusamarket.test/id/products');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut dari direktori `kode/` di PowerShell untuk memasang dependensi, menjalankan pengujian unit Vitest, dan memvalidasi seluruh 7 gerbang pemeriksaan (`next build`, `tsc --noEmit`, `vitest run` di `kode/` serta `solusi/latihan-1..4`, header `File:`, bebas BOM/NUL, keberadaan `pnpm-lock.yaml`, dan kontrak implementasi i18n/zona waktu):

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
=== Menguji Modul 25 Next.js · i18n, Format Indonesia & Multi-Timezone ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Segment [locale], proxy.ts & zona waktu WIB/WITA/WIT terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 25 Next.js).
```

Anda juga dapat menguji lintas zona waktu secara ekstrem dengan menjalankan Vitest pada `TZ=UTC` lalu `TZ=Asia/Jayapura` untuk membuktikan bahwa keempat test tetap hijau tanpa satu pun perbedaan output tanggal atau jam.

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu sertakan `alternates.canonical` yang merujuk ke locale halaman itu sendiri dan `alternates.languages` (`id-ID`, `en-US`, `x-default`) secara timbal balik di `generateMetadata` untuk setiap halaman `[locale]`, serta kunci `timeZone` (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) secara eksplisit pada setiap pemformat tanggal sebelum HTML di-hydrate.

Selain aturan inti tersebut, tim frontend profesional menerapkan standar berikut saat membawa fitur multilingual ke skala jutaan kunjungan per bulan:

- **Simpan dan pertukarkan waktu murni dalam UTC ISO-8601:** Kontrak API, kolom database (`TIMESTAMPTZ` di PostgreSQL), log observabilitas, dan payload cache tidak pernah menyimpan string lokal seperti `"17/08/2026 11.00 WITA"`. Konversi menjadi string zona waktu Indonesia hanya dilakukan tepat saat me-render antarmuka atau saat menyusun email/PDF invoice bagi pembeli.
- **Perbarui `<html lang={activeLocale}>` dan gunakan `notFound()` untuk locale liar:** Pada produksi, letakkan root shell `<html>` di `src/app/[locale]/layout.tsx` dan tambahkan validasi `if (!isSupportedLocale(locale)) notFound();` disertai `dynamicParams = false` bila daftar bahasa statis. Langkah ini mencegah bot merayapi URL sampah seperti `/xx/products` atau `/wp-admin/products` yang diam-diam di-render dengan fallback `'id'` sehingga memicu duplikasi indeks.
- **Tambahkan `hourCycle: 'h23'` bersama `hour12: false`:** Untuk jam batas pembayaran QRIS dan jadwal flash sale tengah malam, `hourCycle: 'h23'` menghilangkan anomali `24.00` yang kadang muncul pada implementasi `hour12: false` lintas browser.
- **Memoize instance `Intl.NumberFormat` dan `Intl.DateTimeFormat`:** Buat cache objek formatter di level modul agar halaman katalog berisi puluhan atau ratusan SKU tidak menginstansiasi objek ICU berulang kali selama SSR.
- **Gunakan `Object.hasOwn` saat menyaring kamus dinamis:** Ketika menyalin kunci dari kamus penuh menuju props Client Component (sebagaimana diterapkan di `solusi/latihan-2/src/client-messages.ts`), selalu periksa kepemilikan kunci sendiri agar nama properti prototipe seperti `constructor` atau `toString` tidak pernah bocor ke payload UI.
- **Jaga paritas kunci terjemahan di CI:** Jalankan skrip verifikasi otomatis di pull request yang membandingkan seluruh kunci antara `id` dan `en`, serta memastikan placeholder interpolasi (misalnya `{count}` atau `{deadline}`) hadir identik di kedua bahasa. Mengirim kunci hilang ke produksi lebih merusak kepercayaan pengguna daripada sedikit keterlambatan merge.
- **Selaraskan `sitemap.ts` dengan `hreflang`:** Pada milestone SEO penuh, pastikan setiap entri URL di `sitemap.ts` mencantumkan blok `alternates.languages` yang sama persis dengan output `buildHreflangAlternates` sehingga crawler menemukan pasangan bahasa sejak pembacaan sitemap pertama.
- **Pahami batas cache CDN pada redirect akar `/`:** Jika rute `/` mengarahkan pengunjung berdasarkan cookie `nm_locale` dan header `Accept-Language`, pastikan respons redirect tersebut berstatus `307` dan tidak di-cache lintas pengguna oleh CDN agar header `Accept-Language` selalu dihormati.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengimpor seluruh file JSON kamus terjemahan (`messages/id.json` dan `messages/en.json`) langsung di dalam komponen `'use client'` atau Context global akan menggandakan ukuran bundle klien seiring bertambahnya bahasa dan mengekspos catatan internal server ke browser.

### 1. Mengimpor seluruh kamus di dalam Client Component

```tsx
// File: src/components/CartDrawer.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
'use client';
import idMessages from '@/messages/id.json';
import enMessages from '@/messages/en.json';

export function CartDrawer({ locale }: { locale: 'id' | 'en' }) {
  const dict = locale === 'en' ? enMessages : idMessages;
  return <button>{dict['nav.cart']}</button>;
}
```

Akibatnya: bundler tetap memasukkan **kedua** file JSON lengkap (termasuk teks artikel panjang, kebijakan legal, dan bahasa lain yang tidak sedang dibuka pengguna) ke dalam bundle JavaScript browser. Waktu parse JavaScript dan skor INP/LCP memburuk setiap kali tim editorial menambah terjemahan.

```tsx
// File: src/app/[locale]/page.tsx (benar)
import { getMessages, pickClientMessages } from '@/lib/i18n';
import { CartDrawer } from '@/components/CartDrawer';

const fullMessages = getMessages(activeLocale);
const clientMessages = pickClientMessages(fullMessages, ['nav.home', 'nav.cart']);
// Teruskan hanya object clientMessages kecil sebagai prop ke <CartDrawer />
```

### 2. Memanggil `toLocaleString()` tanpa parameter `timeZone` eksplisit

```tsx
// File: src/components/ShippingCutoff.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export function ShippingCutoff({ deadlineIso }: { deadlineIso: string }) {
  return <p>Batas kirim: {new Date(deadlineIso).toLocaleString('id-ID')}</p>;
}
```

Akibatnya: server produksi yang berjalan di zona `UTC` me-render `17/08/2026, 03.00`, sedangkan browser pengguna di Makassar me-render `17/08/2026, 11.00`. React 19 melaporkan error [Hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch) di konsol dan UI bisa menampilkan jam yang salah sesaat sebelum client mengambil alih.

```tsx
// File: src/components/ShippingCutoff.tsx (benar)
import { formatZonedDateTime, type IndonesiaZone } from '@/lib/i18n';

export function ShippingCutoff({
  deadlineIso,
  zone,
}: {
  deadlineIso: string;
  zone: IndonesiaZone;
}) {
  return <p>Batas kirim: {formatZonedDateTime(deadlineIso, zone)}</p>;
}
```

### 3. Mengarahkan `canonical` seluruh bahasa ke `/id`

```typescript
// File: src/app/[locale]/products/page.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export async function generateMetadata() {
  return {
    alternates: {
      canonical: 'https://nusamarket.test/id/products', // salah untuk /en/products!
      languages: {
        'id-ID': 'https://nusamarket.test/id/products',
        'en-US': 'https://nusamarket.test/en/products',
      },
    },
  };
}
```

Akibatnya: halaman `/en/products` secara eksplisit memberi tahu Google bahwa dirinya hanyalah salinan dari `/id/products`. Mesin pencari akan mendepak halaman bahasa Inggris dari indeks dan trafik organik pengguna internasional lenyap meskipun seluruh teks sudah diterjemahkan.

```typescript
// File: src/app/[locale]/products/page.tsx (benar)
import { buildHreflangAlternates, isSupportedLocale } from '@/lib/i18n';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : 'id';
  return {
    alternates: buildHreflangAlternates('https://nusamarket.test', '/products', activeLocale),
  };
}
```

### 4. Menyimpan atau membandingkan waktu memakai string lokal tanpa zona

```typescript
// File: src/lib/flash-sale.ts (salah)
// Pseudo-code, tidak untuk dijalankan
export function isFlashSaleActive(nowIso: string): boolean {
  const endLocalString = '2026-08-17 12:00:00'; // ambigu: WIB, WITA, atau UTC?
  return new Date(nowIso).getTime() <= new Date(endLocalString).getTime();
}
```

Akibatnya: `new Date('2026-08-17 12:00:00')` ditafsirkan mengikuti zona sistem operasi tempat kode berjalan. Promo flash sale berakhir pada pukul 12:00 UTC (19:00 WIB) di server, padahal tim kampanye menjadwalkannya berakhir pukul 12:00 WIB. Selalu cantumkan offset atau akhiran `Z` dalam format ISO-8601.

```typescript
// File: src/lib/flash-sale.ts (benar)
export function isFlashSaleActive(nowIso: string): boolean {
  const endUtcIso = '2026-08-17T05:00:00.000Z'; // setara 12:00 WIB / 13:00 WITA / 14:00 WIT
  return new Date(nowIso).getTime() <= new Date(endUtcIso).getTime();
}
```

## Di dunia nyata

Pada platform e-commerce dan editorial consumer berskala nasional seperti **NusaMarket** (`nusamarket.test`), persoalan i18n dan multi-timezone jauh melampaui sekadar menerjemahkan label tombol "Beli Sekarang". Ketika sebuah promo nasional bertajuk "Gratis Ongkir Pukul 12.00" diluncurkan untuk pembeli dari Banda Aceh hingga Merauke, tim operasional langsung dihadapkan pada pertanyaan produk yang konkret: jam 12.00 milik zona siapa? Tanpa konversi deterministik dari satu sumber kebenaran UTC ke label eksplisit `WIB`, `WITA`, dan `WIT`, keluhan pelanggan ke layanan dukungan melonjak tajam karena pembeli di Makassar merasa promo ditutup satu jam lebih awal dan pembeli di Jayapura tertinggal dua jam.

Demikian pula pada **SLA batas pengiriman (same-day / next-day cut-off)** dan **masa berlaku kode QRIS sandbox/production**. Jika gudang penjual berlokasi di Denpasar (`Asia/Makassar`), batas pemrosesan pesanan pukul `15:00 WITA` harus disimpan di database sebagai `07:00:00Z` pada hari tersebut, lalu ditampilkan kembali kepada pembeli sesuai zona eksplisit beserta label `WITA` atau dikonversi ke zona pilihan alamat tujuan agar tidak terjadi salah paham. Ketika tim finance melakukan rekonsiliasi transaksi harian, seluruh catatan waktu di database tetap bertumpu pada UTC sehingga laporan tutup buku tidak bergeser akibat perbedaan zona waktu server regional maupun laptop analis.

Dari sisi pertumbuhan organik (SEO), halaman katalog UMKM dan artikel ulasan editorial berbahasa Indonesia maupun Inggris menjadi tulang punggung akuisisi trafik gratis. Dengan menempatkan kamus penuh di Server Component dan membatasi payload browser hanya pada kunci navigasi dan keranjang, Core Web Vitals seperti LCP dan INP tetap kompetitif di perangkat kelas menengah berjaringan seluler tidak stabil. Sementara itu, kombinasi URL kanonis per locale (`/id/...` dan `/en/...`), tag `hreflang` timbal balik (`id-ID`, `en-US`, `x-default`), serta integrasi dengan `sitemap.ts` memungkinkan mesin pencari menyajikan versi halaman yang paling relevan kepada setiap segmen pembaca tanpa kanibalisasi peringkat kata kunci.

## Latihan

Seluruh latihan berpasangan langsung dengan folder [`kode/`](kode/README.md) dan kunci jawabannya tersedia lengkap dengan test Vitest mandiri di [`solusi/`](solusi/). Kerjakan secara berurutan, lalu verifikasi setiap solusi menggunakan `pnpm test` di subfolder terkait atau jalankan `pwsh -NoProfile -File .\uji.ps1` dari `kode/`.

1. **[Dasar] Latihan 1 — Detektor Locale dari Cookie & Header (`solusi/latihan-1/`):**
   Buat fungsi `detectPreferredLocale(cookieLocale, acceptLanguage)` di `src/locale-detector.ts` yang memprioritaskan cookie valid (`'id'` atau `'en'`) sebelum memeriksa header `Accept-Language`, dan mengembalikan `'id'` untuk nilai tidak didukung seperti `'fr'` atau `'ja-JP'`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1/` lulus untuk kasus cookie `'en'` mengalahkan `'id-ID'`, header `'en-GB,en;q=0.9'` tanpa cookie menghasilkan `'en'`, dan cookie `'fr'` bersama `'ja-JP'` fallback ke `'id'`.
2. **[Dasar] Latihan 2 — Pemilih Kamus Client Minimal (`solusi/latihan-2/`):**
   Implementasikan `pickClientMessages(fullMessages, allowedKeys)` di `src/client-messages.ts` menggunakan `Object.hasOwn(fullMessages, key)` agar hanya kunci UI interaktif yang diizinkan masuk ke bundle client dan properti prototipe objek tidak pernah lolos.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-2/` lulus dengan memastikan `'nav.home'` dipertahankan sementara kunci khusus server seperti `'server.policy'` tidak ada di objek keluaran.
3. **[Menengah] Latihan 3 — Pemformat Zona Waktu WIB/WITA/WIT (`solusi/latihan-3/`):**
   Tulis `formatZonedDateTime(iso, zone)` di `src/timezone-format.ts` yang memetakan `WIB`, `WITA`, dan `WIT` ke zona IANA `Asia/Jakarta`, `Asia/Makassar`, dan `Asia/Jayapura` menggunakan `Intl.DateTimeFormat('id-ID', { timeZone, ..., hour12: false })`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3/` lulus untuk input `'2026-08-17T03:00:00.000Z'` yang harus menghasilkan keluaran mengandung `'10.00 WIB'`, `'11.00 WITA'`, dan `'12.00 WIT'` tanpa bergantung pada `TZ` mesin.
4. **[Tantangan] Latihan 4 — Generator Metadata `hreflang` (`solusi/latihan-4/`):**
   Bangun `buildHreflangAlternates(baseUrl, pathname)` di `src/hreflang-builder.ts` yang menormalisasi awalan slash pada `pathname` serta mengembalikan `canonical` dan peta `languages` berisi `'id-ID'`, `'en-US'`, dan `'x-default'`. Sebagai pengayaan mandiri, bandingkan versi solusi dengan `buildHreflangAlternates` di `kode/src/lib/i18n.ts` yang menerima parameter ketiga `activeLocale` untuk self-referencing canonical.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4/` lulus dengan memeriksa `buildHreflangAlternates('https://nusamarket.test', '/articles')` menghasilkan URL `/id/articles`, `/en/articles`, dan `x-default` yang tepat; sebagai langkah verifikasi akhir, `pwsh -NoProfile -File .\uji.ps1` di `kode/` mencetak `SEMUA LULUS (7/7 pemeriksaan Modul 25 Next.js).`.

## Ringkasan

- Di Next.js 16 App Router, konfigurasi `i18n` di `next.config.ts` digantikan oleh segmen rute dinamis `[locale]` bersama deteksi preferensi bahasa di `src/proxy.ts` (`307` redirect di `/` dan header `x-nusamarket-locale`).
- Prioritas negosiasi locale harus deterministik: pilihan eksplisit pengguna (cookie `nm_locale`) selalu mengalahkan header `Accept-Language`, dengan fallback aman ke bahasa default (`'id'`).
- Manfaatkan arsitektur Server-First: muat seluruh kamus di Server Component dan kirim hanya subset kunci UI interaktif ke Client Component melalui `pickClientMessages` (gunakan `Object.hasOwn` untuk keamanan prototipe).
- Seluruh nominal uang diproses sebagai integer Rupiah dan baru di-format di batas presentasi dengan `Intl.NumberFormat` (`id-ID` atau `en-ID`), dengan kewaspadaan terhadap karakter non-breaking space `\u00A0`.
- Seluruh timestamp disimpan dan dipertukarkan dalam format UTC ISO-8601, lalu di-format menggunakan `Intl.DateTimeFormat` dengan `timeZone` IANA eksplisit (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) agar bebas dari Hydration mismatch.
- Gunakan `generateMetadata` untuk menerbitkan `alternates.canonical` yang merujuk ke locale aktif itu sendiri serta peta `alternates.languages` (`id-ID`, `en-US`, `x-default`) secara timbal balik.
- Validasi seluruh rangkaian build, typecheck, unit test, header `File:`, dan keempat solusi latihan secara rutin dengan `pwsh -NoProfile -File .\uji.ps1`.

## Referensi resmi

- [Next.js Docs: Internationalization (App Router)](https://nextjs.org/docs/app/guides/internationalization)
- [Next.js Docs: `proxy.ts` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [Next.js Docs: `generateMetadata` (`alternates`)](https://nextjs.org/docs/app/api-reference/functions/generate-metadata)
- [MDN: `Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)
- [MDN: `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [Google Search Central: Localized Versions (`hreflang`)](https://developers.google.com/search/docs/specialty/international/localized-versions)

## Checkpoint capstone

- [x] Routing multilingual `next-intl` (`[locale]` ID/EN) lengkap dengan JSON-LD Schema.org, `sitemap.ts`, `robots.ts`, dan `opengraph-image.tsx` diterapkan pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).
- [x] Harga integer Rupiah (`BR-02`) dan pemformatan jadwal zona waktu Indonesia WIB/WITA/WIT konsisten dari sumber data UTC server.
- [ ] Audit manual tambahan (opsional): uji rute `/id` dan `/en` menggunakan browser dengan header `Accept-Language` berbeda serta inspeksi tag `<link rel="canonical">` dan `<link rel="alternate" hreflang="...">` di DevTools pada build produksi lokal.

---

**Navigasi:** [← Modul 24: Hosting, CDN Caching & PWA Offline-First](../../bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/README.md) · [Modul 26: Integrasi AI/LLM di Frontend →](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Silabus](../../../SILABUS.md)
