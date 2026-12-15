# Modul 07 · Asynchronous UI & Concurrent Patterns

**Level:** Dasar  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami Server/Client composition dan Server Actions pada Modul 01–06.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menerapkan [Streaming SSR / Suspense](../../../05-lampiran/glosarium.md#streaming-ssr) bertahap dengan nested `<Suspense>` agar shell halaman langsung tampil.
2. Mencegah request waterfall berantai menggunakan `Promise.all` di Server Component.
3. Meneruskan `Promise` dari Server Component ke Client Component lalu membacanya lewat `React.use()`.
4. Memigrasikan `getServerSideProps` blocking menjadi halaman streaming cepat.

---

## 1. Streaming `<Suspense>`, `Promise.all` & `React.use()`

Pada [kode/src/app/page.tsx](kode/src/app/page.tsx), data katalog dan tajuk editorial dimuat paralel lewat `fetchHomeOverviewParallel` (`Promise.all`), sedangkan ulasan pelanggan dikirim sebagai `reviewsPromise` ke komponen Client [kode/src/components/reviews-stream.tsx](kode/src/components/reviews-stream.tsx) di dalam `<Suspense>`.

```mermaid
flowchart LR
    A["page.tsx (Server)"] -->|"Promise.all"| B["Katalog + Tajuk Cepat"]
    A -->|"reviewsPromise"| C["Suspense Fallback"]
    C -->|"React.use()"| D["ReviewsStream ('use client')"]
```

---

## 2. Mencegah Request Waterfall

> [!IMPORTANT]
> **Di production:** Mulai fetch independen sedini mungkin dengan `Promise.all` atau buat `Promise`-nya sebelum `await` pertama, agar latensi total sama dengan query terlama, bukan penjumlahan semua query.

> [!WARNING]
> **Jebakan:** Membungkus seluruh halaman hanya dengan `loading.tsx` tanpa `<Suspense>` bertingkat membuat satu query ulasan yang lambat menahan seluruh konten katalog yang sebenarnya sudah siap.

---

## 3. Jembatan Legacy: Dari Blocking `getServerSideProps` ke Streaming

Pada proyek Pages Router lama, `getServerSideProps` menunggu seluruh query selesai sebelum mengirimkan byte HTML pertama. Pisahkan query menjadi `aboveTheFoldAwait` (kritis untuk shell & SEO) dan `streamedSuspense` (sekunder seperti ulasan atau rekomendasi).

---

## 4. Latihan Praktik

1. **Parallel Fetching Bebas Waterfall** — Implementasikan `loadProductAndPromoParallel` memakai `Promise.all`.  
   *Kriteria selesai:* Kedua request dimulai bersamaan sebelum selesai. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Penempatan Nested `<Suspense>` Boundary** — Buat `identifySlowSuspenseSections` untuk memilih bagian lambat yang perlu dibungkus `<Suspense>`.  
   *Kriteria selesai:* Bagian di atas ambang `thresholdMs` terisolasi. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Membuka Promise Server via `React.use()`** — Bangun `StockPromiseBadge` yang membaca `stockPromise` dengan `use()`.  
   *Kriteria selesai:* Fallback tampil lalu angka stok ter-render setelah Promise selesai. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Migrasi `getServerSideProps` Blocking** — Implementasikan `splitBlockingQueries` untuk memisahkan query kritis dan sekunder.  
   *Kriteria selesai:* Query kritis dan sekunder terklasifikasi tepat. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Halaman katalog dan detail produk menggunakan `<Suspense>` + `loading.tsx` bertahap tanpa waterfall pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).

---

## Rangkuman

- Gunakan `Promise.all` untuk fetch paralel dan `<Suspense>` untuk mengalirkan bagian lambat secara progresif.
- Pola `Promise` Server → `React.use()` di Client memungkinkan streaming data sekunder tanpa `useEffect`.

---

## Referensi

- [Next.js Docs — Streaming & Suspense](https://nextjs.org/docs/app/getting-started/linking-and-navigating#streaming)
- [React Docs — `use`](https://react.dev/reference/react/use)

---

← [Modul 06 · Forms & Validasi Kompleks](../06-forms-dan-validasi-kompleks/README.md) · [Bagian II · State, Data & UI](../../bagian-2-state-data-dan-ui/README.md) →
