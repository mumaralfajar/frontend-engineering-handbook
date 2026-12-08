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
├── features/                 # Fitur bisnis mandiri (colocated UI, state, api, tests!)
│   ├── apply-coupon/
│   │   ├── ui/               # CouponForm.tsx / coupon-form.component.ts
│   │   ├── model/            # useApplyCoupon.ts / coupon.store.ts + coupon.spec.ts
│   │   ├── api/              # coupon.api.ts
│   │   └── index.ts          # Public API (ekspor hanya komponen/hook yang sah)
├── entities/                 # Domain models, DTO mappers, & pure entity UI cards
│   └── product/
└── shared/                   # Design system UI primitives, http client, i18n, logger
```

> **Peringatan Barrel File (`index.ts`)**: Buat `index.ts` **hanya di batas terluar feature/library** (sebagai *encapsulation gate*), jangan menaruh `index.ts` di setiap sub-folder kecil dengan `export * from ...` yang saling mengimpor antar file dalam satu feature. Barrel file berlapis-lapis di dalam folder dapat menciptakan *circular dependency* dan menghambat *tree-shaking* Vite/esbuild maupun Test Runner!

---

## 2. Clean / Hexagonal Architecture di Frontend: Kapan Tepat vs Over-Engineering?

Di backend, **Clean / Hexagonal Architecture (Ports & Adapters)** memisahkan 4 lapis: **Domain Entities** → **Application Use-Cases** → **Interface Adapters** → **Frameworks & UI**.

### Perbandingan Penerapan Realistis

| Pendekatan | Kapan **Sangat Tepat** | Kapan Menjadi **Over-Engineering** |
| :--- | :--- | :--- |
| **Clean Architecture Penuh** (Domain Entities + UseCase classes + Repository Ports + Adapters terpisah) | Aplikasi **Enterprise / Fintech / Offline-First kompleks** dengan logika kalkulasi bisnis berat (pajak multi-negara, mesin validasi aturan kredit, sinkronisasi IndexedDB + REST) yang mungkin dipakai ulang di React Native, Web, maupun CLI. | Aplikasi CRUD / Marketing / E-Commerce standar di mana UI hanya meneruskan data API ke layar via TanStack Query — menambah 5 file boilerplate (`GetProductsUseCase`, `ProductRepositoryPort`, `HttpProductRepositoryImpl`) per endpoint justru memperlambat tim! |
| **Pragmatic Layered Feature (Rekomendasi Default 80% Proyek)** | Sebagian besar aplikasi SaaS, Dashboard, & E-Commerce: **UI Components → Facade / Store / Query Hook → ACL Mapper & API Client**. | Proyek sangat besar tanpa aturan boundary jika developer langsung memanggil `fetch` mentah di komponen UI. |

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
    mutationFn: () => submitOrderApi({ items, couponCode }),
    onSuccess: () => {
      clearCart();
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });

  return {
    items,
    canSubmit: items.length > 0 && !mutation.isPending,
    isSubmitting: mutation.isPending,
    submitError: mutation.error,
    placeOrder: mutation.mutateAsync,
  };
}
```

```typescript
// Angular: features/checkout/model/checkout.facade.ts
import { Injectable, computed, inject, signal } from "@angular/core";
import { firstValueFrom } from "rxjs";
import { CartStateService } from "@/entities/cart";
import { CheckoutApiService } from "../api/checkout.api";

@Injectable() // Scoped di route /checkout agar bersih saat keluar!
export class CheckoutFacade {
  private readonly cart = inject(CartStateService);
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
    } catch {
      this._error.set("Gagal memproses pesanan.");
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
export interface DiscountStrategy {
  label: string;
  calculate(subtotalIDR: number): number;
}

export const DISCOUNT_STRATEGIES: Record<"NONE" | "PERCENT_10" | "FLAT_25K", DiscountStrategy> = {
  NONE: { label: "Tanpa Diskon", calculate: () => 0 },
  PERCENT_10: { label: "Diskon 10% (Maks 100rb)", calculate: (s) => Math.min(100_000, s * 0.1) },
  FLAT_25K: { label: "Potongan Rp 25.000", calculate: (s) => (s >= 100_000 ? 25_000 : 0) },
};
```

### 3.3 Command Pattern (Optimistic Undo pada Bulk Action / Editor)

Untuk aksi yang butuh *Undo* (mis. menghapus email/item atau editor diagram), bungkus aksi ke objek `Command` yang memiliki method `execute()` dan `undo()` untuk mengembalikan snapshot state sebelumnya di store.

---

## 4. Tata Kelola Otomatis: Automated Boundary Enforcement

Aturan arsitektur yang hanya ditulis di Confluence atau `README` pasti dilanggar saat deadline mepet. Tegakkan boundary langsung di **ESLint / Nx** sehingga pelanggaran import langsung gagal saat `lint` di CI!

### Contoh 1: `eslint-plugin-boundaries` (React / Vite / Standalone Repo)

```javascript
// eslint.config.js (konsep rule eslint-plugin-boundaries)
export default [
  {
    rules: {
      "boundaries/element-types": [
        "error",
        {
          default: "disallow",
          rules: [
            { from: "app", allow: ["pages", "widgets", "features", "entities", "shared"] },
            { from: "pages", allow: ["widgets", "features", "entities", "shared"] },
            { from: "features", allow: ["entities", "shared"] },
            { from: "entities", allow: ["shared"] },
            { from: "shared", allow: ["shared"] },
          ],
        },
      ],
    },
  },
];
```

### Contoh 2: Nx `@nx/enforce-module-boundaries` (Angular / Polyglot Monorepo)

Setiap library di Nx diberi tag (`scope:orders`, `type:feature`, `type:data-access`, `type:ui`) dalam `project.json`:

```jsonc
// eslint.config.mjs (Nx tag enforcement)
{
  "@nx/enforce-module-boundaries": [
    "error",
    {
      "depConstraints": [
        { "sourceTag": "type:feature", "onlyDependOnLibsWithTags": ["type:ui", "type:data-access", "type:util"] },
        { "sourceTag": "type:data-access", "onlyDependOnLibsWithTags": ["type:util"] },
        { "sourceTag": "type:ui", "onlyDependOnLibsWithTags": ["type:ui", "type:util"] },
        { "sourceTag": "scope:orders", "onlyDependOnLibsWithTags": ["scope:orders", "scope:shared"] }
      ]
    }
  ]
}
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
