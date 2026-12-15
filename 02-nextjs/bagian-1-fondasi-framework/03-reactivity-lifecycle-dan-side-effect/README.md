# Modul 03 · Reactivity, Lifecycle & Side Effect

**Level:** Dasar  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami komposisi Server vs Client Component pada Modul 02.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menghilangkan `useEffect` fetch awal dengan membaca data langsung di Server Component berbasis `searchParams`.
2. Menyimpan state filter UI di URL `searchParams` sementara interaksi lokal tetap terisolasi di daun `'use client'`.
3. Menjadwalkan tugas pasca-response di server dengan `after()` agar tidak memperlambat Time to First Byte (TTFB).
4. Memigrasikan pola SPA `useEffect` + `fetch` menuju komponen Server-First.

---

## 1. Mengganti `useEffect` Fetch dengan Server `searchParams`

Di Next.js 16 App Router, prop `searchParams` pada `page.tsx` berbentuk `Promise`. Pada [kode/src/app/page.tsx](kode/src/app/page.tsx), Server Component menunggu `await searchParams`, menyaring katalog di server, dan langsung mengirim HTML terisi penuh tanpa loading spinner awal.

```mermaid
flowchart LR
    A["Request /?category=kopi"] --> B["page.tsx (await searchParams)"]
    B --> C["Filter Katalog di Server"]
    C --> D["HTML SSR Terisi Penuh"]
    B -.->|"after()"| E["Log Audit Pasca-Response"]
```

---

## 2. Isolasi Daun Client & Lifecycle `after()`

Pada [kode/src/components/url-category-filter.tsx](kode/src/components/url-category-filter.tsx), hanya kontrol filter yang memakai `'use client'`. Sementara itu, [kode/src/server/post-response.ts](kode/src/server/post-response.ts) mencontohkan penjadwalan audit pencarian setelah response selesai dikirim.

> [!IMPORTANT]
> **Di production:** Gunakan `after()` dari `next/server` untuk analitik atau audit logging pasca-render alih-alih melakukan `await logSearch()` sebelum `return <main>...</main>`, agar TTFB pengguna tidak ikut melambat.

> [!WARNING]
> **Jebakan:** Memanggil `useEffect(() => { fetch('/api/products') }, [])` di halaman utama Next.js memaksa browser mengunduh JS dulu baru mengambil data, sehingga merusak SEO dan memperburuk LCP.

---

## 3. Jembatan Legacy: Dari SPA `useEffect` ke Server-First

Saat memigrasikan komponen SPA lama, pindahkan pemanggilan API awal keluar dari `useEffect` ke fungsi pengambil data di `page.tsx`, lalu teruskan hasil DTO-nya sebagai props ke komponen UI.

---

## 4. Latihan Praktik

1. **Menyimpan State Filter di URL `searchParams`** — Implementasikan `buildCategoryQuery` yang membangun query string bersih dan menghapus nilai default `semua`.  
   *Kriteria selesai:* Kategori `semua` mengembalikan string kosong. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Penjadwalan Tugas Pasca-Response (`after`)** — Tulis helper yang menunda eksekusi tugas analitik hingga antrean pasca-response dijalankan.  
   *Kriteria selesai:* Sink tidak terpanggil sebelum antrean dieksekusi. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Isolasi Interaktivitas Daun Client** — Bangun `QuickViewToggle` dengan atribut `aria-expanded`.  
   *Kriteria selesai:* Klik mengubah `aria-expanded` dari `false` ke `true`. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Migrasi `useEffect` + `fetch` ke Server-First** — Bungkus loader awal agar dieksekusi di server sebelum HTML dikirim.  
   *Kriteria selesai:* Data tersedia langsung dari loader asinkron. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [ ] Filter kategori & pencarian katalog memakai `searchParams` di Server Component tanpa `useEffect` fetch awal pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).

---

## Rangkuman

- Pindahkan fetch data awal ke Server Component (`await searchParams`) dan simpan state navigasi di URL.
- Jadwalkan tugas non-kritis pasca-response memakai `after()` dan batasi `'use client'` pada daun interaktif.

---

## Referensi

- [Next.js Docs — `after`](https://nextjs.org/docs/app/api-reference/functions/after)
- [React Docs — You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)

---

← [Modul 02 · Komponen, Komposisi & Control Flow](../02-komponen-komposisi-dan-control-flow/README.md) · [Modul 04 · Dependency Sharing & Code Reuse](../04-dependency-sharing-dan-code-reuse/README.md) →
