# Modul 10 · Styling Modern, Design System & Aksesibilitas

**Level:** Menengah  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami Server/Client boundary serta pola Tailwind CSS dan WCAG 2.2 AA dasar.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi [Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) v4.3 (`@tailwindcss/postcss`, `@theme`) dan primitif komponen `cva` + `tailwind-merge` tanpa memaksa seluruh design system menjadi Client Component.
2. Mengoptimalkan tipografi bebas pergeseran tata letak ([CLS](../../../05-lampiran/glosarium.md#cls)) memakai `next/font/google` dan `next/font/local`.
3. Menerapkan tema gelap bebas *flash-of-unstyled-content* (FOUC) dengan `suppressHydrationWarning` serta menjaga [aksesibilitas WCAG 2.2 AA](../../../05-lampiran/glosarium.md#wcag) ([ARIA](../../../05-lampiran/glosarium.md#aria)) pada streaming SSR.
4. Membaca dan memigrasi pola `_document.tsx` serta CSS-in-JS SSR registry dari Pages Router lama.

---

## 1. Design System Server-First dengan Tailwind CSS 4.3 & `cva`

Komponen UI statis seperti `Button`, `Badge`, atau `Card` tidak membutuhkan JavaScript di browser untuk sekadar menggabungkan kelas CSS. Dengan menulis `Button` memakai `class-variance-authority` (`cva`) dan helper [`kode/src/lib/cn.ts`](kode/src/lib/cn.ts) tanpa `"use client"`, seluruh logika varian di-render di server.

```mermaid
flowchart TD
    CSS["globals.css (@import tailwindcss + @theme)"] --> Layout["RootLayout (next/font + theme script)"]
    Layout --> Page["Server Component Page"]
    Page --> ServerBtn["Button (cva + twMerge, Server)"]
    Page --> ClientToggle["ThemeToggle (use client)"]
    Page --> ClientDialog["PromoDialog (use client, role=dialog, Escape)"]
```

Hanya komponen yang memakai event handler atau DOM API — seperti [`kode/src/components/theme-toggle.tsx`](kode/src/components/theme-toggle.tsx) dan [`kode/src/components/promo-dialog.tsx`](kode/src/components/promo-dialog.tsx) — yang diberi direktif `"use client"`.

---

## 2. Optimasi Font Bebas CLS (`next/font`)

Font eksternal lewat `<link href="https://fonts.googleapis.com/...">` sering menyebabkan *layout shift* saat font selesai diunduh dan memicu request tambahan ke server pihak ketiga.

Di [`kode/src/app/layout.tsx`](kode/src/app/layout.tsx), kita memakai `Plus_Jakarta_Sans` dari `next/font/google` dengan `display: 'swap'` dan `variable: '--font-sans'`. Next.js otomatis mengunduh aset font saat *build time*, men-serve dari origin aplikasi (`self-hosted`), dan menghasilkan CSS *size-adjust* fallback agar [CLS](../../../05-lampiran/glosarium.md#cls) tetap mendekati nol.

> [!IMPORTANT]
> **Di production:** Untuk font korporat internal atau lingkungan build yang terisolasi tanpa akses internet publik ke Google Fonts, gunakan `next/font/local` dengan berkas `.woff2` lokal di repository agar build Docker/CI tetap deterministik.

---

## 3. Dark Mode Bebas FOUC & Aksesibilitas Streaming SSR

Jika tema gelap baru dibaca di dalam `useEffect`, layar sempat berkedip terang sebelum berubah gelap (FOUC). Solusinya adalah menyisipkan skrip inline sinkron sebelum [hydration](../../../05-lampiran/glosarium.md#hydration) pada `<html>` yang membaca `localStorage` dan menyetel atribut `data-theme`, disertai `suppressHydrationWarning` di `<html>`.

Untuk aksesibilitas [WCAG 2.2 AA](../../../05-lampiran/glosarium.md#wcag) pada pulau Client dan streaming SSR:

- Sediakan tautan *skip-to-content* (`#main-content`) di awal `<body>`.
- Gunakan `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, serta penutupan tombol `Escape` dengan pengembalian fokus pada dialog promo.
- Tandai pengumuman status dinamis (seperti pembaruan keranjang atau streaming hasil) dengan `aria-live="polite"`.

> [!WARNING]
> **Jebakan:** Menambahkan `suppressHydrationWarning` bukan berarti boleh mengabaikan perbedaan struktur DOM antara server dan client. Properti ini hanya berlaku satu level pada elemen target (misalnya atribut `data-theme` di `<html>`), bukan untuk menyembunyikan mismatch konten anak.

---

## 4. Jembatan Legacy: `_document.tsx` & CSS-in-JS SSR Registry

Pada Pages Router lama, tim memakai `pages/_document.tsx` dengan `ServerStyleSheet` (`styled-components`) atau Emotion `extractCriticalToChunks` untuk menyuntikkan CSS ke `<head>`.

Di App Router Next.js 16 dengan Tailwind CSS 4.3, seluruh token dan utilitas dikompilasi menjadi CSS statis oleh PostCSS (`@tailwindcss/postcss`) tanpa runtime registry JavaScript di browser, sehingga payload client lebih ringan dan kompatibel penuh dengan streaming `<Suspense>`.

---

## Latihan

1. **Latihan 1 — Helper `cn()` & Varian `cva` (`solusi/latihan-1`):** Implementasikan utilitas `cn` berbasis `clsx` + `tailwind-merge` serta resolver kelas badge status pesanan NusaMarket.
2. **Latihan 2 — Resolver Tema Bebas FOUC (`solusi/latihan-2`):** Buat fungsi generator skrip inisialisasi `data-theme` yang aman dari nilai `localStorage` korup dan mendukung fallback `prefers-color-scheme`.
3. **Latihan 3 — Dialog Aksesibel Keyboard & ARIA (`solusi/latihan-3`):** Bangun komponen dialog aksesibel dengan `role="dialog"`, `aria-modal="true"`, dan penutupan via tombol `Escape`.
4. **Latihan 4 — Auditor Migrasi CSS-in-JS ke Tailwind (`solusi/latihan-4`):** Tulis fungsi audit statis yang mendeteksi pola legacy (`_document`, `ServerStyleSheet`, `styled.div`) dan merekomendasikan padanan Server Component + Tailwind.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [ ] Optimasi tipografi bebas CLS memakai `next/font/google` (`Plus_Jakarta_Sans`), struktur semantik aksesibel, serta layout responsif diterapkan pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).

---

← [09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [11 · Real-time UI: SSE, WebSocket & backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) →
