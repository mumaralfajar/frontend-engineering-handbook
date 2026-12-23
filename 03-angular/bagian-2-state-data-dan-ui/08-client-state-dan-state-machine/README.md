# Modul 08 · Client State & State Machine

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
> **Prasyarat:** Menguasai Angular Signals, `inject()`, dan RxJS interop (Modul 01–07).

Modul ini memandu Anda merancang arsitektur client state di Angular 22 secara bertingkat: mulai dari **Signal Service** ringan hingga **NgRx SignalStore 22**, serta memodelkan otorisasi maker-checker (`BR-01`) sebagai [State machine](../../../05-lampiran/glosarium.md#fsm) berbasis [Discriminated union](../../../05-lampiran/glosarium.md#discriminated-union).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Membedakan** local state, [Signal](../../../05-lampiran/glosarium.md#signal) Service, dan [NgRx SignalStore](../../../05-lampiran/glosarium.md#ngrx-signalstore) berdasarkan cakupan berbagi data dan kompleksitas transisi.
2. **Merancang** store terstruktur memakai `signalStore`, `withState`, `withComputed` ([Derived state](../../../05-lampiran/glosarium.md#derived-state)), `withMethods`, `patchState`, dan `rxMethod` dalam mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) (`OnPush`).
3. **Memodelkan** otorisasi dual control (`BR-01`) dan validasi Rupiah integer (`BR-02`) sebagai [State machine](../../../05-lampiran/glosarium.md#fsm) berbasis [Discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) beserta [Exhaustiveness checking](../../../05-lampiran/glosarium.md#exhaustiveness-checking).
4. **Memilih** operator RxJS (`switchMap` vs `exhaustMap`) di dalam `rxMethod` agar bebas [Race condition](../../../05-lampiran/glosarium.md#race-condition) dan double submission (`BR-03`).
5. **Menguji** state reaktif, derived state, dan penolakan transisi ilegal memakai Vitest 5 tanpa `Zone.js`.
6. **Memetakan** NgRx Store klasik (`Actions`, `Reducers`, `Selectors`, `Effects`) dan `BehaviorSubject` menuju pola Angular 22 berbasis Signals.

---

## Konsep

### Masalah yang diselesaikan

Sebelum memilih library state management, pahami **mengapa state sering menjadi sumber bug mahal di aplikasi back-office perbankan**.

Di portal **FinCore** (`*.fincore.test`) milik **Bank Nusantara Digital** (fiktif untuk pembelajaran), satu layar otorisasi menggabungkan filter cabang aktif (`ALL`, `JKT-01`, `SBY-02`, `BDG-03`), detail nominal Rupiah integer, tombol pengajuan/persetujuan, serta pesan error aturan bisnis. Saat setiap komponen menyimpan salinan state sendiri atau menumpuk flag boolean (`isLoading`, `isDraft`, `isPending`, `isApproved`, `isError`), muncul tiga masalah sistemik:

- **Impossible state:** lima flag boolean menghasilkan $2^5 = 32$ kombinasi padahal alur sah hanya lima status diskret. UI bisa menampilkan `isApproved: true` bersama `isError: true`, atau mengaktifkan tombol **Setujui** pada transaksi `draft` sehingga berisiko melanggar `BR-01`.
- **Drift antar salinan state:** menyimpan salinan `selectedBranch` di dua tempat lalu menyinkronkannya lewat `effect()` memicu ketidaksinkronan sementara (glitch) yang sulit di-debug.
- **Over-engineering:** memaksa state UI sederhana (seperti toggle drawer) masuk ke global store penuh boilerplate (`Action`, `Reducer`, `Selector`, `Effect`) justru memperlambat pengembangan fitur.

Modul ini menjawab ketiganya lewat **eskalasi state bertingkat** dan **pemodelan transisi eksplisit berbasis state machine**.

### Hierarki client state di Angular 22

Di Angular 22 mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless), [Change detection](../../../05-lampiran/glosarium.md#change-detection) tidak lagi memakai monkey-patching `Zone.js`, melainkan melacak pembacaan [Signal](../../../05-lampiran/glosarium.md#signal) untuk me-render ulang view yang berubah saja:

| Tingkat | Mekanisme | Kapan dipakai | Contoh FinCore |
|---|---|---|---|
| **1. Local State** | `signal()`, `computed()`, `linkedSignal()` | State UI privat satu komponen | Status modal, tab aktif dialog |
| **2. Signal Service** | `@Injectable` + private `signal()` + `.asReadonly()` | Berbagi state sederhana dalam satu fitur | `BranchFilterService` |
| **3. SignalStore 22** | `signalStore` + `withState`, `withComputed`, `withMethods`, `rxMethod` | Domain kompleks dengan aturan transisi FSM & side-effect | `TransferWorkflowStore` (`BR-01`) |
| **4. Server State** | `httpResource()` / `HttpClient` + ACL (Modul 09) | Data otoritatif backend (CIF, mutasi) | Antrean transfer core banking |

Mulailah dari tingkat paling sederhana. Naiklah ke `signalStore` saat ada invarian lintas field — seperti nominal integer positif (`BR-02`) dan aturan `checkerId !== makerId` (`BR-01`). Pisahkan pula client state (filter cabang, draft, error lokal) dari server state yang dikelola di Modul 09.

### Anatomi internal NgRx SignalStore 22

Berbeda dengan NgRx Store klasik yang memecah definisi ke empat file terpisah, `@ngrx/signals` menyusun `signalStore` secara komposisional dan strongly typed di TypeScript 6.0:

1. **`withState(initialState)`:** Mendaftarkan properti awal (`machine`, `lastError`) sebagai signal read-only. Komponen tidak dapat mengubahnya langsung di luar `patchState`.
2. **`withComputed(store => ({ ... }))`:** Mendefinisikan [Derived state](../../../05-lampiran/glosarium.md#derived-state) berbasis `computed()` yang bersifat **lazy**, **memoized**, dan **glitch-free** (konsumen selalu melihat `status()` dan `activeAmountIdr()` yang konsisten).
3. **`withMethods(store => ({ ... }))`:** Satu-satunya pintu mutasi yang boleh dipanggil UI. Pembacaan sinkron memakai `store.machine()` dan pembaruan atomik memakai `patchState`.
4. **`patchState(store, updater)`:** Memperbarui state secara immutable ([Immutability](../../../05-lampiran/glosarium.md#immutability)) dengan [Structural sharing](../../../05-lampiran/glosarium.md#structural-sharing). Hanya key resmi skema yang lolos compile.
5. **`rxMethod<Input>(pipe(...))`:** Jembatan `@ngrx/signals/rxjs-interop` untuk pipeline RxJS yang otomatis di-unsubscribe saat injector pemilik store di-destroy. Dapat dipanggil dengan nilai primitif, `Signal`, maupun `Observable`.

Berikut visualisasi alur data satu arah (unidirectional data flow) di dalam `TransferWorkflowStore` dan hubungannya dengan view Angular 22 Zoneless:

```mermaid
flowchart TD
    UI["Komponen Angular (OnPush & Zoneless)"] -->|"Panggil method publik"| M["withMethods (createDraft, submitForApproval, approveByChecker)"]
    M -->|"Validasi guard & BR-01/BR-02"| RX["rxMethod Pipeline (RxJS Interop)"]
    M -->|"Transisi sinkron"| P["patchState (Update Atomik & Immutable)"]
    RX -->|"Hasil valid atau error"| P
    P --> S["withState (machine, lastError)"]
    S --> C["withComputed (status, isActionable, activeAmountIdr)"]
    S -->|"Notifikasi Signal"| UI
    C -->|"Baca nilai memoized"| UI
```

Gunakan `{ providedIn: 'root' }` hanya untuk singleton global seperti filter cabang sesi atau preferensi workspace. Untuk alur transaksi tunggal atau modal multi-langkah yang perlu di-reset bersih tiap kali route dibuka ulang, hapus `providedIn: 'root'` lalu daftarkan store pada array `providers` di route atau komponen terkait agar state otomatis dibuat saat fitur masuk dan dibersihkan oleh `DestroyRef` Angular saat user keluar.

Bila beberapa fitur di portal FinCore mulai berbagi pola yang sama — misalnya state `lastError` dan status `isSubmitting` — `@ngrx/signals` menyediakan **`signalStoreFeature`** untuk mengekstrak potongan `withState`, `withComputed`, dan `withMethods` yang dapat dikomposisikan ulang tanpa pewarisan class (inheritance). Anda juga dapat memakai **`withHooks({ onInit, onDestroy })`** untuk memuat data awal atau membersihkan resource imperatif saat store di-instantiate dan di-destroy oleh injector Angular.

### Finite State Machine dan Discriminated Union

Memodelkan status transaksi sebagai [FSM](../../../05-lampiran/glosarium.md#fsm) dengan [Discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) jauh lebih aman dibanding interface datar berisi banyak field opsional:

```ts
// Pendekatan lemah: terlalu banyak kombinasi tidak valid
interface LooseTransferState {
  status: 'idle' | 'draft' | 'pending-approval' | 'approved' | 'rejected';
  tx?: TransferDraft;
  checkerId?: string;
  reason?: string;
}
```

Pada interface datar, TypeScript tidak mencegah `{ status: 'approved' }` tanpa `tx` maupun `checkerId`. Dengan Discriminated Union bertag `status`, tiap varian hanya mendeklarasikan field yang sah: `'idle'` tanpa payload, `'draft'` dan `'pending-approval'` menjamin `tx`, `'approved'` menjamin `tx` dan `checkerId`, sedangkan `'rejected'` menjamin `tx` dan `reason`.

Diagram state berikut menggambarkan transisi legal pada `TransferFsmState` di modul ini:

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> draft: createDraft (BR-02 integer > 0)
    draft --> pending_approval: submitForApproval
    pending_approval --> approved: approveByChecker (checkerId != makerId)
    pending_approval --> rejected: rejectByChecker (dengan reason)
    approved --> [*]
    rejected --> [*]
```

TypeScript menjaga bentuk data saat compile-time, tetapi bukan invarian nilai dinamis. Karena itu kita menggabungkan dua lapisan: (1) [Exhaustiveness checking](../../../05-lampiran/glosarium.md#exhaustiveness-checking) memakai tipe `never` agar penambahan status baru langsung memicu error build pada `switch` yang belum lengkap, dan (2) runtime guard di dalam [Pure function](../../../05-lampiran/glosarium.md#pure-function) atau `withMethods` untuk menegakkan `BR-01` (`checkerId !== makerId`) dan `BR-02` (integer positif).

Berikut contoh kecil pola exhaustiveness checking yang bisa Anda pakai untuk menghasilkan label badge UI yang selalu sinkron dengan definisi union:

```ts
import type { TransferFsmState } from './transfer-workflow.store';

function assertUnreachable(value: never): never {
  throw new Error(`Status FSM belum ditangani: ${JSON.stringify(value)}`);
}

export function formatTransferBadgeLabel(machine: TransferFsmState): string {
  switch (machine.status) {
    case 'idle':
      return 'Belum Ada Transaksi';
    case 'draft':
      return `Draft (${machine.tx.id})`;
    case 'pending-approval':
      return `Menunggu Checker (${machine.tx.id})`;
    case 'approved':
      return `Disetujui oleh ${machine.checkerId}`;
    case 'rejected':
      return `Ditolak: ${machine.reason}`;
    default:
      return assertUnreachable(machine);
  }
}
```

Dalam setiap cabang `case`, TypeScript otomatis me-narrow tipe `machine` tanpa `as any` ataupun tanda seru `!`.

### Derived state, side-effect asinkron, dan pemilihan operator RxJS

**`computed()` vs `effect()`:** semua nilai turunan murni (`status`, `isActionable`, `activeAmountIdr`, `pendingTotalIdr`) wajib memakai `computed()`/`withComputed`, bukan disimpan duplikat di `withState` lalu disinkronkan lewat `effect()`. Secara internal, Angular Signals menerapkan algoritma **push-pull hybrid**: saat `patchState` dipanggil, node dependensi hanya ditandai dirty secara ringan (push), lalu fungsi proyeksi baru dieksekusi sekali ketika nilainya benar-benar dibaca oleh template atau consumer lain (pull). Mekanisme inilah yang membuat `computed()` tetap hemat CPU, ter-memoize otomatis, dan bebas nilai sementara yang tidak konsisten (glitch). Sebaliknya, `effect()` berjalan secara asinkron setelah evaluasi graph selesai sehingga hanya tepat untuk sinkronisasi dengan sistem eksternal seperti `localStorage`, API DOM imperatif (`focus()`), atau logger telemetry.

**`switchMap` vs `exhaustMap` di `rxMethod`:** ketika `rxMethod` memicu operasi asinkron ke backend, pilihan operator flattening menentukan apakah request paralel dibatalkan, diabaikan, atau diantrekan saat jaringan cabang melambat:

| Operator | Perilaku saat input baru tiba sebelum request sebelumnya selesai | Kasus tepat di FinCore |
|---|---|---|
| `switchMap` | Membatalkan subscription/HTTP request lama lalu menjalankan yang baru | Query baca idempoten (pencarian CIF, reload filter cabang) |
| `exhaustMap` | Mengabaikan input baru sampai request yang sedang berjalan selesai | Mutasi finansial (`approve`, submit transfer, reject — `BR-03`) |
| `concatMap` | Mengantrekan seluruh input dan menjalankannya berurutan satu per satu | Pengiriman event audit trail atau sinkronisasi draft outbox offline |

Di `kode/src/app/store/transfer-workflow.store.ts`, `approveByChecker` sengaja memakai `switchMap` dengan stream sinkron lokal `of(...)` agar pengujian unit transisi FSM berjalan cepat tanpa server HTTP. Begitu method tersebut disambungkan ke endpoint HTTP POST persetujuan core banking di Modul 09, Anda wajib menggantinya menjadi `exhaustMap` beserta header `Idempotency-Key` (`BR-03`) agar klik ganda supervisor tidak membatalkan mutasi yang sudah masuk ke server.

### Arsitektur sinyal read-only dan isolasi mutasi

Pada `BranchFilterService`, `selectedBranchSignal` disimpan `private readonly` sementara konsumen hanya menerima `selectedBranch = this.selectedBranchSignal.asReadonly()`. Pola ini mencegah komponen mengubah state secara liar dari luar sehingga setiap mutasi tetap melewati method domain (`selectBranch`, `reset`) yang mudah diaudit.

### Legacy Bridge Note

Di codebase Angular enterprise lama (Angular 8–17), Anda akan menemui **`NgModule`**, **`Zone.js`**, **`ChangeDetectionStrategy.Default`**, **`BehaviorSubject`**, serta **`@ngrx/store` + `@ngrx/effects` klasik**. Berikut peta migrasinya ke Angular 22:

| Legacy (Angular 8–17) | Modern (Angular 22) | Perubahan utama |
|---|---|---|
| `createAction` / `props` | Method di `withMethods` | Menghilangkan objek event global untuk aksi lokal |
| `createReducer` / `on(...)` | `patchState` + pure helper FSM | Mutasi immutable tepat di dekat guard validasi |
| `createSelector` | `withComputed` | Memoization otomatis berbasis Signals |
| `createEffect` / `ofType` | `rxMethod<T>(pipe(...))` | Terikat lifecycle injector store |
| `BehaviorSubject` + `async` pipe | Private `signal()` + `.asReadonly()` | Ringkas dan native di mode Zoneless |
| `Zone.js` + `Default` | `provideZonelessChangeDetection()` + `OnPush` | Render ulang hanya view yang membaca Signal berubah |
| `NgModule` (`forFeature`) | Standalone + `signalStore` | Tree-shaking optimal dan dependency eksplisit |

> [!TIP]
> Migrasi dari NgRx Store klasik maupun `BehaviorSubject` tidak perlu dilakukan sebagai big-bang rewrite. Dengan pendekatan strangler fig, Anda dapat memanfaatkan `toSignal()` dan `toObservable()` dari `@angular/core/rxjs-interop`. Komponen standalone Zoneless baru dapat langsung membaca selector legacy (`store.select(selectActiveBranch)`) sebagai Signal melalui `toSignal(...)`, sementara setiap fitur baru yang dibangun atau modul yang sedang direfaktor langsung memakai `SignalStore` 22 dan Signal Service read-only. Pastikan pula komponen legacy yang masih mengandalkan `ChangeDetectionStrategy.Default` dipindahkan ke `OnPush` secara bertahap agar seluruh aplikasi siap beroperasi penuh tanpa `Zone.js`.

---

## Praktik

Pada bagian praktik ini, kita akan menelusuri berkas nyata di subfolder `./kode/` yang merupakan aplikasi Angular 22 (`@angular/core@22.3.3`, `@ngrx/signals@22.0.1`, `rxjs@7.8.2`, `typescript@6.0.3`, `vitest@5.1.2`). Pastikan Anda berada di direktori `03-angular/bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/kode`.

### Langkah 1 · Memahami konfigurasi TypeScript strict dan bootstrap Zoneless

Sebelum menulis satu baris kode state pun, periksa bagaimana proyek mengaktifkan jaring pengaman compiler dan mode eksekusi modern. Pada `kode/tsconfig.json`, compiler TypeScript 6.0 dikonfigurasi ketat: `"strict": true`, `"noImplicitOverride": true`, `"noPropertyAccessFromIndexSignature": true`, `"noImplicitReturns": true`, `"noFallthroughCasesInSwitch": true`, serta opsi Angular compiler `"strictInjectionParameters": true`, `"strictInputAccessModifiers": true`, dan `"strictTemplates": true`. Kombinasi `"noFallthroughCasesInSwitch": true` dan `"strictTemplates": true` bekerja bersama memastikan setiap cabang FSM maupun ekspresi Signal di template diverifikasi penuh pada build-time.

Bootstrap aplikasi di `src/app/app.config.ts` tidak lagi mengimpor `Zone.js` maupun `StoreModule`. Kita cukup mendaftarkan `provideZonelessChangeDetection()`:

```ts
// File: src/app/app.config.ts
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection()],
};
```

Berkas `src/main.ts` kemudian mem-bootstrap `AppComponent` secara standalone dengan `appConfig`. Dengan konfigurasi ramping ini, bundle awal tidak dibebani oleh overhead patch `Zone.js` dan stack trace saat debugging error menjadi jauh lebih bersih.

### Langkah 2 · Membangun Signal Service ringan untuk filter cabang

Implementasi tier kedua pada hierarki state kita berada di `src/app/core/branch-filter.service.ts`. Service ini sengaja tidak memakai `@ngrx/signals` karena ruang lingkupnya sederhana: menyimpan satu kode cabang aktif (`FinCoreBranchCode`) yang dapat dibagikan ke banyak komponen di portal FinCore.

```ts
// File: src/app/core/branch-filter.service.ts
import { Injectable, signal } from '@angular/core';

export type FinCoreBranchCode = 'ALL' | 'JKT-01' | 'SBY-02' | 'BDG-03';

/**
 * Signal Service ringan untuk shared state filter cabang di satu area fitur.
 */
@Injectable({ providedIn: 'root' })
export class BranchFilterService {
  private readonly selectedBranchSignal = signal<FinCoreBranchCode>('ALL');

  readonly selectedBranch = this.selectedBranchSignal.asReadonly();

  selectBranch(branch: FinCoreBranchCode): void {
    this.selectedBranchSignal.set(branch);
  }

  reset(): void {
    this.selectedBranchSignal.set('ALL');
  }
}
```

Perhatikan bagaimana kita menggunakan union literal `'ALL' | 'JKT-01' | 'SBY-02' | 'BDG-03'` alih-alih `string` polos. Typo seperti `selectBranch('JKT-1')` langsung ditolak oleh TypeScript. Properti `selectedBranchSignal` dibuat `private readonly` sehingga komponen konsumen hanya bisa membaca `selectedBranch()` dan hanya bisa mengubahnya lewat method eksplisit `selectBranch()` atau `reset()`.

### Langkah 3 · Menyusun TransferWorkflowStore dengan NgRx SignalStore 22 dan FSM BR-01

Untuk domain otorisasi transfer yang memiliki aturan transisi ketat dan validasi lintas field, kita naik ke tier ketiga menggunakan `signalStore` di `src/app/store/transfer-workflow.store.ts`:

```ts
// File: src/app/store/transfer-workflow.store.ts
import { computed } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { of, pipe, switchMap, tap } from 'rxjs';

export interface TransferDraft {
  readonly id: string;
  readonly makerId: string;
  readonly amountIdr: number;
}

export type TransferFsmState =
  | { readonly status: 'idle' }
  | { readonly status: 'draft'; readonly tx: TransferDraft }
  | { readonly status: 'pending-approval'; readonly tx: TransferDraft }
  | {
      readonly status: 'approved';
      readonly tx: TransferDraft;
      readonly checkerId: string;
    }
  | {
      readonly status: 'rejected';
      readonly tx: TransferDraft;
      readonly reason: string;
    };

export interface TransferWorkflowState {
  readonly machine: TransferFsmState;
  readonly lastError: string | null;
}

const initialState: TransferWorkflowState = {
  machine: { status: 'idle' },
  lastError: null,
};

export const TransferWorkflowStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ machine }) => ({
    status: computed(() => machine().status),
    isActionable: computed(() => machine().status === 'pending-approval'),
    activeAmountIdr: computed(() => {
      const m = machine();
      return m.status === 'idle' ? 0 : m.tx.amountIdr;
    }),
  })),
  withMethods((store) => ({
    createDraft(tx: TransferDraft): void {
      if (!Number.isInteger(tx.amountIdr) || tx.amountIdr <= 0) {
        patchState(store, {
          lastError: 'Nominal Rupiah harus bilangan bulat positif (BR-02).',
        });
        return;
      }
      patchState(store, {
        machine: { status: 'draft', tx },
        lastError: null,
      });
    },

    submitForApproval(): void {
      const current = store.machine();
      if (current.status !== 'draft') {
        patchState(store, {
          lastError: 'Pengajuan hanya sah dari status draft.',
        });
        return;
      }
      patchState(store, {
        machine: { status: 'pending-approval', tx: current.tx },
        lastError: null,
      });
    },

    approveByChecker: rxMethod<string>(
      pipe(
        switchMap((checkerId) => {
          const current = store.machine();
          if (current.status !== 'pending-approval') {
            return of({
              ok: false as const,
              error: 'Transaksi belum berada pada status pending-approval.',
            });
          }
          if (current.tx.makerId === checkerId) {
            return of({
              ok: false as const,
              error:
                'BR-01: Maker tidak boleh menyetujui transaksi buatannya sendiri.',
            });
          }
          return of({
            ok: true as const,
            tx: current.tx,
            checkerId,
          });
        }),
        tap((result) => {
          if (!result.ok) {
            patchState(store, { lastError: result.error });
            return;
          }
          patchState(store, {
            machine: {
              status: 'approved',
              tx: result.tx,
              checkerId: result.checkerId,
            },
            lastError: null,
          });
        })
      )
    ),

    rejectByChecker(reason: string): void {
      const current = store.machine();
      if (current.status !== 'pending-approval') {
        patchState(store, {
          lastError: 'Penolakan hanya sah dari status pending-approval.',
        });
        return;
      }
      patchState(store, {
        machine: { status: 'rejected', tx: current.tx, reason },
        lastError: null,
      });
    },
  }))
);
```

Empat keputusan desain utama pada store di atas:

- **Single source of truth (`machine`):** `status`, `isActionable`, dan `activeAmountIdr` diturunkan dari `withComputed`.
- **Guard `BR-02`:** `createDraft` menolak nominal non-integer atau non-positif sebelum masuk ke status `'draft'`.
- **Guard `BR-01`:** `approveByChecker` mewajibkan status `'pending-approval'` serta `makerId !== checkerId`.
- **Update atomik:** `patchState` mengganti `machine` dan mengosongkan `lastError: null` sekaligus (di produksi dengan HTTP POST, ganti `switchMap` menjadi `exhaustMap` sesuai `BR-03`).

### Langkah 4 · Menghubungkan store ke komponen Standalone OnPush

Sekarang kita lihat bagaimana `src/app/app.component.ts` mengonsumsi kedua state container tadi menggunakan fungsi `inject()` dan control flow modern `@if`:

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  BranchFilterService,
  type FinCoreBranchCode,
} from './core/branch-filter.service';
import { TransferWorkflowStore } from './store/transfer-workflow.store';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M08 · SignalStore &amp; State Machine (BR-01)</h1>
      <p data-testid="branch">Cabang aktif: {{ branchFilter.selectedBranch() }}</p>
      <p data-testid="fsm-status">Status FSM: {{ workflow.status() }}</p>
      <p data-testid="fsm-amount">Nominal: Rp {{ workflow.activeAmountIdr() }}</p>
      @if (workflow.lastError(); as err) {
        <p role="alert" data-testid="fsm-error">{{ err }}</p>
      }
      <button type="button" (click)="setBranch('JKT-01')">Pilih JKT-01</button>
      <button type="button" (click)="startDraft()">Buat Draft</button>
      <button type="button" (click)="workflow.submitForApproval()">
        Ajukan Otorisasi
      </button>
      <button
        type="button"
        [disabled]="!workflow.isActionable()"
        (click)="workflow.approveByChecker('CHK-09')"
      >
        Setujui (CHK-09)
      </button>
    </main>
  `,
})
export class AppComponent {
  readonly branchFilter = inject(BranchFilterService);
  readonly workflow = inject(TransferWorkflowStore);

  setBranch(branch: FinCoreBranchCode): void {
    this.branchFilter.selectBranch(branch);
  }

  startDraft(): void {
    this.workflow.createDraft({
      id: 'TX-2026-08',
      makerId: 'MKR-01',
      amountIdr: 2500000,
    });
  }
}
```

`AppComponent` tetap tipis tanpa `subscribe()`, `async` pipe, ataupun logika bisnis. Tombol **Setujui** terikat ke `[disabled]="!workflow.isActionable()"` dan pesan error memakai `role="alert"` untuk aksesibilitas pembaca layar.

### Langkah 5 · Memverifikasi alur end-to-end state dengan Vitest 5 Zoneless

Terakhir, periksa pengujian di `src/app/app.component.spec.ts` yang berjalan di atas test runner default Angular 22 yaitu Vitest 5 (`@angular/build:unit-test`):

```ts
// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { BranchFilterService } from './core/branch-filter.service';
import { TransferWorkflowStore } from './store/transfer-workflow.store';

describe('Modul 08 · SignalService & TransferWorkflowStore (BR-01)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('mengelola shared filter cabang via SignalService dan alur FSM SignalStore dengan pemblokiran self-approval BR-01', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const branchService = TestBed.inject(BranchFilterService);
    const store = TestBed.inject(TransferWorkflowStore);
    await fixture.whenStable();

    expect(branchService.selectedBranch()).toBe('ALL');
    branchService.selectBranch('SBY-02');
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="branch"]')
        ?.textContent
    ).toContain('SBY-02');

    store.createDraft({
      id: 'TX-M08-1',
      makerId: 'USR-MAKER-1',
      amountIdr: 5000000,
    });
    store.submitForApproval();
    expect(store.status()).toBe('pending-approval');
    expect(store.isActionable()).toBe(true);

    // Self-approval oleh maker yang sama wajib ditolak (BR-01)
    store.approveByChecker('USR-MAKER-1');
    await fixture.whenStable();
    expect(store.status()).toBe('pending-approval');
    expect(store.lastError()).toContain('BR-01');

    // Checker berbeda berhasil menyetujui
    store.approveByChecker('USR-CHECKER-2');
    await fixture.whenStable();
    expect(store.status()).toBe('approved');
    expect(store.lastError()).toBeNull();
    expect(store.isActionable()).toBe(false);
  });
});
```

Pada pengujian Zoneless, biasakan memakai `await fixture.whenStable()` alih-alih `fixture.detectChanges()` manual setelah memperbarui Signal. Pendekatan ini memverifikasi bahwa template benar-benar bereaksi secara otomatis melalui penjadwalan change detection berbasis Signal, bukan karena dipicu paksa oleh test harness.

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari direktori `03-angular/bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/kode`:

```powershell
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Script `uji.ps1` menjalankan tujuh pemeriksaan: versi Node/pnpm (`>= 26` / `>= 10`), build/typecheck/test di `kode/`, typecheck dan Vitest di `solusi/latihan-1..4`, header `File:`, bebas BOM/NUL, kelengkapan berkas, serta guard `signalStore(`, `rxMethod`, dan `BR-01`. Keluaran yang diharapkan:

