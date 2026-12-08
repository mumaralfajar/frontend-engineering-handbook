# Bab 07: Komposisi, Dependency Injection & Code Reuse

> **Bagian:** 02 — Core Framework Side-by-Side | **Level:** Menengah → Senior | **Prasyarat:** [Bab 06](./06-reactivity-rendering-dan-lifecycle.md) | **Estimasi Baca:** 45 menit

[Daftar Isi](../README.md) | [← Bab 06: Reactivity, Rendering & Lifecycle](./06-reactivity-rendering-dan-lifecycle.md) | [Bab Berikutnya: Routing & Navigasi Enterprise →](./08-routing-dan-navigasi-enterprise.md)

---

## Mengapa Komposisi & Inversion of Control (IoC) Penting?

Seiring bertambahnya fitur, duplikasi logika UI (misal manajemen modal, hak akses, pelacakan analitik, tabel yang bisa disortir) akan membuat codebase rapuh. Baik React maupun Angular menolak *deep class inheritance* (`BaseButton → PrimaryButton → LoadingPrimaryButton`) dan menerapkan prinsip **Composition over Inheritance**. Namun mekanisme berbagi logika dan menyuntikkan dependensi (*Dependency Injection / IoC*) keduanya sangat berbeda:

- **React**: Mengandalkan **Komposisi Eksplisit berbasis Fungsi** — **Custom Hooks** untuk reuse logika ber-state, **Compound Components** untuk reuse struktur UI kolaboratif, dan **Context API** untuk menyalurkan dependensi ke subtree tanpa *prop drilling*.
- **Angular**: Memiliki **Hierarchical Dependency Injection (DI) Container** kelas satu di dalam framework (`inject()`, `InjectionToken`), **Directives & `hostDirectives`** untuk menyematkan perilaku reusable ke elemen/komponen manapun, dan **Pipes** untuk transformasi data deklaratif di template.

```mermaid
flowchart TD
    subgraph REACT_COMP["React Composition & Context"]
        RP["Provider (AuthContext.Provider / Services)"]
        RH["Parent (Custom Hook usePermissions)"]
        RC["Child (useContext + Compound Component Parts)"]
        RP --> RH --> RC
    end

    subgraph ANGULAR_DI["Angular Hierarchical DI & Directives"]
        ENV["EnvironmentInjector (root / route providers)"]
        ELP["Parent ElementInjector (component providers / viewProviders)"]
        ELC["Child ElementInjector (inject() + hostDirectives)"]
        ENV --> ELP --> ELC
    end
```

---

## 1. Implementasi React 19+: Custom Hooks, Context API & Compound Components

### 1.1 Custom Hooks & Batas Performa Context API

Sebuah **Custom Hook** (`use...`) memisahkan logika state dan side effect dari JSX presentasional. Sementara itu, **Context API** menyediakan mekanisme *Dependency Injection* ringan untuk melewatkan service, tema, atau state autentikasi tanpa *prop drilling*.

**Perhatian Performa Context**: Di React, setiap kali properti `value` pada `<Context.Provider value={...}>` berubah referensi, **seluruh komponen konsumen yang memanggil `useContext(Context)` akan me-render ulang**, bahkan jika komponen itu hanya memakai 1 field yang tidak berubah. Solusinya: pisahkan Context yang sering berubah dengan yang jarang berubah, atau memoize object `value` serta pisahkan State Context dan Actions/Dispatch Context.

### 1.2 Pola Compound Components + Headless Hook

Mari membangun komponen `Accordion` yang bersih dan modular menggunakan Compound Components + Context internal:

```tsx
// Accordion.tsx
import { createContext, useContext, useId, useState, type ReactNode } from "react";

interface AccordionContextValue {
  openItemId: string | null;
  toggleItem: (id: string) => void;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

function useAccordionContext() {
  const ctx = useContext(AccordionContext);
  if (!ctx) {
    throw new Error("Sub-komponen <Accordion.*> harus berada di dalam <Accordion>");
  }
  return ctx;
}

function AccordionRoot({
  defaultOpenId = null,
  children,
}: {
  defaultOpenId?: string | null;
  children: ReactNode;
}) {
  const [openItemId, setOpenItemId] = useState<string | null>(defaultOpenId);

  const toggleItem = (id: string) => {
    setOpenItemId((prev) => (prev === id ? null : id));
  };

  return (
    <AccordionContext.Provider value={{ openItemId, toggleItem }}>
      <div className="accordion" role="region">
        {children}
      </div>
    </AccordionContext.Provider>
  );
}

function AccordionItem({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  const { openItemId, toggleItem } = useAccordionContext();
  const isOpen = openItemId === id;
  const panelId = useId();

  return (
    <div className="accordion__item">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => toggleItem(id)}
      >
        {title}
      </button>
      {isOpen && (
        <div id={panelId} className="accordion__panel">
          {children}
        </div>
      )}
    </div>
  );
}

export const Accordion = Object.assign(AccordionRoot, {
  Item: AccordionItem,
});
```

---

