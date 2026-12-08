# Bab 17: Arsitektur Folder, Design Patterns & Clean Frontend

> **Bagian:** 04 — Keamanan, Kualitas & Skala Enterprise | **Level:** Senior → Architect | **Prasyarat:** [Bab 07](../02-core-side-by-side/07-komposisi-dependency-injection-dan-reuse.md), [Bab 11](../03-state-data-dan-rendering/11-state-management-dan-arsitektur-data.md) | **Estimasi Baca:** 50 menit

[Daftar Isi](../README.md) | [← Bab 16: Testing, Quality Engineering & Observability](./16-testing-quality-engineering-dan-observability.md) | [Bab Berikutnya: Enterprise Scale, Monorepo & DevOps →](./18-enterprise-scale-monorepo-microfrontends-dan-devops.md)

---

## Mengapa Struktur Folder Menentukan Umur Panjang Codebase?

Pada proyek kecil (10 file), struktur folder tidak banyak berpengaruh. Namun saat codebase mencapai 400+ file dengan 3–5 squad yang bekerja paralel, organisasi berbasis **Layer Teknis** (`components/`, `hooks/`, `services/`, `types/` di root) menyebabkan *cognitive overload*: untuk memperbaiki satu fitur checkout, developer harus melompat di antara 6 folder raksasa, sementara tim lain diam-diam mengimpor helper internal fitur checkout tanpa sadar (*spaghetti coupling*).

---

## 1. Evolusi Organisasi Codebase: Layer-Based → Feature-Based → FSD → Modular Monolith

### 1.1 Pola Feature-Based & Feature-Sliced Design (FSD)

Prinsip utamanya adalah **High Cohesion, Low Coupling**: file yang sering berubah bersama harus hidup berdekatan (**Colocation**), dan ketergantungan antar lapisan hanya boleh mengalir **satu arah** dari atas ke bawah.

```mermaid
flowchart TD
    APP["app (Routing Global, Providers, ErrorHandler)"]
    PAGES["pages (Komposisi Halaman per Route)"]
    WIDGETS["widgets (Blok UI Mandiri: Navbar, CartDrawer)"]
    FEATURES["features (Aksi Bisnis: AddToCart, ApplyCoupon)"]
    ENTITIES["entities (Model Domain & Card: Product, Order, User)"]
    SHARED["shared (UI Kit, HTTP Client, Date Utils, Tokens)"]

    APP --> PAGES --> WIDGETS --> FEATURES --> ENTITIES --> SHARED
```

**Aturan Emas FSD & Feature-Based Architecture**:
1. Lapisan di bawah **DILARANG keras** mengimpor lapisan di atas (`entities/order` tidak boleh mengimpor `features/checkout`).
2. Dua slice pada level yang **sama** tidak boleh saling mengimpor langsung (`features/cart` dilarang mengimpor `features/wishlist`; jika keduanya butuh data bersama, tarik ke lapisan `entities/` atau orkestrasi di `widgets/`/`pages/`).
3. Setiap fitur hanya mempublikasikan antarmuka resminya melalui file **`index.ts` (Public API)** — modul internal di dalam `features/cart/internal/...` haram diimpor dari luar!

### 1.2 Contoh Struktur Direktori React 19+ & Angular v19+

```text
src/
├── app/                      # Bootstrap, router, auth providers, global error boundary
├── pages/                    # Route entry components (lazy-loaded)
│   └── checkout/
├── widgets/                  # Komposisi UI mandiri lintas fitur (Navbar, CartDrawer)
│   └── cart-drawer/
├── features/                 # Fitur bisnis mandiri (colocated UI, state, api, tests!)
│   ├── apply-coupon/
│   │   ├── ui/               # CouponForm.tsx / coupon-form.component.ts
│   │   ├── model/            # useApplyCoupon.ts / coupon.store.ts + coupon.spec.ts
│   │   ├── api/              # coupon.api.ts
│   │   └── index.ts          # Public API (ekspor hanya komponen/hook yang sah)
├── entities/                 # Domain models, DTO mappers, & pure entity UI cards
│   ├── order/
│   │   ├── model/
│   │   ├── @x/product.ts     # FSD v2.1 cross-entity API eksplisit (hanya bila wajib)
│   │   └── index.ts
│   └── product/
└── shared/                   # Design system UI primitives, http client, i18n, logger
```