```text
=== Menguji Modul 08 Angular (SignalStore & State Machine) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] SignalStore, rxMethod & FSM BR-01 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 08 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Guard `BR-01`, `BR-02`, dan validasi transisi di frontend hanya meningkatkan UX — backend core banking wajib memvalidasi ulang status machine, identitas maker-checker dari token autentikasi, serta `Idempotency-Key` pada setiap mutasi finansial.

Konvensi produksi utama untuk `SignalStore` dan Signal Service di portal operasional FinCore:

- **Scoping provider eksplisit:** pakai `{ providedIn: 'root' }` hanya untuk state sesi global seperti filter cabang atau preferensi tampilan; daftarkan store transaksi tunggal, form multi-langkah, atau halaman detail CIF di `providers` level route maupun komponen agar state lama otomatis bersih saat user berpindah halaman.
- **Format Rupiah integer hanya di lapisan presentasi (`BR-02`):** simpan dan jumlahkan seluruh nominal uang sebagai integer di dalam state dan `withComputed` (misalnya `2500000`), lalu format di komponen atau pipe memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar menghasilkan tampilan `Rp2.500.000` tanpa merusak presisi numerik model.
- **Ekstrak pure transition helper saat aturan bertumbuh:** bila satu FSM memiliki lebih dari lima status atau melibatkan logika eskalasi limit berjenjang, pisahkan fungsi transisi murni (seperti pada Latihan 2) sehingga dapat di-test cepat di Vitest tanpa `TestBed` dan dipakai ulang lintas store.
- **Masking PII sejak lapisan ACL (`BR-04`):** jangan menyimpan NIK, nomor telepon, atau alamat nasabah mentah di dalam store yang mudah diinspeksi lewat DevTools. Lakukan masking menjadi `3171********0001` sebelum masuk ke state dan hindari mencetak payload objek nasabah utuh ke log error atau telemetry.
- **`exhaustMap` + `Idempotency-Key` untuk mutasi (`BR-03`):** di dalam `rxMethod`, wajibkan `exhaustMap` beserta header idempotensi pada setiap request POST/PATCH otorisasi agar klik ganda atau koneksi lambat tidak memicu duplikasi transaksi.
- **Jaga `computed()` tetap murni:** hindari mutasi array in-place seperti `.push()` atau `.sort()` (selalu salin dulu lewat `[...items].sort(...)`), operasi I/O, maupun pemanggilan `patchState` di dalam `computed()`.
- **Strategi pengujian Zoneless di Vitest 5:** selalu konfigurasikan `provideZonelessChangeDetection()` di `TestBed` dan gunakan `await fixture.whenStable()` alih-alih `fixture.detectChanges()` manual setelah mengubah Signal. Langkah ini memastikan komponen `OnPush` benar-benar bereaksi secara otomatis lewat mekanisme scheduling Angular 22.
- **Signals sebagai default state sinkron:** batasi RxJS untuk orkestrasi aliran asinkron (HTTP, WebSocket, debounce, backpressure) dan hindari membuat `BehaviorSubject` baru untuk state UI lokal maupun shared state fitur.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Di portal perbankan, bug state paling berbahaya jarang berupa layar putih (crash UI). Yang jauh lebih merugikan adalah **silent invalid transition** — tombol persetujuan aktif pada status yang salah, double-click mengirim dua mutasi paralel, atau nilai derived total tertinggal satu render cycle dari nominal sebenarnya sehingga supervisor menyetujui angka yang keliru.

Berikut empat anti-pattern yang paling sering ditemui di proyek Angular saat beralih ke Signals dan `SignalStore`:

### 1. Boolean soup menggantikan Discriminated Union

Memodelkan siklus hidup transaksi dengan beberapa properti boolean terpisah memicu kombinasi mustahil dan memaksa template dipenuhi kondisi `&&` yang rapuh.

**Kode salah:**

```ts
interface BadWorkflowState {
  isLoading: boolean;
  isDraft: boolean;
  isPending: boolean;
  isApproved: boolean;
  tx: TransferDraft | null;
  checkerId: string | null;
}

