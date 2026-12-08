# Bab 10: Asynchronous Programming & RxJS vs Async/Await

> **Bagian:** 02 — Core Framework Side-by-Side | **Level:** Menengah → Architect | **Prasyarat:** [Bab 02](../01-fondasi/02-javascript-modern-mendalam.md), [Bab 06](./06-reactivity-rendering-dan-lifecycle.md) | **Estimasi Baca:** 50 menit

[Daftar Isi](../README.md) | [← Bab 09: Forms & Validasi Kompleks](./09-forms-dan-validasi-kompleks.md) | [Bab Berikutnya: State Management & Arsitektur Data →](../03-state-data-dan-rendering/11-state-management-dan-arsitektur-data.md)

---

## Dua Mental Model Asinkronisitas: Single-Value Promises vs Multi-Value Reactive Streams

Salah satu kejutan terbesar bagi developer React saat belajar Angular (atau sebaliknya) adalah cara menangani proses asinkron:

- **React (Promise / `async-await` + Concurrent UI Primitives)**: React menganggap request asinkron sebagai nilai tunggal di masa depan (*Promise*) atau status server cache (lewat library seperti TanStack Query). Untuk menjaga UI tetap responsif saat komputasi/transisi berat, React 18/19 mengandalkan **Concurrent Rendering** (`useTransition`, `useDeferredValue`, `Suspense`, dan `use()`).
- **Angular (RxJS Observable Streams + Signals Interop)**: Angular memandang event pengguna, HTTP request, WebSocket, dan perubahan route sebagai **aliran data berkelanjutan sepanjang waktu (*Stream / Observable*)**. Keunggulan mutlak RxJS adalah **deklarasi pembatalan, penggabungan, debounce, dan pengendalian *race condition*** langsung di satu pipeline operator (`switchMap`, `exhaustMap`, `concatMap`, `mergeMap`).

```mermaid
sequenceDiagram
    participant U as "User Mengetik"
    participant S1 as "Request 1 (query='re')"
    participant S2 as "Request 2 (query='react')"
    participant UI as "Layar Hasil"

    Note over U,UI: Tanpa Pembatalan (Race Condition Bug!)
    U->>S1: Ketik "re" (jaringan lambat: 800ms)
    U->>S2: Ketik "react" (jaringan cepat: 150ms)
    S2-->>UI: Hasil "react" tampil di 150ms
    S1-->>UI: Hasil "re" tiba di 800ms -> MENIMPA hasil "react"!

    Note over U,UI: Dengan AbortController (React) / switchMap (Angular)
    U->>S1: Ketik "re"
    U->>S2: Ketik "react" -> OTOMATIS ABORT / UNSUBSCRIBE Request 1!
    S2-->>UI: Hanya hasil "react" yang tampil!
```

---

## 1. Implementasi React 19+: `AbortController`, `useTransition`, `useDeferredValue`, `Suspense` & `use()`

### 1.1 Pencarian Aman dari Race Condition + `useDeferredValue`

Di React, mencegah *race condition* pada effect dilakukan dengan `AbortController` (dan/atau flag `isStale`), sementara menjaga input tetap mulus saat daftar besar sedang di-filter/render memakai **`useDeferredValue`** atau **`useTransition`**.

```tsx
// SearchUsersReact.tsx
import { useDeferredValue, useEffect, useState, useTransition } from "react";

interface UserResult {
  id: string;
  name: string;
}

export function SearchUsersReact() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Nilai `deferredQuery` tertinggal secara elegan jika render list berat,
  // sehingga input keyboard tidak pernah patah-patah (INP tetap rendah).
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    const trimmed = deferredQuery.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    const debounceId = setTimeout(() => {
      startTransition(async () => {
        try {
          setError(null);
          const res = await fetch(`/api/users?q=${encodeURIComponent(trimmed)}`, {
            signal: controller.signal,
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = (await res.json()) as UserResult[];
          setResults(data);
        } catch (err: unknown) {
          if (err instanceof DOMException && err.name === "AbortError") {
            return; // Normal: dibatalkan karena user mengetik karakter baru
          }
          setError("Gagal memuat pencarian pengguna.");
        }
      });
    }, 300);

    return () => {
      clearTimeout(debounceId);
      controller.abort(); // Membatalkan request HTTP sebelumnya!
    };
  }, [deferredQuery]);

  return (
    <section>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Cari user..."
      />
      {isPending && <span aria-live="polite"> Memuat...</span>}
      {error && <p role="alert">{error}</p>}
      <ul>
        {results.map((u) => (
          <li key={u.id}>{u.name}</li>
        ))}
      </ul>
    </section>
  );
}
```

