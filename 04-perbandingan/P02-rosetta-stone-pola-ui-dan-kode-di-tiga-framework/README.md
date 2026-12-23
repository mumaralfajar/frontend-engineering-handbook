# P02 · Rosetta Stone: Pola UI & Kode di Tiga Framework

> **Bagian:** 04 · Perbandingan · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** Memahami dasar komponen dan state pada minimal dua track framework.

Modul ini menyandingkan tiga fitur UI identik — daftar filterable, detail modal aksesibel, dan form mutasi tervalidasi — di React 19.3, Next.js 16.5, dan Angular 22. Fokusnya adalah memetakan model mental satu-ke-satu agar Anda dapat membaca dan menerjemahkan kode lintas framework tanpa memaksakan idiom yang keliru.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. **Membandingkan** pemetaan konsep inti di React 19.3, Next.js 16.5 (App Router), dan Angular 22 (Standalone, Signals, Zoneless) beserta alasan desainnya.
2. **Menjelaskan** wujud daftar filterable, detail modal, dan form mutasi pada tiga batas arsitektur berbeda (SPA browser, server-client RSC, serta Signals dan DI).
3. **Mengevaluasi** trade-off antara serialisasi jaringan, ukuran bundle, dan konsistensi struktur tim saat mem-porting komponen lintas stack.
4. **Memilih** padanan idiomatis ketika berpindah track atau me-review pull request lintas squad.
5. **Merancang** panduan terjemahan internal bagi organisasi yang mengelola lebih dari satu ekosistem frontend.

## Konsep

### Masalah yang diselesaikan

Organisasi teknologi di Indonesia jarang memakai satu framework untuk semua produk. Satu perusahaan sering mengelola portal operasional internal di Angular 22, konsol SaaS di React 19.3 + Vite 8, dan storefront SEO-critical di Next.js 16.5. Engineer pun rutin berotasi antar-squad dan me-review kode lintas repository.

