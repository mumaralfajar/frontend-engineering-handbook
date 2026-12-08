# Bab 06: Reactivity, Rendering & Lifecycle

> **Bagian:** 02 — Core Framework Side-by-Side | **Level:** Menengah → Senior | **Prasyarat:** [Bab 05](./05-arsitektur-komponen-dan-template.md) | **Estimasi Baca:** 50 menit

[Daftar Isi](../README.md) | [← Bab 05: Arsitektur Komponen & Template](./05-arsitektur-komponen-dan-template.md) | [Bab Berikutnya: Komposisi, DI & Code Reuse →](./07-komposisi-dependency-injection-dan-reuse.md)

---

## Dua Paradigma Reactivity: Top-Down Snapshot Reconciliation vs Fine-Grained Signal Graph

Ini adalah bab terpenting untuk memahami **performa dan sumber bug** pada kedua framework. Ketika state berubah:

- **React (Pull / Snapshot Reconciliation)**: Saat `setState` dipanggil, React menjadwalkan **eksekusi ulang fungsi komponen tersebut beserta seluruh child-nya secara top-down** untuk menghasilkan pohon Virtual DOM (React Elements) baru, membandingkannya dengan pohon sebelumnya (*Reconciliation* di **React Fiber**), lalu melakukan mutasi DOM minimal di fase *Commit*. Di React 19+, **React Compiler** dapat mengotomatiskan *memoization* hasil render child secara statis saat build time.
- **Angular Modern (Push-Pull Fine-Grained Signals + Zoneless)**: Nilai state disimpan dalam **Signal**. Saat `signal.set()` dipanggil, Angular tahu persis **node `computed()` dan bagian template spesifik mana saja** yang membaca signal tersebut melalui *dependency tracking* otomatis. Dalam mode **Zoneless**, Angular tidak perlu memindai seluruh pohon komponen dari root; hanya view yang terikat pada signal berubah yang diperbarui secara presisi.

```mermaid
flowchart TD
    subgraph REACT["React Fiber (Top-Down Snapshot)"]
        RS["setState() dipanggil"] --> RF["Render Phase: Jalankan Ulang Fungsi Komponen & Children"]
        RF --> RDIFF["Reconciliation: Diff Virtual DOM Baru vs Lama"]
        RDIFF --> RCOM["Commit Phase: Terapkan Patch ke Real DOM"]
        RCOM --> REFF["Jalankan useLayoutEffect -> Paint -> useEffect"]
    end

    subgraph ANGULAR["Angular Signals + Zoneless (Fine-Grained Graph)"]
        AS["signal.set() dipanggil"] --> AD["Tandai Dependent computed() & View sebagai Dirty (Push)"]
        AD --> AR["Baca nilai computed() Lazy hanya jika dipakai (Pull)"]
        AR --> ADOM["Perbarui Ekspresi DOM Terkait Secara Langsung (No Root Tree Scan)"]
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

### Contoh React 19+: Derived State Tanpa `useEffect` & Cleanup Efek Eksternal

```tsx
import { useEffect, useId, useMemo, useRef, useState } from "react";

interface FilterableTableProps {
  rows: readonly { id: string; name: string; active: boolean }[];
}

export function FilterableTable({ rows }: FilterableTableProps) {
  const [query, setQuery] = useState("");
  const [onlyActive, setOnlyActive] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  // GOOD: Derived state dihitung langsung saat render (atau useMemo jika mahal; React Compiler otomatis mengoptimalkannya)
  const visibleRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (onlyActive && !r.active) return false;
      return r.name.toLowerCase().includes(normalized);
    });
  }, [rows, query, onlyActive]);

  // GOOD: useEffect hanya untuk sinkronisasi ke sistem eksternal (window resize listener)
  useEffect(() => {
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize); // Cleanup wajib!
  }, []);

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

> **React StrictMode Double-Invocation**: Di mode development (`<StrictMode>`), React sengaja menjalankan fungsi komponen dan siklus setup+cleanup `useEffect` **dua kali** untuk mengungkap efek yang lupa menulis fungsi cleanup (seperti WebSocket atau event listener yang tertinggal ganda). Ini fitur diagnostik, bukan bug React!

---

## 2. Implementasi Angular v19+: Signals, LinkedSignal, Lifecycle & Zoneless

Angular v19+ memisahkan secara tegas antara **State Primitif (`signal`)**, **Derived State (`computed`)**, **Mutable Dependent State (`linkedSignal`)**, dan **Side Effects (`effect`)**.

### Primitif Signals & Lifecycle Hooks Modern