## 2. Implementasi Angular v19+: Hierarchical DI, `InjectionToken`, `hostDirectives` & Pipes

Sistem DI Angular jauh lebih kaya daripada React Context karena mendukung **resolusi bertingkat**, **abstraksi berbasis interface via `InjectionToken`**, **lifecycle scoping per komponen atau per route**, serta **testing replacement** tanpa mengubah kode konsumen.

### 2.1 `InjectionToken`, `inject()` & Hierarchical Providers

```typescript
// telemetry.token.ts — Abstraksi kontrak layanan agar komponen tidak terikat vendor (Sentry/Datadog/Console)
import { InjectionToken } from "@angular/core";

export interface TelemetryService {
  trackEvent(name: string, metadata?: Record<string, unknown>): void;
}

export const TELEMETRY_SERVICE = new InjectionToken<TelemetryService>("TELEMETRY_SERVICE", {
  providedIn: "root",
  factory: () => ({
    trackEvent: (name, metadata) => console.info("[Telemetry Default]", name, metadata),
  }),
});
```

```typescript
// analytics-click.directive.ts — Reusable behavior yang bisa dipasang ke button/card manapun
import { Directive, HostListener, inject, input } from "@angular/core";
import { TELEMETRY_SERVICE } from "./telemetry.token";

@Directive({
  selector: "[appTrackClick]",
})
export class TrackClickDirective {
  readonly eventName = input.required<string>({ alias: "appTrackClick" });
  private readonly telemetry = inject(TELEMETRY_SERVICE);

  @HostListener("click")
  onHostClick(): void {
    this.telemetry.trackEvent(this.eventName(), { timestamp: Date.now() });
  }
}
```

### 2.2 Komposisi Modern dengan `hostDirectives` & Pure Pipes

Salah satu fitur terbaik Angular modern adalah **`hostDirectives`**: komponen dapat mewarisi perilaku dan input/output dari satu atau beberapa directive secara **komposisi** langsung di level host tanpa membuat wrapper DOM ekstra dan tanpa *inheritance* class!

```typescript
// action-button.component.ts — Menggabungkan TrackClickDirective lewat komposisi hostDirectives
import { ChangeDetectionStrategy, Component, inject, input } from "@angular/core";
import { TrackClickDirective } from "./analytics-click.directive";
import { TELEMETRY_SERVICE } from "./telemetry.token";

@Component({
  selector: "app-action-button",
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [
    {
      directive: TrackClickDirective,
      inputs: ["appTrackClick: trackEvent"], // Ekspos input directive sebagai [trackEvent] pada komponen!
    },
  ],
  // Contoh Scoped Provider: seluruh anak komponen ini memakai Telemetry versi khusus fitur checkout!
  providers: [
    {
      provide: TELEMETRY_SERVICE,
      useValue: {
        trackEvent: (name, meta) => console.info("[Checkout Telemetry]", name, meta),
      },
    },
  ],
  template: `<button type="button"><ng-content /></button>`,
})
export class ActionButtonComponent {
  readonly variant = input<"primary" | "secondary">("primary");
  // Resolution modifier: cari service hanya di host sendiri atau parent; jika tidak ada, kembalikan null
  protected readonly telemetry = inject(TELEMETRY_SERVICE, { optional: true });
}
```

**Pure Pipes** di Angular berfungsi layaknya fungsi transformasi ter-memoize untuk template HTML (Angular hanya mengevaluasi ulang fungsi `transform` jika referensi input berubah).

```typescript
import { Pipe, type PipeTransform } from "@angular/core";

@Pipe({
  name: "rupiah",
  pure: true, // Default true; JANGAN ubah ke false kecuali sangat terpaksa!
})
export class RupiahPipe implements PipeTransform {
  transform(amount: number | null | undefined): string {
    if (amount == null) return "Rp 0";
    return `Rp ${amount.toLocaleString("id-ID")}`;
  }
}
```

### Ringkasan Resolution Modifiers `inject()` di Angular

| Modifier | Perilaku Pencarian di DI Tree | Kapan Dipakai |
| :--- | :--- | :--- |
| `{ optional: true }` | Mengembalikan `null` alih-alih melempar `NullInjectorError` jika provider tidak terdaftar. | Layanan opsional (mis. plugin telemetry atau parent container yang mungkin ada atau tidak). |
| `{ self: true }` | Hanya mencari di `ElementInjector` elemen komponen ini sendiri. | Memastikan directive/komponen memiliki instance lokal sendiri. |
| `{ skipSelf: true }` | Melompati elemen ini dan mulai mencari dari parent ke atas. | Menghindari infinite recursion saat mendekorasi atau membungkus service parent (misal nested form/accordion). |
| `{ host: true }` | Membatasi pencarian hingga batas host view komponen pemanggil. | Directive yang hanya boleh berinteraksi dengan komponen host pembungkusnya. |

---

## 3. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Menggabungkan Semua State ke Satu "God Context" di React

