# Modul 09 · Integrasi API, Caching & Anti-Corruption Layer

**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Data Access Layer (`server-only`) dan Route Handlers / Server Actions pada Bagian I.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengendalikan caching eksplisit di Next.js 16 menggunakan [Cache Components](../../../05-lampiran/glosarium.md#cache-components) (`cacheComponents: true`, `"use cache"`, `cacheTag`, `cacheLife`, `updateTag`, dan `revalidateTag`).
2. Membangun [Anti-Corruption Layer (ACL)](../../../05-lampiran/glosarium.md#acl) di sisi server (`"server-only"`) memakai Zod 4 untuk menerjemahkan skema vendor eksternal serta memangkas field sensitif (`BR-04`).
3. Menyajikan Route Handler sebagai [BFF](../../../05-lampiran/glosarium.md#bff) tipis dengan format error standar **RFC 9457 Problem Details** (`application/problem+json`).
4. Memadukan [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) di pulau Client dengan `initialData` dari Server Component tanpa waterfall ganda, serta memigrasi pola caching App Router/Pages Router lama.

---

## 1. Cache Components Eksplisit di Next.js 16

Pada Next.js versi 13–14, banyak tim kebingungan karena `fetch()` otomatis di-cache secara implisit. Next.js 16 membalik default tersebut: segala pembacaan data dinamis **tidak di-cache** kecuali Anda mengaktifkan `cacheComponents: true` di [`kode/next.config.ts`](kode/next.config.ts) dan menandai fungsi atau komponen dengan direktif `"use cache"`.

```mermaid
flowchart LR
    Vendor["API Vendor (snake_case + modal)"] -->|"Zod 4 ACL"| DAL["DAL server-only + use cache"]
    DAL -->|"cacheTag('nusamarket-catalog')"| RSC["Server Component (<Suspense>)"]
    RSC -->|"initialData (DTO publik)"| Island["QueryCatalogIsland (TanStack Query)"]
    Action["Server Action Mutasi"] -->|"updateTag('nusamarket-catalog')"| DAL
```

Perbedaan dua primitif invalidasi tag di `next/cache` Next.js 16:

| Primitif | Kapan Dipakai | Perilaku |
|---|---|---|
| `updateTag(tag)` | Di dalam Server Action setelah mutasi | Read-your-own-writes seketika untuk pengguna yang baru saja mengubah data |
| `revalidateTag(tag, 'max')` | Di Route Handler webhook atau background revalidation | Memicu *stale-while-revalidate* secara aman dengan profil `cacheLife` kedua |

> [!WARNING]
> **Jebakan:** Di Next.js 16.5+, `revalidateTag(tag, profile)` **wajib menerima 2 argumen** (misalnya `revalidateTag('nusamarket-catalog', 'max')`). Memanggilnya dengan 1 argumen akan memicu galat tipe TypeScript. Gunakan `updateTag(tag)` (1 argumen) bila ingin invalidasi seketika dari dalam Server Action.

---

## 2. Anti-Corruption Layer (`server-only`) & RFC 9457

Vendor gudang atau payment eksternal sering memakai penamaan `snake_case` serta mengembalikan field sensitif seperti `supplier_cost_idr` (`BR-04`). Jika payload mentah vendor langsung dilempar ke komponen UI, perubahan kecil dari API eksternal dapat merusak seluruh frontend atau membocorkan margin modal.

Di [`kode/src/server/upstream-acl.ts`](kode/src/server/upstream-acl.ts):

1. Payload mentah divalidasi dengan `zod` (`z.object(...)`) agar kegagalan kontrak terdeteksi di perbatasan server.
2. Mapper ACL mengubah `unit_price_idr` -> `priceIdr` (integer IDR sesuai `BR-02`) dan **membuang** `supplier_cost_idr` sebelum data masuk ke `PublicCatalogItem`.
3. Route Handler BFF di [`kode/src/app/api/v1/catalog/route.ts`](kode/src/app/api/v1/catalog/route.ts) mengembalikan error terstruktur sesuai **RFC 9457** (`Content-Type: application/problem+json` dengan `type`, `title`, `status`, `detail`, `instance`).

> [!IMPORTANT]
> **Di production:** Jangan pernah mengembalikan stack trace atau pesan exception mentah database/vendor ke body respons BFF. Bungkus setiap kegagalan validasi maupun upstream timeout ke format RFC 9457 `application/problem+json` dengan `status` HTTP yang tepat.

---

## 3. Memadukan Server Cache & TanStack Query di Client Island

Kapan kita masih membutuhkan TanStack Query di proyek Next.js 16? Ketika ada pulau interaktif (seperti tombol *Muat Ulang Stok* atau *infinite scroll* katalog) yang perlu refetch di browser tanpa me-reload halaman penuh.

Pola terbaiknya di [`kode/src/components/query-catalog-island.tsx`](kode/src/components/query-catalog-island.tsx):

- Server Component (`page.tsx`) memanggil `getCachedPublicCatalog()` di dalam `<Suspense>` lalu mengirim hasilnya sebagai prop `initialData`.
- Client island memakai `useQuery({ queryKey: ['catalog'], queryFn, initialData })` sehingga saat mount pertama, data langsung tersedia dari HTML SSR tanpa request waterfall tambahan.

---

## 4. Jembatan Legacy: Implicit `fetch` Cache & `getStaticProps` `revalidate`

Pada Pages Router, pengembang mengandalkan `export async function getStaticProps() { return { props, revalidate: 60 }; }`, sedangkan di App Router v13–14 tim memakai `fetch(url, { next: { revalidate: 60, tags: ['catalog'] } })`.

Di Next.js 16 dengan `cacheComponents: true`, logika caching cukup diletakkan di fungsi DAL yang diberi `"use cache"`, `cacheLife('minutes')` (atau `{ revalidate: 60 }`), dan `cacheTag('catalog')` — berlaku baik untuk `fetch` maupun query database ORM langsung.

---

## Latihan

1. **Latihan 1 — ACL Mapper Zod 4 (`solusi/latihan-1`):** Buat mapper `mapVendorProductToPublic` yang memvalidasi DTO vendor `snake_case`, memastikan harga integer positif (`BR-02`), dan membuang `supplier_cost_idr` (`BR-04`).
2. **Latihan 2 — RFC 9457 Problem Details Builder (`solusi/latihan-2`):** Implementasikan helper `buildProblemResponse(status, title, detail, instance)` yang menghasilkan respons `application/problem+json` standar.
3. **Latihan 3 — Kebijakan Cache Tag & Invalidasi (`solusi/latihan-3`):** Buat utilitas perencana invalidasi cache yang memilih `updateTag` untuk Server Action mutasi dan `revalidateTag(tag, 'max')` untuk webhook eksternal.
4. **Latihan 4 — Adapter Migrasi `getStaticProps` `revalidate` (`solusi/latihan-4`):** Konversikan konfigurasi `revalidate: number | false` dari Pages Router menjadi objek konfigurasi `cacheLife` Next.js 16.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [ ] Cache Components (`cacheComponents: true`, `"use cache"`, `cacheTag`, `updateTag`) memisahkan shell katalog ter-cache dari stok/keranjang dinamis serta menjaga DTO publik bebas `supplierCostIdr` (`BR-04`) pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).

---

← [08 · Client state & state machine](../08-client-state-dan-state-machine/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [10 · Styling modern, design system & aksesibilitas](../10-styling-modern-design-system-dan-aksesibilitas/README.md) →