| API Angular v19+ | Peran | Penjelasan Teknis |
| :--- | :--- | :--- |
| **`signal(initial)`** | Writable reactive value | Memegang nilai; diubah dengan `.set()` atau `.update()`. |
| **`computed(() => ...)`** | Pure, lazy, memoized derived state | Otomatis melacak signal yang dibaca di dalamnya; tidak pernah memicu efek samping dan hanya dihitung ulang jika dependensi berubah *dan* ada yang membacanya. |
| **`linkedSignal(...)`** | Writable signal yang otomatis reset saat source signal berubah | Fitur baru Angular v19+: sangat berguna saat daftar opsi berubah (mis. kategori produk berganti) lalu pilihan aktif otomatis reset ke item pertama, tetapi tetap bisa diubah manual oleh pengguna! |
| **`effect(() => ...)`** | Side effect sinkronisasi eksternal (DOM, Canvas, `localStorage`) | Berjalan asinkron saat dependensi signal berubah; mendukung fungsi `onCleanup`. **Bukan** untuk menyalin state ke signal lain! |
| **`DestroyRef`** | Lifecycle cleanup modern | Pengganti `ngOnDestroy` yang dapat di-inject ke fungsi helper manapun (`inject(DestroyRef).onDestroy(...)`). |
| **`afterNextRender` / `afterRenderEffect`** | DOM-safe lifecycle hooks (SSR-compatible) | Hanya berjalan di **browser** setelah DOM selesai di-render; aman dari crash SSR saat mengakses `window` atau `ResizeObserver`. |

### Contoh Angular v19+: Signals, `linkedSignal`, `afterNextRender` & `DestroyRef` (Zoneless Ready)

```typescript
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
  type ElementRef,
} from "@angular/core";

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
      <label for="table-search">Cari data:</label>
      <input
        id="table-search"
        #searchInput
        [value]="query()"
        (input)="onQueryInput($event)"
      />
      <label>
        <input
          type="checkbox"
          [checked]="onlyActive()"
          (change)="onlyActive.set(!onlyActive())"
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

  protected readonly query = signal("");
  protected readonly onlyActive = signal(false);
  protected readonly viewportWidth = signal(1280);

  // Signal-based ViewChild query (menggantikan @ViewChild decorator)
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
    // Sinkronisasi window listener secara aman di browser (SSR-safe) & Zoneless-safe
    afterNextRender(() => {
      this.viewportWidth.set(window.innerWidth);
      const onResize = () => this.viewportWidth.set(window.innerWidth);
      window.addEventListener("resize", onResize);
      this.destroyRef.onDestroy(() => window.removeEventListener("resize", onResize));
    });

    // Contoh effect yang sah: menyimpan preferensi filter ke sistem eksternal (localStorage)
    effect((onCleanup) => {
      const currentQuery = this.query();
      const timer = setTimeout(() => {
        localStorage.setItem("last_table_query", currentQuery);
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
2. **`ChangeDetectionStrategy.OnPush`**: Komponen hanya dicek jika: (a) referensi `input()` berubah, (b) event DOM berasal dari komponen/anaknya, (c) `async` pipe menerima nilai baru, atau (d) sebuah **Signal** yang dibaca di template berubah.
3. **Zoneless (`provideExperimentalZonelessChangeDetection()` di v18/v19+)**: Menghapus `Zone.js` sepenuhnya (~30KB lebih ringan, stack trace debug jauh lebih bersih, kompatibel penuh dengan `async/await` native tanpa monkey-patching). Reaktivitas digerakkan langsung oleh Signals, `async` pipe, dan DOM events.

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
| **Granularitas Update** | Level subtree komponen (kecuali dimemoize). | Level node template & signal spesifik (*fine-grained*). | Pada dashboard berfrekuensi update tinggi (mis. ticker harga 60 update/detik di 1 sel), Angular Signals menghindari eksekusi ulang fungsi parent/sibling tanpa perlu optimasi manual. |
| **Efek Samping & Lifecycle** | Terpadu dalam `useEffect` + cleanup return. | Terpisah: `computed` (derivasi), `linkedSignal` (resettable state), `effect` (side effect), `afterNextRender` (DOM), `DestroyRef` (cleanup). | Pemisahan konsep di Angular terasa lebih verbose di awal, tetapi mencegah penyalahgunaan `effect` untuk state derivasi dan lebih aman untuk SSR. |

---

## 6. Cek Pemahaman & Mini-Challenge

1. **Diagnostik Stale Closure**: Dalam komponen React dengan `useEffect(() => { const id = setInterval(() => setSeconds(seconds + 1), 1000); return () => clearInterval(id); }, [])`, mengapa penghitung berhenti di angka `1`? Sebutkan dua cara memperbaikinya secara benar.
2. **Angular `computed` vs `linkedSignal`**: Mengapa `computed()` tidak cocok dipakai ketika pengguna memilih kategori produk (`categoryId`) yang mengubah daftar produk (`products()`), lalu `selectedProductId` harus otomatis tereset ke produk pertama tetapi *juga bisa* diubah manual lewat klik pengguna?
3. **Mini-Challenge (Bridge ke [Lab 3](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Buat komponen *Countdown Timer* yang dapat di-pause, di-resume, dan di-reset, memastikan tidak ada memory leak interval saat komponen di-unmount/destroy di tengah jalan, di React 19 dan Angular v19+.

---

[Daftar Isi](../README.md) | [← Bab 05: Arsitektur Komponen & Template](./05-arsitektur-komponen-dan-template.md) | [Bab Berikutnya: Komposisi, DI & Code Reuse →](./07-komposisi-dependency-injection-dan-reuse.md)