```tsx
// BAD (React): Satu Context raksasa berisi user, theme, cartCount, notifications, dan searchText!
// Setiap kali pengguna mengetik 1 huruf di searchText, SELURUH komponen yang membaca `user` ikut re-render!
const AppGodContext = createContext<any>(null);

// GOOD (React): Pisahkan Context berdasarkan frekuensi perubahan & domain, atau gunakan Zustand/TanStack Query.
// Untuk Context murni, pisahkan State (jarang berubah) dan Stable Actions (tidak pernah berubah).
interface AuthState { user: { id: string; role: string } | null }
interface AuthActions { login: () => Promise<void>; logout: () => void }

const AuthStateContext = createContext<AuthState | null>(null);
const AuthActionsContext = createContext<AuthActions | null>(null);
```

### Kasus 2: Menggunakan Impure Pipe (`pure: false`) atau `providedIn: 'root'` Saat Butuh Instance Per-Komponen

```typescript
// BAD (Angular): Impure pipe dievaluasi ulang pada SETIAP siklus change detection (termasuk mouse move jika Zone aktif!)
@Pipe({ name: "filterBad", pure: false })
export class FilterBadPipe implements PipeTransform {
  transform(items: string[], q: string) {
    return items.filter((i) => i.includes(q));
  }
}

// GOOD (Angular): Gunakan `computed()` Signal untuk filtering, dan hanya `pure: true` untuk Pipe format!
```

---

## 4. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Sebelum Custom Hooks (React 16.8), reuse logika memakai **Higher-Order Components (`withAuth(Component)`)** dan nested **Render Props** yang sering menyebabkan *"wrapper hell"* di React DevTools dan tabrakan nama props. Saat membaca kode lama, perlakukan HOC sebagai pola yang dapat direfactor menjadi Custom Hook secara bertahap.
- **Angular Legacy**: DI dilakukan melalui parameter `constructor(@Optional() @Inject(TOKEN) private service: MyService)` dengan dekorator parameter (`@Self()`, `@SkipSelf()`). Di Angular modern, **`inject()` di field initializer** jauh lebih ringkas, mempertahankan type inference penuh (tidak perlu `@Inject()` manual pada typed `InjectionToken`), dan bisa dipanggil di dalam fungsi komposisi maupun guard fungsional. Codebase lama juga mendaftarkan service di array `providers` milik `@NgModule`, bukan `providedIn: 'root'` atau route `providers`.

---

## 5. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Mekanisme Reuse & Dependency Injection

| Kebutuhan Arsitektur | Solusi React 19+ | Solusi Angular v19+ | Trade-off & Rekomendasi |
| :--- | :--- | :--- | :--- |
| **Reuse Logika Stateful (Tanpa UI)** | **Custom Hook (`useDebounce`, `usePagination`)** | **Injectable Service** (root/component scoped) atau fungsi helper dengan `inject()` + `Signal` | Custom Hook di React sangat simpel dan eksplisit; Service DI di Angular unggul saat butuh *swappable implementation* (mocking di test atau multi-tenant adapter via `InjectionToken`). |
| **Menyematkan Behavior ke Elemen UI** | Custom Hook + prop spreading (`{...getTriggerProps()}`) | **Directive** + **`hostDirectives`** | `hostDirectives` memungkinkan komposisi murni di metadata tanpa mengubah template HTML atau membungkus elemen tambahan. |
| **Menukar Implementasi Service untuk Test / Lingkungan Berbeda** | Dependency injection via props, Context wrapper di test, atau module mocking (`vi.mock`). | `providers: [{ provide: API_PORT, useClass: MockApiAdapter }]` di `TestBed` atau konfigurasi `app.config.ts`. | Angular DI Container membuat arsitektur *Hexagonal / Ports & Adapters* sangat natural tanpa menyentuh module loader test runner. |

---

## 6. Cek Pemahaman & Mini-Challenge

1. **React Context Blast Radius**: Sebuah `ModalProvider` membungkus `<App />` dan menyimpan `{ isOpen, openModal, closeModal }`. Jika sebuah tombol `<OpenSettingsButton />` hanya memanggil `openModal`, apakah tombol tersebut akan ikut re-render saat `isOpen` berubah? Bagaimana cara mencegahnya jika tombol itu berada di tabel 500 baris?
2. **Angular `providers` vs `viewProviders`**: Apa perbedaan jika kamu mendaftarkan service di `providers` milik `@Component` dibandingkan di `viewProviders` ketika komponen tersebut menggunakan `<ng-content />` untuk memproyeksikan komponen anak dari luar?
3. **Mini-Challenge**: Implementasikan layanan abstrak `LoggerPort` di React (via Context + Custom Hook `useLogger`) dan di Angular (via `InjectionToken<LoggerPort>` + `inject()`), di mana area `/admin` secara otomatis mengganti implementasinya dengan `AuditLoggerAdapter` sementara halaman publik memakai `ConsoleLoggerAdapter`.

---

[Daftar Isi](../README.md) | [← Bab 06: Reactivity, Rendering & Lifecycle](./06-reactivity-rendering-dan-lifecycle.md) | [Bab Berikutnya: Routing & Navigasi Enterprise →](./08-routing-dan-navigasi-enterprise.md)