### 1.2 React 19 `use()` + `<Suspense>` untuk Promise dari Parent / Server Component

React 19 memperkenalkan API **`use(promise)`**, yang berbeda dari Hook biasa karena **dapat dipanggil secara kondisional** di dalam `if` atau loop. Ketika Promise belum selesai, komponen otomatis *suspend* ke `<Suspense fallback={...}>` terdekat (lalu ditangani oleh `ErrorBoundary` jika Promise reject).

```tsx
import { Suspense, use } from "react";

function UserDetails({ userPromise }: { userPromise: Promise<{ name: string; tier: string }> }) {
  // React 19 `use()`: menangguhkan render sampai promise selesai!
  const user = use(userPromise);
  return <p>{user.name} ({user.tier})</p>;
}

export function ProfileCard({ userPromise }: { userPromise: Promise<{ name: string; tier: string }> }) {
  return (
    <Suspense fallback={<p>Memuat profil...</p>}>
      <UserDetails userPromise={userPromise} />
    </Suspense>
  );
}
```

> **Peringatan Penting**: Jangan pernah membuat Promise baru langsung di dalam render komponen yang memanggil `use()` (mis. `use(fetch(...))`), karena setiap render akan menciptakan Promise baru dan memicu infinite loop Suspense! Promise harus dibuat di Server Component, Route Loader, atau di-cache (seperti TanStack Query).

---

## 2. Implementasi Angular v19+: Production RxJS & Signals Interop

### 2.1 Konsep Kunci RxJS: Cold vs Hot Observables & Subjects

- **Cold Observable** (mis. `httpClient.get(...)`, `timer(...)`): Eksekusi *lazy* baru berjalan saat di-subscribe; setiap subscriber memicu eksekusi HTTP terpisah.
- **Hot Observable** (mis. `fromEvent`, WebSocket stream, `Subject`, `shareReplay()`): Sumber data sudah aktif/dibagikan ke banyak subscriber.
- **Subjects**:
  - `Subject<T>`: Event bus murni tanpa nilai awal.
  - `BehaviorSubject<T>`: Menyimpan nilai terkini (memiliki `.value`) dan langsung mengirimkannya ke subscriber baru.
  - `ReplaySubject<T>(n)`: Mengulang `n` event terakhir ke subscriber baru.

### 2.2 Empat Higher-Order Flattening Operators Penentu Senioritas

Dalam wawancara teknis maupun review kode Angular, kekeliruan memilih di antara 4 operator ini menjadi penyebab utama bug pembayaran ganda dan race condition:

| Operator | Perilaku Saat Event Baru Masuk Saat Inner Observable Masih Berjalan | Kasus Penggunaan Nyata di Production |
| :--- | :--- | :--- |
| **`switchMap`** | **Membatalkan (unsubscribe)** inner observable lama dan langsung beralih ke yang baru. | **Typeahead search**, filter tabel, memuat detail item saat ID route berubah. *(JANGAN dipakai untuk HTTP POST/DELETE yang tidak boleh batal di tengah jalan!)* |
| **`exhaustMap`** | **Mengabaikan** event baru sampai inner observable saat ini selesai. | **Tombol Login / Tombol Bayar Checkout / Refresh Token** — mencegah double-submit akibat klik berulang kali! |
| **`concatMap`** | **Mengantrekan** event baru secara berurutan (FIFO) hingga yang sebelumnya selesai. | Menyimpan perubahan langkah berurutan, antrean upload file berurutan di mana urutan wajib terjaga. |
| **`mergeMap`** | Menjalankan semua inner observable **secara paralel** tanpa batas urutan. | Menghapus beberapa item independen bersamaan atau mendengarkan event paralel (gunakan parameter kedua `concurrent` bila perlu membatasi). |

### 2.3 Contoh Lengkap Angular v19+: RxJS ↔ Signals Interop (`toObservable`, `toSignal`, `rxResource`, `takeUntilDestroyed`)

