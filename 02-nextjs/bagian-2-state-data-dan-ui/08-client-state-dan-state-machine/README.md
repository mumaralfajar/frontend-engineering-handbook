# Modul 08 · Client State & State Machine

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami Server/Client composition, `searchParams`, dan `useActionState` pada Bagian I.

Modul ini membedah cara menempatkan dan mengisolasi state interaktif di arsitektur **Next.js 16.5 (App Router)** bersama **React 19.3**, **Zustand 5**, dan **TypeScript 7.0 strict**. Anda akan mempelajari mengapa pola global singleton dari React SPA dapat membocorkan data antar-pengguna saat SSR, membangun pola **per-tree Store Context Provider**, serta memodelkan alur checkout bertahap NusaMarket (`cart` → `shipping` → `qris_pending` → `paid` atau `expired`) memakai [Finite State Machine (FSM)](../../../05-lampiran/glosarium.md#fsm) berbasis [discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) yang bebas [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Menentukan** penempatan state yang tepat di Next.js App Router dengan membedakan URL `searchParams`/cookie, server state, client UI store terisolasi, dan ephemeral local state berdasarkan sumber kebenaran serta kebutuhan SEO.
2. **Menerapkan** pola per-tree Store Context Provider untuk [Zustand](../../../05-lampiran/glosarium.md#zustand) 5 (`createStore` dari `zustand/vanilla`, `useRef`, dan React `createContext`) sehingga eksekusi [SSR](../../../05-lampiran/glosarium.md#ssr) di server Node.js tidak pernah membocorkan state antar-request pengguna.
3. **Merancang** alur checkout multi-langkah memakai [FSM](../../../05-lampiran/glosarium.md#fsm) berbasis discriminated union TypeScript dan [exhaustiveness checking](../../../05-lampiran/glosarium.md#exhaustiveness-checking) sehingga impossible state ditolak pada waktu compile dan event ilegal diabaikan saat runtime.
4. **Mengelola** persistence draft client ke [Web Storage](../../../05-lampiran/glosarium.md#web-storage) (`localStorage`) secara aman dari [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch) dengan memisahkan render awal deterministik dari sinkronisasi pasca-mount di `useEffect`.
5. **Menguji** isolasi dua pohon provider paralel serta keabsahan transisi FSM secara otomatis menggunakan Vitest 5 dan Testing Library tanpa bergantung pada detail implementasi DOM internal.
6. **Memigrasi** pola state legacy berbasis `next-redux-wrapper` (`HYDRATE` + `getServerSideProps`) dan polling `setInterval` di Pages Router menuju pengiriman props serializable dari [Server Component](../../../05-lampiran/glosarium.md#server-component) ke Client store App Router.

## Konsep

### Masalah yang diselesaikan

Saat tim yang terbiasa membangun Single Page Application (SPA) berpindah ke Next.js [App Router](../../../05-lampiran/glosarium.md#app-router), tiga kegagalan arsitektur kerap muncul di produksi. Pertama, hampir seluruh data—daftar produk, filter pencarian, paginasi, isi keranjang, hingga status modal—ditumpuk di satu global client store. Akibatnya, tautan kategori tidak bisa di-bookmark, HTML SSR tidak mencerminkan filter URL, bundle browser membengkak, dan sinkronisasi server–client menjadi rapuh.

Kedua, kebiasaan SPA mengekspor `export const useCartStore = create(...)` di tingkat modul diterapkan begitu saja di Next.js. Di tab browser pengguna tunggal, pendekatan itu aman karena tiap tab memiliki memori V8 sendiri. Di server Node.js yang melayani ratusan request konkuren, variabel tingkat modul dipakai bersama lintas request dalam satu worker. Satu mutasi saat SSR sudah cukup untuk membocorkan keranjang pengguna pertama ke HTML pengguna kedua.

Ketiga, alur checkout QRIS NusaMarket (`nusamarket.test`) sering dimodelkan memakai boolean terpisah: `isShippingValid`, `isSubmitting`, `isWaitingPayment`, `isPaid`, dan `isExpired`. Lima boolean membuka 32 kombinasi status meski hanya sebagian kecil yang sah. Race condition jaringan dapat memicu status mustahil seperti `isWaitingPayment: true` sekaligus `isPaid: true`. Modul ini mengatasi ketiganya dengan taksonomi pemilik state, isolasi store per pohon render melalui Context + `useRef`, dan transisi murni berbasis discriminated union.

### Taksonomi state di arsitektur Next.js App Router

Sebelum menulis kode Zustand, tentukan siapa sumber kebenaran sebuah data dan apakah ia perlu bertahan saat tautan dibagikan atau di-crawl mesin pencari. Dalam arsitektur [RSC](../../../05-lampiran/glosarium.md#rsc), memperlakukan semua state secara seragam justru mengikis keunggulan SSR.

State dibagi ke empat pemilik. **URL dan cookie state** menampung filter yang layak di-bookmark—seperti `?category=kopi`, `?q=gayo`, atau `?page=2`—agar Server Component langsung membacanya dari `searchParams` sebelum mengirim HTML. **Server state** mencakup fakta bisnis otoritatif di database melalui [Data Access Layer (DAL)](../../../05-lampiran/glosarium.md#data-access-layer) bertanda `"server-only"`: katalog, stok gudang, harga integer Rupiah (`BR-01`, `BR-02`), dan status lunas QRIS (`BR-03`).

**Client UI store (scoped)** dipakai saat beberapa [Client component](../../../05-lampiran/glosarium.md#client-component) dalam satu subtree berbagi state interaktif yang tidak cocok masuk ke URL, seperti item keranjang sementara, step checkout aktif, dan draft kota pengiriman. Sementara itu, **ephemeral local state** cukup memakai `useState` atau `useReducer` lokal—misalnya teks ketikan mentah atau status tooltip.

| Kategori State | Sumber Kebenaran | Contoh di NusaMarket | Mekanisme di Next.js 16 |
| --- | --- | --- | --- |
| **URL & Cookie State** | `searchParams` & HTTP cookies | Filter `?category=kopi`, query `?q=gayo`, halaman `?page=2` | Dibaca di Server Component, diubah via `<Link>` / `router.replace` |
| **Server State** | Database / DAL (`"server-only"`) | Katalog produk, stok gudang, harga resmi IDR (`BR-01`) | Server Component fetch, `"use cache"`, [Server Actions](../../../05-lampiran/glosarium.md#server-actions) |
| **Client UI Store (Scoped)** | Zustand 5 per-tree Provider | Item keranjang sementara, step checkout aktif, draft kota | `createStore` + React `createContext` + `useRef` |
| **Ephemeral Local State** | State lokal komponen | Input teks sementara, status tooltip, modal konfirmasi | `useState` / `useReducer` di dalam Client island |

```mermaid
flowchart TD
    Q["Data baru muncul di fitur NusaMarket"] --> C1{"Perlu dibagikan lewat tautan atau di-crawl SEO?"}
    C1 -->|"Ya"| URL["URL searchParams atau HTTP Cookie"]
    C1 -->|"Tidak"| C2{"Merupakan data otoritatif bisnis dari backend?"}
    C2 -->|"Ya"| SRV["Server State melalui DAL (server-only)"]
    C2 -->|"Tidak"| C3{"Dipakai lintas banyak Client Component dalam subtree?"}
    C3 -->|"Ya"| STORE["Zustand 5 per-tree Store Context Provider"]
    C3 -->|"Tidak"| LOCAL["Local state (useState atau useReducer)"]
```

Alur keputusan ini menahan bundle JavaScript tetap ramping dan mencegah duplikasi state antara URL dan memori client. Nilai turunan seperti subtotal juga bukan state terpisah, melainkan [derived state](../../../05-lampiran/glosarium.md#derived-state) yang dihitung langsung saat render dengan fungsi murni.

### Mengapa global singleton Zustand berbahaya di SSR

Tutorial React klasik kerap memanggil `create<CartState>(...)` di top-level file lalu mengimpor `useCartStore` dari komponen mana saja. Pada SPA murni di browser, pola singleton itu aman berkat [site isolation](../../../05-lampiran/glosarium.md#site-isolation)—tiap tab menjalankan proses JavaScript sendiri.

Di server Next.js (`next start`), satu proses Node.js melayani banyak HTTP request sekaligus dan module cache ES **dipakai bersama lintas request**. Jika sebuah komponen memutasi singleton store selama SSR, data itu menetap di memori worker. Ketika pembeli A dan pembeli B mengakses `https://nusamarket.test/checkout` berbarengan, HTML awal pengguna B berisiko menampilkan keranjang dan kota tujuan pengguna A—insiden kebocoran privasi yang melanggar prinsip [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

Singleton juga merusak isolasi unit test paralel: kasus uji kedua bisa mewarisi sisa state kasus pertama jika lupa di-reset di `afterEach`. Factory store yang terikat pada pohon React menyelesaikan kedua masalah secara struktural.

### Arsitektur per-tree Store Context Provider di Zustand 5

Kita memadukan tiga primitif agar isolasi SSR tetap disertai efisiensi subscription atomik: `createStore` dari `zustand/vanilla`, `useRef`, dan React `createContext`.

- **`createStore` (`zustand/vanilla`)** bertindak sebagai factory murni yang mengembalikan store API (`getState`, `setState`, `subscribe`) per pemanggilan dan menerima `initialItems` dari Server Component.
- **`useRef<CheckoutStoreApi | null>(null)`** membuat store tepat satu kali per pohon komponen—tidak dibuat ulang saat provider re-render, sekaligus terpisah antara request A dan request B pada SSR.
- **`createContext`** menyalurkan referensi store yang konstan ke subtree Client. Context value tidak berubah saat state internal store berganti, sehingga hanya komponen dengan `useStore(store, selector)` yang re-render saat irisan datanya berubah berdasarkan [referential equality](../../../05-lampiran/glosarium.md#referential-equality).

```mermaid
sequenceDiagram
    participant BrowserA as Browser Pengguna A
    participant BrowserB as Browser Pengguna B
    participant RSC as Server Component (page.tsx)
    participant ProvA as StoreProvider Pohon A
    participant ProvB as StoreProvider Pohon B

    BrowserA->>RSC: GET /checkout (sesi A)
    RSC->>ProvA: initialItems milik A via props
    Note over ProvA: useRef memanggil createCheckoutStore(itemsA)
    ProvA-->>BrowserA: HTML SSR khusus A (terisolasi)

    BrowserB->>RSC: GET /checkout (sesi B)
    RSC->>ProvB: initialItems milik B via props
    Note over ProvB: useRef memanggil createCheckoutStore(itemsB)
    ProvB-->>BrowserB: HTML SSR khusus B (terisolasi)

    Note over ProvA,ProvB: Memori store A dan store B tidak pernah berbagi referensi modul
```

Di TypeScript 7 strict, hook `useCheckoutStore(selector)` juga melempar `Error` eksplisit bila dipanggil di luar provider. Jika state harus bertahan lintas sub-halaman checkout saat navigasi klien (`<Link>`), taruh provider di `layout.tsx` segmen checkout; jika hanya untuk satu halaman, taruh sedekat mungkin dengan Client island agar pohon di atasnya tetap nol JavaScript.

### Memodelkan alur checkout dengan Finite State Machine

Checkout QRIS NusaMarket memiliki urutan ketat: `cart` → `shipping` → `qris_pending` → `paid` (terminal) atau `expired` (dapat kembali ke keranjang atau retry pada Latihan 3). Dengan properti datar dan boolean terpisah, TypeScript tidak dapat menjamin bahwa `invoiceId` hanya ada setelah invoice terbit atau `totalIdr` baru final saat lunas.

Model [FSM](../../../05-lampiran/glosarium.md#fsm) berbasis [discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) mengunci kontrak tersebut pada waktu compile. Properti literal `step` menjadi pembeda sehingga di cabang `case 'paid'`, hanya `step`, `invoiceId`, dan `totalIdr` yang dapat diakses.

```mermaid
stateDiagram-v2
    [*] --> cart
    cart --> shipping: PROCEED_TO_SHIPPING (items > 0)
    shipping --> qris_pending: SUBMIT_SHIPPING (city valid)
    shipping --> cart: RESET_TO_CART
    qris_pending --> paid: CONFIRM_QRIS_PAID
    qris_pending --> expired: EXPIRE_QRIS
    expired --> cart: RESET_TO_CART
    paid --> [*]
```

Seluruh transisi dikelola satu [pure function](../../../05-lampiran/glosarium.md#pure-function) `transitionCheckout(state, event)` yang immutable ([immutability](../../../05-lampiran/glosarium.md#immutability)) dan bebas efek samping. Event ilegal—seperti `CONFIRM_QRIS_PAID` saat masih di `cart`—mengembalikan referensi `state` lama (no-op) sehingga Zustand pun melewati re-render yang tidak perlu. Cabang `default` berbasis `never` memaksa compiler menolak union baru yang belum tertangani.

Seluruh nominal uang disimpan sebagai integer Rupiah (`priceIdr`, `totalIdr`) tanpa floating-point (`BR-02`), lalu diformat di tampilan memakai `Intl.NumberFormat`:

```ts
const formatRupiah = (amountIdr: number): string =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountIdr);

// formatRupiah(170000) -> "Rp 170.000"
```

Jangan menyimpan string terformat seperti `"Rp 170.000"` di dalam store karena menyulitkan aritmetika dan pengujian.

### Hydration safety dan persistence draft di localStorage

Menyimpan draft kota tujuan ke `localStorage` di Next.js rawan memicu [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch). Server Node.js tidak memiliki `window` maupun `localStorage`, sehingga HTML awal selalu memakai nilai default (misalnya `'Bandung'`). Bila `createCheckoutStore` langsung membaca `localStorage` secara sinkron saat render pertama di browser, nilainya (misalnya `'Yogyakarta'`) tidak cocok dengan HTML server saat [hydration](../../../05-lampiran/glosarium.md#hydration), sehingga React menampilkan peringatan dan berpotensi mereset subtree DOM.

Tiga aturan menjaga persistence tetap aman:

1. **Inisialisasi deterministik:** server dan render pertama browser memakai nilai awal identik dari props Server Component.
2. **Baca `localStorage` di `useEffect`:** sinkronisasi dijalankan setelah mount dan hydration selesai.
3. **Bungkus dengan `try/catch` dan validasi:** mode privat atau kuota penuh dapat melempar error, dan payload storage selalu diperlakukan sebagai `unknown` serta dilarang menyimpan token, NIK, atau harga resmi (`BR-01`, `BR-04`, `UU PDP`).

Selain itu, jika provider memperbarui `hydratedCityDraft` di `useEffect`, input yang menyalin nilai itu sekali saja ke `useState(hydratedCityDraft)` tidak akan ikut tersinkron; ikat input langsung ke `hydratedCityDraft` dan `setCityDraft` agar hanya ada satu sumber kebenaran.

```ts
// Ilustrasi pembacaan & penyimpanan draft aman hydration dan berversi
const DRAFT_KEY = 'nusamarket.checkout.draft.v1';

interface CheckoutDraftV1 {
  readonly version: 1;
  readonly city: string;
}

export function readCityDraftSafely(): string | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'version' in parsed &&
      parsed.version === 1 &&
      'city' in parsed &&
      typeof parsed.city === 'string' &&
      parsed.city.trim().length >= 2
    ) {
      return parsed.city.trim();
    }
    return null;
  } catch {
    return null;
  }
}
```

Menyematkan nomor versi (`v1`) pada kunci dan payload memudahkan Anda mengganti skema draft di rilis mendatang tanpa merusak browser pengguna lama yang masih menyimpan format lama.

### Legacy Bridge Note

Aplikasi Next.js **Pages Router** (`pages/`) lama umumnya mengandalkan `getServerSideProps`, `next-redux-wrapper` dengan action `HYDRATE`, `next/head`, CSS modules legacy, serta polling status pembayaran memakai `setInterval` di client. Pendekatan itu menyerialisasi ulang pohon state ke `__NEXT_REDUX_WRAPPER_HYDRATE__` dan menarik Redux ke bundle browser bahkan untuk halaman katalog statis.

Di Next.js 16 App Router, jalur migrasinya langsung dan bertahap:

- **Dari `getServerSideProps` + `HYDRATE` ke props RSC:** ambil data di Server Component melalui DAL (`"server-only"`), lalu oper DTO publik sebagai `initialItems` ke `<CheckoutStoreProvider>`.
- **Dari global Redux reducer ke FSM + Zustand per-tree:** pindahkan katalog dan editorial ke server cache (`"use cache"`), filter ke `searchParams`, dan sisakan hanya alur checkout interaktif di Zustand per-tree.
- **Dari polling `setInterval` ke SSE:** ganti polling berkala di `useEffect` dengan Route Handler Server-Sent Events yang memicu `CONFIRM_QRIS_PAID` atau `EXPIRE_QRIS` secara event-driven.
- **Migrasi Strangler Fig:** gunakan adapter murni seperti `extractInitialCartFromLegacyHydrate` (Latihan 4) untuk memvalidasi snapshot legacy menjadi `initialItems` bersih bagi rute `/checkout` baru selama kedua router berjalan berdampingan.

## Praktik

Pada bagian ini kita menelusuri implementasi nyata yang berada di folder `./kode/`. Proyek ini berjalan di atas **Next.js `16.5.1`**, **React `19.3.1`**, **Zustand `5.1.0`**, **TypeScript `7.0.2`**, dan **Vitest `5.1.2`** dengan lingkungan pengujian `jsdom`. Struktur utamanya sengaja dibuat ringkas agar batas antara logika domain murni (`src/lib/`), pabrik store (`src/store/`), pembungkus Client Context (`src/components/`), dan titik masuk Server Component (`src/app/`) terlihat jelas tanpa distraksi boilerplate.

### Langkah 1 · Memodelkan state dan transisi checkout dengan FSM

Langkah pertama selalu dimulai dari logika domain murni yang bebas ketergantungan framework. Di `src/lib/checkout-fsm.ts`, kita mendefinisikan struktur `CartLineItem`, discriminated union `CheckoutState` dengan lima fase (`cart`, `shipping`, `qris_pending`, `paid`, dan `expired`), union `CheckoutEvent`, helper murni `computeCartTotalIdr`, serta fungsi transisi `transitionCheckout`. Perhatikan bagaimana setiap objek dan array diberi penanda `readonly` agar mutasi tidak sengaja langsung ditolak oleh TypeScript 7 strict.

```ts
// File: src/lib/checkout-fsm.ts
export interface CartLineItem {
  readonly id: string;
  readonly name: string;
  readonly priceIdr: number;
  readonly quantity: number;
}

export type CheckoutState =
  | { readonly step: 'cart'; readonly items: readonly CartLineItem[] }
  | {
      readonly step: 'shipping';
      readonly items: readonly CartLineItem[];
      readonly city: string;
    }
  | {
      readonly step: 'qris_pending';
      readonly items: readonly CartLineItem[];
      readonly city: string;
      readonly invoiceId: string;
    }
  | {
      readonly step: 'paid';
      readonly invoiceId: string;
      readonly totalIdr: number;
    }
  | {
      readonly step: 'expired';
      readonly items: readonly CartLineItem[];
      readonly reason: string;
    };

export type CheckoutEvent =
  | { readonly type: 'PROCEED_TO_SHIPPING' }
  | { readonly type: 'SUBMIT_SHIPPING'; readonly city: string; readonly invoiceId: string }
  | { readonly type: 'CONFIRM_QRIS_PAID' }
  | { readonly type: 'EXPIRE_QRIS'; readonly reason: string }
  | { readonly type: 'RESET_TO_CART' };

export function computeCartTotalIdr(items: readonly CartLineItem[]): number {
  return items.reduce((sum, item) => sum + item.priceIdr * item.quantity, 0);
}

export function transitionCheckout(
  state: CheckoutState,
  event: CheckoutEvent,
): CheckoutState {
  switch (state.step) {
    case 'cart':
      if (event.type === 'PROCEED_TO_SHIPPING' && state.items.length > 0) {
        return { step: 'shipping', items: state.items, city: 'Bandung' };
      }
      return state;

    case 'shipping':
      if (event.type === 'SUBMIT_SHIPPING' && event.city.trim().length >= 2) {
        return {
          step: 'qris_pending',
          items: state.items,
          city: event.city.trim(),
          invoiceId: event.invoiceId,
        };
      }
      if (event.type === 'RESET_TO_CART') {
        return { step: 'cart', items: state.items };
      }
      return state;

    case 'qris_pending':
      if (event.type === 'CONFIRM_QRIS_PAID') {
        return {
          step: 'paid',
          invoiceId: state.invoiceId,
          totalIdr: computeCartTotalIdr(state.items),
        };
      }
      if (event.type === 'EXPIRE_QRIS') {
        return {
          step: 'expired',
          items: state.items,
          reason: event.reason,
        };
      }
      return state;

    case 'expired':
      if (event.type === 'RESET_TO_CART') {
        return { step: 'cart', items: state.items };
      }
      return state;

    case 'paid':
      return state;
  }
}
```

Cermati dua guardrail penting pada fungsi ini. Pertama, `PROCEED_TO_SHIPPING` hanya berhasil bila `state.items.length > 0`, dan `SUBMIT_SHIPPING` hanya menerima nama kota setelah di-trim minimal dua karakter. Kedua, fase `paid` bersifat terminal: seluruh event yang masuk setelah status lunas akan mengembalikan `state` apa adanya tanpa mengubah nominal `totalIdr` ataupun `invoiceId`. Karena tidak ada impor React maupun Next.js sama sekali di file ini, Anda dapat menggunakan ulang logika yang sama di unit test cepat, Route Handler, maupun Server Action validasi.

### Langkah 2 · Membangun factory Zustand store per-tree

Berikutnya, kita membungkus state FSM ke dalam factory store Zustand vanilla pada `src/store/checkout-store.ts`. Perhatikan impor `createStore` dari `zustand/vanilla`, bukan `create` dari `zustand`. Modul ini sengaja **tidak** mengekspor instance store apa pun—hanya fungsi `createCheckoutStore` beserta definisi tipenya.

```ts
// File: src/store/checkout-store.ts
import { createStore } from 'zustand/vanilla';
import {
  type CartLineItem,
  type CheckoutEvent,
  type CheckoutState,
  transitionCheckout,
} from '../lib/checkout-fsm';

export interface CheckoutStoreState {
  readonly machine: CheckoutState;
  readonly hydratedCityDraft: string;
  readonly setCityDraft: (city: string) => void;
  readonly addItem: (item: CartLineItem) => void;
  readonly dispatch: (event: CheckoutEvent) => void;
}

export type CheckoutStoreApi = ReturnType<typeof createCheckoutStore>;

export function createCheckoutStore(initialItems: readonly CartLineItem[]) {
  return createStore<CheckoutStoreState>((set) => ({
    machine: {
      step: 'cart',
      items: initialItems,
    },
    hydratedCityDraft: 'Bandung',
    setCityDraft: (city) => set({ hydratedCityDraft: city }),
    addItem: (item) =>
      set((prev) => {
        if (prev.machine.step !== 'cart') return prev;
        return {
          machine: {
            step: 'cart',
            items: [...prev.machine.items, item],
          },
        };
      }),
    dispatch: (event) =>
      set((prev) => ({
        machine: transitionCheckout(prev.machine, event),
      })),
  }));
}
```

Aksi `addItem` ikut menghormati invarian FSM: bila pengguna sudah meninggalkan tahap `cart` (`prev.machine.step !== 'cart'`), panggilan `addItem` mengembalikan `prev` sehingga keranjang yang sedang menunggu pembayaran QRIS tidak berubah diam-diam. Sementara itu, `hydratedCityDraft` diinisialisasi dengan konstanta deterministik `'Bandung'` agar hasil render server dan render pertama client selalu identik.

### Langkah 3 · Membungkus subtree Client dengan CheckoutStoreProvider

Di `src/components/checkout-store-provider.tsx`, kita menandai batas Client Component dengan direktif `'use client'`, membuat Context bertipe `CheckoutStoreApi | null`, menginisialisasi store secara lazy melalui `useRef`, serta membaca draft kota dari `localStorage` hanya di dalam `useEffect` pasca-mount.

```tsx
// File: src/components/checkout-store-provider.tsx
'use client';

import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { CartLineItem } from '../lib/checkout-fsm';
import {
  type CheckoutStoreApi,
  type CheckoutStoreState,
  createCheckoutStore,
} from '../store/checkout-store';

const CheckoutStoreContext = createContext<CheckoutStoreApi | null>(null);
const DRAFT_KEY = 'nusamarket.checkout.city';

export function CheckoutStoreProvider({
  initialItems,
  children,
}: {
  initialItems: readonly CartLineItem[];
  children: ReactNode;
}) {
  const storeRef = useRef<CheckoutStoreApi | null>(null);
  if (!storeRef.current) {
    storeRef.current = createCheckoutStore(initialItems);
  }

  useEffect(() => {
    try {
      const savedCity = window.localStorage.getItem(DRAFT_KEY);
      if (savedCity && savedCity.trim().length > 0) {
        storeRef.current?.getState().setCityDraft(savedCity);
      }
    } catch {
      // Abaikan saat storage tidak tersedia.
    }
  }, []);

  return (
    <CheckoutStoreContext.Provider value={storeRef.current}>
      {children}
    </CheckoutStoreContext.Provider>
  );
}

export function useCheckoutStore<T>(selector: (state: CheckoutStoreState) => T): T {
  const store = useContext(CheckoutStoreContext);
  if (!store) {
    throw new Error('useCheckoutStore wajib dipakai di dalam CheckoutStoreProvider.');
  }
  return useStore(store, selector);
}
```

Hook `useCheckoutStore` memakai generic `<T>` sehingga tipe nilai balik otomatis mengikuti ekspresi selector yang diberikan komponen pemanggil. Jika komponen mencoba mengakses store di luar `CheckoutStoreProvider`, error eksplisit langsung muncul sehingga bug lupa membungkus provider tidak pernah bersembunyi di balik `undefined`.

### Langkah 4 · Menyambungkan Server Component ke pulau Client interaktif

File `src/app/layout.tsx` dan `src/app/page.tsx` tetap berstatus **Server Component** tanpa direktif `'use client'`. `RootLayout` menetapkan metadata halaman dan atribut bahasa `lang="id"`, sedangkan `HomePage` menyiapkan data awal `INITIAL_CART` (dalam aplikasi penuh diambil dari DAL `"server-only"` atau session cart database) lalu meneruskannya sebagai props serializable ke `CheckoutStoreProvider`.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 08 Next.js — Client State & State Machine',
  description: 'Per-tree Zustand 5 Store Context Provider dan Checkout FSM NusaMarket',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

```tsx
// File: src/app/page.tsx
import { CheckoutStepper } from '../components/checkout-stepper';
import { CheckoutStoreProvider } from '../components/checkout-store-provider';
import type { CartLineItem } from '../lib/checkout-fsm';

const INITIAL_CART: readonly CartLineItem[] = [
  { id: 'NM-101', name: 'Kopi Arabika Gayo 250g', priceIdr: 85000, quantity: 2 },
];

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Checkout Bertahap (M08)</h1>
      <CheckoutStoreProvider initialItems={INITIAL_CART}>
        <CheckoutStepper />
      </CheckoutStoreProvider>
    </main>
  );
}
```

Dengan menempatkan provider di dalam `<main>` tepat membungkus `CheckoutStepper`, elemen statis `<h1>` dan seluruh struktur tata letak server di atasnya tetap di-render murni di server.

### Langkah 5 · Merender tahapan checkout berdasarkan FSM di CheckoutStepper

Komponen Client `src/components/checkout-stepper.tsx` membaca irisan `machine`, `hydratedCityDraft`, dan `dispatch` melalui selector terpisah. Karena setiap cabang JSX dikawal oleh pengecekan literal `machine.step === '...'`, TypeScript memastikan tampilan tombol dan pesan hanya mengakses properti yang sah untuk tahap tersebut.

```tsx
// File: src/components/checkout-stepper.tsx
'use client';

import { useState } from 'react';
import { computeCartTotalIdr } from '../lib/checkout-fsm';
import { useCheckoutStore } from './checkout-store-provider';

export function CheckoutStepper() {
  const machine = useCheckoutStore((s) => s.machine);
  const hydratedCityDraft = useCheckoutStore((s) => s.hydratedCityDraft);
  const dispatch = useCheckoutStore((s) => s.dispatch);
  const [cityInput, setCityInput] = useState(hydratedCityDraft);

  return (
    <section data-testid="checkout-stepper">
      <p data-testid="fsm-step">Tahap aktif: {machine.step}</p>

      {machine.step === 'cart' && (
        <div>
          <p>Total sementara: Rp {computeCartTotalIdr(machine.items).toLocaleString('id-ID')}</p>
          <button
            type="button"
            onClick={() => dispatch({ type: 'PROCEED_TO_SHIPPING' })}
          >
            Lanjut ke Pengiriman
          </button>
        </div>
      )}

      {machine.step === 'shipping' && (
        <div>
          <label htmlFor="city-input">Kota Tujuan</label>
          <input
            id="city-input"
            value={cityInput}
            onChange={(e) => setCityInput(e.target.value)}
          />
          <button
            type="button"
            onClick={() =>
              dispatch({
                type: 'SUBMIT_SHIPPING',
                city: cityInput,
                invoiceId: 'INV-NM-001',
              })
            }
          >
            Buat Tagihan QRIS
          </button>
        </div>
      )}

      {machine.step === 'qris_pending' && (
        <div>
          <p>
            Invoice {machine.invoiceId} untuk pengiriman ke {machine.city} menunggu pembayaran.
          </p>
          <button
            type="button"
            onClick={() => dispatch({ type: 'CONFIRM_QRIS_PAID' })}
          >
            Konfirmasi QRIS Lunas
          </button>
        </div>
      )}

      {machine.step === 'paid' && (
        <p data-testid="paid-banner">
          Pembayaran {machine.invoiceId} lunas: Rp {machine.totalIdr.toLocaleString('id-ID')}
        </p>
      )}

      {machine.step === 'expired' && (
        <div>
          <p>Tagihan kedaluwarsa: {machine.reason}</p>
          <button type="button" onClick={() => dispatch({ type: 'RESET_TO_CART' })}>
            Kembali ke Keranjang
          </button>
        </div>
      )}
    </section>
  );
}
```

Sebagai catatan teknis yang berguna untuk proyek nyata: pada demo minimal di atas, `useState(hydratedCityDraft)` mengambil nilai awal `'Bandung'` saat komponen pertama kali di-mount. Apabila Anda ingin nilai dari `localStorage` yang baru dibaca di `useEffect` milik provider langsung muncul di kotak input kota, ikat `<input>` langsung ke `hydratedCityDraft` dan `setCityDraft` milik store (lihat pembahasan di bagian Kesalahan umum).

### Langkah 6 · Menulis pengujian isolasi store dan alur checkout

Pengujian di `test/checkout-store-fsm.test.tsx` memverifikasi tiga jaminan utama modul ini: event ilegal ditolak oleh `transitionCheckout`, dua pohon `CheckoutStoreProvider` yang di-render berdampingan memiliki instance store yang terisolasi sepenuhnya, dan interaksi pengguna nyata melewati alur `cart` → `shipping` → `qris_pending` → `paid` menghasilkan banner invoice dan total Rupiah yang akurat.

```tsx
// File: test/checkout-store-fsm.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CheckoutStepper } from '../src/components/checkout-stepper';
import {
  CheckoutStoreProvider,
  useCheckoutStore,
} from '../src/components/checkout-store-provider';
import { transitionCheckout, type CheckoutState } from '../src/lib/checkout-fsm';

afterEach(() => {
  cleanup();
});

function ProbeTree({ label }: { label: string }) {
  const count = useCheckoutStore((s) =>
    s.machine.step === 'paid' ? 0 : s.machine.items.length,
  );
  const addItem = useCheckoutStore((s) => s.addItem);

  return (
    <div>
      <span data-testid={`count-${label}`}>{count}</span>
      <button
        type="button"
        onClick={() =>
          addItem({ id: 'NM-999', name: 'Tenun Sikka', priceIdr: 420000, quantity: 1 })
        }
      >
        Tambah-{label}
      </button>
    </div>
  );
}

describe('Modul 08 Next.js — Per-Tree Zustand Store & Checkout FSM', () => {
  it('mencegah impossible state melalui transitionCheckout', () => {
    const initial: CheckoutState = {
      step: 'cart',
      items: [{ id: 'NM-101', name: 'Kopi Gayo', priceIdr: 85000, quantity: 1 }],
    };

    const illegal = transitionCheckout(initial, { type: 'CONFIRM_QRIS_PAID' });
    expect(illegal.step).toBe('cart');

    const shipping = transitionCheckout(initial, { type: 'PROCEED_TO_SHIPPING' });
    expect(shipping.step).toBe('shipping');
  });

  it('mengisolasi instance Zustand per pohon Provider agar tidak bocor antar-request', async () => {
    const user = userEvent.setup();
    render(
      <>
        <CheckoutStoreProvider
          initialItems={[{ id: 'A', name: 'Kopi', priceIdr: 50000, quantity: 1 }]}
        >
          <ProbeTree label="A" />
        </CheckoutStoreProvider>
        <CheckoutStoreProvider
          initialItems={[{ id: 'B', name: 'Teh', priceIdr: 30000, quantity: 1 }]}
        >
          <ProbeTree label="B" />
        </CheckoutStoreProvider>
      </>,
    );

    await user.click(screen.getByRole('button', { name: 'Tambah-A' }));
    expect(screen.getByTestId('count-A').textContent).toBe('2');
    expect(screen.getByTestId('count-B').textContent).toBe('1');
  });

  it('menjalankan alur checkout bertahap cart -> shipping -> qris_pending -> paid', async () => {
    const user = userEvent.setup();
    render(
      <CheckoutStoreProvider
        initialItems={[{ id: 'NM-101', name: 'Kopi Gayo', priceIdr: 85000, quantity: 2 }]}
      >
        <CheckoutStepper />
      </CheckoutStoreProvider>,
    );

    await user.click(screen.getByRole('button', { name: /lanjut ke pengiriman/i }));
    expect(screen.getByTestId('fsm-step').textContent).toContain('shipping');

    await user.click(screen.getByRole('button', { name: /buat tagihan qris/i }));
    expect(screen.getByTestId('fsm-step').textContent).toContain('qris_pending');

    await user.click(screen.getByRole('button', { name: /konfirmasi qris lunas/i }));
    expect(screen.getByTestId('paid-banner').textContent).toContain('INV-NM-001');
    expect(screen.getByTestId('paid-banner').textContent).toContain('170.000');
  });
});
```

### Menjalankan dan menguji

Jalankan perintah berikut dari dalam direktori `kode/` untuk memasang dependensi, memeriksa build, dan menjalankan test Vitest:

```powershell
cd kode
pnpm install --frozen-lockfile
pnpm run build
pnpm run typecheck
pnpm test
```

Keluaran `pnpm test` yang diharapkan di `kode/`:

```text
 RUN  v5.1.2 .../08-client-state-dan-state-machine/kode

 ✓ test/checkout-store-fsm.test.tsx (3 tests) 270ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

Untuk memverifikasi keseluruhan modul sekaligus—mulai dari versi Node.js & pnpm, `next build`, `tsc --noEmit`, dan `vitest run` di `kode/` serta seluruh `solusi/latihan-1..4/`, hingga kelengkapan header `File:`, bebas UTF-8 BOM/NUL, `pnpm-lock.yaml`, dan keberadaan pola per-tree Zustand—jalankan skrip verifikasi PowerShell dari folder `kode/`:

```powershell
pwsh -NoProfile -File .\uji.ps1
```

Keluaran ringkas yang diharapkan saat seluruh tujuh pemeriksaan lulus:

```text
=== Menguji Modul 08 Next.js · Client State & State Machine ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Per-tree Zustand Store Context & Checkout FSM terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 08 Next.js).
```

## Konvensi & best practice production

Ketika pola per-tree store dan FSM dibawa dari demo belajar ke aplikasi production seperti NusaMarket, ada beberapa konvensi yang menjaga performa render, keamanan transaksi, dan keterbacaan jangka panjang.

1. **Gunakan selector atomik, hindari berlangganan seluruh store.** Memanggil `const state = useCheckoutStore((s) => s)` membuat komponen ikut di-render ulang setiap kali field apa pun di store berubah, termasuk perubahan `hydratedCityDraft` ketika pengguna mengetik satu huruf. Ambil hanya irisan primitif atau fungsi aksi yang benar-benar dipakai (`useCheckoutStore((s) => s.machine.step)`). Jika selector harus mengembalikan objek atau array baru dari beberapa field sekaligus, bungkus selector dengan `useShallow` dari `zustand/react/shallow` agar perbandingan dangkal mencegah loop re-render.
2. **Pisahkan data bisnis dan aksi secara jelas.** Pastikan seluruh fungsi transisi FSM tetap murni (`pure function`) di folder `lib/` atau `entities/`, sedangkan store Zustand hanya menjadi lapisan orkestrasi tipis yang memanggil `set((prev) => ({ machine: transitionCheckout(prev.machine, event) }))`. Pemisahan ini membuat kode bisa dipakai ulang baik di browser, worker pengujian, maupun validasi server tanpa menarik dependensi React.
3. **Standarkan representasi uang dan waktu.** Simpan seluruh nominal Rupiah (`priceIdr`, `subtotalIdr`, `discountIdr`, `totalIdr`) sebagai integer tanpa pecahan desimal (`BR-02`). Format tampilan selalu memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` di komponen UI. Untuk batas kedaluwarsa QRIS (`expiresAt`), kirim stempel waktu UTC ISO-8601 dari server dan konversi ke zona waktu pengguna (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) hanya saat di-render—juga setelah mount jika memakai jam lokal browser.
4. **Terapkan disiplin privasi pada `localStorage`.** Jangan pernah menyalin token autentikasi, data pribadi sensitif seperti NIK atau alamat lengkap rumah, maupun payload harga modal supplier ke `localStorage`. Batasi persistence browser hanya pada preferensi UI ringan atau draft non-sensitif berversi (misalnya nama kota tujuan), dan hapus kunci penyimpanan draft terkait ketika pengguna melakukan logout sesuai kewajiban [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).
5. **Tetapkan exhaustiveness checking pada semua transisi.** Pada codebase tim besar, tambahkan cabang `default` dengan helper `assertNever(state: never): never` di `transitionCheckout` sehingga setiap penambahan fase checkout baru di discriminated union langsung memunculkan error compile sampai seluruh penanganannya dilengkapi.
6. **Jaga kompatibilitas dengan `reactStrictMode` dan React Compiler.** Di React 19, komponen dan selector dapat dievaluasi lebih dari sekali selama development. Oleh karena itu, inisialisasi store di dalam `if (!storeRef.current)` harus bebas efek samping eksternal (tidak boleh memicu `fetch`, menulis `localStorage`, atau memodifikasi variabel global di luar ref).

> [!IMPORTANT]
> **Di production:** Validasi transisi FSM dan kalkulasi subtotal di client store hanyalah guardrail UX untuk memberi umpan balik cepat kepada pembeli. Setiap [Server Action](../../../05-lampiran/glosarium.md#server-actions) dan Route Handler checkout wajib memvalidasi ulang sesi pengguna, ketersediaan stok, harga integer Rupiah dari database (`BR-01`, `BR-02`), serta menyertakan [idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) pada pembuatan tagihan QRIS (`BR-03`) sebelum menandai pesanan sebagai `paid`. Client store tidak pernah boleh menjadi penentu apakah uang sudah benar-benar diterima.

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Jangan pernah memanggil `create(...)` di top-level module lalu memodifikasi isinya saat SSR di Next.js App Router, dan jangan membaca `window.localStorage` secara sinkron di dalam factory `createStore`. Keduanya menimbulkan bug yang sulit direproduksi di mesin lokal karena hanya meledak saat trafik konkuren tinggi atau saat HTML server di-hydrate di browser pengguna nyata.

### 1. Mengekspor Zustand global singleton di App Router

**Kode salah:**

```ts
// File: src/store/bad-cart-store.ts
import { create } from 'zustand';

export const useCartStore = create<{ items: string[]; setItems: (v: string[]) => void }>(
  (set) => ({
    items: [],
    setItems: (items) => set({ items }),
  }),
);
```

**Akibatnya:** Ketika Server Component atau Client Component yang di-SSR memodifikasi `useCartStore` di server Node.js, state itu menetap di memori modul global dan dapat terbaca oleh request pengguna berikutnya yang kebetulan mendarat di worker yang sama. Pengujian unit paralel di Vitest juga saling mencemari state antar-test.

**Kode benar:** Ekspor fungsi factory `createCheckoutStore(initialItems)` memakai `createStore` dari `zustand/vanilla`, lalu simpan instance-nya di dalam `useRef` pada Client Provider (`CheckoutStoreProvider`) dan salurkan melalui `createContext` + `useStore` seperti pada Langkah 2 dan Langkah 3.

### 2. Memodelkan fase checkout dengan banyak flag boolean (boolean soup)

**Kode salah:**

```ts
interface BadCheckoutState {
  isShipping: boolean;
  isPaying: boolean;
  isPaid: boolean;
  isExpired: boolean;
  invoiceId?: string;
  totalIdr?: number;
}
```

**Akibatnya:** Kombinasi mustahil seperti `{ isPaying: true, isPaid: true, isExpired: true }` tetap sah secara tipe TypeScript. Pengembang terpaksa menulis rantai kondisional rapuh seperti `if (isPaid && !isExpired && totalIdr !== undefined)` di puluhan tempat dan masih rawan menampilkan banner pembayaran sukses sekaligus peringatan kedaluwarsa saat event datang berdekatan.

**Kode benar:** Gunakan discriminated union `CheckoutState` dengan field literal `step` (`'cart' | 'shipping' | 'qris_pending' | 'paid' | 'expired'`) di mana setiap cabang hanya membawa properti yang valid pada fase itu, dan pindahkan seluruh perubahan fase ke fungsi murni `transitionCheckout(state, event)`.

### 3. Membaca `localStorage` secara sinkron saat inisialisasi store

**Kode salah:**

```ts
export function createBadStore() {
  const savedCity =
    typeof window !== 'undefined' ? (window.localStorage.getItem('city') ?? 'Bandung') : 'Bandung';
  return createStore(() => ({ cityDraft: savedCity }));
}
```

**Akibatnya:** Server Node.js selalu me-render `'Bandung'`, sedangkan browser pengguna yang pernah menyimpan `'Surabaya'` langsung menghasilkan `'Surabaya'` pada render pertama sebelum hydration selesai. React memicu peringatan [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch), UI berkedip, dan pada kasus yang lebih berat event listener dapat gagal menempel ke elemen DOM yang diganti ulang.

**Kode benar:** Selalu inisialisasi store dengan nilai deterministik yang identik antara server dan client, lalu baca `window.localStorage` secara aman di dalam `useEffect` (dibungkus `try/catch`) setelah komponen ter-mount di browser.

### 4. Menyalin state store ke `useState` lokal atau mengandalkan total harga client

**Kode salah:**

```tsx
const hydratedCityDraft = useCheckoutStore((s) => s.hydratedCityDraft);
const [cityInput, setCityInput] = useState(hydratedCityDraft);
// Saat submit: mengirim totalIdr dari client sebagai nominal tagihan resmi
```

**Akibatnya:** Pertama, `useState(hydratedCityDraft)` hanya membaca nilai awal saat komponen pertama kali di-mount, sehingga pembaruan draft dari `useEffect` di provider tidak pernah masuk ke kotak input. Kedua, mengirim `totalIdr` yang dihitung di browser sebagai harga resmi tagihan melanggar aturan `BR-01` dan memungkinkan pembeli memanipulasi payload HTTP untuk membayar jauh di bawah harga asli.

**Kode benar:** Untuk input yang memang harus sinkron dengan draft tersimpan, baca dan tulis langsung ke field store (`value={hydratedCityDraft}` dan `onChange={(e) => setCityDraft(e.target.value)}`). Saat membuat tagihan QRIS di server, kirim hanya daftar `{ productId, quantity }`, kode promo, kota tujuan, dan idempotency key; biarkan Server Action menghitung ulang harga akhir dari database.

## Di dunia nyata

Pada skala produksi platform consumer e-commerce dan editorial seperti NusaMarket (`nusamarket.test`), arsitektur state di modul ini langsung berhadapan dengan tiga skenario operasional yang berat.

Skenario pertama adalah **kampanye flash sale dengan ribuan request paralel** yang menembus cluster Node.js multi-worker. Pada momen puncak tersebut, hampir semua bug singleton store yang tidak terlihat selama testing satu pengguna di `localhost` langsung muncul sebagai kebocoran data lintas-sesi: pelanggan A melihat isi keranjang promo pelanggan B tepat pada HTML SSR pertama. Dengan memisahkan katalog publik ke cache server dan mengisolasi setiap checkout di dalam `CheckoutStoreProvider` per pohon render, lonjakan trafik justru aman karena server tidak menyimpan state transaksi pengguna pada scope modul global.

Skenario kedua adalah **ketidakstabilan jaringan seluler saat pembayaran QRIS sandbox (`sandbox.qris.nusamarket.test`)**. Seorang pembeli di kereta komuter mungkin mengetuk tombol "Buat Tagihan QRIS" dua kali saat koneksi 4G terputus sejenak, lalu membuka tautan checkout di tab kedua dan kembali sepuluh menit kemudian ketika tagihan sudah melewati batas waktu bayar. Dengan kombinasi FSM (`qris_pending` → `expired` atau `paid`) di client dan pemeriksaan idempotency key (`BR-03`) di backend (`api.nusamarket.test`), ketukan ganda tidak pernah melompatkan UI ke status `paid` secara prematur maupun menerbitkan dua invoice berbeda. Ketika webhook atau SSE mengirim kabar kedaluwarsa, FSM langsung mengunci tombol konfirmasi dan menawarkan alur aman kembali ke keranjang atau retry pembayaran dengan `newInvoiceId` baru.

Skenario ketiga adalah **migrasi bertahap dari Pages Router legacy**. Banyak tim produk Indonesia mengelola aplikasi e-commerce yang telah berjalan bertahun-tahun di `pages/` dengan `next-redux-wrapper`, `next/head`, dan CSS modules lama. Menghentikan pengembangan fitur selama berbulan-bulan demi menulis ulang seluruh aplikasi sekaligus hampir selalu gagal secara bisnis. Menggunakan adapter murni yang memetakan payload `__NEXT_REDUX_WRAPPER_HYDRATE__` menjadi `initialItems` bersih bagi App Router memungkinkan tim memigrasikan satu alur kritis—seperti `/checkout`—terlebih dahulu melalui pola Strangler Fig sambil mempertahankan keranjang pengguna yang masih berpindah dari halaman katalog lama.

## Latihan

Seluruh latihan berikut memiliki solusi referensi lengkap dan unit test mandiri di folder `./solusi/latihan-1` hingga `./solusi/latihan-4`. Coba kerjakan terlebih dahulu dari spesifikasi di bawah sebelum membandingkannya dengan berkas solusi.

### Latihan 1 · Klasifikasi & sanitasi state `[Dasar]`

Di [`solusi/latihan-1`](solusi/latihan-1/README.md) (`src/state-placement.ts` dan `test/state-placement.test.ts`), buat dua fungsi murni bertipe ketat:

- `classifyStateOwner(kind)` yang memetakan `'filter'`, `'catalog_price'`, `'checkout_step'`, dan `'tooltip_open'` ke `'url' | 'server' | 'client-store' | 'local'`.
- `sanitizeCatalogParams(raw)` yang menormalisasi `category` (trim + huruf kecil, fallback `'semua'`) dan mem-parse `page` menjadi integer minimal `1` (nilai kosong, negatif, atau `NaN` kembali ke `1`).

- *Kriteria selesai:* `pnpm run typecheck && pnpm test` di `solusi/latihan-1/` lulus seluruh assertion untuk klasifikasi pemilik state serta normalisasi `{ category: '  Kopi ', page: '-3' }` menjadi `{ category: 'kopi', page: 1 }`.

### Latihan 2 · Isolasi store per-tree `[Dasar]`

Di [`solusi/latihan-2`](solusi/latihan-2/README.md) (`src/isolated-cart-store.ts` dan `test/isolated-cart-store.test.ts`), implementasikan factory `createIsolatedCartStore(initialCount = 0)` berbasis `createStore` dari `zustand/vanilla` dengan properti `count` dan aksi `increment`.

- *Kriteria selesai:* Test membuat dua instance (`reqA` dengan nilai awal `1` dan `reqB` dengan nilai awal `5`), memanggil `reqA.getState().increment()`, lalu membuktikan `reqA.getState().count === 2` sementara `reqB.getState().count === 5` tanpa kebocoran state. `pnpm run typecheck && pnpm test` di `solusi/latihan-2/` lulus.

### Latihan 3 · Transisi FSM checkout dengan promo & QRIS timeout `[Menengah]`

Di [`solusi/latihan-3`](solusi/latihan-3/README.md) (`src/promo-qris-fsm.ts` dan `test/promo-qris-fsm.test.ts`), perluas discriminated union FSM menjadi `PromoCheckoutState` (`cart`, `qris_pending`, `expired`) dan `PromoCheckoutEvent` (`APPLY_PROMO`, `CREATE_QRIS`, `EXPIRE_QRIS`, `RETRY_PAYMENT`). Pastikan nilai `discountIdr` di-clamp di antara `0` dan `subtotalIdr`, dan `payableIdr` selalu berupa integer Rupiah non-negatif (`BR-02`).

- *Kriteria selesai:* Test memverifikasi penerapan diskon integer (`100000 - 15000 = 85000`), transisi `CREATE_QRIS` → `EXPIRE_QRIS` → `RETRY_PAYMENT` dengan invoice baru (`INV-2`), serta `pnpm run typecheck && pnpm test` di `solusi/latihan-3/` lulus.

### Latihan 4 · Adapter migrasi `next-redux-wrapper` `[Tantangan]`

Di [`solusi/latihan-4`](solusi/latihan-4/README.md) (`src/legacy-redux-bridge.ts` dan `test/legacy-redux-bridge.test.ts`), tulis fungsi murni `extractInitialCartFromLegacyHydrate(payload)` yang mengekstrak snapshot `{ __NEXT_REDUX_WRAPPER_HYDRATE__: { cart: { items } } }` dari aplikasi Pages Router lama menjadi array bersih `{ id, quantity, priceIdr }`. Buang item yang `qty <= 0` atau `priceIdr` bukan integer (`Number.isInteger`).

- *Kriteria selesai:* Test memfilter item tidak valid (`NM-BAD` dengan `qty: 0`), memetakan field `qty` menjadi `quantity` untuk `NM-101`, dan `pnpm run typecheck && pnpm test` di `solusi/latihan-4/` lulus.

## Ringkasan

- Penempatan state di Next.js App Router harus mengikuti sumber kebenaran: filter dan paginasi di URL `searchParams`/cookie, data bisnis resmi di Server Component/DAL (`"server-only"`), state interaktif lintas komponen di client store terisolasi, dan state kecil di `useState`/`useReducer`.
- Global singleton Zustand (`create(...)` di top-level module) berbahaya pada SSR Node.js karena memori modul dipakai bersama lintas request konkuren dan berisiko membocorkan data antar-pengguna.
- Pola standar aman SSR untuk Zustand 5 di App Router adalah **per-tree Store Context Provider**: factory `createStore` dari `zustand/vanilla`, diinisialisasi sekali melalui `useRef` di dalam `'use client'` Provider, dibagikan via React `createContext`, dan diakses memakai selector atomik lewat `useStore`.
- Memodelkan checkout bertahap sebagai Finite State Machine berbasis discriminated union menghilangkan impossible state pada compile time dan mengabaikan event ilegal secara deterministik melalui pure function `transitionCheckout`.
- Untuk menghindari hydration mismatch, render awal server dan browser harus identik memakai nilai awal deterministik; pembacaan `localStorage` hanya boleh dijalankan di dalam `useEffect` pasca-mount dengan `try/catch` dan sanitasi input.
- Seluruh nominal Rupiah disimpan sebagai integer tanpa floating-point (`BR-02`), diformat memakai `Intl.NumberFormat('id-ID', ...)` di layer UI, dan **wajib** dihitung serta divalidasi ulang di server bersama idempotency key (`BR-01`, `BR-03`).
- Migrasi dari Pages Router legacy (`next-redux-wrapper` + `HYDRATE` + polling `setInterval`) dilakukan bertahap dengan meneruskan DTO serializable dari Server Component ke Client Provider dan memanfaatkan adapter pembersih payload lama.

## Referensi resmi

- [Next.js Docs — App Router & Server/Client Composition](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Zustand Docs — Setup with Next.js (Per-Request Store)](https://zustand.docs.pmnd.rs/guides/nextjs)
- [React Docs — Preserving and Resetting State & Passing Data Deeply with Context](https://react.dev/learn/passing-data-deeply-with-context)
- [TypeScript Handbook — Narrowing & Discriminated Unions](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions)
- [Vitest Guide — Testing Components & Environments](https://vitest.dev/guide/)
- [MDN Web Docs — `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)

## Checkpoint capstone

- [x] Alur checkout bertahap memakai Zustand 5 per-tree Store Context Provider dan Finite State Machine (`cart` → `qris_pending` → `paid`) bebas hydration mismatch disiapkan pada [Capstone NusaMarket Milestone M2](../../capstone-nusamarket/README.md).
- [ ] Seluruh transaksi checkout final memverifikasi ulang harga integer Rupiah (`BR-01`, `BR-02`), stok, serta idempotency key QRIS (`BR-03`) di sisi server tanpa mempercayai nilai total dari client store.

---

← [07 · Asynchronous UI & concurrent patterns](../../bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) →