> **Peringatan Barrel File (`index.ts`) & Cross-Entity FSD v2.1**:
> - Buat `index.ts` **hanya di batas terluar feature/library** (sebagai *encapsulation gate*), jangan menaruh `index.ts` di setiap sub-folder kecil dengan `export * from ...` yang memicu *circular dependency* serta menghambat *tree-shaking* Vite/esbuild.
> - Dalam **FSD v2.1**, dua entity yang benar-benar saling berelasi di level domain (mis. `entities/order` merujuk tipe dari `entities/product`) diizinkan berkomunikasi secara eksplisit lewat sub-API `@x` (`entities/product/@x/order.ts`), bukan membuka impor sembarangan antar slice selevel.

---

## 2. Clean / Hexagonal Architecture di Frontend: Kapan Tepat vs Over-Engineering?

Di backend, **Clean / Hexagonal Architecture (Ports & Adapters)** memisahkan 4 lapis: **Domain Entities** → **Application Use-Cases** → **Interface Adapters** → **Frameworks & UI**. Di frontend, prinsip *Dependency Inversion* diwujudkan dengan menaruh kontrak (**Port**) di domain/application sehingga UI & UseCase murni tidak terikat langsung pada library HTTP (`fetch`, Axios, atau `HttpClient`).

### Perbandingan Penerapan Realistis

| Pendekatan | Kapan **Sangat Tepat** | Kapan Menjadi **Over-Engineering** |
| :--- | :--- | :--- |
| **Clean Architecture Penuh** (Domain Entities + UseCase classes + Repository Ports + Adapters terpisah) | Aplikasi **Enterprise / Fintech / Offline-First kompleks** dengan logika kalkulasi bisnis berat (pajak multi-negara, mesin validasi aturan kredit, sinkronisasi IndexedDB + REST) yang mungkin dipakai ulang di React Native, Web, maupun CLI. | Aplikasi CRUD / Marketing / E-Commerce standar di mana UI hanya meneruskan data API ke layar via TanStack Query — menambah 5 file boilerplate (`GetProductsUseCase`, `ProductRepositoryPort`, `HttpProductRepositoryImpl`) per endpoint justru memperlambat tim! |
| **Pragmatic Layered Feature (Rekomendasi Default 80% Proyek)** | Sebagian besar aplikasi SaaS, Dashboard, & E-Commerce: **UI Components → Facade / Store / Query Hook → ACL Mapper & API Client**. | Proyek sangat besar tanpa aturan boundary jika developer langsung memanggil `fetch` mentah di komponen UI. |

```typescript
// Contoh Ringkas Ports & Adapters (Domain Murni Terisolasi dari Transport HTTP)
export interface OrderPricingPort {
  fetchTaxRateBps(regionCode: string): Promise<number>; // Basis points agar bebas floating-point error
}

export class CalculateQuoteUseCase {
  constructor(private readonly pricingPort: OrderPricingPort) {}

  async execute(subtotalIDR: number, regionCode: string): Promise<number> {
    const rateBps = await this.pricingPort.fetchTaxRateBps(regionCode);
    const taxIDR = Math.floor((subtotalIDR * rateBps) / 10_000);
    return subtotalIDR + taxIDR;
  }
}

// Adapter konkret (bisa diganti HttpAdapter vs IndexedDBOfflineAdapter tanpa menyentuh UseCase!)
export class HttpOrderPricingAdapter implements OrderPricingPort {
  async fetchTaxRateBps(regionCode: string): Promise<number> {
    const res = await fetch(`/api/tax-rates?region=${encodeURIComponent(regionCode)}`);
    if (!res.ok) throw new Error("Gagal mengambil tarif pajak");
    const data = (await res.json()) as { rateBps: number };
    return data.rateBps;
  }
}
```

---

## 3. Production Design Patterns (Side-by-Side React 19+ & Angular v19+)

### 3.1 Facade Pattern (Menyembunyikan Kompleksitas Multi-Store / Multi-API dari UI)

Komponen UI tidak perlu tahu apakah data berasal dari Zustand, TanStack Query, NgRx SignalStore, atau WebSocket. **Facade** memberi satu API bersih bagi komponen.

