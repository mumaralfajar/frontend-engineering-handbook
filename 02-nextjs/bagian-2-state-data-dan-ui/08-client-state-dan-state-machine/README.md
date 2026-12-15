# Modul 08 · Client State & State Machine

**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Server/Client composition, `searchParams`, dan `useActionState` pada Bagian I.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memilih penempatan state yang tepat di Next.js App Router: URL `searchParams`/cookie vs Server state vs Client store.
2. Menerapkan pola **per-tree Store Context Provider** untuk **Zustand 5** (`createStore` + React `createContext`) agar SSR tidak pernah membocorkan state antar-pengguna.
3. Merancang alur checkout multi-langkah memakai [Finite State Machine (FSM)](../../../05-lampiran/glosarium.md#fsm) berbasis Discriminated Union yang bebas impossible state serta aman dari [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).
4. Membaca dan memigrasi kode legacy berbasis `next-redux-wrapper` dari Pages Router ke App Router.

---

## 1. Taksonomi State di Arsitektur Next.js App Router

Kesalahan paling sering di proyek Next.js adalah menaruh seluruh data—mulai dari daftar produk, filter pencarian, hingga step checkout—ke dalam satu global store client. Akibatnya, URL tidak bisa di-bookmark, server dan client saling menimpa data, dan ukuran bundle membengkak.

| Kategori State | Sumber Kebenaran | Contoh di NusaMarket |
|---|---|---|
| **URL & Cookie State** | `searchParams` & HTTP cookies | Filter `?category=kopi`, query `?q=gayo`, preferensi bahasa |
| **Server State** | Database / DAL (`server-only`) | Katalog produk, stok gudang, harga IDR resmi (`BR-01`) |
| **Client UI Store (Scoped)** | Zustand 5 per-tree Provider | Item keranjang sementara, step checkout aktif |
| **Ephemeral Local State** | `useState` / `useReducer` lokal | Input teks pencarian sementara, status tooltip |

```mermaid
flowchart TD
    URL["URL searchParams / Cookies"] -->|"Dibaca di Server Component"| RSC["Server Component (RSC)"]
    RSC -->|"initialItems via props"| Provider["CheckoutStoreProvider (useRef + Context)"]
    Provider -->|"useCheckoutStore(selector)"| Stepper["CheckoutStepper (Client Island)"]
    Stepper -->|"Event FSM valid"| FSM["transitionCheckout()"]
    FSM -->|"State baru bebas impossible state"| Provider
```

---

## 2. Mengapa Zustand Global Singleton Berbahaya di SSR

Di React SPA biasa, membuat store lewat `create(...)` di tingkat modul aman karena setiap tab browser memiliki memori proses JavaScript sendiri. Sebaliknya, di server Node.js Next.js yang melayani banyak request sekaligus, variabel tingkat modul **dipakai bersama antar-request**.

Jika Anda mengekspor singleton `export const useCartStore = create(...)` dan mengisinya saat SSR, data keranjang Pengguna A dapat terbaca oleh Pengguna B pada request berikutnya.

Solusi standarnya adalah:

1. Buat factory `createCheckoutStore(initialItems)` memakai `createStore` dari `zustand/vanilla`.
2. Bungkus pohon Client di dalam `CheckoutStoreProvider` yang menyimpan instance store pada `useRef<CheckoutStoreApi | null>(null)` dan membagikannya lewat React `createContext`.
3. Akses state lewat hook `useCheckoutStore(selector)` yang memanggil `useStore(store, selector)`.

Lihat implementasi lengkap di [`kode/src/store/checkout-store.ts`](kode/src/store/checkout-store.ts) dan [`kode/src/components/checkout-store-provider.tsx`](kode/src/components/checkout-store-provider.tsx).

> [!WARNING]
> **Jebakan:** Jangan pernah memanggil `create(...)` di top-level module lalu memodifikasi isinya saat SSR di Next.js App Router. Gunakan `createStore` + `useRef` di dalam Client Provider agar setiap pohon render memiliki instance store yang terisolasi.

---

## 3. Finite State Machine (FSM) & Persistence Aman Hydration

Alur checkout NusaMarket memiliki tahapan ketat: `cart` -> `shipping` -> `qris_pending` -> `paid` atau `expired`. Jika kita hanya memakai boolean terpisah (`isShippingValid`, `isPaying`, `isPaid`), kita membuka celah **impossible state** seperti `isPaying: true` sekaligus `isPaid: true`.

Dengan Discriminated Union di [`kode/src/lib/checkout-fsm.ts`](kode/src/lib/checkout-fsm.ts), setiap state hanya membawa field yang relevan pada fase tersebut, dan fungsi murni `transitionCheckout(state, event)` mengabaikan event yang tidak sah pada fase tertentu.

Untuk persistence draft ke `localStorage` tanpa memicu [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch):

- Render awal server dan render pertama browser **wajib sama** (memakai `initialItems` dari props Server Component).
- Baru baca `localStorage` di dalam `useEffect` setelah mount di browser, bukan saat inisialisasi `createStore`.

> [!IMPORTANT]
> **Di production:** Validasi transisi FSM di client hanyalah guardrail UX. Server Action checkout tetap wajib memverifikasi stok, harga IDR (`BR-01`, `BR-02`), dan status transaksi QRIS (`BR-03`) di sisi server sebelum menandai pesanan sebagai `paid`.

---

## 4. Jembatan Legacy: `next-redux-wrapper` di Pages Router

Pada proyek Next.js Pages Router lama, tim sering memakai `next-redux-wrapper` dengan action khusus `HYDRATE` untuk menyinkronkan state `getServerSideProps` ke Redux store client.

Di App Router Next.js 16:

- Data server tidak lagi perlu diserialisasi lewat Redux `HYDRATE`; cukup teruskan langsung sebagai props serializable dari Server Component ke Client Provider (`<CheckoutStoreProvider initialItems={items}>`).
- Jika sedang memigrasi aplikasi bertahap, buat adapter murni yang mengonversi payload lama menjadi `initialItems` bagi `createCheckoutStore` (lihat contoh di `solusi/latihan-4`).

---

## Latihan

1. **Latihan 1 — Klasifikasi & Sanitasi State (`solusi/latihan-1`):** Buat fungsi pengklasifikasi penempatan state (`url` / `server` / `client-store` / `local`) serta sanitizer `searchParams` kategori & halaman agar aman dari nilai kosong atau negatif.
2. **Latihan 2 — Isolasi Store Per-Tree (`solusi/latihan-2`):** Implementasikan factory `createCartStore` dengan `createStore` dan buktikan dalam test bahwa dua instance provider yang di-render paralel memiliki state terpisah tanpa kebocoran.
3. **Latihan 3 — Transisi FSM Checkout & QRIS Timeout (`solusi/latihan-3`):** Perluas FSM checkout untuk mendukung event `APPLY_PROMO`, `EXPIRE_QRIS`, dan `RETRY_PAYMENT`, serta pastikan transisi ilegal ditolak.
4. **Latihan 4 — Adapter Migrasi `next-redux-wrapper` (`solusi/latihan-4`):** Tulis fungsi adapter yang mengekstrak snapshot legacy `{ __NEXT_REDUX_WRAPPER_HYDRATE__: ... }` menjadi state awal bersih bagi store App Router.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] Alur checkout bertahap memakai Zustand 5 per-tree Store Context Provider dan Finite State Machine (`cart` -> `qris_pending` -> `paid`) bebas hydration mismatch disiapkan pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).

---

← [07 · Asynchronous UI & concurrent patterns](../../bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) →
