# Bab 06: Reactivity, Rendering & Lifecycle

> **Bagian:** 02 — Core Framework Side-by-Side | **Level:** Menengah → Senior | **Prasyarat:** [Bab 05](./05-arsitektur-komponen-dan-template.md) | **Estimasi Baca:** 50 menit

[Daftar Isi](../README.md) | [← Bab 05: Arsitektur Komponen & Template](./05-arsitektur-komponen-dan-template.md) | [Bab Berikutnya: Komposisi, DI & Code Reuse →](./07-komposisi-dependency-injection-dan-reuse.md)

---

## Dua Paradigma Reactivity: Top-Down Snapshot Reconciliation vs Fine-Grained Signal Graph

Ini adalah bab terpenting untuk memahami **performa dan sumber bug** pada kedua framework. Ketika state berubah:

- **React (Pull / Snapshot Reconciliation)**: Saat `setState` dipanggil, React menjadwalkan **eksekusi ulang fungsi komponen tersebut beserta seluruh child-nya secara top-down** untuk menghasilkan pohon Virtual DOM (React Elements) baru, membandingkannya dengan pohon sebelumnya (*Reconciliation* di **React Fiber**), lalu melakukan mutasi DOM minimal di fase *Commit*. Di React 19+, **React Compiler** dapat mengotomatiskan *memoization* hasil render child secara statis saat build time.
- **Angular Modern (Push-Pull Signal Graph + Zoneless)**: Nilai state disimpan dalam **Signal**. Saat `signal.set()` dipanggil, Angular menandai hanya `computed()` dependen dan *component view (`LView`)* spesifik yang membaca signal tersebut (*view-level local change detection*), sambil melewati subtree ancestor dan sibling `OnPush` yang tidak terdampak, lalu Ivy memperbarui binding DOM yang berubah secara selektif tanpa perlu `Zone.js` memindai dari root.

```mermaid
flowchart TD
    subgraph REACT["React Fiber (Top-Down Snapshot)"]
        RS["setState() dipanggil"] --> RF["Render Phase: Jalankan Ulang Fungsi Komponen & Children"]
        RF --> RDIFF["Reconciliation: Diff Virtual DOM Baru vs Lama"]
        RDIFF --> RCOM["Commit Phase: Terapkan Patch ke Real DOM"]
        RCOM --> REFF["Jalankan useLayoutEffect -> Paint -> useEffect"]
    end

    subgraph ANGULAR["Angular Signals + Zoneless (Local View Graph)"]
        AS["signal.set() dipanggil"] --> AD["Tandai Dependent computed() & LView Terkait sebagai Dirty (Push)"]
        AD --> AR["Baca nilai computed() Lazy hanya jika dipakai (Pull)"]
        AR --> ADOM["Re-evaluasi View Terkait & Patch Binding DOM Berubah (No Root Scan)"]
    end
```

---

## 1. Implementasi React 19+: Hooks, Lifecycle & React Compiler

Di React, **tidak ada lifecycle method terpisah** seperti `onInit` atau `onDestroy`; semuanya dinyatakan lewat *render flow* dan sinkronisasi efek (`useEffect`).

### Peta Lengkap Hooks Inti

| Hook | Tujuan Sebenarnya | Kapan Dipakai & Catatan Penting |
| :--- | :--- | :--- |
| **`useState`** | Menyimpan state lokal yang memicu re-render saat berubah. | Gunakan functional updater `setCount(c => c + 1)` bila bergantung pada nilai sebelumnya. |
| **`useRef`** | Kotak mutable `{ current }` yang **bertahan antar render tanpa memicu re-render**. | Menyimpan referensi DOM (`<input ref={inputRef} />`), `timerId`, atau instance library imperatif (Chart.js, Map). |
| **`useEffect`** | **HANYA untuk sinkronisasi dengan sistem eksternal** (WebSocket, timer, DOM listener, third-party widget). | Berjalan *setelah* browser selesai Paint. Wajib mengembalikan fungsi cleanup untuk menghindari memory leak. |
| **`useLayoutEffect`** | Sama seperti `useEffect`, namun berjalan **sinkron sebelum browser Paint**. | Hanya untuk mengukur ukuran DOM (`getBoundingClientRect`) dan langsung memposisikan tooltip/popover agar tidak berkedip (*flicker*). |
| **`useId`** | Menghasilkan ID unik yang stabil antara Server (SSR) dan Client. | Menghubungkan `<label htmlFor={id}>` dan `<input id={id} />`. |
| **`useSyncExternalStore`** | Berlangganan store eksternal non-React secara aman dari *tearing* pada Concurrent Rendering. | Dipakai internal oleh Zustand/Redux, atau saat membungkus `window.matchMedia` / `navigator.onLine`. |