```tsx
// React: features/checkout/model/useCheckoutFacade.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCartStore } from "@/entities/cart";
import { submitOrderApi } from "../api/checkout.api";

export function useCheckoutFacade() {
  const queryClient = useQueryClient();
  const items = useCartStore((s) => s.items);
  const couponCode = useCartStore((s) => s.couponCode);
  const clearCart = useCartStore((s) => s.clearCart);

  const mutation = useMutation({
    mutationFn: () => {
      // Baca snapshot terbaru & kirim SKU/qty (server menghitung harga final!)
      const snapshot = useCartStore.getState();
      return submitOrderApi({
        items: snapshot.items.map((i) => ({ sku: i.sku, qty: i.qty })),
        couponCode: snapshot.couponCode,
      });
    },
    onSuccess: () => {
      clearCart();
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });

  async function placeOrder() {
    // Double-submit guard di level facade (tambahan selain disabled tombol di UI)
    if (items.length === 0 || mutation.isPending) return null;
    return mutation.mutateAsync();
  }

  return {
    items,
    couponCode,
    canSubmit: items.length > 0 && !mutation.isPending,
    isSubmitting: mutation.isPending,
    submitError: mutation.error,
    placeOrder,
  };
}
```

```typescript
// Angular: features/checkout/model/checkout.facade.ts
import { Injectable, computed, inject, signal } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { CartStateService } from "@/entities/cart";
import { OrdersStore } from "@/entities/order";
import { CheckoutApiService } from "../api/checkout.api";

@Injectable() // Scoped di route /checkout agar bersih saat keluar!
export class CheckoutFacade {
  private readonly cart = inject(CartStateService);
  private readonly ordersStore = inject(OrdersStore);
  private readonly api = inject(CheckoutApiService);
  private readonly _isSubmitting = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly items = this.cart.items;
  readonly isSubmitting = this._isSubmitting.asReadonly();
  readonly error = this._error.asReadonly();
  readonly canSubmit = computed(() => this.cart.totalQty() > 0 && !this._isSubmitting());

  async placeOrder(): Promise<void> {
    if (!this.canSubmit()) return;
    this._isSubmitting.set(true);
    this._error.set(null);
    try {
      await firstValueFrom(
        this.api.submitOrder({ items: this.cart.items(), couponCode: this.cart.couponCode() })
      );
      this.cart.clear();
      this.ordersStore.refreshOrders();
    } catch (err: unknown) {
      console.error("[CheckoutFacade] placeOrder failed:", err);
      this._error.set("Gagal memproses pesanan. Silakan coba lagi.");
    } finally {
      this._isSubmitting.set(false);
    }
  }
}
```

### 3.2 Strategy Pattern (Mengganti `switch/if-else` Panjang Pembayaran/Diskon)

Daripada menaruh cabang `if (method === "VA") ... else if (method === "QRIS") ...` di komponen UI, petakan strategi dalam *Record/InjectionToken*:

```typescript
// Shared Strategy Map (React & Angular)
export type DiscountCode = "NONE" | "PERCENT_10" | "FLAT_25K";

export interface DiscountStrategy {
  id: DiscountCode;
  label: string;
  calculate(subtotalIDR: number): number;
}

export const DISCOUNT_STRATEGIES: Record<DiscountCode, DiscountStrategy> = {
  NONE: { id: "NONE", label: "Tanpa Diskon", calculate: () => 0 },
  PERCENT_10: {
    id: "PERCENT_10",
    label: "Diskon 10% (Maks Rp 100.000)",
    calculate: (s) => Math.min(100_000, Math.floor(s * 0.1)),
  },
  FLAT_25K: {
    id: "FLAT_25K",
    label: "Potongan Rp 25.000",
    calculate: (s) => (s >= 100_000 ? 25_000 : 0),
  },
};
```

Di **Angular DI**, Strategy Pattern bahkan dapat dibuat *extensible* lintas feature tanpa mengubah file map pusat menggunakan **`InjectionToken<DiscountStrategy[]>` dengan `multi: true`**:

```typescript
// discount-strategy.token.ts (Angular Open/Closed Strategy via multi: true)
import { InjectionToken } from "@angular/core";
import { DISCOUNT_STRATEGIES, type DiscountStrategy } from "./discount.strategies";

export const DISCOUNT_STRATEGY = new InjectionToken<DiscountStrategy[]>("DISCOUNT_STRATEGY");

export const DEFAULT_DISCOUNT_PROVIDERS = [
  { provide: DISCOUNT_STRATEGY, useValue: DISCOUNT_STRATEGIES.NONE, multi: true },
  { provide: DISCOUNT_STRATEGY, useValue: DISCOUNT_STRATEGIES.PERCENT_10, multi: true },
  { provide: DISCOUNT_STRATEGY, useValue: DISCOUNT_STRATEGIES.FLAT_25K, multi: true },
];
```

### 3.3 Command Pattern (Optimistic Undo pada Bulk Action / Editor)

