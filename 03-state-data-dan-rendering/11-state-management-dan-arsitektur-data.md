# Bab 11: State Management & Arsitektur Data

> **Bagian:** 03 — State, Data Layer, UI & Rendering Lanjut | **Level:** Menengah → Architect | **Prasyarat:** [Bab 06](../02-core-side-by-side/06-reactivity-rendering-dan-lifecycle.md), [Bab 10](../02-core-side-by-side/10-asynchronous-programming-dan-rxjs-vs-async.md) | **Estimasi Baca:** 50 menit

[Daftar Isi](../README.md) | [← Bab 10: Async Programming & RxJS vs Async/Await](../02-core-side-by-side/10-asynchronous-programming-dan-rxjs-vs-async.md) | [Bab Berikutnya: Integrasi API, Realtime & Backend →](./12-integrasi-api-realtime-dan-backend.md)

---

## Kesalahan Terbesar Tim Frontend: "Semua Hal Masuk ke Global Store"

Selama bertahun-tahun, tim frontend memperlakukan Redux atau NgRx sebagai tempat sampah serbaguna: data katalog dari server, state modal terbuka/tertutup, filter halaman, dan isi draft form seluruhnya disatukan dalam satu global store. Hasilnya adalah ribuan baris boilerplate hanya untuk fetch data API yang sebenarnya sudah disediakan jauh lebih baik oleh *Server Cache* dan *URL Router*.

Arsitek modern memulai dari **Taksonomi State**: membedakan 5 jenis state berdasarkan kepemilikan dan masa hidupnya.

```mermaid
flowchart TD
    ST["Taksonomi State Frontend"]
    ST --> L["1. Local UI State (Modal, Dropdown, Accordion) -> useState / signal()"]
    ST --> U["2. URL / Navigation State (Page, Filter, Tab, ID) -> Router Search Params"]
    ST --> F["3. Form State (Draft, Dirty, Errors) -> RHF / Typed Reactive Forms"]
    ST --> SC["4. Server Cache State (API Entities, Stale, Retry) -> TanStack Query / httpResource"]
    ST --> GC["5. Shared Client App State (Cart, Auth Session, Theme, Multi-Pane Layout) -> Zustand / RTK / SignalStore / NgRx"]
```

---

## 1. Finite State Machines (Membuat Impossible States Mustahil)

Sebelum memilih library store, perbaiki dulu **bentuk state-nya**. Untuk alur kompleks (misal proses pembayaran atau *upload KYC*), pemodelan dengan boolean terpisah (`isLoading`, `isSuccess`, `isVerifying`, `hasError`) hampir pasti memicu bug kombinasi mustahil.

Menggunakan **Finite State Machine (FSM)** (baik lewat *Discriminated Union + Reducer* ataupun library **XState** untuk alur bercabang ekstrem) memaksa transisi hanya berjalan lewat event yang sah:

```typescript
// Model FSM untuk proses transaksi pembayaran
export type CheckoutFlowState =
  | { step: "draft"; cartCount: number }
  | { step: "validating_stock" }
  | { step: "awaiting_payment"; paymentUrl: string; expiresAt: number }
  | { step: "settled"; transactionId: string }
  | { step: "failed"; reason: string; retryable: boolean };

export type CheckoutAction =
  | { type: "START_CHECKOUT" }
  | { type: "PAYMENT_CREATED"; paymentUrl: string; expiresAt: number }
  | { type: "PAYMENT_CONFIRMED"; transactionId: string }
  | { type: "FAIL"; reason: string; retryable: boolean }
  | { type: "RESET" };
```

---

## 2. Implementasi React 19+: `useReducer`, Zustand & Redux Toolkit (RTK)

### 2.1 `useReducer` + Context (Untuk Subtree Terisolasi)

Cocok ketika state kompleks hanya hidup di satu fitur (misalnya *Interactive Table Builder* atau *Checkout Wizard*). Tidak membutuhkan library tambahan dan sangat mudah di-test karena reducer adalah *pure function*.

### 2.2 Zustand (Pilihan Utama Client State Modern di React)

**Zustand** populer di ekosistem React modern karena sangat ringan (~1 KB), tidak membutuhkan `<Provider>` pembungkus global (kecuali jika perlu SSR isolation per request), dan mendukung **atomic selectors** agar komponen hanya re-render saat irisan state yang dibaca benar-benar berubah.