### Contoh React 19+: Derived State Tanpa `useEffect` & `useSyncExternalStore` SSR-Safe

```tsx
import { useId, useMemo, useRef, useState, useSyncExternalStore } from "react";

interface FilterableTableProps {
  rows: readonly { id: string; name: string; active: boolean }[];
}

function subscribeViewportWidth(callback: () => void) {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

export function FilterableTable({ rows }: FilterableTableProps) {
  const [query, setQuery] = useState("");
  const [onlyActive, setOnlyActive] = useState(false);

  // GOOD: SSR-safe & bebas hydration mismatch berkat getServerSnapshot (() => 1280)
  const viewportWidth = useSyncExternalStore(
    subscribeViewportWidth,
    () => window.innerWidth,
    () => 1280
  );

  const searchInputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  // GOOD: Derived state dihitung langsung saat render (React Compiler otomatis mengoptimalkannya)
  const visibleRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyActive && !r.active) return false;
      return r.name.toLowerCase().includes(normalized);
    });
  }, [rows, query, onlyActive]);

  return (
    <section aria-label={`Tabel (${viewportWidth}px)`}>
      <label htmlFor={inputId}>Cari data:</label>
      <input
        id={inputId}
        ref={searchInputRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <label>
        <input
          type="checkbox"
          checked={onlyActive}
          onChange={(e) => setOnlyActive(e.target.checked)}
        />
        Hanya aktif
      </label>
      <button type="button" onClick={() => searchInputRef.current?.focus()}>
        Fokus Pencarian
      </button>
      <p>Menampilkan {visibleRows.length} baris</p>
    </section>
  );
}
```

> **React StrictMode, Batching & React Compiler**:
> - Di development (`<StrictMode>`), React menjalankan komponen dan siklus setup+cleanup `useEffect` **dua kali** untuk mengungkap efek tanpa cleanup.
> - Sejak React 18+, seluruh pembaruan state (termasuk di dalam `setTimeout` dan `Promise`) mengalami **Automatic Batching**; gunakan `flushSync` hanya jika mutasi DOM sinkron benar-benar mendesak.
> - **React Compiler** mengotomatiskan memoization dengan syarat kode mematuhi **Rules of React** (render murni, tidak memutasi props/state in-place, tidak membaca/menulis `.current` ref selama render); tambahkan directive `"use no memo"` hanya sebagai escape hatch darurat.

---

## 2. Implementasi Angular v19+: Signals, LinkedSignal, Lifecycle & Zoneless

Angular v19+ memisahkan secara tegas antara **State Primitif (`signal`)**, **Derived State (`computed`)**, **Mutable Dependent State (`linkedSignal`)**, dan **Side Effects (`effect`)**.

### Primitif Signals & Lifecycle Hooks Modern

