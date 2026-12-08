# Bab 08: Routing & Navigasi Enterprise

> **Bagian:** 02 — Core Framework Side-by-Side | **Level:** Menengah → Senior | **Prasyarat:** [Bab 07](./07-komposisi-dependency-injection-dan-reuse.md) | **Estimasi Baca:** 45 menit

[Daftar Isi](../README.md) | [← Bab 07: Komposisi, DI & Code Reuse](./07-komposisi-dependency-injection-dan-reuse.md) | [Bab Berikutnya: Forms & Validasi Kompleks →](./09-forms-dan-validasi-kompleks.md)

---

## URL sebagai Single Source of Truth dalam Arsitektur Enterprise

Kesalahan arsitektur yang paling sering terjadi di aplikasi dashboard adalah menyimpan state filter, nomor halaman (*pagination*), tab aktif, dan sorting hanya di memori komponen (`useState` / `signal`). Akibatnya, ketika pengguna menyalin URL untuk dibagikan ke rekan kerja atau menekan tombol *Back* browser, semua konteks pencarian hilang.

Router modern di React dan Angular bukan sekadar pemeta path URL ke halaman; keduanya mengatur:
1. **Code Splitting per Route** (agar initial bundle tetap ramping).
2. **Render-as-You-Fetch** (mengambil data paralel sebelum/bersamaan komponen dimuat, menghindari *request waterfall*).
3. **Proteksi Akses & Guard** (autentikasi, otorisasi role, dan pencegahan keluar saat form belum disimpan).
4. **Search Params Type-Safety** (sinkronisasi state UI dengan query string URL).

```mermaid
sequenceDiagram
    participant U as User Klik Link
    participant R as Router Engine
    participant G as Route Guards (Auth & Dirty Check)
    participant L as Lazy Chunk + Data Loader/Resolver
    participant V as Outlet / Layout Tree

    U->>R: Trigger Navigasi (/orders/42?tab=items)
    R->>G: Evaluasi canMatch / canActivate / canDeactivate
    alt Ditolak Guard
        G-->>R: Redirect ke /login atau batalkan navigasi
    else Diizinkan
        G->>L: Unduh JS Chunk + Fetch Data Paralel
        L->>V: Render Nested Layout & Inject Params ke Komponen
    end
```

---

## 1. Implementasi React 19+: React Router v7 & TanStack Router

Di ekosistem React, **tidak ada router bawaan** sehingga kamu memilih router sesuai kebutuhan arsitektural. Dua pilihan standar industri saat ini adalah **React Router v7** dan **TanStack Router**.

### 1.1 React Router v7 (Data Mode: Loaders, Lazy Routes & Error Boundaries)

Pola modern tidak lagi melakukan *fetch-on-render* di `useEffect`, melainkan memakai **Route Loader** sehingga data mulai diunduh saat navigasi dimulai, dan dilindungi oleh `errorElement` per segmen route.

```tsx
// router.tsx (React Router v7 Data Mode)
import {
  createBrowserRouter,
  isRouteErrorResponse,
  Outlet,
  redirect,
  useBlocker,
  useLoaderData,
  useNavigation,
  useRouteError,
  useSearchParams,
  type LoaderFunctionArgs,
} from "react-router";

interface OrderDetail {
  id: string;
  customerName: string;
  totalIDR: number;
}

// Route Loader berjalan paralel dengan unduhan chunk komponen
async function orderDetailLoader({ params, request }: LoaderFunctionArgs) {
  // Catatan: pada SPA client-only cek token/session state di memori; pada SSR Framework Mode cek cookie HTTP di server!
  if (typeof window !== "undefined" && !sessionStorage.getItem("session_active")) {
    const url = new URL(request.url);
    throw redirect(`/login?returnUrl=${encodeURIComponent(url.pathname + url.search)}`);
  }
  if (!params.orderId) {
    throw new Response("Order ID tidak valid", { status: 400 });
  }
  const res = await fetch(`/api/orders/${encodeURIComponent(params.orderId)}`, {
    signal: request.signal,
  });
  if (!res.ok) {
    throw new Response("Order tidak ditemukan", { status: res.status });
  }
  return (await res.json()) as OrderDetail;
}

function OrdersLayout() {
  const navigation = useNavigation();
  return (
    <div className="orders-shell">
      <aside>Sidebar Orders</aside>
      <main>
        {navigation.state === "loading" && <p aria-live="polite">Memuat rute...</p>}
        <Outlet />
      </main>
    </div>
  );
}

function OrderErrorBoundary() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `Error ${error.status}: ${String(error.data)}`
    : "Terjadi kesalahan saat memuat pesanan.";
  return <p role="alert">{message}</p>;
}

function OrderDetailPage() {
  const order = useLoaderData<typeof orderDetailLoader>();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") ?? "summary";
  const hasUnsavedEdit = false; // Ubah true saat form memiliki perubahan belum tersimpan

  // Mencegah navigasi / Back button saat ada perubahan belum disimpan (Data Router mode)
  const blocker = useBlocker(hasUnsavedEdit);

  return (
    <section>
      <h1>Order #{order.id} — {order.customerName}</h1>
      <button
        type="button"
        onClick={() =>
          // Merge searchParams agar query param lain (mis. ?page=2) tidak ikut terhapus!
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set("tab", "items");
            return next;
          })
        }
      >
        Lihat Item (Tab: {activeTab})
      </button>
      {blocker.state === "blocked" && (
        <div role="dialog" aria-modal="true">
          <p>Perubahan belum disimpan. Tetap keluar?</p>
          <button type="button" onClick={() => blocker.proceed()}>Ya, Keluar</button>
          <button type="button" onClick={() => blocker.reset()}>Batal</button>
        </div>
      )}
    </section>
  );
}

export const router = createBrowserRouter([
  {
    path: "/orders",
    Component: OrdersLayout,
    HydrateFallback: () => <p>Menyiapkan aplikasi...</p>,
    children: [
      {
        path: "analytics",
        // File target harus mengekspor `export function Component() {}` (atau dipetakan: `{ Component: mod.default }`)
        lazy: () => import("./pages/OrdersAnalyticsPage"),
      },
      {
        path: ":orderId",
        loader: orderDetailLoader,
        Component: OrderDetailPage,
        ErrorBoundary: OrderErrorBoundary,
      },
    ],
  },
]);
```

