# Modul 05 · Routing & Navigasi

**Level:** Dasar  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami struktur App Router dasar dan `searchParams` pada Modul 01–04.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menguasai file-based routing [App Router](../../../05-lampiran/glosarium.md#app-router): `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, dan `not-found.tsx`.
2. Mengimplementasikan dynamic segments (`[slug]`), route groups (`(editorial)`), serta `async params` dan `searchParams` di Next.js 16.
3. Menjaga konsistensi canonical URL dengan menyaring parameter pelacak `utm_*` (`BR-05`).
4. Membedakan routing `pages/` beserta `next/router` legacy dengan `src/app/` dan `next/navigation`.

---

## 1. Konvensi Berkas App Router & Route Groups

Pada proyek referensi [kode/](kode/README.md), setiap berkas khusus di dalam `src/app/` memiliki peran spesifik:

```mermaid
flowchart LR
    A["layout.tsx (Shell persisten)"] --> B["error.tsx ('use client' Error Boundary)"]
    B --> C["loading.tsx (Suspense Fallback)"]
    C --> D["page.tsx / not-found.tsx"]
```

- `kode/src/app/(editorial)/articles/[slug]/page.tsx`: tanda kurung `(editorial)` adalah route group yang menata organisasi folder tanpa muncul di URL `/articles/[slug]`.
- [kode/src/app/products/[slug]/page.tsx](kode/src/app/products/[slug]/page.tsx): membaca `const { slug } = await params;` dan memanggil `notFound()` bila produk tidak ada.

---

## 2. Canonical URL & Penanganan Error / Not Found

Pada [kode/src/lib/route-utils.ts](kode/src/lib/route-utils.ts), fungsi `buildCanonicalUrl` menghapus parameter `utm_*` dan `sort` agar mesin pencari tidak mengindeks URL duplikat (`BR-05`).

> [!IMPORTANT]
> **Di production:** Berkas `error.tsx` wajib diberi direktif `'use client'` karena menggunakan React Error Boundary dan menerima fungsi `reset()` untuk mencoba ulang segmen rute secara lokal tanpa me-reload seluruh halaman.

> [!WARNING]
> **Jebakan:** Mengimpor `useRouter` dari `next/router` di dalam `src/app/` akan melempar error runtime `NextRouter was not mounted`; gunakan `next/navigation` di Client Component.

---

## 3. Jembatan Legacy: Pages Router (`next/router`) ke App Router (`next/navigation`)

Ketika memigrasikan komponen navigasi dari `pages/`:

1. Ganti `import { useRouter } from 'next/router'` menjadi `import { useRouter, useSearchParams } from 'next/navigation'`.
2. Pindahkan pengambilan slug rute di `page.tsx` ke `const { slug } = await params;` sesuai kontrak Next.js 16.

---

## 4. Latihan Praktik

1. **Canonical URL Bebas Parameter Pelacak** — Implementasikan `stripTrackingParams` yang menghapus `utm_*` dan `fbclid`.  
   *Kriteria selesai:* Parameter kategori tetap dipertahankan. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Validasi `async params` Next.js 16** — Buat `resolveSlugOrNull` yang membuka `Promise` dan menolak pola path traversal.  
   *Kriteria selesai:* Slug `../etc/passwd` mengembalikan `null`. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Pemetaan Route Groups `(editorial)`** — Tulis helper yang menghapus segmen folder ber-kurung dari path App Router.  
   *Kriteria selesai:* `/(editorial)/articles/[slug]/page.tsx` menjadi `/articles/[slug]`. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Migrasi `next/router` ke `next/navigation`** — Implementasikan pemetaan import router lama ke App Router.  
   *Kriteria selesai:* `next/router` dipetakan ke `next/navigation`. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [ ] Dynamic routes `/products`, `/articles/[slug]`, serta canonical URL bebas parameter duplikat (`BR-05`) disiapkan pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).

---

## Rangkuman

- App Router menyediakan konvensi `layout.tsx`, `loading.tsx`, `error.tsx` (`'use client'`), dan `not-found.tsx` per segmen rute.
- `params` dan `searchParams` wajib di-`await` di Next.js 16, dan URL kanonis harus bebas parameter pelacak `utm_*`.

---

## Referensi

- [Next.js Docs — Defining Routes](https://nextjs.org/docs/app/getting-started/layouts-and-pages)
- [Next.js Docs — `notFound`](https://nextjs.org/docs/app/api-reference/functions/not-found)

---

← [Modul 04 · Dependency Sharing & Code Reuse](../04-dependency-sharing-dan-code-reuse/README.md) · [Modul 06 · Forms & Validasi Kompleks](../06-forms-dan-validasi-kompleks/README.md) →