| API Angular v19+ | Peran | Penjelasan Teknis |
| :--- | :--- | :--- |
| **`signal(initial, options?)`** | Writable reactive value | Memegang nilai; diubah dengan `.set()` atau `.update()`. Mendukung opsi `{ equal: ... }` custom equality (default `Object.is`, mutasi array in-place tidak memicu update!). |
| **`computed(() => ...)`** | Pure, lazy, memoized derived state | Otomatis melacak signal yang dibaca di dalamnya; gunakan `untracked(() => otherSignal())` bila perlu membaca signal tanpa mendaftarkan dependensi. |
| **`linkedSignal(...)`** | Writable signal yang otomatis reset saat source signal berubah | Fitur *developer preview* di Angular v19 (stabil di v20+): otomatis reset saat source berubah, namun tetap bisa diubah manual oleh pengguna. |
| **`effect(() => ...)`** | Side effect sinkronisasi state non-DOM | Di Angular v19+, component-level `effect()` dijadwalkan di dalam **siklus Change Detection** (sebelum render DOM komponen) dan berjalan juga saat SSR! Mendukung `onCleanup`. Catatan: flag `allowSignalWrites` telah dihapus di v19, namun menulis derived state di `effect` tetap anti-pattern. |
| **`DestroyRef`** | Lifecycle cleanup modern | Pengganti `ngOnDestroy` yang dapat di-inject ke fungsi helper manapun (`inject(DestroyRef).onDestroy(...)`). |
| **`afterNextRender` / `afterRenderEffect`** | Browser-only DOM lifecycle hooks (SSR-safe) | Hanya berjalan di **browser** setelah DOM selesai di-render; mendukung render phases (`earlyRead`, `write`, `mixedReadWrite`, `read`) untuk mencegah *layout thrashing*. |

### Contoh Angular v19+: Signals, `linkedSignal`, `afterNextRender` & `DestroyRef` (Zoneless Ready)

```typescript
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
  type ElementRef,
} from "@angular/core";

let nextTableInstanceId = 0;

interface RowItem {
  id: string;
  name: string;
  active: boolean;
}

@Component({
  selector: "app-filterable-table",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section [attr.aria-label]="'Tabel (' + viewportWidth() + 'px)'">
      <label [for]="inputId">Cari data:</label>
      <input
        [id]="inputId"
        #searchInput
        [value]="query()"
        (input)="onQueryInput($event)"
      />
      <label>
        <input
          type="checkbox"
          [checked]="onlyActive()"
          (change)="onlyActive.update(v => !v)"
        />
        Hanya aktif
      </label>
      <button type="button" (click)="focusSearch()">Fokus Pencarian</button>
      <p>Menampilkan {{ visibleRows().length }} baris | Terpilih: {{ selectedRowId() ?? "-" }}</p>
    </section>
  `,
})
export class FilterableTableComponent {
  readonly rows = input.required<readonly RowItem[]>();

  protected readonly inputId = `table-search-${++nextTableInstanceId}`;
  protected readonly query = signal("");
  protected readonly onlyActive = signal(false);
  protected readonly viewportWidth = signal(1280);
  private hasHydratedStorage = false;

  // Signal-based ViewChild query (menggantikan @ViewChild decorator; jangan baca di constructor sebelum view siap -> NG0951!)
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>("searchInput");
  private readonly destroyRef = inject(DestroyRef);

  // Derived state murni: lazy & memoized otomatis tanpa dependency array manual!
  protected readonly visibleRows = computed(() => {
    const normalized = this.query().trim().toLowerCase();
    const activeFilter = this.onlyActive();
    return this.rows().filter((r) => {
      if (activeFilter && !r.active) return false;
      return r.name.toLowerCase().includes(normalized);
    });
  });

  // Angular v19+ linkedSignal: otomatis memilih baris pertama saat hasil filter berubah,
  // namun pengguna tetap bebas mengubah `selectedRowId.set(...)` secara manual!
  protected readonly selectedRowId = linkedSignal<readonly RowItem[], string | null>({
    source: this.visibleRows,
    computation: (newRows, previous) => {
      const stillExists = newRows.some((r) => r.id === previous?.value);
      return stillExists ? (previous?.value ?? null) : (newRows[0]?.id ?? null);
    },
  });

