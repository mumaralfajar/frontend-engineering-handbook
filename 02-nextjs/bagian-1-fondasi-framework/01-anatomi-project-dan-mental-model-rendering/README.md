# Modul 01 · Anatomi Project & Mental Model Rendering

**Level:** Dasar  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami HTML/CSS, JavaScript/TypeScript dasar, dan konsep HTTP request/response dari `00-fondasi`.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memahami struktur project Next.js 16.5 App Router (`src/app`, `next.config.ts`, dan `src/proxy.ts`).
2. Menerapkan mental model Server-First dengan membedakan [Server Component](../../../05-lampiran/glosarium.md#server-component) (default) dan [Client component](../../../05-lampiran/glosarium.md#client-component) (`"use client"`).
3. Menjelaskan alur request browser → RSC Payload → HTML SSR → selective hydration di React 19.
4. Membandingkan konvensi App Router modern (`proxy.ts`, `async` Server Component) dengan Pages Router legacy (`pages/`, `_app.tsx`, `getServerSideProps`).

---

## 1. Anatomi Project Next.js 16 App Router

Pada proyek referensi NusaMarket di [kode/](kode/README.md), struktur dasar terdiri atas:

- [kode/next.config.ts](kode/next.config.ts): konfigurasi build dan runtime Next.js 16.
- [kode/src/proxy.ts](kode/src/proxy.ts): lapisan jaringan (menggantikan `middleware.ts` sejak Next.js 16) yang berjalan sebelum routing untuk menyuntikkan header seperti `x-nusamarket-region`.
- [kode/src/app/layout.tsx](kode/src/app/layout.tsx): root layout pembungkus `<html>` dan `<body>` yang dieksekusi di server.
- [kode/src/app/page.tsx](kode/src/app/page.tsx): halaman utama sebagai `async` [Server Component](../../../05-lampiran/glosarium.md#server-component).

```mermaid
flowchart LR
    A["Request Browser"] --> B["src/proxy.ts (Header & Redirect)"]
    B --> C["Server Component (layout.tsx + page.tsx)"]
    C -->|"HTML SSR + RSC Payload"| D["Browser"]
    D -->|"Selective Hydration"| E["Client Leaf ('use client')"]
```

---

## 2. Mental Model Server-First vs Client Leaf

Di App Router, setiap komponen adalah Server Component secara default. Komponen server dapat memanggil fungsi akses data dan formatter di [kode/src/lib/catalog-summary.ts](kode/src/lib/catalog-summary.ts) tanpa menambah satu byte pun ke JavaScript bundle browser.

Direktif `'use client'` hanya dipasang di titik daun yang membutuhkan interaktivitas browser (`useState`, `onClick`), seperti [kode/src/components/interactive-badge.tsx](kode/src/components/interactive-badge.tsx).

> [!IMPORTANT]
> **Di production:** Jangan menaruh `'use client'` di `layout.tsx` atau `page.tsx` paling atas. Menandai akar halaman sebagai Client Component membuat seluruh sub-pohon ikut terbundel ke JavaScript browser dan menghilangkan keunggulan ukuran bundle [RSC](../../../05-lampiran/glosarium.md#rsc).

> [!WARNING]
> **Jebakan:** Menggunakan `middleware.ts` pada codebase Next.js 16 baru akan memicu peringatan deprecasi; gunakan konvensi [Proxy (`proxy.ts`)](../../../05-lampiran/glosarium.md#proxy-nextjs) untuk gerbang jaringan ringan.

---

## 3. Jembatan Legacy: Pages Router (`pages/`) ke App Router (`src/app/`)

Pada proyek Next.js generasi lama, pengembang menulis `pages/_app.tsx` dan `getServerSideProps` di setiap halaman. Di App Router:

1. `pages/_app.tsx` digantikan oleh `src/app/layout.tsx`.
2. `getServerSideProps` tidak lagi diperlukan; pembacaan data langsung dipanggil di dalam `async` Server Component (`page.tsx`).

---

## 4. Latihan Praktik

1. **Klasifikasi Batas Server vs Client** — Buat fungsi yang menentukan apakah komponen tetap di `server`, perlu `client`, atau `invalid` jika mencampur secret env dan event browser.  
   *Kriteria selesai:* Kombinasi secret env + event browser ditolak sebagai `invalid`. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Penentuan Header di `proxy.ts`** — Implementasikan helper pemilihan region `ID`/`EN` dari header `Accept-Language`.  
   *Kriteria selesai:* `en-*` memilih `EN` dan nilai kosong fallback ke `ID`. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Isolasi Pulau Interaktif Client** — Bangun komponen daun `WishlistCounter` bertanda `'use client'` yang mengelola klik di browser.  
   *Kriteria selesai:* Klik tombol menambah angka wishlist dengan benar di jsdom. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Migrasi `getServerSideProps` ke Server Component** — Buat adapter `unwrapLegacyGssp` untuk mengekstrak `props` dari loader legacy.  
   *Kriteria selesai:* Props terurai bersih untuk di-render di Server Component. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Struktur App Router Server-First dan halaman katalog SSR awal disiapkan pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).

---

## Rangkuman

- Server Component adalah default di Next.js 16 App Router; `'use client'` hanya dipasang di daun interaktif.
- `proxy.ts` menggantikan `middleware.ts` sebagai lapisan jaringan sebelum rendering.

---

## Referensi

- [Next.js Docs — App Router](https://nextjs.org/docs/app)
- [Next.js Docs — Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)

---

← [Track Next.js](../../README.md) · [Modul 02 · Komponen, Komposisi & Control Flow](../02-komponen-komposisi-dan-control-flow/README.md) →