```tsx
// cart.store.ts (Zustand dengan TypeScript & Atomic Selectors)
import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";

export interface CartItem {
  productId: string;
  name: string;
  priceIDR: number;
  qty: number;
}

interface CartStoreState {
  items: CartItem[];
  couponCode: string | null;
  addItem: (item: Omit<CartItem, "qty">) => void;
  updateQty: (productId: string, qty: number) => void;
  applyCoupon: (code: string | null) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartStoreState>()(
  devtools(
    persist(
      (set) => ({
        items: [],
        couponCode: null,
        addItem: (newItem) =>
          set(
            (state) => {
              const existing = state.items.find((i) => i.productId === newItem.productId);
              if (existing) {
                return {
                  items: state.items.map((i) =>
                    i.productId === newItem.productId ? { ...i, qty: i.qty + 1 } : i
                  ),
                };
              }
              return { items: [...state.items, { ...newItem, qty: 1 }] };
            },
            false,
            "cart/addItem"
          ),
        updateQty: (productId, qty) =>
          set(
            (state) => ({
              items:
                qty <= 0
                  ? state.items.filter((i) => i.productId !== productId)
                  : state.items.map((i) =>
                      i.productId === productId ? { ...i, qty } : i
                    ),
            }),
            false,
            "cart/updateQty"
          ),
        applyCoupon: (couponCode) => set({ couponCode }, false, "cart/applyCoupon"),
        clearCart: () => set({ items: [], couponCode: null }, false, "cart/clearCart"),
      }),
      {
        name: "nusamarket-cart",
        // Hanya simpan data murni ke storage, bukan fungsi actions!
        partialize: (state) => ({ items: state.items, couponCode: state.couponCode }),
      }
    )
  )
);

// Atomic selectors: komponen Header hanya re-render saat total jumlah item berubah!
export const useCartTotalQty = () =>
  useCartStore((state) => state.items.reduce((sum, item) => sum + item.qty, 0));
```

### 2.3 Redux Toolkit (RTK): Kapan Masih Menjadi Pilihan Tepat?

**Redux Toolkit** (dengan `createSlice` berbasis Immer + `configureStore` + middleware listener) tetap relevan untuk aplikasi enterprise React dengan **tim besar (15+ engineer)** yang membutuhkan:
- Arsitektur **Event-Driven / CQRS-like** ketat (satu action memicu banyak slice merespons sekaligus).
- Time-travel debugging & audit log seluruh aksi user.
- Struktur yang seragam lintas banyak tim fitur. *(Catatan: Jika memakai RTK dan belum memakai TanStack Query, RTK Query dapat sekaligus menangani server caching).*

---

## 3. Implementasi Angular v19+: Signal Service, NgRx SignalStore & NgRx Store

Angular v19+ memiliki tiga tingkatan manajemen state yang progresif — pilih tingkat paling sederhana yang memenuhi kebutuhan:

### 3.1 Encapsulated Signal Service (Standar Minimalis 70% Fitur)

Tidak perlu library eksternal; cukup service DI dengan private writable `signal`, public `.asReadonly()`, dan `computed()`!

```typescript
// cart-state.service.ts
import { Injectable, computed, signal } from "@angular/core";

export interface CartItem {
  productId: string;
  name: string;
  priceIDR: number;
  qty: number;
}

@Injectable({ providedIn: "root" })
export class CartStateService {
  // Private writable signals: komponen luar TIDAK BISA melakukan mutasi liar!
  private readonly _items = signal<readonly CartItem[]>([]);
  private readonly _couponCode = signal<string | null>(null);

  // Public readonly signals
  readonly items = this._items.asReadonly();
  readonly couponCode = this._couponCode.asReadonly();

  readonly totalQty = computed(() =>
    this._items().reduce((acc, item) => acc + item.qty, 0)
  );
  readonly subtotalIDR = computed(() =>
    this._items().reduce((acc, item) => acc + item.priceIDR * item.qty, 0)
  );

  addItem(item: Omit<CartItem, "qty">): void {
    this._items.update((list) => {
      const idx = list.findIndex((i) => i.productId === item.productId);
      if (idx === -1) return [...list, { ...item, qty: 1 }];
      return list.map((entry, i) =>
        i === idx ? { ...entry, qty: entry.qty + 1 } : entry
      );
    });
  }

  clear(): void {
    this._items.set([]);
    this._couponCode.set(null);
  }
}
```