  constructor() {
    // Sinkronisasi browser-only (SSR-safe & Zoneless-safe) dengan render phase `earlyRead`
    afterNextRender({
      earlyRead: () => {
        this.viewportWidth.set(window.innerWidth);
        try {
          const saved = localStorage.getItem("last_table_query");
          if (saved) this.query.set(saved);
        } catch {
          // Abaikan error storage pada mode privat / pembatasan browser
        } finally {
          this.hasHydratedStorage = true;
        }
        const onResize = () => this.viewportWidth.set(window.innerWidth);
        window.addEventListener("resize", onResize);
        this.destroyRef.onDestroy(() => window.removeEventListener("resize", onResize));
      },
    });

    // afterRenderEffect hanya jalan di browser setelah DOM render (aman dari SSR crash localStorage!)
    afterRenderEffect((onCleanup) => {
      const currentQuery = this.query();
      if (!this.hasHydratedStorage) return; // Jangan timpa nilai tersimpan saat inisialisasi awal
      const timer = setTimeout(() => {
        try {
          localStorage.setItem("last_table_query", currentQuery);
        } catch {
          // Abaikan quota exceeded
        }
      }, 300);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected onQueryInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.query.set(target.value);
  }

  protected focusSearch(): void {
    this.searchInput().nativeElement.focus();
  }
}
```

### Evolusi Change Detection Angular: `Default` → `OnPush` → `Zoneless`

1. **Default (`Zone.js` Era)**: `Zone.js` mem-monkey-patch seluruh event browser (`click`, `setTimeout`, `Promise`, `XHR`). Setiap kali event apapun selesai, Angular menyapu *seluruh pohon komponen dari root ke daun* untuk mengecek apakah ada nilai template yang berubah — tidak efisien di aplikasi raksasa.
2. **`ChangeDetectionStrategy.OnPush`**: Komponen hanya dicek jika: (a) referensi `input()` berubah, (b) event DOM berasal dari komponen/anaknya (`markAncestorsForTraversal`), (c) `async` pipe menerima nilai baru, atau (d) sebuah **Signal** yang dibaca di template berubah (**local change detection**: hanya *view* terkait yang diperbarui tanpa memeriksa ancestor maupun sibling `OnPush` lain).
3. **Zoneless (`provideExperimentalZonelessChangeDetection()` di v18/v19 → `provideZonelessChangeDetection()` di v20+)**: Menghapus `Zone.js` sepenuhnya (~30KB lebih ringan, stack trace debug jauh lebih bersih, kompatibel penuh dengan `async/await` native tanpa monkey-patching). Reaktivitas digerakkan langsung oleh Signals, `async` pipe, dan DOM events.

---

## 3. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: "You Might Not Need an Effect" — Menyinkronkan Derived State Lewat Effect

Ini adalah kesalahan nomor satu di React *dan* di Angular Signals.

```tsx
// BAD (React): Menggunakan useEffect untuk menghitung derived state
// Menimbulkan 2x render cycle (render dengan fullName basi -> effect jalan -> setState -> render ulang!)
function UserSummaryBad({ firstName, lastName }: { firstName: string; lastName: string }) {
  const [fullName, setFullName] = useState("");
  useEffect(() => {
    setFullName(`${firstName} ${lastName}`);
  }, [firstName, lastName]);

  return <h2>{fullName}</h2>;
}

// GOOD (React): Hitung langsung saat render! Zero extra render, zero state redundancy.
function UserSummaryGood({ firstName, lastName }: { firstName: string; lastName: string }) {
  const fullName = `${firstName} ${lastName}`;
  return <h2>{fullName}</h2>;
}
```

```typescript
// BAD (Angular): Menulis signal lain di dalam effect() — rawan loop dan glitch sinkronisasi
export class UserSummaryBadComponent {
  readonly firstName = input.required<string>();
  readonly lastName = input.required<string>();
  readonly fullName = signal("");

  constructor() {
    effect(() => {
      this.fullName.set(`${this.firstName()} ${this.lastName()}`); // Anti-pattern!
    });
  }
}

// GOOD (Angular): Gunakan `computed()` yang deklaratif, sinkron, dan ter-memoize
export class UserSummaryGoodComponent {
  readonly firstName = input.required<string>();
  readonly lastName = input.required<string>();
  protected readonly fullName = computed(() => `${this.firstName()} ${this.lastName()}`);
}
```

### Kasus 2: Mengakses `window` Langsung di Constructor / Render Body Saat SSR

```typescript
// BAD (React / Angular SSR): Akan crash `ReferenceError: window is not defined` di Node.js SSR!
// React: const width = window.innerWidth; (di luar useEffect / tanpa guard typeof window)
// Angular: constructor() { window.addEventListener("resize", ...); }

// GOOD:
// React -> baca di dalam useEffect atau inisialisasi aman + useSyncExternalStore
// Angular -> bungkus dalam `afterNextRender(() => ...)` atau cek `isPlatformBrowser(inject(PLATFORM_ID))`
```

---

## 4. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Class components menggunakan `componentDidMount`, `componentDidUpdate`, `componentWillUnmount`, dan `shouldComponentUpdate`. Sebelum React Compiler hadir, optimasi render manual bergantung penuh pada `React.memo`, `useMemo`, dan `useCallback` — yang sering gagal bila parent mengirim inline object/arrow function (`style={{ margin: 8 }}`).
- **Angular Legacy**: Mengandalkan `Zone.js` sebagai detektor perubahan implisit, decorator `@ViewChild`, `ngOnChanges(changes: SimpleChanges)` untuk merespons perubahan input (rentan bug string key `'product'`), dan `ngOnDestroy` manual dengan `Subject<void>()` + `takeUntil(this.destroy$)`.

---

## 5. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Model Reaktivitas & Kontrol Performa Rendering

| Dimensi | React 19 (Fiber + Compiler) | Angular v19+ (Signals + OnPush/Zoneless) | Analisis Trade-off |
| :--- | :--- | :--- | :--- |
| **Dependency Tracking** | Eksplisit via dependency array (`[a, b]`) di Hooks, atau otomatis oleh **React Compiler** saat build. | **Otomatis saat runtime** oleh `computed()` dan `effect()` berdasarkan signal yang dibaca. | Pemula React sering terjebak *stale closure* akibat dependency array salah; Angular Signals meniadakan dependency array, tetapi engineer wajib ingat memanggil signal dengan `()` bukan mengirim referensinya mentah. |
| **Granularitas Update** | Level subtree komponen (kecuali dimemoize oleh dev / React Compiler). | Level *component view (`LView`)* yang terikat signal (*local change detection*). | Pada dashboard berfrekuensi update tinggi (mis. ticker harga), Angular Signals melewati pemeriksaan ancestor & sibling `OnPush` tanpa memoization manual. |
| **Efek Samping & Lifecycle** | Terpadu dalam `useEffect` + cleanup return. | Terpisah: `computed` (derivasi), `linkedSignal` (resettable state), `effect` (side effect), `afterNextRender` (DOM), `DestroyRef` (cleanup). | Pemisahan konsep di Angular terasa lebih verbose di awal, tetapi mencegah penyalahgunaan `effect` untuk state derivasi dan lebih aman untuk SSR. |

---

## 6. Cek Pemahaman & Mini-Challenge

1. **Diagnostik Stale Closure**: Dalam komponen React dengan `useEffect(() => { const id = setInterval(() => setSeconds(seconds + 1), 1000); return () => clearInterval(id); }, [])`, mengapa penghitung berhenti di angka `1`? Sebutkan dua cara memperbaikinya secara benar.
2. **Angular `computed` vs `linkedSignal`**: Mengapa `computed()` tidak cocok dipakai ketika pengguna memilih kategori produk (`categoryId`) yang mengubah daftar produk (`products()`), lalu `selectedProductId` harus otomatis tereset ke produk pertama tetapi *juga bisa* diubah manual lewat klik pengguna?
3. **Mini-Challenge (Bridge ke [Lab 3](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Buat komponen *Countdown Timer* yang dapat di-pause, di-resume, dan di-reset, memastikan tidak ada memory leak interval saat komponen di-unmount/destroy di tengah jalan, di React 19 dan Angular v19+.

---

[Daftar Isi](../README.md) | [← Bab 05: Arsitektur Komponen & Template](./05-arsitektur-komponen-dan-template.md) | [Bab Berikutnya: Komposisi, DI & Code Reuse →](./07-komposisi-dependency-injection-dan-reuse.md)