// Akibat: bisa saja isApproved = true tetapi checkerId = null
patchState(store, { isApproved: true, isPending: false });
```

**Akibatnya:** Template harus mengecek banyak flag sekaligus dan TypeScript tidak bisa membuktikan bahwa `tx` dan `checkerId` benar-benar tersedia saat status disetujui. Bug logika mudah lolos ke produksi ketika pengembang lupa mematikan satu flag lain saat terjadi error.

**Kode benar:**

```ts
type GoodTransferFsm =
  | { readonly status: 'idle' }
  | { readonly status: 'draft'; readonly tx: TransferDraft }
  | { readonly status: 'pending-approval'; readonly tx: TransferDraft }
  | {
      readonly status: 'approved';
      readonly tx: TransferDraft;
      readonly checkerId: string;
    };

// Wajib menyertakan tx dan checkerId agar lolos compile TypeScript 6.0
patchState(store, {
  machine: { status: 'approved', tx: current.tx, checkerId },
});
```

### 2. Mengekspos WritableSignal publik atau memutasi array/objek in-place

Memberi akses langsung ke `WritableSignal` dari luar service atau memodifikasi array dengan `.push()` menghancurkan enkapsulasi dan merusak deteksi perubahan berbasis referensi memori ([Immutability](../../../05-lampiran/glosarium.md#immutability)).

**Kode salah:**

```ts
@Injectable({ providedIn: 'root' })
export class BadBranchService {
  readonly history = signal<string[]>(['ALL']);

