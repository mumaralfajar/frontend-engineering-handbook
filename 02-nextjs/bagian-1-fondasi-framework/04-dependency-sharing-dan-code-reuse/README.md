# Modul 04 · Dependency Sharing & Code Reuse

**Level:** Dasar  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami Server Component vs Client Component (Modul 01–03).

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengisolasi modul sensitif dengan `"server-only"` agar kredensial dan harga modal (`supplierCostIdr`) tidak bocor ke client bundle.
2. Menggunakan `React.cache()` di [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) untuk deduplikasi query per HTTP request.
3. Menempatkan Context Provider di boundary Client (`CartProvider`) tanpa memblokir SSR children.
4. Mengganti prop drilling dari `getServerSideProps` legacy ke pemanggilan DAL terpusat.

---

## 1. Isolasi `"server-only"` & DTO Publik di DAL

Pada [kode/src/server/product-dal.ts](kode/src/server/product-dal.ts), baris `import 'server-only';` memastikan bundler Next.js menggagalkan build seketika jika modul DAL tidak sengaja diimpor oleh komponen `'use client'`.

```mermaid
flowchart LR
    A["layout.tsx / page.tsx"] -->|"Panggil getPublicCatalogCached()"| B["product-dal.ts ('server-only' + React.cache)"]
    B -->|"Filter supplierCostIdr (BR-04)"| C["PublicProductDto[]"]
```

Selain itu, pembungkus `cache(...)` dari `react` melakukan memoization per HTTP request sehingga pemanggilan ganda dari `layout.tsx` dan `page.tsx` hanya menyentuh database satu kali.

---

## 2. Context Providers di Client Subtree & Pengujian Vitest

Context React (`createContext`) hanya berjalan di Client Component. Pada [kode/src/components/cart-provider.tsx](kode/src/components/cart-provider.tsx), `CartProvider` menerima `{children}` sehingga [kode/src/app/layout.tsx](kode/src/app/layout.tsx) tetap dapat membungkus aplikasi tanpa mengubah halaman Server di dalamnya menjadi client bundle.

> [!IMPORTANT]
> **Di production:** Jangan pernah mengembalikan seluruh objek row ORM/database dari Server Component ke Client Component. Petakan selalu ke DTO publik yang membuang field sensitif seperti `supplierCostIdr` (`BR-04`).

> [!WARNING]
> **Jebakan:** Mengimpor modul bertanda `'server-only'` langsung di Vitest tanpa alias akan melempar error runtime; gunakan alias `test/server-only-mock.ts` pada `vitest.config.ts` agar uji unit DAL tetap berjalan sementara `next build` menegakkan proteksi asli.

---

## 3. Jembatan Legacy: Dari Prop Drilling `getServerSideProps` ke DAL

Daripada meneruskan `initialProducts` melewati 5 lapis komponen seperti pola Pages Router lama, setiap Server Component bersarang dapat langsung memanggil fungsi DAL yang sudah dibungkus `React.cache()`.

---

## 4. Latihan Praktik

1. **Penyaringan DTO Publik di DAL** — Implementasikan `toPublicProductDto` yang menghapus `supplierCostIdr`.  
   *Kriteria selesai:* Field internal tidak ada pada objek hasil. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Deduplikasi Query Per HTTP Request** — Buat pembungkus `createPerRequestMemo` untuk mencegah pemanggilan loader ganda.  
   *Kriteria selesai:* Pemanggilan paralel dengan key sama hanya mengeksekusi `dbCall` satu kali. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Context Provider pada Subtree Client** — Bangun `CurrencyProvider` bertanda `'use client'` yang me-render slot `children`.  
   *Kriteria selesai:* Children dan `CurrencyBadge` ter-render benar. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Migrasi Prop Drilling `getServerSideProps` ke DAL** — Tulis helper transisi `extractDalIdsFromLegacyProps`.  
   *Kriteria selesai:* Daftar ID produk terekstrak rapi dari props legacy. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Isolasi Data Access Layer dengan `"server-only"` dan penyaringan DTO publik (`BR-04`) disiapkan pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).

---

## Rangkuman

- Gunakan `"server-only"` dan mapping DTO eksplisit untuk menjaga rahasia server.
- Gunakan `React.cache()` untuk deduplikasi query dalam satu request HTTP, dan bungkus Context Provider di komponen Client dengan slot `{children}`.

---

## Referensi

- [Next.js Docs — Data Security & `server-only`](https://nextjs.org/docs/app/guides/data-security)
- [React Docs — `cache`](https://react.dev/reference/react/cache)

---

← [Modul 03 · Reactivity, Lifecycle & Side Effect](../03-reactivity-lifecycle-dan-side-effect/README.md) · [Modul 05 · Routing & Navigasi](../05-routing-dan-navigasi/README.md) →