Untuk aksi yang butuh *Undo/Redo* (seperti menghapus massal, menyusun ulang item, atau editor kanvas), bungkus aksi ke objek `UndoableCommand` yang memiliki kontrak `execute()` & `undo()` lalu kelola lewat stack `CommandHistory` berkapasitas terbatas:

```typescript
// commandHistory.ts — Bounded Undo/Redo Stack untuk React Store maupun Angular Service
export interface UndoableCommand {
  readonly label: string;
  execute(): void;
  undo(): void;
}

export class CommandHistory {
  private undoStack: UndoableCommand[] = [];
  private redoStack: UndoableCommand[] = [];

  constructor(private readonly maxEntries = 50) {}

  run(command: UndoableCommand): void {
    command.execute();
    this.undoStack.push(command);
    if (this.undoStack.length > this.maxEntries) {
      this.undoStack.shift(); // Jaga memori tidak bocor pada sesi panjang
    }
    this.redoStack = []; // Aksi baru mereset cabang redo
  }

  undo(): string | null {
    const cmd = this.undoStack.pop();
    if (!cmd) return null;
    cmd.undo();
    this.redoStack.push(cmd);
    return cmd.label;
  }

  redo(): string | null {
    const cmd = this.redoStack.pop();
    if (!cmd) return null;
    cmd.execute();
    this.undoStack.push(cmd);
    return cmd.label;
  }
}
```

---

## 4. Tata Kelola Otomatis: Automated Boundary Enforcement

Aturan arsitektur yang hanya ditulis di Confluence atau `README` pasti dilanggar saat deadline mepet. Tegakkan boundary langsung di **ESLint / Nx** sehingga pelanggaran import langsung gagal saat `lint` di CI!

### Contoh 1: `eslint-plugin-boundaries` (React / Vite / Standalone ESLint 9 Flat Config)

```javascript
// eslint.config.mjs — Konfigurasi lengkap FSD dengan boundaries/elements & entry-point check
import boundaries from "eslint-plugin-boundaries";

export default [
  {
    plugins: { boundaries },
    settings: {
      "boundaries/include": ["src/**/*"],
      "boundaries/elements": [
        { type: "app", pattern: "src/app/*" },
        { type: "pages", pattern: "src/pages/*", capture: ["page"] },
        { type: "widgets", pattern: "src/widgets/*", capture: ["widget"] },
        { type: "features", pattern: "src/features/*", capture: ["feature"] },
        { type: "entities", pattern: "src/entities/*", capture: ["entity"] },
        { type: "shared", pattern: "src/shared/*", capture: ["segment"] },
      ],
    },
    rules: {
      "boundaries/element-types": [
        "error",
        {
          default: "disallow",
          rules: [
            { from: "app", allow: ["pages", "widgets", "features", "entities", "shared"] },
            { from: "pages", allow: ["widgets", "features", "entities", "shared"] },
            { from: "widgets", allow: ["features", "entities", "shared"] },
            { from: "features", allow: ["entities", "shared"] },
            { from: "entities", allow: ["shared"] },
            { from: "shared", allow: ["shared"] },
          ],
        },
      ],
      // Wajibkan impor lintas-slice hanya melalui Public API `index.ts` (kecuali FSD @x untuk entities)
      "boundaries/entry-point": [
        "error",
        {
          default: "disallow",
          rules: [
            { target: ["pages", "widgets", "features"], allow: "index.ts" },
            { target: "entities", allow: ["index.ts", "@x/*.ts"] },
            { target: "shared", allow: "**/*" },
          ],
        },
      ],
    },
  },
];
```

### Contoh 2: Nx `@nx/enforce-module-boundaries` (Angular / Polyglot Monorepo)

Setiap library di Nx diberi tag domain & layer (`scope:*`, `type:*`) dalam `project.json`:

```json
// libs/orders/feature-checkout/project.json
{
  "name": "orders-feature-checkout",
  "projectType": "library",
  "tags": ["scope:orders", "type:feature"]
}
```