  add(code: string): void {
    const arr = this.history();
    arr.push(code); // Mutasi in-place pada referensi array yang sama!
    this.history.set(arr);
  }
}
```

**Akibatnya:** Karena referensi array `arr` tidak berubah, perbandingan kesetaraan default Angular Signals (`Object.is(prev, next)`) menganggap state **tidak berubah**. Template `OnPush` dan `computed()` turunan tidak akan diperbarui, dan komponen eksternal juga bebas memanggil `service.history.set([])` secara liar.

**Kode benar:**

```ts
@Injectable({ providedIn: 'root' })
export class GoodBranchService {
  private readonly historySignal = signal<readonly FinCoreBranchCode[]>(['ALL']);
  readonly history = this.historySignal.asReadonly();

  selectBranch(code: FinCoreBranchCode): void {
    this.historySignal.update((prev) => [...prev, code]);
  }
}
```

### 3. Menyalin derived state lewat `effect()` alih-alih `withComputed`

Kebiasaan lama dari era `ngOnChanges` atau `subscribe()` sering membuat pengembang menyimpan nilai turunan seperti `pendingCount` dan `pendingTotalIdr` ke `withState`, lalu mencoba menyinkronkannya melalui `effect()`.

**Kode salah:**

```ts
export const BadQueueStore = signalStore(
  withState({ items: [] as QueueItem[], pendingTotalIdr: 0 }),
  withMethods((store) => ({
    // Sinkronisasi manual lewat method rawan terlewat
    setItems(items: QueueItem[]) {
      patchState(store, { items });
    },
  })),
  withHooks({
    onInit(store) {
      effect(() => {
        const total = store
          .items()
          .filter((i) => i.status === 'pending')
          .reduce((sum, i) => sum + i.amountIdr, 0);
        // Anti-pattern: menulis state di dalam effect memicu re-run ekstra
        patchState(store, { pendingTotalIdr: total });
      });
    },
  })
);
```

**Akibatnya:** `effect()` berjalan setelah evaluasi sinkron sehingga pada momen tertentu `pendingTotalIdr` tidak sinkron dengan `items` (glitch), memicu siklus rendering tambahan di Zoneless, dan berpotensi menyebabkan infinite loop apabila dependency tidak terkendali.

**Kode benar:**

```ts
export const GoodQueueStore = signalStore(
  withState({ items: [] as readonly QueueItem[] }),
  withComputed(({ items }) => ({
    pendingTotalIdr: computed(() =>
      items()
        .filter((i) => i.status === 'pending')
        .reduce((sum, i) => sum + i.amountIdr, 0)
    ),
  }))
);
```

### 4. Memakai `switchMap` untuk aksi otorisasi finansial ke API

Menggunakan `switchMap` pada panggilan HTTP mutasi seperti persetujuan transfer merupakan jebakan klasik dari copy-paste kode pencarian (typeahead).

**Kode salah:**

```ts
approveRemote: rxMethod<{ id: string; checkerId: string }>(
  pipe(
    // Berbahaya untuk HTTP POST mutasi finansial!
    switchMap(({ id, checkerId }) =>
      http.post(`/api/transfers/${id}/approve`, { checkerId })
    ),
    tap((res) => patchState(store, { machine: mapApproved(res) }))
  )
),
```

**Akibatnya:** Apabila supervisor tidak sengaja mengklik tombol **Setujui** dua kali dalam 200 ms saat koneksi cabang lambat, browser membatalkan subscription pertama — **tetapi server core banking mungkin sudah sempat memproses dan memposting transaksi pertama**. Frontend kemudian hanya menunggu respons kedua yang bisa menghasilkan error status konflik atau membuat user bingung apakah dana sudah berpindah.

**Kode benar:**

```ts
approveRemote: rxMethod<{ id: string; checkerId: string; idempotencyKey: string }>(
  pipe(
    exhaustMap(({ id, checkerId, idempotencyKey }) =>
      http
        .post(`/api/transfers/${id}/approve`, { checkerId }, {
          headers: { 'Idempotency-Key': idempotencyKey },
        })
        .pipe(
          tap((res) => patchState(store, { machine: mapApproved(res), lastError: null })),
          catchError(() => {
            patchState(store, {
              lastError: 'Persetujuan gagal diproses. Silakan cek status antrean.',
            });
            return EMPTY;
          })
        )
    )
  )
),
```

Perhatikan pula letak `catchError` yang ditempatkan **di dalam** inner observable `http.post(...)`, bukan di luar `exhaustMap`. Jika `catchError` diletakkan di luar, satu kegagalan jaringan akan mematikan (complete) seluruh stream `rxMethod` sehingga tombol **Setujui** tidak lagi merespons selamanya.

---

## Di dunia nyata

Di kantor operasional **Bank Nusantara Digital** (`ops.fincore.test`), setiap pagi pukul 09.15 WIB sekitar 120 teller dari cabang Jakarta (`JKT-01`), Surabaya (`SBY-02`), dan Bandung (`BDG-03`) mengajukan instruksi pemindahbukuan antar-rekening korporasi bernilai ratusan juta hingga miliaran Rupiah. Pada waktu yang sama, supervisor (`SUPERVISOR_CHECKER`) memantau **Antrean Otorisasi** untuk meninjau, menyetujui, atau menolak setiap transaksi sesuai batas wewenang cabang. Tiga skenario operasional berikut memperlihatkan dampak langsung desain state yang disiplin:

1. **Perpindahan cabang saat eksekusi aksi:** ketika seorang supervisor memfilter daftar ke `SBY-02` lalu beralih ke `BDG-03` di tengah peninjauan transaksi, state yang tercampur mudah memicu ketidaksesuaian antara ringkasan antrean dan instruksi yang sedang diproses. Memisahkan `BranchFilterService` (konteks navigasi cabang yang read-only) dari `TransferWorkflowStore` (FSM transaksi tunggal ber-guard) menjaga batas tanggung jawab tetap tegas serta membuat perilaku tiap bagian mudah diuji secara terisolasi.
2. **Mitigasi kebocoran kontrol ganda (`BR-01`) dan auditabilitas (`BR-04`):** di jam operasional sibuk, akun supervisor tertentu bisa saja memiliki peran sementara sebagai pembuat draft (`MAKER`). Jika UI hanya menyembunyikan tombol tanpa menegakkan guard `makerId !== checkerId` di dalam state machine, panggilan method akibat shortcut keyboard atau stale UI tetap berisiko meloloskan percobaan self-approval. Guard `BR-01` di store memberi umpan balik instan yang aksesibel (`role="alert"`), menjaga catatan audit alasan penolakan tetap lengkap tanpa membocorkan data PII nasabah (`BR-04`), serta menekan lonjakan error 403 di sistem pemantauan operasional.
3. **Presisi nominal integer (`BR-02`):** karena JavaScript menggunakan aritmatika floating-point IEEE 754, kalkulasi desimal dapat menimbulkan selisih pembulatan tersembunyi seperti `0.1 + 0.2 = 0.30000000000000004`. Menolak angka float sejak pintu `createDraft` maupun helper `computeQueueSummary` menjamin agregasi `pendingTotalIdr` akurat hingga satuan Rupiah terakhir sebelum diformat ke tampilan `id-ID` (`Intl.NumberFormat('id-ID', ...)`).

Pada organisasi multi-squad — misalnya Squad Transaksi, Squad CIF Nasabah, dan Squad Audit Internal — keseragaman pola `Signal Service` + `SignalStore` + `Discriminated Union FSM` juga menurunkan biaya koordinasi. Engineer lintas squad yang meninjau pull request atau menyelidiki insiden produksi langsung tahu di mana state disimpan (`withState`), di mana nilai turunan dihitung (`withComputed`), di mana transisi divalidasi (`withMethods` + `rxMethod`), dan di mana tampilan `OnPush` me-render ulang tanpa perlu menelusuri belasan file boilerplate klasik.

---

## Latihan

Seluruh latihan di bawah ini telah dilengkapi proyek terisolasi beserta unit test Vitest di folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan secara mandiri terlebih dahulu tanpa mengintip folder `solusi/`, lalu bandingkan solusi Anda dan jalankan `pnpm test` di masing-masing subfolder untuk memverifikasi hasil.

### Latihan 1 · `[Dasar]` Model Signal Service Filter Cabang Immutable (`solusi/latihan-1/`)

Bangun helper model filter cabang `createBranchFilterModel` (`src/branch-filter.ts`) yang meniru perilaku immutable `BranchFilterService` sekaligus menyimpan histori pemilihan cabang (`history: readonly BranchCode[]`). Pastikan setiap panggilan `select(next)` dan `reset()` selalu menghasilkan objek state serta array `history` baru (tanpa mutasi in-place `.push()`). Default cabang awal adalah `'ALL'`.

- *Kriteria selesai:* `createBranchFilterModel()` memulai state di `{ branch: 'ALL', history: ['ALL'] }`; pemanggilan berurutan `select('JKT-01')`, `select('BDG-03')`, dan `reset()` menghasilkan `{ branch: 'ALL', history: ['ALL', 'JKT-01', 'BDG-03', 'ALL'] }`; seluruh test di `solusi/latihan-1/test/branch-filter.test.ts` lulus `pnpm run typecheck` dan `pnpm test`.

### Latihan 2 · `[Menengah]` Fungsi Transisi FSM Murni `BR-01` (`solusi/latihan-2/`)

Rancang fungsi transisi murni `transitionTransferWorkflow(state, event)` (`src/fsm-transition.ts`) menggunakan Discriminated Union untuk `WorkflowState` (`'draft' | 'pending' | 'approved'`), `WorkflowEvent` (`'SUBMIT' | 'APPROVE'`), dan `TransitionResult` (`ok: true` dengan state baru atau `ok: false` dengan pesan `error`). Tolak loncatan ilegal `draft -> approved` maupun self-approval ketika `event.checkerId === state.makerId` (`BR-01`).

- *Kriteria selesai:* Fungsi murni tanpa side-effect maupun mutasi argumen `state`; transisi `draft + APPROVE` mengembalikan `{ ok: false, error: ... }`; `pending + APPROVE` dengan `checkerId === makerId` mengembalikan error yang mengandung `BR-01`; `pending + APPROVE` dengan checker berbeda menghasilkan status `'approved'` lengkap dengan `checkerId`; seluruh test di `solusi/latihan-2/test/fsm-transition.test.ts` lulus hijau.

### Latihan 3 · `[Menengah]` Derived State Ringkasan Antrean Integer Rupiah (`solusi/latihan-3/`)

Implementasikan fungsi kalkulasi derived state `computeQueueSummary(items)` (`src/queue-summary.ts`) yang memproses daftar `QueueTransferItem` (`pending | approved | rejected`) dan menghasilkan `{ pendingCount, approvedCount, pendingTotalIdr }`. Wajib menegakkan `BR-02` dengan melempar `Error` yang menyebut `BR-02` apabila ditemukan item bernilai non-integer (seperti `100.5`) atau negatif.

- *Kriteria selesai:* Daftar contoh berisi dua item `pending` (`1500000` dan `2500000`) serta satu item `approved` (`9000000`) menghasilkan `{ pendingCount: 2, approvedCount: 1, pendingTotalIdr: 4000000 }`; input dengan `amountIdr: 100.5` atau negatif melempar error yang cocok dengan `/BR-02/`; seluruh test di `solusi/latihan-3/test/queue-summary.test.ts` lulus `pnpm run typecheck` dan `pnpm test`.

### Latihan 4 · `[Tantangan]` Controller Workflow & Audit Trail (`solusi/latihan-4/`)

Implementasikan `createWorkflowController(txId, makerId)` (`src/workflow-controller.ts`) yang mengelola status `'draft' | 'pending' | 'approved' | 'rejected'` serta mencatat setiap transisi sukses ke dalam `trail: readonly AuditEntry[]` (`CREATE`, `SUBMIT`, `APPROVE`, `REJECT`). Pastikan maker tidak dapat menyetujui **maupun** menolak transaksi buatannya sendiri (`checkerId === makerId`), dan aksi pada status yang tidak sah mengembalikan `false` tanpa menambahkan entri audit palsu.

- *Kriteria selesai:* Saat dibuat, status awal adalah `'draft'` dan `trail` berisi 1 entri `CREATE`; `submit()` memindahkan status ke `'pending'` dan menambah entri `SUBMIT`; `approve(makerId)` dan `reject(makerId)` mengembalikan `false` tanpa mengubah status maupun panjang `trail`; `reject('CHK-B')` dari status `'pending'` berhasil memindahkan status ke `'rejected'` dengan total 3 entri audit; seluruh test di `solusi/latihan-4/test/workflow-controller.test.ts` lulus `pnpm test`.

> **Tantangan tambahan (opsional, di cabang lokal terpisah):** Integrasikan `Intl.NumberFormat('id-ID', ...)` untuk menampilkan `activeAmountIdr()` sebagai `Rp2.500.000` dan tampilkan daftar audit trail ber-masking (`BR-04`) pada komponen UI Anda sendiri tanpa mengubah berkas verifikasi di `./kode/` maupun `./solusi/`.

---

## Ringkasan

- **Pilih abstraksi state paling sederhana:** pakai `signal()` lokal di komponen untuk UI privat, Signal Service dengan `.asReadonly()` untuk shared state ringan satu fitur (`BranchFilterService`), dan `@ngrx/signals` `signalStore` hanya ketika koordinasi transisi, derived state, dan side-effect mulai kompleks (`TransferWorkflowStore`).
- **Pisahkan client state dari server state:** kelola filter UI, draft lokal, dan status transisi di Signals/SignalStore, sementara data otoritatif backend (CIF, mutasi) diurus melalui mekanisme server state pada Modul 09.
- **Manfaatkan komposisi `SignalStore` 22:** satukan `withState`, `withComputed`, `withMethods`, `patchState`, dan `rxMethod` dalam satu kontrak bertipe ketat tanpa boilerplate terpisah `actions/reducers/selectors/effects`.
- **Cegah impossible state dengan Discriminated Union FSM:** deklarasikan setiap varian status beserta data wajibnya (`tx`, `checkerId`, `reason`) dan lengkapi `switch` dengan exhaustiveness checking memakai `never`.
- **Lapisan validasi ganda untuk `BR-01` dan `BR-02`:** TypeScript menjaga bentuk struktur data saat compile-time, sementara guard runtime menolak self-approval (`makerId === checkerId`) dan nominal non-integer atau non-positif.
- **Gunakan `withComputed` untuk derived state, bukan `effect()`:** perhitungan turunan otomatis bersifat lazy, memoized, dan glitch-free dalam mode Angular 22 Zoneless + `OnPush`.
- **Cocokkan operator RxJS dengan sifat side-effect:** gunakan `switchMap` untuk query baca yang boleh dibatalkan, `exhaustMap` (plus `Idempotency-Key`) untuk mutasi finansial agar kebal klik ganda (`BR-03`), dan letakkan `catchError` di inner observable.

---

## Referensi resmi

- [NgRx SignalStore Guide](https://ngrx.io/guide/signals/signal-store) — Dokumentasi resmi `signalStore`, `withState`, `withComputed`, `withMethods`, `withHooks`, dan `patchState`.
- [NgRx Signals RxJS Interop (`rxMethod`)](https://ngrx.io/guide/signals/rxjs-interop) — Panduan resmi integrasi `rxMethod` dengan pipeline RxJS dan lifecycle injector Angular.
- [Angular Guide: Signals](https://angular.dev/guide/signals) — Referensi resmi primitif reaktif `signal()`, `computed()`, `effect()`, dan integrasinya dengan change detection modern.
- [Angular Guide: Zoneless Change Detection](https://angular.dev/guide/zoneless) — Konfigurasi dan praktik terbaik menjalankan Angular tanpa `Zone.js` serta penggunaan `provideZonelessChangeDetection()`.
- [TypeScript Handbook: Narrowing & Discriminated Unions](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions) — Penjelasan resmi discriminated union dan exhaustiveness checking memakai tipe `never`.
- [Vitest Documentation](https://vitest.dev/guide/) — Referensi resmi runner pengujian unit yang digunakan sebagai default Angular 22 CLI (`@angular/build:unit-test`).

---

## Checkpoint capstone

- [x] State portal FinCore memakai `@ngrx/signals` `SignalStore` dengan state machine otorisasi (`BR-01`) dan derived state pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).
- [ ] Terapkan `exhaustMap` + `Idempotency-Key` (`BR-03`) saat `TransferWorkflowStore` dihubungkan ke endpoint HTTP POST persetujuan transfer nyata pada Modul 09.
- [ ] Pastikan tampilan nominal Rupiah integer diformat via `Intl.NumberFormat('id-ID', ...)` (`BR-02`) dan seluruh data PII di payload audit ter-masking (`BR-04`).

---

**Navigasi:** [← Modul 07: Asynchronous UI](../../bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 09: Integrasi API & ACL →](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) · [Silabus](../../../SILABUS.md)
