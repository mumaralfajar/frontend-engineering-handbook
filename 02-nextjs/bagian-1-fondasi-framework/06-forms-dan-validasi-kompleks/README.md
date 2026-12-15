# Modul 06 · Forms & Validasi Kompleks

**Level:** Dasar  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Client/Server boundary dan App Router pada Modul 01–05.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membangun mutasi form menggunakan [Server Actions](../../../05-lampiran/glosarium.md#server-actions) (`"use server"`).
2. Memvalidasi ulang `FormData` secara mutlak di server dengan Zod 4 serta menghitung ulang harga integer IDR di server (`BR-01`, `BR-02`).
3. Menggunakan `useActionState` React 19 untuk pending state, error per-field aksesibel, dan progressive enhancement.
4. Memigrasikan submit form manual berbasis `pages/api/...` + `fetch()` ke Server Actions.

---

## 1. Server Actions (`"use server"`) & Validasi Zod 4 Mutlak

Pada [kode/src/app/actions.ts](kode/src/app/actions.ts), `addToCartAction` menerima `FormData`, memvalidasinya dengan `AddCartSchema.safeParse(...)`, lalu mencari harga satuan langsung dari `SERVER_CATALOG_PRICES` di server.

```mermaid
flowchart LR
    A["CartActionForm (useActionState)"] -->|"POST FormData"| B["addToCartAction ('use server')"]
    B --> C{"Zod 4 safeParse"}
    C -->|"Gagal"| D["fieldErrors ke UI (role='alert')"]
    C -->|"Lolos"| E["Hitung Subtotal Integer di Server (BR-01/BR-02)"]
```

---

## 2. `useActionState` & Progressive Enhancement

Pada [kode/src/components/cart-action-form.tsx](kode/src/components/cart-action-form.tsx), elemen `<form action={formAction}>` terhubung langsung ke `useActionState`. Saat JavaScript belum selesai terunduh atau dimatikan, form HTML tetap dapat mengirim POST ke server.

> [!IMPORTANT]
> **Di production:** Setiap Server Action diekspos sebagai HTTP POST endpoint publik. Selalu validasi ulang sesi, otorisasi, skema Zod, serta hitung ulang harga/diskon dari database server (`BR-01`) — jangan pernah percaya field harga dari form client.

> [!WARNING]
> **Jebakan:** Menggunakan validasi HTML/client saja tanpa `safeParse` di dalam fungsi `'use server'` membuat penyerang dapat mengirim `quantity=0` atau `quantity=-5` langsung via `curl`.

---

## 3. Jembatan Legacy: Dari `pages/api/` + `fetch` ke Server Actions

Selama masa migrasi, Anda dapat membuat Server Action memanggil handler atau layanan backend lama melalui adapter `FormData` terlebih dahulu, sehingga UI segera menikmati `useActionState` tanpa duplikasi boilerplate fetch.

---

## 4. Latihan Praktik

1. **Validasi Server Action dengan Zod 4** — Implementasikan `validateCartFormData` memakai `z.coerce.number()`.  
   *Kriteria selesai:* `quantity` di luar rentang `1..10` ditolak. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Perhitungan Harga Otoritatif di Server (`BR-01`/`BR-02`)** — Buat `computeAuthoritativeSubtotal` yang hanya menerima integer quantity.  
   *Kriteria selesai:* Bilangan pecahan melempar `RangeError`. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Form `useActionState` & Umpan Balik Error** — Bangun `NewsletterForm` dengan status pending dan `role="alert"`.  
   *Kriteria selesai:* Error dari action tampil di `role="alert"`. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Migrasi `pages/api/` + `fetch` ke Server Actions** — Buat adapter transisi dari `FormData` ke endpoint JSON legacy.  
   *Kriteria selesai:* Field `FormData` terkonversi bersih ke payload JSON. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Checkpoint capstone

- [x] Server Action tambah ke keranjang dengan validasi Zod 4 dan perhitungan harga server (`BR-01`, `BR-02`) aktif pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).

---

## Rangkuman

- Server Actions menyederhanakan mutasi form lewat `useActionState` sekaligus mendukung progressive enhancement.
- Validasi Zod 4 dan perhitungan subtotal integer IDR wajib dijalankan di server.

---

## Referensi

- [Next.js Docs — Server Actions and Mutations](https://nextjs.org/docs/app/getting-started/updating-data)
- [React Docs — `useActionState`](https://react.dev/reference/react/useActionState)

---

← [Modul 05 · Routing & Navigasi](../05-routing-dan-navigasi/README.md) · [Modul 07 · Asynchronous UI & Concurrent Patterns](../07-asynchronous-ui-dan-concurrent-patterns/README.md) →