> **3 Mode React Router v7**: React Router v7 mendukung *Declarative Mode* (`<BrowserRouter>`), *Data Mode* (`createBrowserRouter` dengan loader/action/`useBlocker` seperti di atas), dan *Framework Mode* (Vite plugin SSR + file routes).

### 1.2 TanStack Router: 100% Type-Safe Params & Search Params

Pada dashboard analitik kompleks di React, **TanStack Router** menonjol karena memvalidasi *search params* dengan Zod (atau `@tanstack/zod-adapter` agar properti ber-default opsional di `<Link search={...} />`) langsung di definisi route:

```tsx
// Contoh konsep TanStack Router dengan validasi search params type-safe
import { createRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import { rootRoute } from "./rootRoute";

const orderSearchSchema = z.object({
  page: z.number().int().positive().catch(1),
  status: z.enum(["all", "pending", "paid"]).catch("all"),
});

export const ordersListRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/orders",
  validateSearch: zodValidator(orderSearchSchema),
  // loaderDeps membuat loader otomatis refetch jika `page` atau `status` di URL berubah!
  loaderDeps: ({ search: { page, status } }) => ({ page, status }),
  loader: ({ deps, abortController }) =>
    fetchOrdersApi(deps.page, deps.status, abortController.signal),
});
```

---

## 2. Implementasi Angular v19+: Functional Guards, `withComponentInputBinding` & Lazy Routes

Angular menyediakan **Router enterprise terintegrasi** (`@angular/router`) yang mendukung lazy loading per komponen (`loadComponent`), lazy loading subtree route (`loadChildren`), route-level DI `providers`, **Functional Guards**, **View Transitions**, dan **Component Input Binding** (parameter URL langsung masuk ke Signal `input()` tanpa perlu inject `ActivatedRoute` manual!).

### 2.1 Konfigurasi Router Modern (`app.config.ts`)

```typescript
// app.config.ts
import { ApplicationConfig } from "@angular/core";
import {
  PreloadAllModules,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler,
  withPreloading,
  withRouterConfig,
  withViewTransitions,
} from "@angular/router";
import { routes } from "./app.routes";

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(
      routes,
      withComponentInputBinding(), // Mengikat :orderId, ?tab=..., dan resolved data langsung ke input()!
      withViewTransitions(),       // Mengaktifkan browser View Transitions API saat pindah route
      withInMemoryScrolling({ scrollPositionRestoration: "enabled" }),
      withPreloading(PreloadAllModules),
      withRouterConfig({ paramsInheritanceStrategy: "always" }),
      withNavigationErrorHandler((err) => console.error("[Router Error]", err))
    ),
  ],
};
```

### 2.2 Functional Guards, Resolvers & Route-Level Providers (`app.routes.ts`)

