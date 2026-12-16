# Modul 25 · Internationalization (i18n), Format Indonesia & Multi-Timezone

**Track:** Next.js (TypeScript 7 · App Router) · **Bagian VI:** Integrasi & Topik Khusus  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami routing dinamis App Router, `proxy.ts`, dan pemisahan Server/Client Component.

> **Ringkasan singkat:** Menerapkan [i18n](../../../05-lampiran/glosarium.md#i18n) di Next.js App Router dengan pola `next-intl` (segment `[locale]` `id`/`en`, deteksi locale di `proxy.ts`, dan metadata `hreflang`), memisahkan kamus terjemahan Server Component dari bundle Client, serta rendering zona waktu WIB/WITA/WIT deterministik tanpa [Hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengatur segment `[locale]` (`id` dan `en`) di App Router beserta `generateStaticParams` dan `alternates.languages` (`hreflang`) untuk SEO multilingual.
2. Mendeteksi preferensi bahasa pengguna di `proxy.ts` secara deterministik dan meneruskannya ke Server Component.
3. Memisahkan kamus terjemahan Server Component dari bundle JavaScript Client (`pickClientMessages`) agar payload browser tetap ramping.
4. Memformat mata uang Rupiah (`Intl.NumberFormat('id-ID')`) dan waktu lintas zona WIB/WITA/WIT (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) secara deterministik antara server UTC dan browser pengguna.

---

## Konsep

### 1. Routing `[locale]` & Pemisahan Kamus Server vs Client

Di App Router, i18n tidak lagi bergantung pada konfigurasi `i18n` bawaan `next.config.js` seperti pada era Pages Router. Sebagai gantinya, kita memakai segment dinamis `[locale]` (umumnya diintegrasikan bersama library seperti `next-intl`; pada lab ini diimplementasikan dengan utilitas zero-dependency berpola `next-intl` di `src/lib/i18n.ts` agar mudah diaudit).

```mermaid
flowchart LR
    A["Request /"] --> B["proxy.ts: Cek Cookie atau Accept-Language"]
    B --> C["Redirect atau Rewrite ke /id atau /en"]
    C --> D["Server Component: Muat Kamus Penuh"]
    D --> E["pickClientMessages -> Props Client Island"]
```

Agar ukuran bundel JavaScript browser tidak membengkak oleh ribuan kunci terjemahan artikel atau email transaksional, **Server Component** memuat seluruh kamus dan hanya mengirimkan subset kunci interaktif (`pickClientMessages`) ke Client Component.

### 2. Format Indonesia & Multi-Timezone Deterministik

Server produksi umumnya berjalan pada zona waktu `UTC`, sedangkan pengguna di Indonesia tersebar di **WIB** (`Asia/Jakarta`), **WITA** (`Asia/Makassar`), dan **WIT** (`Asia/Jayapura`). Memanggil `new Date().toLocaleString()` tanpa parameter `timeZone` eksplisit akan menghasilkan string berbeda antara server UTC dan browser WIB, memicu [Hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).

Solusinya: selalu tentukan `timeZone` secara eksplisit di `Intl.DateTimeFormat` (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) baik saat me-render di server maupun di klien.

### Legacy Bridge Note

Pada Pages Router lama, Next.js menyediakan properti `i18n: { locales: ['id', 'en'], defaultLocale: 'id' }` di `next.config.js`. Fitur tersebut **tidak didukung** di App Router; tim yang bermigrasi harus memindahkan logika deteksi locale ke `proxy.ts` dan membungkus rute di bawah `src/app/[locale]/`.

---

## Praktik

Kode lab lengkap tersedia di [`kode/`](kode/README.md):

- [`kode/src/lib/i18n.ts`](kode/src/lib/i18n.ts) — deteksi locale, pemisahan kamus client, pembuat `hreflang`, pemformat Rupiah & WIB/WITA/WIT.
- [`kode/src/proxy.ts`](kode/src/proxy.ts) — mengarahkan `/` ke locale yang terdeteksi serta menyuntikkan header `x-nusamarket-locale`.
- [`kode/src/app/[locale]/page.tsx`](kode/src/app/%5Blocale%5D/page.tsx) — `generateStaticParams` (`id`, `en`), `generateMetadata` (`alternates.languages`), dan tampilan waktu WIB/WITA/WIT.

```powershell
cd 02-nextjs/bagian-6-integrasi-dan-topik-khusus/25-internationalization-format-indonesia-dan-multi-timezone/kode
.\uji.ps1
```

Hasil yang diharapkan: `next build`, `tsc --noEmit`, `vitest run` (4/4 test), dan `solusi/latihan-1..4` lulus (`7/7`).

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu sertakan `alternates.canonical` dan `alternates.languages` (`id-ID`, `en-US`) di `generateMetadata` untuk setiap halaman `[locale]`, serta bekukan `timeZone` pada pemformat tanggal sebelum HTML di-hydrate.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengimpor seluruh berkas JSON kamus terjemahan (`messages/id.json` dan `messages/en.json`) langsung di dalam komponen `'use client'` akan menggandakan ukuran bundel klien seiring bertambahnya bahasa.

---

## Latihan

Seluruh latihan berada di folder [`kode/`](kode/README.md) dan kunci jawabannya di [`solusi/`](solusi/).

1. **Latihan 1 — Detektor Locale dari Cookie & Header (`solusi/latihan-1/`):**
   Buat fungsi `detectPreferredLocale(cookieLocale, acceptLanguage)` yang memprioritaskan cookie eksplisit sebelum `Accept-Language` dan fallback ke `'id'`.
2. **Latihan 2 — Pemilih Kamus Client Minimal (`solusi/latihan-2/`):**
   Implementasikan `pickClientMessages(fullMessages, allowedKeys)` agar hanya namespace UI interaktif yang dikirim ke browser.
3. **Latihan 3 — Pemformat Zona Waktu WIB/WITA/WIT (`solusi/latihan-3/`):**
   Tulis `formatZonedDateTime(isoString, zone)` yang memformat waktu Indonesia secara deterministik untuk `WIB`, `WITA`, dan `WIT`.
4. **Latihan 4 — Generator Metadata `hreflang` (`solusi/latihan-4/`):**
   Bangun `buildHreflangAlternates(baseUrl, path)` untuk menghasilkan peta `id-ID`, `en-US`, dan `x-default`.

---

## Di dunia nyata

Pada platform e-commerce nasional seperti NusaMarket, pemisahan kamus Server Component dan penguncian zona waktu WIB/WITA/WIT mencegah lonjakan ukuran JS browser sekaligus menjaga akurasi jam batas pengiriman (cut-off) di berbagai daerah Indonesia.

---

## Ringkasan

- Gunakan segment `[locale]` + `proxy.ts` sebagai pengganti `i18n` Pages Router lama.
- Kirim hanya subset terjemahan yang dibutuhkan Client Component agar payload JS minimal.
- Tetapkan `timeZone` eksplisit pada `Intl.DateTimeFormat` untuk mencegah Hydration mismatch.

---

## Referensi resmi

- [Next.js Docs: Internationalization (App Router)](https://nextjs.org/docs/app/guides/internationalization)
- [MDN: `Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat)

---

## Checkpoint capstone

- [x] Routing multilingual `next-intl` (`[locale]` ID/EN) lengkap dengan JSON-LD Schema.org, `sitemap.ts`, `robots.ts`, dan `opengraph-image.tsx` diterapkan pada [Capstone NusaMarket Milestone M5](../../capstone-nusamarket/README.md).

---

**Navigasi:** [← Modul 24: Hosting, CDN Caching & PWA Offline-First](../../bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/README.md) · [Modul 26: Integrasi AI/LLM di Frontend →](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Silabus](../../../SILABUS.md)