```javascript
// eslint.config.mjs (Nx ESLint 9 Flat Config — dengan banTransitiveDependencies & scope:shared)
import nx from "@nx/eslint-plugin";

export default [
  ...nx.configs["flat/base"],
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@nx/enforce-module-boundaries": [
        "error",
        {
          enforceBuildableLibDependency: true,
          banTransitiveDependencies: true, // Blokir pemakaian package internal yang tidak dideklarasikan
          depConstraints: [
            { sourceTag: "type:feature", onlyDependOnLibsWithTags: ["type:ui", "type:data-access", "type:util"] },
            { sourceTag: "type:data-access", onlyDependOnLibsWithTags: ["type:util"] },
            { sourceTag: "type:ui", onlyDependOnLibsWithTags: ["type:ui", "type:util"] },
            { sourceTag: "type:util", onlyDependOnLibsWithTags: ["type:util"] },
            { sourceTag: "scope:orders", onlyDependOnLibsWithTags: ["scope:orders", "scope:shared"] },
            { sourceTag: "scope:shared", onlyDependOnLibsWithTags: ["scope:shared"] },
          ],
        },
      ],
    },
  },
];
```

---

## 5. Anti-Pattern (Bad) vs Production Best Practice (Good)

```typescript
// BAD: Deep internal cross-feature import & memanggil fetch langsung di komponen UI
import { calculateTaxInternal } from "../../../features/checkout/model/taxHelper";
import { CartStore } from "../../../features/cart/model/cartStore"; // Langsung bypass index.ts!

// GOOD: Impor HANYA dari Public API slice bawah (`entities` / `shared`) atau lewat Facade resmi
import { calculateOrderTax } from "@/entities/order"; // Ter-export eksplisit di entities/order/index.ts
```

---

## 6. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React & Angular Legacy**: Aplikasi lawas umumnya disusun berdasarkan jenis file (`src/components/`, `src/services/`, `src/actions/`, `src/reducers/` atau `app/shared/shared.module.ts` raksasa yang mengimpor seluruh komponen aplikasi!). Memigrasikan codebase lama ke arsitektur berbasis fitur tidak harus menulis ulang dari nol: buat folder `src/features/<domain>/` untuk setiap fitur baru, pindahkan file lama secara bertahap fitur demi fitur (*Boy Scout Rule*), dan pasang rule `eslint-plugin-boundaries` dalam mode `warn` terlebih dahulu sebelum diubah ke `error`.

---

## 7. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Kedalaman Arsitektur Codebase

| Pilihan Arsitektur | Kompleksitas Setup | Kecepatan Onboarding | Kekuatan Isolasi Tim Besar | Rekomendasi |
| :--- | :--- | :--- | :--- | :--- |
| **Flat / Layer-Based** | Sangat Rendah | Cepat untuk <15 file | Buruk (konflik tinggi, ketergantungan acak) | Hanya untuk prototipe/hackathon < 2 minggu. |
| **Pragmatic Feature-Based + Public API (`index.ts`)** | Rendah–Sedang | Sangat Cepat | Kuat (bila disertai ESLint boundaries) | **Default terbaik untuk 80% proyek React & Angular.** |
| **Feature-Sliced Design (FSD) / Nx Domain Libs** | Sedang–Tinggi | Butuh dokumentasi 1 hari | **Sangat Kuat** (skala 10–50+ engineer) | Wajib untuk portal enterprise multi-squad dan monorepo. |
| **Full Clean/Hexagonal OOP** | Tinggi | Lambat bagi frontend dev baru | Sangat Kuat | Hanya jika logika domain berat dibagi lintas platform (Web + Mobile + Offline Engine). |

---

## 8. Cek Pemahaman & Mini-Challenge

1. **Dependency Direction**: Dalam arsitektur FSD/Layered Feature, mengapa `features/wishlist` dan `features/cart` tidak boleh saling mengimpor secara langsung, dan ke mana logika bersama keduanya seharusnya dipindahkan?
2. **Barrel File Hazard**: Mengapa menaruh file `index.ts` di *setiap* subfolder (`ui/index.ts`, `model/index.ts`, `utils/index.ts`) sering memperlambat test runner (Vitest/Jest) dan memicu *circular dependency* saat runtime?
3. **Mini-Challenge**: Rancang daftar rule `depConstraints` Nx atau `eslint-plugin-boundaries` untuk sebuah aplikasi yang memiliki 3 domain (`auth`, `catalog`, `checkout`) dan 3 tipe layer (`feature`, `data-access`, `ui-shared`) agar `catalog` tidak pernah bocor mengimpor internal `checkout`.

---

[Daftar Isi](../README.md) | [← Bab 16: Testing, Quality Engineering & Observability](./16-testing-quality-engineering-dan-observability.md) | [Bab Berikutnya: Enterprise Scale, Monorepo & DevOps →](./18-enterprise-scale-monorepo-microfrontends-dan-devops.md)