```typescript
// auth.guards.ts
import { inject } from "@angular/core";
import { Router, type CanActivateFn, type CanDeactivateFn, type CanMatchFn } from "@angular/router";
import { AuthSessionService } from "./auth-session.service";
import { FeatureFlagService } from "./feature-flag.service";

// 1. CanMatchFn: Menentukan apakah route boleh dicocokkan bahkan SEBELUM chunk JS diunduh!
export const featureFlagMatchGuard = (flagName: string): CanMatchFn => {
  return () => inject(FeatureFlagService).isEnabled(flagName);
};

// 2. CanActivateFn (dan gunakan CanActivateChildFn untuk melindungi seluruh child route sekaligus)
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthSessionService);
  const router = inject(Router);
  return auth.isAuthenticated()
    ? true
    : router.createUrlTree(["/login"], { queryParams: { returnUrl: state.url } });
};

// 3. CanDeactivateFn: Mendukung Promise<boolean> / Observable<boolean> dari modal dialog kustom!
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) => {
  if (!component.hasUnsavedChanges()) return true;
  // Di production & SSR, kembalikan Promise/Observable dari modal konfirmasi UI non-blocking
  return typeof window !== "undefined"
    ? window.confirm("Perubahan form belum disimpan. Yakin ingin keluar?")
    : true;
};
```

```typescript
// app.routes.ts
import { RedirectCommand, Router, Routes, type ResolveFn } from "@angular/router";
import { inject } from "@angular/core";
import { catchError, of } from "rxjs";
import { authGuard, featureFlagMatchGuard, unsavedChangesGuard } from "./auth.guards";
import { OrdersApiService, type OrderDetail } from "./orders-api.service";

export const orderResolver: ResolveFn<OrderDetail> = (route) => {
  const router = inject(Router);
  const orderId = route.paramMap.get("orderId");
  if (!orderId) {
    return new RedirectCommand(router.parseUrl("/orders"));
  }
  return inject(OrdersApiService)
    .getOrderById(orderId)
    .pipe(catchError(() => of(new RedirectCommand(router.parseUrl("/orders")))));
};

export const routes: Routes = [
  {
    path: "orders",
    canActivate: [authGuard],
    // Route-level provider: service ini hidup selama berada di subtree /orders dan hancur saat keluar!
    providers: [OrdersApiService],
    loadComponent: () =>
      import("./orders-shell.component").then((m) => m.OrdersShellComponent),
    children: [
      // PENTING: Angular Router memakai strategi FIRST-MATCH-WINS!
      // Route statis ("analytics") WAJIB berada DI ATAS route dinamis (":orderId") agar tidak tertutup (shadowed)!
      {
        path: "analytics",
        canMatch: [featureFlagMatchGuard("orders_analytics_v2")],
        loadComponent: () =>
          import("./orders-analytics.component").then((m) => m.OrdersAnalyticsComponent),
      },
      {
        path: ":orderId",
        resolve: { order: orderResolver },
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import("./order-detail.component").then((m) => m.OrderDetailComponent),
      },
      {
        // Auxiliary / Named Router Outlet (contoh URL: /orders/(drawer:help) atau /orders/42(drawer:help))
        path: "help",
        outlet: "drawer",
        loadComponent: () =>
          import("./help-drawer.component").then((m) => m.HelpDrawerComponent),
      },
    ],
  },
];
```

> **Perbandingan Urutan Route**: Angular Router mengevaluasi route berurutan (**first-match-wins**), sedangkan React Router v7 memakai **route ranking/scoring** otomatis (route statis `"analytics"` selalu menang atas `":orderId"`). Di Angular, selalu taruh rute statis sebelum parameter dinamis! Catatan: Resolver memblokir render halaman sampai data selesai; untuk UX instan dengan skeleton, pertimbangkan loading non-blocking di dalam komponen (`rxResource`/TanStack Query).

```typescript
// order-detail.component.ts — Menerima param URL, queryParam, & resolver data langsung via input()!
import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import type { OrderDetail } from "./orders-api.service";
import type { HasUnsavedChanges } from "./auth.guards";

@Component({
  selector: "app-order-detail",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Order #{{ orderId() }} — {{ order().customerName }}</h1>
    <p>Tab Aktif: {{ tab() }}</p>
  `,
})
export class OrderDetailComponent implements HasUnsavedChanges {
  readonly orderId = input.required<string>();        // Dari :orderId
  readonly order = input.required<OrderDetail>();      // Dari resolve: { order }
  // PENTING: withComponentInputBinding() mengirim `undefined` saat ?tab tidak ada di URL!
  // Gunakan transform agar nilai default "summary" tidak tertimpa `undefined`!
  readonly tab = input("summary", {
    transform: (v: string | undefined) => v ?? "summary",
  });

  hasUnsavedChanges(): boolean {
    return false;
  }
}
```

---

## 3. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Request Waterfall (*Fetch-on-Render* Berantai) & Memori Filter Hanya di Local State

```mermaid
flowchart LR
    subgraph BAD["BAD: Request Waterfall"]
        B1["Download Parent Chunk"] --> B2["Render Parent -> Fetch User"]
        B2 --> B3["Download Child Chunk"]
        B3 --> B4["Render Child -> Fetch Orders"]
    end
    subgraph GOOD["GOOD: Parallel Loaders / Resolvers"]
        G1["Router Match"] --> G2["Unduh Chunks + Fetch User + Fetch Orders Secara PARALEL"]
    end