### 3.2 NgRx SignalStore (Standar Modern Skalabel di Angular v19+)

**`@ngrx/signals`** memadukan kejelasan arsitektur NgRx dengan ergonomi Signal murni tanpa boilerplate `Action`/`Reducer` berlebihan, serta mendukung komposisi modular (`withState`, `withComputed`, `withMethods`, `withEntities`, dan `rxMethod` untuk efek RxJS).

```typescript
// orders.store.ts (NgRx SignalStore)
import { computed, inject } from "@angular/core";
import { patchState, signalStore, withComputed, withMethods, withState } from "@ngrx/signals";
import { rxMethod } from "@ngrx/signals/rxjs-interop";
import { pipe, switchMap, tap, catchError, of } from "rxjs";
import { OrdersApiService, type OrderSummary } from "./orders-api.service";

interface OrdersState {
  orders: OrderSummary[];
  filterStatus: "ALL" | "PENDING_APPROVAL" | "APPROVED";
  isLoading: boolean;
  error: string | null;
}

const initialState: OrdersState = {
  orders: [],
  filterStatus: "ALL",
  isLoading: false,
  error: null,
};

export const OrdersStore = signalStore(
  // Bisa di-provide di 'root' atau hanya di level route/komponen fitur!
  { providedIn: "root" },
  withState(initialState),
  withComputed(({ orders, filterStatus }) => ({
    filteredOrders: computed(() => {
      const status = filterStatus();
      return status === "ALL"
        ? orders()
        : orders().filter((o) => o.status === status);
    }),
    pendingCount: computed(
      () => orders().filter((o) => o.status === "PENDING_APPROVAL").length
    ),
  })),
  withMethods((store, ordersApi = inject(OrdersApiService)) => ({
    setFilter(filterStatus: OrdersState["filterStatus"]): void {
      patchState(store, { filterStatus });
    },
    // Mengintegrasikan RxJS switchMap secara bersih ke dalam SignalStore!
    loadByTenant: rxMethod<string>(
      pipe(
        tap(() => patchState(store, { isLoading: true, error: null })),
        switchMap((tenantId) =>
          ordersApi.fetchByTenant(tenantId).pipe(
            tap((orders) => patchState(store, { orders, isLoading: false })),
            catchError(() => {
              patchState(store, { isLoading: false, error: "Gagal memuat daftar order." });
              return of([]);
            })
          )
        )
      )
    ),
  }))
);
```

### 3.3 NgRx Global Store + Effects (Full Redux / Event-Driven Enterprise)

Berbeda dengan SignalStore yang *method-driven*, **NgRx Store klasik (`Store`, `createActionGroup`, `createReducer`, `Effects`)** tetap sangat berharga untuk sistem perbankan/ERP raksasa di mana:
- Satu peristiwa domain (misal `[Approval] Transaction Approved`) harus ditanggapi secara independen oleh 4 modul terpisah (Ledger Store, Notification Store, Audit Store, dan Analytics Effect) tanpa saling mengenal (*decoupled event bus*).
- Tim membutuhkan Redux DevTools untuk merekam urutan event dan memutar ulang state (*time-travel*).

---

## 4. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Mengambil Seluruh Store Tanpa Selector (Zustand) & Mengekspos Writable Signal Publik (Angular)

```tsx
// BAD (React Zustand): Mengambil seluruh state tanpa selector -> Komponen re-render saat field APAPUN berubah!
function CartBadgeBad() {
  const { items } = useCartStore(); // Berlangganan SELURUH object store termasuk couponCode!
  return <span>{items.length}</span>;
}

// GOOD (React Zustand): Gunakan selector primitif atau `useShallow`
function CartBadgeGood() {
  const totalQty = useCartTotalQty(); // Hanya re-render bila angka hasil reduce berubah!
  return <span>{totalQty}</span>;
}
```

```typescript
// BAD (Angular): Mengekspos writable signal langsung -> Komponen acak bisa memanggil `.set([])` secara diam-diam!
@Injectable({ providedIn: "root" })
export class AuthServiceBad {
  readonly currentUser = signal<User | null>(null); // Bahaya enkapsulasi!
}

// GOOD (Angular): Private writable + public `.asReadonly()`, mutasi hanya lewat method domain resmi!
@Injectable({ providedIn: "root" })
export class AuthServiceGood {
  private readonly _currentUser = signal<User | null>(null);
  readonly currentUser = this._currentUser.asReadonly();

  setAuthenticatedUser(user: User): void {
    this._currentUser.set(user);
  }
}
```