```typescript
// search-users.component.ts
import { HttpClient } from "@angular/common/http";
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from "@angular/core";
import { takeUntilDestroyed, toObservable, toSignal } from "@angular/core/rxjs-interop";
import {
  Subject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  exhaustMap,
  of,
  retry,
  switchMap,
  tap,
} from "rxjs";

interface UserResult {
  id: string;
  name: string;
}

@Component({
  selector: "app-search-users",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <input
        type="search"
        [value]="query()"
        (input)="onQueryChange($event)"
        placeholder="Cari user..."
      />
      @if (isSearching()) {
        <span aria-live="polite"> Memuat...</span>
      }
      @if (errorMsg()) {
        <p role="alert">{{ errorMsg() }}</p>
      }
      <ul>
        @for (u of results(); track u.id) {
          <li>
            {{ u.name }}
            <button type="button" (click)="promoteClick$.next(u.id)">
              Promosikan (Anti Double-Click)
            </button>
          </li>
        }
      </ul>
    </section>
  `,
})
export class SearchUsersComponent {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly query = signal("");
  protected readonly isSearching = signal(false);
  protected readonly errorMsg = signal<string | null>(null);

  // Trigger imperatif untuk aksi user yang tidak boleh double-submit
  protected readonly promoteClick$ = new Subject<string>();

  // 1. RxJS Interop: Konversi Signal -> Observable -> switchMap -> Signal
  private readonly results$ = toObservable(this.query).pipe(
    debounceTime(300),
    distinctUntilChanged(),
    switchMap((q) => {
      const trimmed = q.trim();
      if (!trimmed) return of([] as UserResult[]);
      this.isSearching.set(true);
      this.errorMsg.set(null);

      return this.http
        .get<UserResult[]>("/api/users", { params: { q: trimmed } })
        .pipe(
          retry({ count: 1, delay: 500 }),
          catchError(() => {
            this.errorMsg.set("Gagal memuat pencarian pengguna.");
            return of([] as UserResult[]);
          }),
          tap(() => this.isSearching.set(false))
        );
    })
  );

  // `toSignal` otomatis berlangganan dan otomatis unsubscribe saat komponen hancur!
  protected readonly results = toSignal(this.results$, { initialValue: [] as UserResult[] });

