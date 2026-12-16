# Modul 29 · Technical SEO, OpenGraph Dinamis, Sitemap & Proxy Lanjutan

**Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami Metadata API dasar dan `proxy.ts` pada Bagian I–III.

> **Ringkasan singkat:** Membangun Technical SEO lengkap di Next.js App Router: `generateMetadata` dinamis, JSON-LD Schema.org produk NusaMarket dengan sanitasi anti-[XSS](../../../05-lampiran/glosarium.md#xss), gambar OpenGraph dinamis (`opengraph-image.tsx`), `sitemap.ts`, `robots.ts`, dan pola lanjutan [Proxy](../../../05-lampiran/glosarium.md#proxy-nextjs) (`proxy.ts`) untuk canonical redirect serta A/B split header.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengimplementasikan `generateMetadata` dinamis dan menyisipkan JSON-LD Schema.org (`Product`) secara aman terhadap XSS (`</script>` di-escape ke `\u003c`).
2. Menghasilkan gambar pratinjau OpenGraph dinamis per produk melalui `opengraph-image.tsx` (`ImageResponse` dari `next/og`).
3. Membangun `sitemap.ts` dan `robots.ts` terketik rapi untuk mengarahkan crawler mesin pencari sambil mengecualikan `/checkout` dan `/account`.
4. Mengonfigurasi `proxy.ts` untuk canonical redirect SEO-safe (`308`), geo header, dan penetapan bucket A/B testing deterministik.

---

## Konsep

### 1. Metadata Dinamis, JSON-LD Aman & `opengraph-image.tsx`

Di App Router, seluruh konfigurasi SEO menempel langsung pada konvensi berkas rute:
- **`generateMetadata`:** Menghasilkan `<title>`, `description`, `openGraph`, dan `alternates.canonical` per slug produk.
- **JSON-LD Schema.org:** Disisipkan lewat `<script type="application/ld+json">`. Karena nilai berasal dari deskripsi produk di database, string JSON wajib di-escape (`replace(/</g, '\\u003c')`) agar karakter `</script>` tidak memutus tag HTML.
- **`opengraph-image.tsx`:** Me-render gambar PNG `1200x630` di server memakai `ImageResponse` dari `next/og` untuk setiap slug produk.

```mermaid
flowchart LR
    A["Crawler / Bot Social Media"] -->|"GET /products/kopi-gayo"| B["proxy.ts: Canonical & AB Header"]
    B --> C["generateMetadata + JSON-LD Safe"]
    B --> D["opengraph-image.tsx -> PNG 1200x630"]
    A -->|"GET /sitemap.xml"| E["sitemap.ts"]
```

### 2. `sitemap.ts`, `robots.ts` & Pola Lanjutan `proxy.ts`

- **`robots.ts`:** Mengizinkan indeks katalog publik (`/`, `/products`) dan memblokir rute privat (`/checkout`, `/account`, `/api/`).
- **`sitemap.ts`:** Menghasilkan daftar URL kanonis lengkap dengan `lastModified`, `changeFrequency`, dan `priority`.
- **`proxy.ts`:** Menjalankan canonical host/trailing-slash redirect (`308 Permanent Redirect`) sebelum rendering halaman agar tidak terjadi duplikasi indeks SEO.

### Legacy Bridge Note

Pada Pages Router lama, tim biasa mengandalkan `next/head` manual atau `react-helmet` di komponen halaman dan menulis skrip terpisah untuk membuat `public/sitemap.xml`. App Router menggantikan seluruhnya dengan API deklaratif `Metadata`, `sitemap.ts`, `robots.ts`, dan `opengraph-image.tsx` yang terintegrasi penuh dengan TypeScript.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/lib/seo-schema.ts`](kode/src/lib/seo-schema.ts) — `buildProductJsonLd`, `serializeSafeJsonLd`, dan `resolveCanonicalRedirect`.
- [`kode/src/app/sitemap.ts`](kode/src/app/sitemap.ts) & [`kode/src/app/robots.ts`](kode/src/app/robots.ts).
- [`kode/src/app/products/[slug]/page.tsx`](kode/src/app/products/%5Bslug%5D/page.tsx) & [`kode/src/app/products/[slug]/opengraph-image.tsx`](kode/src/app/products/%5Bslug%5D/opengraph-image.tsx).
- [`kode/src/proxy.ts`](kode/src/proxy.ts) — canonical redirect & A/B bucket header.

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/29-technical-seo-opengraph-dinamis-sitemap-dan-proxy-lanjutan/kode
.\uji.ps1
```

Hasil yang diharapkan: `next build`, `tsc --noEmit`, `vitest run` (3/3 test), dan `solusi/latihan-1..4` seluruhnya lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Gunakan status HTTP `308` (atau `301`) untuk canonical redirect SEO di `proxy.ts`, dan selalu blokir `/checkout`, `/account`, serta `/api/` di `robots.ts`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menyisipkan `JSON.stringify(product)` mentah ke `dangerouslySetInnerHTML` di `<script type="application/ld+json">` tanpa meng-escape `<` menjadi `\u003c` membuka celah XSS jika nama atau deskripsi produk mengandung `</script><script>...`.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Serialisasi JSON-LD Anti-XSS (`solusi/latihan-1/`):**
   Implementasikan `serializeSafeJsonLd(data)` yang meng-escape karakter `<` dan `>` ke Unicode escape (`\u003c`, `\u003e`).
2. **Latihan 2 — Pembangun Entri `sitemap.ts` (`solusi/latihan-2/`):**
   Buat `buildSitemapEntries(baseUrl, slugs)` yang menghasilkan URL absolut dengan `lastModified` dan `priority`.
3. **Latihan 3 — Canonical Redirect SEO-Safe (`solusi/latihan-3/`):**
   Tulis `resolveCanonicalRedirect(pathname)` yang menghapus trailing slash berlebih (`/products/` -> `/products`).
4. **Latihan 4 — Penentu A/B Bucket Header di `proxy.ts` (`solusi/latihan-4/`):**
   Implementasikan `assignAbBucketHeader(visitorId)` yang memetakan pengunjung ke varian `'A'` atau `'B'` secara deterministik.

---

## Di dunia nyata

Katalog produk dengan ribuan SKU mengandalkan JSON-LD `Product` dan gambar OpenGraph dinamis agar tautan yang dibagikan di media sosial serta hasil pencarian Google Rich Snippets menampilkan harga dan ketersediaan terkini.

---

## Ringkasan

- Metadata API, `sitemap.ts`, `robots.ts`, dan `opengraph-image.tsx` menyatukan kebutuhan Technical SEO secara native di App Router.
- JSON-LD wajib diserialisasi dengan escape karakter `<` agar kebal injeksi skrip.

---

## Referensi resmi

- [Next.js Docs: Metadata & OG Image](https://nextjs.org/docs/app/getting-started/metadata-and-og-images)
- [Next.js Docs: `sitemap.xml` & `robots.txt`](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap)

---

## Checkpoint capstone

- [x] Metadata multilingual, JSON-LD Schema.org aman XSS, `sitemap.ts`, `robots.ts`, dan `opengraph-image.tsx` diterapkan pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Modul 28: Next.js sebagai BFF Penuh dengan PostgreSQL & ORM](../28-nextjs-sebagai-bff-penuh-postgresql-dan-orm/README.md) · [Modul 30: Migrasi Pages Router → App Router & Multi-Zone Scaling →](../30-migrasi-pages-router-ke-app-router-dan-multi-zone-scaling/README.md) · [Silabus](../../../SILABUS.md)