```

### Kasus 2: Mengimpor Semua Komponen Halaman Secara Eager & Lupa Proteksi `canMatch`

```typescript
// BAD: Semua route di-import di top-level file routes -> Initial bundle raksasa!
import { HeavyAdminReportComponent } from "./heavy-admin-report.component";

// GOOD: Selalu lazy-load halaman fitur via dynamic import (`loadComponent` / `lazy`)
// dan di Angular gunakan `canMatch` untuk rute admin/feature flag agar non-admin tidak mengunduh chunk admin!
```

### Kasus 3: Menyimpan Filter Tabel Kompleks di `useState` / `signal` Tanpa Sinkronisasi URL

```tsx
// BAD (React): Refresh halaman atau klik link detail lalu Back -> Filter & halaman ke-5 hilang!
const [page, setPage] = useState(1);

// GOOD (React / Angular): URL adalah sumber kebenaran untuk state navigasi/filter.
// Di React: baca dari useSearchParams() atau TanStack Router search schema.
// Di Angular: `router.navigate([], { relativeTo: route, queryParams: { page }, queryParamsHandling: 'merge' })`
// lalu bind ke component via `withComponentInputBinding()`.
```

---

## 4. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Proyek lama memakai React Router v5 (`<Switch>`, `<Route component={...} />`, `useHistory()`, `withRouter()` HOC) yang tidak memiliki konsep *route loader* maupun *errorElement* terpadu. Migrasi bertahap ke React Router v7 dapat dimulai dari `BrowserRouter` tetap berjalan sambil memindahkan data fetching ke TanStack Query atau loader baru.
- **Angular Legacy**: Codebase Angular v2–v14 menggunakan `RouterModule.forRoot(routes)` dan `RouterModule.forChild(routes)` pada `NgModule`, serta **Class-based Guards** (`@Injectable() class AuthGuard implements CanActivate`) yang kini sudah *deprecated* dan digantikan oleh *Functional Guards* (`CanActivateFn`) yang jauh lebih ringkas dan *tree-shakeable*.

---

## 5. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Pemilihan Router & Strategi Loading Data di Route

| Dimensi | React Router v7 | TanStack Router (React) | Angular Router (v19+) |
| :--- | :--- | :--- | :--- |
| **Type Safety URL & Search Params** | Parsial (butuh helper/validasi manual di `useSearchParams`). | **Sangat Tinggi** (first-class type-safe params, search validation, & route context). | Sedang–Tinggi (`withComponentInputBinding` + Signal inputs, query params tetap bertipe `string \| undefined` kecuali di-transform). |
| **Proteksi & Lifecycle Route** | Loader redirect + komponen wrapper `<ProtectedRoute>`. | `beforeLoad` berantai + context injection ke child loaders. | **Sangat Kuat** (`CanMatchFn`, `CanActivateFn`, `CanDeactivateFn`, Route-level DI `providers`). |
| **SSR & Full-Stack Mode** | Dapat ditingkatkan menjadi Framework Mode (SSR/Actions). | Mendukung TanStack Start (SSR/Server Functions). | Terintegrasi langsung dengan `@angular/ssr` (RenderMode per route!). |
| **Kapan Memilih?** | Tim React standar yang ingin konvensi luas & jalur ke React Router Framework. | Aplikasi React SPA sarat filter URL, search kompleks, & membutuhkan *compile-time route safety* maksimal. | Seluruh aplikasi Angular enterprise — tidak perlu library pihak ketiga. |

---

## 6. Cek Pemahaman & Mini-Challenge

1. **Perbedaan Guard Angular**: Pada skenario portal multi-role di mana modul `/admin` berukuran 400 KB hanya boleh diakses oleh `role === 'SUPER_ADMIN'`, mengapa `canMatch` lebih unggul daripada `canActivate`?
2. **Loader Cancellation**: Apa yang terjadi jika pengguna mengklik `/orders/101`, lalu 50 ms kemudian mengklik `/orders/102` sebelum API pertama selesai? Bagaimana React Router / TanStack Router dan Angular Router mencegah data `101` menimpa UI `102`?
3. **Mini-Challenge**: Rancang halaman daftar produk dengan filter `?category=...&sort=...&page=1` yang mempertahankan state di URL, memuat ulang data secara aman ketika URL berubah, dan menampilkan *confirmation guard* bila pengguna membuka modal edit cepat yang memiliki perubahan belum tersimpan lalu menekan tombol *Back* browser.

---

[Daftar Isi](../README.md) | [← Bab 07: Komposisi, DI & Code Reuse](./07-komposisi-dependency-injection-dan-reuse.md) | [Bab Berikutnya: Forms & Validasi Kompleks →](./09-forms-dan-validasi-kompleks.md)