Tanpa peta konsep yang akurat, developer sering membawa kebiasaan lama yang merugikan. Engineer React kerap menerjemahkan `useEffect` menjadi Angular `effect()` untuk menghitung nilai turunan. Engineer Angular kerap membangun satu `Context` raksasa seperti container [dependency injection](../../05-lampiran/glosarium.md#dependency-injection) penuh sehingga memicu re-render massal. Engineer dari SPA juga sering mengirim callback fungsi atau objek `Date` melewati batas [RSC](../../05-lampiran/glosarium.md#rsc) Next.js.

Rosetta Stone yang benar membandingkan **lokasi eksekusi**, **model reaktivitas**, dan **batas kontrak data** terlebih dahulu sebelum membandingkan sintaks.

```mermaid
flowchart LR
    UI["Pola UI Identik (Filter, Modal, Form)"] --> R["React 19.3 + Vite 8 (SPA)"]
    UI --> N["Next.js 16.5 (Server + Client)"]
    UI --> A["Angular 22 (Signals + Zoneless)"]
    R --> R1["Function + Props + Hooks"]
    N --> N1["Server Component + Client Island"]
    A --> A1["Standalone + Signal Input + DI"]
```

React 19.3 + Vite 8 berjalan penuh di satu ruang memori browser sehingga callback dan referensi objek bebas diteruskan antar-komponen. Next.js 16.5 membelah pohon komponen ke dua runtime yang dipisahkan serialisasi RSC. Angular 22 memisahkan template deklaratif dari graph reaktif Signals dan injector hierarkis.

### Peta konsep satu-ke-satu

Tabel ini merangkum padanan inti beserta batas penting yang membedakan perilaku runtime ketiganya.

| Konsep | React 19.3 + Vite 8 | Next.js 16.5 (App Router) | Angular 22 | Catatan batas & trade-off |
|---|---|---|---|---|
| **Komponen** | Function Component (JSX) | [Server Component](../../05-lampiran/glosarium.md#server-component) / [Client component](../../05-lampiran/glosarium.md#client-component) (`"use client"`) | [Standalone component](../../05-lampiran/glosarium.md#standalone-component) | Next.js menuntut keputusan lokasi eksekusi sejak awal. |
| **Input** | `props` | `props` (wajib serializable lintas RSC) | `input()` / `input.required()` ([Signal input](../../05-lampiran/glosarium.md#signal-input)) | Signal input Angular ter-track halus tanpa re-render top-down. |
| **Output** | Callback prop (`onSelect`) | Callback Client-ke-Client; mutasi server via Action | `output<T>()` | Server Component tidak dapat mengirim function prop biasa. |
| **State lokal** | `useState` / `useReducer` | `useState` (Client only) | `signal()` / [LinkedSignal](../../05-lampiran/glosarium.md#linked-signal) | `useState` menjalankan ulang fungsi; `signal()` menotifikasi pembaca spesifik. |
| **[Derived state](../../05-lampiran/glosarium.md#derived-state)** | Hitung saat render / [React Compiler](../../05-lampiran/glosarium.md#react-compiler) | Hitung di server atau render client | `computed(() => ...)` | Jangan memakai [effect](../../05-lampiran/glosarium.md#effect) untuk nilai turunan. |
| **Shared dependency** | `Context` / modul murni | [Data Access Layer](../../05-lampiran/glosarium.md#data-access-layer) (`"server-only"`) / `Context` | `@Injectable()` + `inject()` + [InjectionToken](../../05-lampiran/glosarium.md#injection-token) | `Context` React bukan DI container ber-scope otomatis. |
| **Slot markup** | Prop `children` | Prop `children` | [Content projection](../../05-lampiran/glosarium.md#content-projection) (`<ng-content>`) | Di Next.js, `children` menjaga Server Component tetap di server. |
| **Routing** | React Router v8 / TanStack Router | [App Router](../../05-lampiran/glosarium.md#app-router) (`page.tsx`, `searchParams`) | `Routes` + `provideRouter` | Next.js menyatukan routing, streaming, dan code splitting server. |
| **Server state** | [TanStack Query](../../05-lampiran/glosarium.md#tanstack-query) | Cache Components (`"use cache"`) / TanStack Query | `HttpClient` / `httpResource()` | Cache server Next.js bersifat lintas request; isolasi tenant wajib ketat. |
| **Client store** | [Zustand](../../05-lampiran/glosarium.md#zustand) | Zustand per-tree lewat Context | [NgRx SignalStore](../../05-lampiran/glosarium.md#ngrx-signalstore) | Singleton state di server Node.js rawan membocorkan data antar-pengguna. |
| **Form & mutasi** | [Form Actions](../../05-lampiran/glosarium.md#form-actions) / RHF + [Zod](../../05-lampiran/glosarium.md#zod) | [Server Actions](../../05-lampiran/glosarium.md#server-actions) (`"use server"`) + Zod | Reactive / Signal Forms + [RxJS](../../05-lampiran/glosarium.md#rxjs-flattening-operators) | Server Action adalah endpoint HTTP POST publik. |
| **Error handling** | `ErrorBoundary` | `error.tsx` / `global-error.tsx` | Global `ErrorHandler` + interceptor | Angular memusatkan error HTTP lintas aplikasi di interceptor. |
| **Styling** | Tailwind CSS 4 / CSS Modules | Tailwind CSS 4 / CSS Modules | Tailwind CSS 4 / `ViewEncapsulation` | Angular memberi isolasi CSS per komponen secara bawaan. |

Kenapa Angular tidak memerlukan aturan seperti [Rules of React](../../05-lampiran/glosarium.md#rules-of-react)? React memanggil ulang fungsi komponen setiap render dan melacak hook berdasarkan urutan pemanggilan. Sebaliknya, instance class Angular dibuat sekali dan graph Signals melacak pembacaan secara dinamis saat runtime, sehingga membaca `signal()` di dalam blok `@if` tetap deterministik.

### Studi kasus 1: Daftar filterable

Fitur pertama adalah tabel dengan filter teks pencarian dan status. Di React 19.3, data disaring langsung saat render tanpa `useEffect`. Jika daftar sangat besar, `useDeferredValue` menjaga ketikan tetap responsif atau pencarian dipindahkan ke server dengan debounce.

```tsx
// File: src/features/booking-filter.tsx
// Pseudo-code, tidak untuk dijalankan
import { useState } from 'react';

interface QueueItem {
  readonly id: string;
  readonly code: string;
  readonly status: 'WAITING' | 'CHECKED_IN' | 'DONE';
}

export function BookingFilter({ items }: { items: readonly QueueItem[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'ALL' | QueueItem['status']>('ALL');

  const normalized = query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    const matchStatus = status === 'ALL' || item.status === status;
    const matchQuery = !normalized || item.code.toLowerCase().includes(normalized);
    return matchStatus && matchQuery;
  });

  return (
    <section aria-label="Filter antrean">
      <label htmlFor="booking-search">Cari kode booking</label>
      <input id="booking-search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <select
        aria-label="Filter status"
        value={status}
        onChange={(e) => setStatus(e.target.value as 'ALL' | QueueItem['status'])}
      >
        <option value="ALL">Semua</option>
        <option value="WAITING">Menunggu</option>
        <option value="CHECKED_IN">Check-in</option>
      </select>
      <ul>
        {filtered.map((item) => (
          <li key={item.id}>{item.code}</li>
        ))}
      </ul>
    </section>
  );
}
```

Di Next.js 16.5, katalog SEO-critical memisahkan kontrol filter (Client Component tipis yang memperbarui URL) dari pengambilan data dan render daftar (Server Component yang membaca `searchParams` dan memanggil DAL). Bundle browser tetap kecil dan tautan hasil filter langsung dapat dibagikan.

```tsx
// File: src/app/products/page.tsx
// Pseudo-code, tidak untuk dijalankan
import { listProducts } from '@/server/dal/products';
import { ProductFilterControls } from '@/components/product-filter-controls';

interface PageProps {
  searchParams: Promise<{ q?: string; category?: string }>;
}

export default async function ProductsPage({ searchParams }: PageProps) {
  const { q = '', category = 'ALL' } = await searchParams;
  const products = await listProducts({ q, category });

  return (
    <main>
      <ProductFilterControls initialQuery={q} initialCategory={category} />
      <ul>
        {products.map((product) => (
          <li key={product.id}>{product.name}</li>
        ))}
      </ul>
    </main>
  );
}
```

Di Angular 22 ([Zoneless](../../05-lampiran/glosarium.md#zoneless), `OnPush` default), kita menggabungkan `input.required()`, `signal()`, dan `computed()` tanpa `BehaviorSubject` manual atau `ngOnDestroy`.

```typescript
// File: src/app/approvals/approval-filter.component.ts
// Pseudo-code, tidak untuk dijalankan
import { Component, computed, input, signal } from '@angular/core';

interface ApprovalItem {
  readonly id: string;
  readonly reference: string;
}

@Component({
  selector: 'fc-approval-filter',
  template: `
    <section aria-label="Filter persetujuan">
      <label for="approval-search">Cari referensi</label>
      <input
        id="approval-search"
        [value]="query()"
        (input)="query.set($any($event.target).value)"
      />
      <ul>
        @for (item of filtered(); track item.id) {
          <li>{{ item.reference }}</li>
        }
      </ul>
    </section>
  `,
})
export class ApprovalFilterComponent {
  readonly items = input.required<readonly ApprovalItem[]>();
  readonly query = signal('');
  readonly filtered = computed(() => {
    const normalized = this.query().trim().toLowerCase();
    return normalized
      ? this.items().filter((item) => item.reference.toLowerCase().includes(normalized))
      : this.items();
  });
}
```

Trade-off-nya jelas: filter memori React dan Angular terasa instan untuk interaksi cepat dalam tab operasional, sedangkan pola `searchParams` server Next.js unggul pada katalog publik besar karena menghindari pengiriman seluruh data ke browser. Pada React SPA maupun Angular, apabila data harus tetap bisa di-share melalui URL atau bertahan setelah refresh, Anda dapat menyinkronkan nilai `query` dan `status` ke query string router (`useSearchParams` di React Router atau `withComponentInputBinding()` pada Angular Router). Sebaliknya, pada Next.js 16.5, perubahan URL di Client Component sebaiknya memakai `debounce` atau transisi (`useTransition`) agar setiap ketikan tidak langsung memicu request RSC beruntun ke server.

### Studi kasus 2: Detail modal aksesibel

Modal produksi wajib memenuhi [WCAG](../../05-lampiran/glosarium.md#wcag) 2.2 AA: [focus trap](../../05-lampiran/glosarium.md#focus-trap), tombol `Escape`, atribut [ARIA](../../05-lampiran/glosarium.md#aria) (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`), dan pengembalian fokus ke tombol pemicu saat ditutup. Mengabaikan salah satu dari keempat perilaku ini membuat pengguna keyboard atau pembaca layar terjebak di belakang overlay.

| Aspek | React 19.3 + Vite 8 | Next.js 16.5 | Angular 22 |
|---|---|---|---|
| **Primitif** | `<dialog>` native / Radix UI / React Aria | Client modal atau Intercepting Route | Angular CDK `Dialog` |
| **Data fetch** | Saat modal terbuka (TanStack Query) | Di server via Intercepting Route | Resolver / `httpResource()` |
| **Fokus kembali** | Dikelola Radix / ref pemicu | Ref pemicu / restorasi saat navigasi balik | Otomatis oleh `CdkDialog` |
| **Layering** | `createPortal` | `createPortal` (Client only) | `@angular/cdk/overlay` |

Keunggulan Next.js terletak pada Parallel & Intercepting Routes: klik kartu item membuka modal dengan URL `/products/kopi-gayo`, sedangkan refresh membuka halaman detail penuh. Pola ini sangat membantu e-commerce dan konten editorial karena setiap produk tetap memiliki tautan kanonis. Satu hal yang harus diwaspadai adalah penggunaan `createPortal(..., document.body)` langsung saat render awal di Client Component: karena render pertama Next.js tetap terjadi di server, akses `document` tanpa guarding setelah mount akan menimbulkan [hydration](../../05-lampiran/glosarium.md#hydration) mismatch.

Angular unggul pada `@angular/cdk/dialog` yang standar, bebas konflik CSS stacking context melalui `OverlayContainer`, dan terintegrasi DI (`DIALOG_DATA` lewat `InjectionToken`) sehingga tipe data input modal tetap ketat. React memberi fleksibilitas pilihan library seperti Radix UI atau React Aria, tetapi tim wajib mengunci satu standar bersama agar perilaku fokus, scroll lock, dan animasi penutupan seragam di seluruh produk.

### Studi kasus 3: Form mutasi tervalidasi dan idempotency

Form mutasi produksi harus menggabungkan validasi skema, penguncian double-submit, error terstruktur ([Problem Details RFC 9457](../../05-lampiran/glosarium.md#problem-details)), dan [idempotency key](../../05-lampiran/glosarium.md#idempotency-key).

```mermaid
sequenceDiagram
    participant U as "Pengguna"
    participant UI as "Form UI (3 Framework)"
    participant B as "Validasi & Anti Double-Submit"
    participant API as "Server Action / BFF / API"
    U->>UI: Submit (data + idempotencyKey)
    UI->>B: Validasi skema + kunci pending
    B->>API: Request terautentikasi
    API-->>B: 200 OK atau 422 Problem Details
    B-->>UI: Perbarui cache / Signal / error field
```

Di React 19.3, `<form action>` dipasangkan dengan `useActionState` (plus [useOptimistic](../../05-lampiran/glosarium.md#use-optimistic) untuk aksi cepat) menggantikan tiga `useState` manual (`loading`, `error`, `success`).

```tsx
// File: src/features/checkin-form.tsx
// Pseudo-code, tidak untuk dijalankan
import { useActionState } from 'react';
import { z } from 'zod';

const CheckinSchema = z.object({
  bookingCode: z.string().trim().min(6),
  idempotencyKey: z.string().uuid(),
});

async function submitCheckin(_prev: { error?: string }, fd: FormData) {
  const parsed = CheckinSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: 'Kode booking tidak valid.' };
  const res = await fetch('/api/checkins', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(parsed.data),
  });
  return res.ok ? { error: undefined } : { error: 'Gagal menyimpan check-in.' };
}

export function CheckinForm({ idempotencyKey }: { idempotencyKey: string }) {
  const [state, formAction, isPending] = useActionState(submitCheckin, {});
  return (
    <form action={formAction}>
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <label htmlFor="bookingCode">Kode booking</label>
      <input id="bookingCode" name="bookingCode" required />
      <button type="submit" disabled={isPending}>
        {isPending ? 'Memproses...' : 'Check-in'}
      </button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
```

Di Next.js 16.5, `useActionState` memanggil Server Action (`"use server"`). Karena Server Action diekspos sebagai endpoint HTTP publik, pemeriksaan sesi, otorisasi, dan Zod wajib dijalankan ulang di server sebelum memanggil `revalidateTag`.

```tsx
// File: src/app/checkout/actions.ts
// Pseudo-code, tidak untuk dijalankan
'use server';

import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { requireSession } from '@/server/auth';

const CheckoutSchema = z.object({
  cartId: z.string().uuid(),
  idempotencyKey: z.string().uuid(),
});

export async function createQrisOrder(_prev: { error?: string }, fd: FormData) {
  const session = await requireSession();
  const parsed = CheckoutSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: 'Data checkout tidak valid.' };
  // Panggil API internal memakai session.userId dan parsed.data.idempotencyKey
  revalidateTag(`cart:${session.userId}`, 'max');
  return { error: undefined };
}
```

Di Angular 22, Reactive Forms atau Signal Forms dipadukan dengan operator RxJS `exhaustMap` untuk mengabaikan klik ganda selama request belum selesai.

```typescript
// File: src/app/transfers/transfer-approval.component.ts
// Pseudo-code, tidak untuk dijalankan
import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subject, exhaustMap, finalize, catchError, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'fc-transfer-approval',
  template: `
    <button type="button" [disabled]="isSubmitting()" (click)="submit$.next()">
      {{ isSubmitting() ? 'Menyetujui...' : 'Setujui Transaksi' }}
    </button>
    @if (errorMessage()) {
      <p role="alert">{{ errorMessage() }}</p>
    }
  `,
})
export class TransferApprovalComponent {
  private readonly http = inject(HttpClient);
  readonly submit$ = new Subject<void>();
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    this.submit$
      .pipe(
        exhaustMap(() => {
          this.isSubmitting.set(true);
          this.errorMessage.set(null);
          return this.http.post('/api/approvals', { /* payload + idempotencyKey */ }).pipe(
            catchError(() => {
              this.errorMessage.set('Persetujuan gagal dikirim.');
              return of(null);
            }),
            finalize(() => this.isSubmitting.set(false)),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }
}
```

Jangan pernah hanya mengandalkan tombol `disabled` di UI. Pada jaringan mobile lambat atau retry proxy, **idempotency key di server** tetap menjadi pengaman utama transaksi. Untuk feedback visual yang terasa instan sebelum respons server tiba, ketiganya juga menyediakan pola [optimistic update](../../05-lampiran/glosarium.md#optimistic-update) dengan rollback: React dan Next.js memakai `useOptimistic` (otomatis kembali ke nilai sumber bila action gagal), sedangkan Angular 22 memperbarui signal sementara di store lalu memulihkan snapshot sebelumnya di dalam `catchError` ketika request `HttpClient` ditolak.

### Panduan cepat pindah track dan checklist debugging

Saat berpindah track, fokuslah pada kebiasaan lama yang harus dilepas sebelum menghafal API baru:

- **React 19 → Next.js 16.5:** Berhenti mengasumsikan semua komponen punya akses browser API. Dorong `"use client"` sedalam mungkin ke komponen daun dan perlakukan Server Action sebagai HTTP POST publik yang selalu memvalidasi ulang sesi serta otorisasi.
- **React 19 → Angular 22:** Lepaskan mental model re-render top-down. Gunakan `computed()` untuk turunan, `linkedSignal()` untuk state turunan yang tetap boleh di-edit manual (misalnya dropdown default saat opsi induk berubah), dan RxJS hanya untuk aliran event asinkron kompleks (`switchMap`, `exhaustMap`, `debounceTime`).
- **Angular 22 → React 19:** Hindari membungkus helper murni ke dalam service class. Gunakan fungsi murni, custom hook untuk logika stateful, dan immutability ketat agar perbandingan referensi serta [React Compiler](../../05-lampiran/glosarium.md#react-compiler) bekerja optimal.
- **Next.js 16.5 → Angular 22:** Rancang BFF dan kontrak [OpenAPI](../../05-lampiran/glosarium.md#openapi) secara eksplisit. Jika memakai `@angular/ssr`, aktifkan `TransferState` agar API tidak ditembak dua kali saat [hydration](../../05-lampiran/glosarium.md#hydration).

Perbedaan mental model itu juga tampak saat Anda menyelidiki bug sehari-hari:

| Gejala Bug | Dugaan Utama di React 19.3 | Dugaan Utama di Next.js 16.5 | Dugaan Utama di Angular 22 |
|---|---|---|---|
| **UI menampilkan data lama** | Stale closure di callback/effect atau mutasi array in-place | Cache `"use cache"` belum di-invalidate via `revalidateTag` / `updateTag` | Mengubah properti objek tanpa memanggil `.set()` / `.update()` pada Signal |
| **Performa lambat saat mengetik** | `Context` gemuk atau fungsi mahal belum dioptimasi Compiler | Setiap ketikan memicu round-trip Server Component tanpa debounce | Memicu kalkulasi berulang di method template alih-alih `computed()` |
| **Error saat render pertama** | Akses properti null tanpa narrowing TypeScript | Akses `window`/`document` atau `Date.now()` tanpa menjaga batas SSR/hydration | Akses nilai `input.required()` di constructor sebelum binding siap |

Tabel debugging di atas membantu Anda tidak menyalahkan framework secara membabi buta. Saat bug muncul, langsung arahkan investigasi ke mekanisme reaktivitas dan batas eksekusi yang memang berlaku di stack tersebut.

## Konvensi & best practice production

Konsistensi lintas framework paling efektif diterapkan pada lapisan yang netral framework, bukan dengan memaksa satu stack meniru sintaks stack lain.

1. **Bagikan design tokens dan kontrak, bukan implementasi UI.** Satukan [design tokens](../../05-lampiran/glosarium.md#design-tokens) (CSS Custom Properties), skema OpenAPI/Zod, format uang integer rupiah (`Intl.NumberFormat('id-ID')`), dan waktu UTC ISO-8601 yang hanya dikonversi ke zona waktu Indonesia saat tampil.
2. **Ekstrak logika domain murni.** Kalkulasi nominal, masking NIK (`3171000000000001` → `3171********0001`), validator NPWP, dan mapper DTO ([ACL](../../05-lampiran/glosarium.md#acl)) ditulis tanpa impor framework agar dapat di-test cepat dengan Vitest dan dipakai bersama di monorepo.
3. **Tegakkan aturan bisnis dan keamanan di server.** Otorisasi RBAC/ABAC, aturan maker-checker, dan verifikasi idempotency key selalu diputuskan di backend, BFF, atau Server Action.
4. **Standarkan kontrak aksesibilitas dan URL state.** Modal di semua aplikasi harus memakai elemen semantik, focus trap, serta mengembalikan fokus ke pemicu; filter daftar utama disimpan di URL agar mudah dibagikan saat investigasi bug.
5. **Sediakan catatan Rosetta Stone internal.** Dokumentasikan konvensi folder, penanganan error RFC 9457, dan komponen dialog resmi tiap repository untuk mempercepat rotasi engineer.

> [!IMPORTANT]
> **Di production:** Jangan menyalin pola `useEffect` React ke Angular `effect()`, dan jangan menaruh mutable singleton state per pengguna di memori server Next.js 16.5. Nilai turunan selalu dihitung saat render atau memakai `computed()`, sedangkan state client lintas komponen seperti Zustand di Next.js wajib diinisialisasi di dalam Context per pohon request agar data antar-pengguna tidak pernah bocor.

## Kesalahan umum (anti-pattern)

Penerjemahan mentah lintas framework sering lolos typecheck dan baru gagal sebagai bug performa atau celah keamanan di production.

### 1. Memakai `effect()` atau `useEffect` untuk derived state

```typescript
// File: src/app/accounts/bad-filter.component.ts (salah)
// Pseudo-code, tidak untuk dijalankan
readonly items = input.required<readonly string[]>();
readonly query = signal('');
readonly filtered = signal<readonly string[]>([]);

constructor() {
  effect(() => {
    this.filtered.set(this.items().filter((item) => item.includes(this.query())));
  });
}
```

Akibatnya: penulisan signal di dalam `effect()` memicu jadwal render ekstra dan merusak aliran data satu arah; di React, `useEffect` menyebabkan dua kali render tiap ketikan.

```typescript
// File: src/app/accounts/good-filter.component.ts (benar)
// Pseudo-code, tidak untuk dijalankan
readonly items = input.required<readonly string[]>();
readonly query = signal('');
readonly filtered = computed(() =>
  this.items().filter((item) => item.includes(this.query())),
);
```

Di React, hitung nilai turunan langsung di body fungsi komponen dan cadangkan `useEffect` hanya untuk sinkronisasi sistem eksternal.

### 2. Mengirim fungsi atau instance kompleks melewati batas RSC Next.js

```tsx
// File: src/app/orders/page.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export default async function OrdersPage() {
  const order = {
    id: 'ord-1',
    createdAt: new Date(),
    formatTotal: (n: number) => `Rp ${n}`,
  };
  return <OrderSummaryCard order={order} />; // Client Component
}
```

Akibatnya: serialisasi RSC menolak callback fungsi biasa dan berisiko memicu mismatch representasi objek antara server dan client.

```tsx
// File: src/app/orders/page.tsx (benar)
// Pseudo-code, tidak untuk dijalankan
export default async function OrdersPage() {
  const orderDto = {
    id: 'ord-1',
    createdAtIso: '2026-12-23T05:13:00.000Z',
    totalIdr: 150000,
  };
  return <OrderSummaryCard order={orderDto} />;
}
```

> [!WARNING]
> **Jebakan:** Di Next.js 16.5, mengirim callback fungsi atau instance `Date` kompleks dari Server Component ke Client Component gagal serialisasi pada batas [RSC](../../05-lampiran/glosarium.md#rsc), berbeda dengan React SPA atau Angular yang berjalan penuh di memori browser. Pisahkan tipe DTO server dan props client secara tegas, lalu validasi ulang sesi dan input pada setiap Server Action.

### 3. Memperlakukan React `Context` sebagai DI Container penuh

Developer Angular yang baru masuk ke proyek React sering membungkus root aplikasi dengan satu `AppContext` raksasa yang menampung data user, toast, dan filter tabel sekaligus.

```tsx
// File: src/providers/app-context.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState(null);
  const [toast, setToast] = useState(null);
  const [tableFilter, setTableFilter] = useState('');
  return (
    <AppContext.Provider value={{ user, setUser, toast, setToast, tableFilter, setTableFilter }}>
      {children}
    </AppContext.Provider>
  );
}
```

Akibatnya: setiap kali pengguna mengetik satu huruf ke `tableFilter`, objek `value` baru tercipta dan seluruh komponen konsumen — termasuk sidebar, navbar, dan dialog yang tidak terkait — ikut di-render ulang sehingga menurunkan skor INP.

Pendekatan benar: pecah state menurut frekuensi perubahan dan ruang lingkupnya. Letakkan server state di TanStack Query, filter di URL atau state lokal komponen, dan dependency stabil (seperti tema atau konfigurasi locale) di `Context` terpisah yang jarang berubah. Bila membutuhkan state client lintas fitur dengan langganan atomik, gunakan Zustand beserta selector spesifik.

### 4. Mem-porting modal dan form tanpa kontrak aksesibilitas dan keamanan

Saat mengejar tenggat migrasi, tim sering menyalin CSS dan markup lalu hanya mengganti event handler. Modal diubah menjadi `<div className="modal" onClick={...}>` tanpa focus trap, dan form mutasi kehilangan pengiriman `idempotencyKey` serta pemetaan status 422 Problem Details.

```tsx
// File: src/components/bad-modal.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export function BadModal({ open, onClose, children }: ModalProps) {
  if (!open) return null;
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
```

Akibatnya: pengguna keyboard terjebak di belakang overlay modal atau kehilangan fokus setelah dialog ditutup; pengguna di jaringan mobile lambat memicu transaksi ganda karena mengklik tombol kirim dua kali; dan error validasi spesifik dari backend hanya muncul sebagai toast generik "Terjadi kesalahan".

Pendekatan benar: audit daftar periksa kontrak perilaku terlebih dahulu sebelum menyalin markup — mulai dari peran ARIA (`<dialog>` native, Radix Dialog, atau Angular CDK Dialog), tombol `Escape`, pengembalian fokus ke pemicu, validasi skema Zod atau Reactive Forms, kunci pending, `idempotencyKey`, hingga pemetaan error field RFC 9457.

## Di dunia nyata

Pada organisasi digital di Indonesia, penguasaan tiga pola ini mempermudah kolaborasi lintas produk sekaligus menjaga standar regulasi:

- **AntreRapi Console (`PT Antre Rapi Nusantara`, `*.antrerapi.test`):** Konsol operasional SaaS multi-tenant berbasis React 19.3 + Vite 8. Resepsionis klinik dan staf outlet memakai tab ini seharian untuk mencari jadwal, membuka modal detail antrean, dan check-in dengan `useOptimistic`. Karena kebutuhan SEO nol dan interaktivitas lokal tinggi, filter memori serta TanStack Query sangat efisien. Saat tim membuat halaman katalog layanan publik untuk pelanggan, mereka meminjam pola `searchParams` URL dari Next.js agar tautan jadwal spesifik dapat dibagikan lewat WhatsApp.
- **NusaMarket (`PT Nusa Niaga Digital`, `*.nusamarket.test`):** E-commerce dan editorial berbasis Next.js 16.5. Katalog produk dan ulasan wajib ringan di perangkat Android kelas menengah pada jaringan 4G dan ter-index mesin pencari, sehingga daftar di-render sebagai Server Component dan hanya keranjang serta checkout QRIS sandbox yang menjadi Client Island. Reviewer lintas squad wajib memeriksa batas serialisasi RSC, direktif `"use client"`, dan otorisasi di setiap Server Action.
- **FinCore Portal (`Bank Nusantara Digital`, `*.fincore.test`):** Portal operasional perbankan internal berbasis Angular 22. Fokusnya adalah konsistensi lintas puluhan developer, persetujuan maker-checker, audit trail, dan kepatuhan [UU PDP](../../05-lampiran/glosarium.md#uu-pdp). `InjectionToken` (misalnya `CLOCK` agar waktu transaksi deterministik saat test), CDK Dialog, serta `exhaustMap` cocok untuk transaksi berisiko tinggi, sementara utilitas masking NIK, validasi NPWP, dan format integer rupiah di-share sebagai modul TypeScript murni.

Dalam praktik nyata, banyak perusahaan di Indonesia tumbuh dengan kombinasi back-office warisan Angular, fitur baru React, dan halaman publik Next.js akibat akuisisi, pergantian vendor, atau pembentukan squad baru. Engineer senior yang menguasai Rosetta Stone ini mampu memangkas waktu onboarding saat rotasi, mengakhiri perdebatan selera pribadi dalam code review, dan memandu migrasi bertahap yang realistis tanpa menulis ulang aplikasi dari nol.

## Latihan

1. **[Dasar] Porting filter Angular 22 ke React 19.3 tanpa `useEffect`**
   Terjemahkan komponen Angular berisi `input.required<readonly Invoice[]>()`, `signal('')`, filter status, dan `computed()` total nominal rupiah integer menjadi komponen React 19.3 + TypeScript 7.0 strict. Jelaskan mengapa React tidak membutuhkan `useEffect` dan Angular tidak membutuhkan Rules of Hooks.
   - *Kriteria selesai:* Perilaku filter dan total rupiah identik, nol `useEffect` atau `effect()` untuk nilai turunan, dan kalkulasi nominal memakai integer rupiah.

2. **[Menengah] Pemetaan batas `"use client"` dan DTO RSC di NusaMarket**
   Petakan halaman katalog produk (pencarian, filter kategori, grid kartu, tombol keranjang, modal quick-view) ke Server Component dan Client Component. Definisikan DTO serializable dan buat satu diagram `mermaid` alur request serta mutasi.
   - *Kriteria selesai:* Tidak ada callback fungsi atau objek `Date` melintasi batas Server ke Client, `"use client"` hanya di komponen daun, dan diagram Mermaid valid tanpa tag `<br>`.

3. **[Menengah] Matriks kontrak modal aksesibel dan form idempoten**
   Susun tabel perbandingan untuk fitur ubah jadwal (React), checkout QRIS (Next.js), dan persetujuan maker-checker (Angular) mencakup fokus awal, `Escape`, pengembalian fokus, validasi client dan server, pencegahan double-submit, `idempotencyKey`, serta error RFC 9457.
   - *Kriteria selesai:* Seluruh 7 aspek terisi API resmi masing-masing framework dan menyertakan mitigasi klik ganda dalam 100 ms pada koneksi lambat.

4. **[Tantangan] Panduan rotasi engineer lintas squad**
   Buat satu halaman Rosetta Stone internal bagi perusahaan dengan AntreRapi Console, NusaMarket, dan FinCore Portal berisi 10 padanan konsep kritis beserta jebakannya, 5 aturan PR review terukur, dan kriteria kapan kode layak menjadi shared package monorepo.
   - *Kriteria selesai:* Minimal 10 padanan konsep terdokumentasi, 5 aturan review dapat dijawab ya/tidak, dan batas antara logika domain murni versus wrapper framework jelas.

## Ringkasan

- Bandingkan React 19.3, Next.js 16.5, dan Angular 22 dari **lokasi eksekusi dan model mental**, bukan sekadar sinonim sintaks.
- **Derived state tidak memakai side effect**: hitung saat render di React, di server atau render client di Next.js, dan via `computed()` di Angular 22.
- **Batas RSC Next.js 16.5** mewajibkan DTO serializable antara Server dan Client Component, sementara Server Action adalah endpoint publik yang wajib memvalidasi ulang sesi dan input.
- **React `Context` bukan DI container penuh Angular**: pecah context berdasarkan frekuensi perubahan atau pakai store atomik agar INP tidak turun.
- **Form mutasi produksi bersifat berlapis**: validasi UX client, pencegahan double-submit (`isPending` atau `exhaustMap`), `idempotencyKey`, serta validasi server dan RFC 9457.
- **Konsistensi lintas stack ada di lapisan netral**: design tokens, kontrak OpenAPI/Zod, integer rupiah, UTC ISO-8601, utilitas masking UU PDP, dan standar WCAG 2.2 AA.

## Referensi resmi

- [React Docs: Describing the UI](https://react.dev/learn/describing-the-ui)
- [React Docs: You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- [React Docs: Rules of React](https://react.dev/reference/rules)
- [React Docs: `useActionState`](https://react.dev/reference/react/useActionState)
- [Next.js Docs: Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js Docs: Updating Data (Server Actions)](https://nextjs.org/docs/app/getting-started/updating-data)
- [Angular Docs: Signals Overview](https://angular.dev/guide/signals)
- [Angular Docs: Dependency Injection](https://angular.dev/guide/di)
- [Angular CDK: Dialog](https://material.angular.dev/cdk/dialog/overview)
- [W3C WAI: Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- [MDN Web Docs: HTML `<dialog>` element](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog)
- [UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (BPK)](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

---

**Navigasi:** [← P01 · Filosofi, Ekosistem & Pasar Kerja](../P01-filosofi-ekosistem-dan-pasar-kerja-frontend-indonesia/README.md) · [Perbandingan](../README.md) · [Silabus](../../SILABUS.md) · [P03 · Reactivity & Rendering Model →](../P03-reactivity-dan-rendering-model/README.md)