### Kasus 2: Menyimpan Server Cache Mentah ke Global Store Tanpa Strategi Invalidation

Menulis `fetchOrders` manual ke Redux/NgRx lalu menyimpan data di store sering berakhir dengan **data basi (*stale data*)**, duplikasi request saat dua widget memanggil action yang sama, dan bug loading state tertinggal. Pisahkan *Server Cache* ke library khusus (Bab 12: TanStack Query / `httpResource`).

---

## 5. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Redux klasik sebelum Redux Toolkit (pre-2019) memisahkan file `actionTypes.js`, `actions.js`, `reducers.js` dengan `switch/case` panjang, `Object.assign` manual, dan `connect(mapStateToProps, mapDispatchToProps)` HOC. Saat memelihara kode lama, kamu bisa memasang Redux Toolkit (`configureStore`) di sebelah kode lama karena RTK 100% kompatibel dengan reducer Redux klasik, lalu memindahkan data API bertahap ke TanStack Query atau RTK Query.
- **Angular Legacy**: Codebase Angular v10–v16 mengandalkan **Service + `BehaviorSubject`** (`private items$ = new BehaviorSubject<Item[]>([])`) serta NgRx Store versi klasik dengan `@Effect()` decorator dan `ngrx/entity` sebelum era Signals dan `createActionGroup`.

---

## 6. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih State Management Berdasarkan Skala Aplikasi & Tim

| Skala & Karakteristik Sistem | Pilihan React 19+ | Pilihan Angular v19+ | Alasan & Konsekuensi |
| :--- | :--- | :--- | :--- |
| **Aplikasi Kecil–Menengah, CRUD & Katalog** | **`useState`/`useReducer` + URL Params + TanStack Query** (tanpa global client store atau Zustand ringan) | **Signal Services (`.asReadonly()`) + Router Params + `httpResource`/TanStack Query** | Zero/minimal boilerplate, onboarding cepat, menghindari *over-engineering*. |
| **SaaS / E-Commerce Kompleks (Cart, Multi-Tab Workspace, Wizard)** | **Zustand** (client UI state) + **TanStack Query** (server state) | **NgRx SignalStore** (per fitur atau global) + `HttpClient`/TanStack Query | Pemisahan bersih client vs server state, performa tinggi, sintaks modern dan modular. |
| **Enterprise Raksasa / Perbankan (15+ Engineer, Event-Driven Lintas Domain)** | **Redux Toolkit** (+ React-Redux / RTK Query) atau **XState** untuk alur workflow regulasi | **NgRx Store + Effects** (atau kombinasi NgRx Store global + SignalStore lokal per fitur) | Menjamin *auditability*, konvensi ketat antar squad, dan decoupling event lintas fitur. |

---

## 7. Cek Pemahaman & Mini-Challenge

1. **Diagnostik Taksonomi**: Sebuah halaman e-commerce memiliki: (a) daftar produk hasil API, (b) filter kategori & halaman pagination, (c) modal preview cepat yang terbuka/tertutup, dan (d) keranjang belanja. Petakan masing-masing ke lapisan state yang tepat di React dan Angular!
2. **Zustand vs NgRx SignalStore**: Mengapa memanggil `useCartStore()` tanpa selector di React berdampak buruk pada performa, sedangkan di Angular membaca satu signal di dalam `NgRx SignalStore` tetap efisien?
3. **Mini-Challenge (Bridge ke [Lab 6](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Ubah state transaksi yang memiliki 4 flag boolean (`isLoading`, `isSubmitting`, `isSuccess`, `hasError`) menjadi **Finite State Machine** bertipe *Discriminated Union* di dalam Zustand store atau Angular SignalStore agar tidak mungkin berada pada status `loading` dan `error` secara bersamaan.

---

[Daftar Isi](../README.md) | [← Bab 10: Async Programming & RxJS vs Async/Await](../02-core-side-by-side/10-asynchronous-programming-dan-rxjs-vs-async.md) | [Bab Berikutnya: Integrasi API, Realtime & Backend →](./12-integrasi-api-realtime-dan-backend.md)