  constructor() {
    // 2. exhaustMap untuk tombol mutasi kritikal + takeUntilDestroyed() untuk cleanup otomatis
    this.promoteClick$
      .pipe(
        exhaustMap((userId) =>
          this.http.post(`/api/users/${userId}/promote`, {}).pipe(
            catchError(() => {
              this.errorMsg.set("Gagal mempromosikan user.");
              return of(null);
            })
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  protected onQueryChange(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }
}
```

> **Catatan Angular v19+ `resource()` & `rxResource()`**: Untuk kebutuhan *read-only async data fetching* berbasis Signal reaktif (tanpa pipeline operator rumit), Angular v19 juga memperkenalkan API eksperimental `resource()` (Promise-based) dan `rxResource()` (Observable-based) yang langsung menyediakan `value()`, `isLoading()`, `error()`, serta otomatis membatalkan request sebelumnya via `AbortSignal` setiap kali `request` signal berubah!

---

## 3. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Nested Subscribe & `switchMap` pada Operasi Mutasi (POST/DELETE) di Angular

```typescript
// BAD (Angular):
// 1. Nested subscribe sulit di-cancel dan rawan race condition.
// 2. Memakai `switchMap` untuk aksi simpan/bayar berisiko membatalkan HTTP di client
//    padahal server SUDAH terlanjur memproses pembayaran pertama!
// 3. Lupa unsubscribe -> memory leak!
this.route.params.subscribe((params) => {
  this.http.get(`/api/orders/${params["id"]}`).subscribe((order) => {
    this.order = order;
  });
});

// GOOD (Angular): Flatten dengan `switchMap` untuk GET, `exhaustMap` untuk mutasi tombol,
// serta gunakan `toSignal()` atau `takeUntilDestroyed()` tanpa nested subscribe.
```

### Kasus 2: `catchError` di Luar Inner Pipe RxJS (Mematikan Stream Utama!)

```typescript
// BAD (Angular): Jika HTTP error terjadi sekali saja, stream `searchInput$` LANGSUNG MATI (complete)
// dan pengguna tidak bisa mencari lagi selamanya!
searchInput$.pipe(
  switchMap((q) => this.http.get(`/api/search?q=${q}`)),
  catchError(() => of([])) // Terpasang di outer stream!
);

// GOOD (Angular): Letakkan `catchError` di DALAM inner pipe `switchMap` agar outer stream tetap hidup!
searchInput$.pipe(
  switchMap((q) =>
    this.http.get(`/api/search?q=${q}`).pipe(
      catchError(() => of([])) // Hanya menangani error request ini, stream pencarian tetap aktif!
    )
  )
);
```

---

## 4. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Sebelum `AbortController` standar dan TanStack Query populer, developer memakai boolean flag `let cancelled = false` di dalam `useEffect` (yang tidak benar-benar membatalkan koneksi jaringan, hanya mengabaikan `setState`), atau menggunakan **Redux-Saga** / **Redux-Observable (RxJS)** untuk mengelola aliran asinkron kompleks.
- **Angular Legacy**: Codebase lama mengelola unsubscribe secara manual dengan `private destroy$ = new Subject<void>()` dan mengimplementasikan `ngOnDestroy() { this.destroy$.next(); this.destroy$.complete(); }`, serta membungkus seluruh state dengan `BehaviorSubject` + `| async` pipe di template HTML. Di Angular v16–v19+, `takeUntilDestroyed()` dan `toSignal()` memangkas boilerplate tersebut secara drastis.

---

## 5. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Kapan Memakai Promise/Signals Saja vs RxJS Streams Penuh?

| Skenario Asinkron | Pendekatan React 19+ | Pendekatan Angular v19+ | Keputusan & Alasan |
| :--- | :--- | :--- | :--- |
| **Fetch Data Read-Only Sederhana (GET Detail/List)** | **TanStack Query** atau Loader + `AbortController` | **`toSignal` / `rxResource` / `httpResource`** (atau TanStack Query Angular) | Tidak perlu pipeline RxJS berbelit; fokus pada caching, loading state, dan pembatalan otomatis. |
| **Typeahead Search / Filter Cepat / Multi-Source Sync** | `useDeferredValue` + Debounce + `AbortController` (atau TanStack Query `queryKey`) | **RxJS (`debounceTime` + `distinctUntilChanged` + `switchMap`)** | RxJS unggul mutlak dalam keterbacaan pipeline berbasis waktu (*time-based stream*). |
| **Mencegah Double-Click Checkout / Payment** | `isPending` state dari `useActionState` / mutation `isPending` + idempotency key | **RxJS `exhaustMap`** + button `[disabled]` + idempotency key | `exhaustMap` menjamin eksekusi tunggal secara deterministik bahkan bila event terpicu lewat shortcut keyboard. |
| **WebSocket Backpressure (100+ pesan/detik)** | Manual buffer/throttling di `useRef` + `requestAnimationFrame` | **RxJS `bufferTime(200)` / `auditTime(100)` + `switchMap`** | RxJS menyediakan operator *backpressure* siap pakai tanpa menulis logika timer manual. |

---

## 6. Cek Pemahaman & Mini-Challenge

1. **RxJS Error Survival**: Mengapa menaruh `catchError` setelah `switchMap(...)` pada stream event klik/ketik merupakan bug fatal di aplikasi production, dan di mana posisi `catchError` yang benar?
2. **React Concurrent Rendering**: Apa perbedaan fungsi `useTransition` dan `useDeferredValue` dalam mengatasi UI lambat saat pengguna mengetik di kolom filter?
3. **Mini-Challenge (Bridge ke [Lab 4](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Bangun *Typeahead Search* + *Submit Order Action* di React dan Angular dengan ketentuan: (a) mengetik cepat selalu membatalkan request pencarian sebelumnya dengan debounce 300ms, (b) hasil error pencarian tidak mematikan fitur pencarian berikutnya, dan (c) mengklik tombol "Submit Order" berkali-kali saat request berlangsung hanya mengeksekusi 1 kali HTTP POST.

---

[Daftar Isi](../README.md) | [← Bab 09: Forms & Validasi Kompleks](./09-forms-dan-validasi-kompleks.md) | [Bab Berikutnya: State Management & Arsitektur Data →](../03-state-data-dan-rendering/11-state-management-dan-arsitektur-data.md)
