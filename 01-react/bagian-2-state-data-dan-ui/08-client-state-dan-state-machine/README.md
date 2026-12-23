# Modul 08 · Client state & state machine

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 07 · Asynchronous UI & concurrent patterns](../../bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md), [FSM](../../../05-lampiran/glosarium.md#fsm), Node.js `>= 26`, dan pnpm `>= 10`

Mengelola state di konsol operasional **AntreRapi** (`PT Antre Rapi Nusantara`) menuntut batas tanggung jawab yang disiplin sejak hari pertama arsitektur dirancang. Ketika tim menumpuk respons server mentah, parameter filter URL, status drawer UI, serta siklus konfirmasi transaksi ke dalam satu global store raksasa, aplikasi dengan cepat berubah menjadi sumber bug state usang, re-render massal yang sulit dilacak, dan kombinasi status mustahil (**impossible state**) seperti `isLoading: true` sekaligus `isSuccess: true`.

Modul ini memandu Anda membangun fondasi arsitektur client state yang tegas untuk aplikasi React 19.3 dengan TypeScript 7.0 strict. Kita membedah taksonomi empat kategori state, merancang [Finite State Machine (FSM)](../../../05-lampiran/glosarium.md#fsm) berbasis [Discriminated Union](../../../05-lampiran/glosarium.md#discriminated-union) dengan `useReducer`, mengimplementasikan **Zustand 5** (`useShallow` dan middleware `persist` dengan `partialize`) untuk preferensi lintas komponen yang terisolasi per tenant (`BR-01`), serta menelusuri strategi membaca dan memigrasi codebase **Redux klasik** maupun `useReducer` raksasa secara bertahap.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. **Membedakan** local UI state, URL state, shared client state, dan server state berdasarkan siklus hidup, pemilik data, dan kebutuhan sinkronisasi agar respons API mentah tidak tercampur ke global client store.
2. **Memodelkan** alur transaksi berstatus eksplisit (seperti konfirmasi check-in dan pembayaran DP) memakai Discriminated Union, [exhaustiveness checking](../../../05-lampiran/glosarium.md#exhaustiveness-checking), dan `useReducer` sehingga impossible state dan double-submit (`BR-04`) tercegah sejak waktu compile.
3. **Mengimplementasikan** store **Zustand 5** dengan TypeScript 7 strict, selector atomik, `useShallow`, middleware `persist` beserta `partialize`, serta reset konteks yang deterministik saat perpindahan tenant (`BR-01`).
4. **Menguji** reducer FSM murni, transisi asinkron berbasis `useReducer`, isolasi render komponen React 19, dan persistensi `localStorage` memakai Vitest 5 serta Testing Library dengan isolasi antar-kasus uji.
5. **Men-debug** penyebab re-render berlebih, [stale closure](../../../05-lampiran/glosarium.md#stale-closure) pada dispatch asinkron, dan kebocoran state antar-tenant di konsol multi-tenant.
6. **Memigrasi** potongan kode legacy berbasis Redux klasik (`action type`, `switch` reducer, thunk manual, `connect` / `useSelector`) ke batas modern berupa Zustand 5 untuk client state dan [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) untuk server state.

---

## Konsep

### Masalah yang diselesaikan

Pada aplikasi kecil, beberapa `useState` dan satu React Context di root masih memadai. Masalah arsitektur baru terasa begitu aplikasi tumbuh menjadi konsol SaaS operasional multi-tenant seperti **AntreRapi Console**, tempat resepsionis cabang `salon-melati.antrerapi.test` atau `klinik-sehat.antrerapi.test` berpindah antara papan antrean, jadwal staf, drawer detail, dialog check-in, dan pembayaran DP sepanjang hari.

Tanpa batas state yang tegas, dua kegagalan produksi muncul berulang. Pertama, **kontradiksi status dan race condition transaksi**. Dialog check-in yang memakai empat boolean terpisah (`isConfirming`, `isSubmitting`, `isConflict`, `isFailed`) mudah lupa me-reset salah satu flag saat jaringan melambat atau tombol ditekan dua kali—layar bisa menampilkan spinner sekaligus banner nomor resi. Kedua, **over-subscription dan kebocoran konteks global**. Menumpuk preferensi UI, filter tabel, dan salinan daftar booking dalam satu Context atau store tanpa selector atomik memicu re-render massal, sementara filter staf milik `salon-melati.antrerapi.test` (misalnya `Rani`) bisa bocor saat admin berpindah ke `klinik-sehat.antrerapi.test` (`BR-01`).

Modul ini menutup kedua celah itu lewat dua disiplin: **membatasi ruang lingkup state sesuai kategorinya** dan **mengganti boolean ambigu dengan mesin status eksplisit** yang dijaga compiler TypeScript.

### Taksonomi empat kategori state dan batas tanggung jawab

Pertanyaan pertama sebelum memilih library bukanlah alat apa yang paling populer, melainkan siapa pemilik kebenaran data dan berapa lama ia hidup. Hampir seluruh state aplikasi React modern terpetakan ke empat kategori:

```mermaid
flowchart LR
    A["Taksonomi State AntreRapi"] --> B["Local UI State (useState / useReducer FSM)"]
    A --> C["URL State (useSearchParams / Router)"]
    A --> D["Shared Client State (Zustand 5 + useShallow)"]
    A --> E["Server State (TanStack Query — Modul 09)"]
    B --> B1["Milik satu subtree & ephemeral"]
    C --> C1["Shareable & survive reload"]
    D --> D1["UI lintas cabang & preferensi non-sensitif"]
    E --> E1["Cache jarak jauh, staleTime & invalidation"]
```

| Kategori State | Pemilik Kebenaran | Siklus Hidup | Contoh di AntreRapi Console | Alat Utama |
|---|---|---|---|---|
| **Local UI state** | Satu subtree | Hilang saat unmount | Modal konfirmasi, wizard, siklus FSM check-in | `useState`, `useReducer` |
| **URL state** | Browser history | Bertahan saat reload & shareable | `?status=MENUNGGU&staff=Rani` | `useSearchParams` |
| **Shared client state** | Browser (memori/`localStorage`) | Lintas cabang komponen | `activeTenantSlug`, `compactDensity`, `drawerOpen` | **Zustand 5** (`useShallow` + `persist`) |
| **Server state** | Backend API & database | Cache yang sewaktu-waktu usang | Daftar booking, jadwal staf, antrean | **TanStack Query** (Modul 09) |

Server state memiliki karakteristik berbeda dari client state: ia bersifat asinkron, dimiliki banyak pengguna sekaligus, dan menuntut `staleTime`, deduplikasi request, retry, serta invalidation. Menyimpan respons API ke global client store membuat data cepat basi karena Anda terpaksa merawat sinkronisasi itu secara manual. Sementara itu, filter yang perlu dibagikan lewat tautan wajib hidup di URL agar tombol Back/Forward browser bekerja alami.

Ingat pula aturan [derived state](../../../05-lampiran/glosarium.md#derived-state): nilai yang dapat dihitung dari state atau props lain—seperti total DP, jumlah slot tersisa, atau label `"Padat"`/`"Reguler"` dari `compactDensity`—harus dihitung langsung saat render, bukan disalin lewat `useEffect`. Pendekatan ini mencegah sumber kebenaran ganda dan tetap mematuhi [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react).

### Finite State Machine dengan Discriminated Union

Lima boolean independen membuka $2^5 = 32$ kombinasi status, padahal alur check-in AntreRapi hanya punya **6 status sah** (`idle`, `confirming`, `submitting`, `confirmed`, `conflict`, `failed`). Sebanyak 26 kombinasi sisanya adalah potensi bug yang lolos pemeriksaan compiler.

**Finite State Machine (FSM)** membatasi UI agar hanya menempati **tepat satu status diskret** pada satu waktu, dan setiap perpindahan hanya sah lewat **event** eksplisit. Di TypeScript, bentuk FSM paling ringkas dan tanpa beban runtime tambahan adalah **Discriminated Union**—union type dengan properti pembeda literal (`status` untuk state, `type` untuk event).

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> confirming : OPEN_CONFIRM
    confirming --> submitting : SUBMIT
    confirming --> idle : RESET
    submitting --> confirmed : SUBMIT_SUCCESS
    submitting --> conflict : SUBMIT_CONFLICT
    submitting --> failed : SUBMIT_FAIL
    conflict --> confirming : RETRY_CONFIRM
    failed --> confirming : RETRY_CONFIRM
    conflict --> idle : RESET
    failed --> idle : RESET
    confirmed --> idle : RESET
```

Dengan control-flow narrowing, properti `receiptId` **hanya ada** pada varian `confirmed`, `alternativeSlots` **hanya ada** pada `conflict`, dan `idempotencyKey` **hanya ada** pada `confirming`/`submitting`. Membaca `state.receiptId` saat `state.status === 'submitting'` langsung ditolak TypeScript 7 pada waktu compile—tidak perlu lagi properti opsional `receiptId?: string`. Selain itu, [idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) dibuat sekali saat `OPEN_CONFIRM`, dipertahankan selama `submitting` agar retry jaringan aman (`BR-04`), dan diganti hanya ketika petugas secara sadar memicu `RETRY_CONFIRM`.

### Mental model `useReducer`, kemurnian, dan alur eksekusi

`useReducer` memisahkan **apa yang terjadi** (event dari `dispatch`) dari **bagaimana state berubah** (transisi terpusat di reducer murni). Tiga kontrak internal wajib dijaga:

1. **Pure dan idempotent:** Reducer tidak boleh memanggil API, menghasilkan UUID, membaca jam sistem, atau menyentuh `localStorage`. Side effect berjalan di event handler karena `<StrictMode>` memanggil reducer dua kali di mode development.
2. **Penolakan deterministik:** Saat `state.status === 'submitting'` menerima `SUBMIT` ganda, reducer mengembalikan **referensi `state` yang sama** (`return state`). Perbandingan `Object.is(prevState, nextState)` di React 19 langsung membatalkan re-render yang tidak perlu.
3. **Immutability:** Setiap transisi sah membuat objek baru, sehingga pengujian unit `toBe` (transisi ditolak) dan `toEqual` (transisi sah) bekerja presisi.

```typescript
// Contoh ringkas exhaustiveness checking dengan tipe never
function assertNever(value: never): never {
  throw new Error(`Status tidak dikenal: ${JSON.stringify(value)}`);
}
// Tambahkan default: return assertNever(state); di dalam switch (state.status).
```

Pada handler asinkron seperti `handleConfirmSubmit()`, tangkap `const { bookingCode, idempotencyKey } = state;` **sebelum** memanggil `dispatch({ type: 'SUBMIT' })` dan `await submitter(...)`. Karena `dispatch` dijadwalkan untuk render berikutnya, snapshot ter-narrow ini menjaga kita terbebas dari [stale closure](../../../05-lampiran/glosarium.md#stale-closure).

### Memilih alat: `useState`, `useReducer`, Context, atau Zustand 5

Gunakan alat paling sederhana yang menyelesaikan masalah tanpa membuka celah bug:

| Kebutuhan | Pilihan | Pertimbangan Utama |
|---|---|---|
| Toggle tunggal, input lokal, tab satu halaman | `useState` | Ringkas, zero dependency, dekat dengan consumer |
| 3+ status terikat & guard double-submit | `useReducer` + Discriminated Union | Bebas impossible state, mudah di-unit-test murni |
| Nilai jarang berubah untuk satu subtree (tema, i18n) | React Context | Bawaan React; perubahan `value` me-render ulang semua consumer |
| Shared client UI yang sering berubah lintas cabang | **Zustand 5** + `useShallow` | Tanpa `<Provider>` wajib, subscription granular |
| Data API, pagination server, invalidation | **TanStack Query** (Modul 09) | Cache, `staleTime`, deduplikasi, rollback otomatis |

React Context dirancang sebagai distribusi nilai, bukan store ber-selector. Memasukkan banyak slice dinamis ke satu Context membuat perubahan kecil memicu re-render luas, sedangkan memecahnya menjadi terlalu banyak `<Provider>` melahirkan *provider hell*. Zustand 5 menghindari keduanya dengan menyimpan state di luar pohon React.

### Internal Zustand 5, selector atomik, dan `useShallow`

Store yang dibuat `create()` menyimpan objek `state`, fungsi `setState`/`getState`, dan `listeners` dalam satu closure. Komponen React berlangganan lewat `useSyncExternalStore` agar aman dari fenomena **tearing** saat concurrent rendering React 19. Setiap kali store berubah, Zustand mengevaluasi selector komponen dan membandingkan hasilnya memakai **`Object.is`**:

- Selector primitif atau fungsi tunggal—seperti `(s) => s.drawerOpen`—aman dan murah dengan `Object.is`.
- Selector yang mengembalikan objek literal baru—`(s) => ({ a: s.a, b: s.b })`—selalu gagal perbandingan `Object.is` sehingga memicu re-render berlebih atau error `Maximum update depth exceeded` di React 19.
- Pembungkus **`useShallow`** (`'zustand/react/shallow'`) membandingkan isi key-value tingkat pertama secara dangkal; selama semua nilai identik, referensi lama dipertahankan dan re-render dibatalkan.

Di TypeScript 7 strict, gunakan pola currying ganda `create<ConsoleUiState>()(persist(...))`. Tanda kurung kosong `()` wajib ada agar inferensi tipe middleware tetap utuh di bawah `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, dan `verbatimModuleSyntax`.

### Middleware `persist`, `partialize`, dan isolasi tenant (`BR-01`)

Middleware **`persist`** (`'zustand/middleware'`) menyimpan preferensi UI ke `localStorage` via `createJSONStorage(() => localStorage)` dan memulihkannya saat reload (*rehydration*). Agar tidak membocorkan state sementara maupun data sensitif, saring field yang disimpan dengan **`partialize`**:

- **Boleh di-persist:** `activeTenantSlug`, `compactDensity`, preferensi tampilan non-sensitif.
- **Dilarang di-persist:** `drawerOpen`, `selectedStaffFilter`, modal aktif, token autentikasi, serta PII pelanggan.

Saat berpindah tenant di konsol multi-tenant (`BR-01`), satu action `switchTenant(slug)` wajib memperbarui `activeTenantSlug`, menutup `drawerOpen`, dan mengembalikan `selectedStaffFilter` ke `'SEMUA'` dalam **satu `set(...)` atomik**. Dengan begitu, UI tidak pernah sempat menampilkan header tenant baru dengan filter staf dari cabang lama. Sertakan juga versi pada nama key (`'antrerapi-console-ui-v1'`) agar perubahan skema mendatang dapat ditangani via `version` dan `migrate`.

### Legacy Bridge Note

Di codebase React lama (2016–2023), Anda sering menjumpai **Redux klasik**, **Redux Toolkit/thunk** yang menyimpan respons API mentah, atau **`useReducer` raksasa** yang dioper lewat prop drilling.

```typescript
// Pseudo-code legacy Redux klasik (2016–2021), tidak untuk dijalankan
const SET_FILTER = 'ui/SET_FILTER';
const FETCH_SUCCESS = 'bookings/FETCH_SUCCESS';
function uiReducer(state = { staffFilter: 'SEMUA', bookings: [] }, action: { type: string; payload?: unknown }) {
  switch (action.type) {
    case SET_FILTER: return { ...state, staffFilter: String(action.payload ?? 'SEMUA') };
    case FETCH_SUCCESS: return { ...state, bookings: action.payload as unknown[] };
    default: return state;
  }
}
```

Lakukan migrasi bertahap (*strangler fig*) alih-alih rewrite sekaligus: pindahkan slice data server dan thunk ke **TanStack Query** (Modul 09), petakan preferensi UI lintas komponen ke **Zustand 5**, angkat filter shareable ke **`useSearchParams`**, dan pecah `useReducer` raksasa menjadi beberapa FSM kecil berbasis Discriminated Union.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m08-client-state-fsm`) mengimplementasikan secara utuh kedua pola utama modul ini menggunakan React `19.3.1`, Zustand `5.1.0`, Vite `8.4.2`, TypeScript `7.0.2` strict, dan Vitest `5.1.2`. Mari kita bedah setiap berkas nyata secara berurutan dari lapisan domain murni hingga pengujian otomatis.

### Langkah 1 · Memodelkan FSM check-in dengan Discriminated Union murni

Kita mulai dari lapisan domain tanpa ketergantungan React sedikit pun di `src/domain/checkin-fsm.ts`. Perhatikan bagaimana enam status (`idle`, `confirming`, `submitting`, `confirmed`, `conflict`, `failed`) dan tujuh event (`OPEN_CONFIRM`, `SUBMIT`, `SUBMIT_SUCCESS`, `SUBMIT_CONFLICT`, `SUBMIT_FAIL`, `RETRY_CONFIRM`, `RESET`) dimodelkan sebagai Discriminated Union ketat. Nominal uang muka disimpan sebagai integer Rupiah (`dpRupiah`) dan diformat memakai `Intl.NumberFormat('id-ID', ...)` agar bebas galat floating-point (`BR-02`).

```typescript
// File: src/domain/checkin-fsm.ts
export type CheckinFsmState =
  | { status: 'idle' }
  | {
      status: 'confirming';
      bookingCode: string;
      dpRupiah: number;
      idempotencyKey: string;
    }
  | {
      status: 'submitting';
      bookingCode: string;
      dpRupiah: number;
      idempotencyKey: string;
    }
  | {
      status: 'confirmed';
      bookingCode: string;
      dpRupiah: number;
      receiptId: string;
    }
  | {
      status: 'conflict';
      bookingCode: string;
      dpRupiah: number;
      detail: string;
      alternativeSlots: readonly string[];
    }
  | {
      status: 'failed';
      bookingCode: string;
      dpRupiah: number;
      errorMessage: string;
    };

export type CheckinFsmEvent =
  | {
      type: 'OPEN_CONFIRM';
      bookingCode: string;
      dpRupiah: number;
      idempotencyKey: string;
    }
  | { type: 'SUBMIT' }
  | { type: 'SUBMIT_SUCCESS'; receiptId: string }
  | {
      type: 'SUBMIT_CONFLICT';
      detail: string;
      alternativeSlots: readonly string[];
    }
  | { type: 'SUBMIT_FAIL'; errorMessage: string }
  | { type: 'RETRY_CONFIRM'; idempotencyKey: string }
  | { type: 'RESET' };

export const INITIAL_CHECKIN_STATE: CheckinFsmState = { status: 'idle' };

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function checkinFsmReducer(
  state: CheckinFsmState,
  event: CheckinFsmEvent,
): CheckinFsmState {
  if (event.type === 'RESET') {
    return INITIAL_CHECKIN_STATE;
  }

  switch (state.status) {
    case 'idle': {
      if (event.type === 'OPEN_CONFIRM') {
        return {
          status: 'confirming',
          bookingCode: event.bookingCode,
          dpRupiah: event.dpRupiah,
          idempotencyKey: event.idempotencyKey,
        };
      }
      return state;
    }

    case 'confirming': {
      if (event.type === 'SUBMIT') {
        return {
          status: 'submitting',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          idempotencyKey: state.idempotencyKey,
        };
      }
      return state;
    }

    case 'submitting': {
      if (event.type === 'SUBMIT_SUCCESS') {
        return {
          status: 'confirmed',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          receiptId: event.receiptId,
        };
      }
      if (event.type === 'SUBMIT_CONFLICT') {
        return {
          status: 'conflict',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          detail: event.detail,
          alternativeSlots: event.alternativeSlots,
        };
      }
      if (event.type === 'SUBMIT_FAIL') {
        return {
          status: 'failed',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          errorMessage: event.errorMessage,
        };
      }
      // Double-submit atau event ilegal saat submitting diabaikan deterministik.
      return state;
    }

    case 'conflict':
    case 'failed': {
      if (event.type === 'RETRY_CONFIRM') {
        return {
          status: 'confirming',
          bookingCode: state.bookingCode,
          dpRupiah: state.dpRupiah,
          idempotencyKey: event.idempotencyKey,
        };
      }
      return state;
    }

    case 'confirmed': {
      return state;
    }
  }
}
```

Cermati dua detail desain yang tajam pada berkas tersebut:

- Cabang `RESET` ditempatkan sebelum `switch` sehingga tombol batal/reset bisa mengembalikan alur ke `INITIAL_CHECKIN_STATE` dari status mana pun secara seragam.
- Cabang `confirmed` bersifat **terminal** untuk seluruh event mutasi lain (kecuali `RESET`): begitu resi terbit, tidak ada event nyasar yang dapat mengembalikan status ke `failed` atau `submitting`.

### Langkah 2 · Menghubungkan reducer FSM ke komponen asinkron React 19

Selanjutnya, kita menghubungkan reducer murni tersebut ke UI di `src/components/checkin-fsm-panel.tsx`. Perhatikan penggunaan prop `submitter` bertipe union hasil (`ok: true`, HTTP `409` konflik, atau HTTP `500` galat). Injeksi fungsi asinkron seperti ini membuat komponen mudah diuji di Vitest tanpa perlu menyalakan mock HTTP global, sekaligus menjaga kontrak yang siap disambungkan ke API klien sesungguhnya di Modul 09.

```tsx
// File: src/components/checkin-fsm-panel.tsx
import { useReducer } from 'react';
import {
  checkinFsmReducer,
  formatRupiah,
  INITIAL_CHECKIN_STATE,
} from '../domain/checkin-fsm.ts';

export type CheckinSubmitResult =
  | { ok: true; receiptId: string }
  | { ok: false; status: 409; detail: string; alternativeSlots: readonly string[] }
  | { ok: false; status: 500; errorMessage: string };

export type CheckinSubmitter = (payload: {
  bookingCode: string;
  idempotencyKey: string;
}) => Promise<CheckinSubmitResult>;

async function defaultSubmitter(payload: {
  bookingCode: string;
  idempotencyKey: string;
}): Promise<CheckinSubmitResult> {
  return { ok: true, receiptId: `RCPT-${payload.bookingCode}` };
}

export function CheckinFsmPanel({
  submitter = defaultSubmitter,
}: {
  submitter?: CheckinSubmitter;
}) {
  const [state, dispatch] = useReducer(checkinFsmReducer, INITIAL_CHECKIN_STATE);

  async function handleConfirmSubmit() {
    if (state.status !== 'confirming') {
      return;
    }
    const { bookingCode, idempotencyKey } = state;
    dispatch({ type: 'SUBMIT' });

    try {
      const res = await submitter({ bookingCode, idempotencyKey });
      if (res.ok) {
        dispatch({ type: 'SUBMIT_SUCCESS', receiptId: res.receiptId });
        return;
      }
      if (res.status === 409) {
        dispatch({
          type: 'SUBMIT_CONFLICT',
          detail: res.detail,
          alternativeSlots: res.alternativeSlots,
        });
        return;
      }
      dispatch({ type: 'SUBMIT_FAIL', errorMessage: res.errorMessage });
    } catch (err) {
      dispatch({
        type: 'SUBMIT_FAIL',
        errorMessage: err instanceof Error ? err.message : 'Gagal menghubungi server.',
      });
    }
  }

  return (
    <section className="panel" aria-labelledby="fsm-heading">
      <h2 id="fsm-heading">Alur check-in berbasis Finite State Machine</h2>
      <p>
        Status saat ini: <strong data-testid="fsm-status">{state.status}</strong>
      </p>

      {state.status === 'idle' ? (
        <button
          type="button"
          onClick={() =>
            dispatch({
              type: 'OPEN_CONFIRM',
              bookingCode: 'AR-101',
              dpRupiah: 50000,
              idempotencyKey: crypto.randomUUID(),
            })
          }
        >
          Mulai konfirmasi check-in AR-101
        </button>
      ) : null}

      {state.status === 'confirming' || state.status === 'submitting' ? (
        <div className="toolbar">
          <span>
            Booking {state.bookingCode} · DP {formatRupiah(state.dpRupiah)} · key{' '}
            <code>{state.idempotencyKey.slice(0, 8)}</code>
          </span>
          <button
            type="button"
            disabled={state.status === 'submitting'}
            onClick={() => void handleConfirmSubmit()}
          >
            {state.status === 'submitting' ? 'Memproses...' : 'Kirim konfirmasi'}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={state.status === 'submitting'}
            onClick={() => dispatch({ type: 'RESET' })}
          >
            Batal
          </button>
        </div>
      ) : null}

      {state.status === 'conflict' ? (
        <div className="banner-warn" role="alert">
          <p>{state.detail}</p>
          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'RETRY_CONFIRM', idempotencyKey: crypto.randomUUID() })
            }
          >
            Coba slot alternatif ({state.alternativeSlots.join(', ')})
          </button>
        </div>
      ) : null}

      {state.status === 'failed' ? (
        <div className="banner-warn" role="alert">
          <p>{state.errorMessage}</p>
          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'RETRY_CONFIRM', idempotencyKey: crypto.randomUUID() })
            }
          >
            Ulangi konfirmasi
          </button>
        </div>
      ) : null}

      {state.status === 'confirmed' ? (
        <div className="banner-ok" role="status">
          Check-in {state.bookingCode} selesai · Resi <code>{state.receiptId}</code>
        </div>
      ) : null}
    </section>
  );
}
```

Perhatikan juga aksesibilitasnya: pesan konflik maupun galat jaringan di-render menggunakan `role="alert"` sehingga screen reader langsung membacakannya kepada petugas meja depan, sedangkan konfirmasi sukses memakai `role="status"`. Sementara itu, tombol **Kirim konfirmasi** dan **Batal** sama-sama dinonaktifkan selama `state.status === 'submitting'` sebagai lapisan perlindungan ganda di atas penjagaan reducer FSM (`BR-04`).

### Langkah 3 · Membuat Zustand 5 store dengan `persist`, `partialize`, dan reset tenant (`BR-01`)

Sekarang kita beralih ke shared client state di `src/stores/console-ui-store.ts`. Store ini sengaja hanya menyimpan state antarmuka konsol—tanpa satu pun data booking atau respons API. Perhatikan pemisahan `partialize` yang hanya menyimpan `activeTenantSlug` dan `compactDensity`, serta action `switchTenant` yang membersihkan `drawerOpen` dan `selectedStaffFilter` secara atomik.

```typescript
// File: src/stores/console-ui-store.ts
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';

export interface ConsoleUiState {
  activeTenantSlug: TenantSlug;
  drawerOpen: boolean;
  compactDensity: boolean;
  selectedStaffFilter: string;
  switchTenant: (slug: TenantSlug) => void;
  setDrawerOpen: (open: boolean) => void;
  toggleCompactDensity: () => void;
  setStaffFilter: (staff: string) => void;
  resetAll: () => void;
}

const DEFAULT_SLICE = {
  activeTenantSlug: 'salon-melati.antrerapi.test' as TenantSlug,
  drawerOpen: false,
  compactDensity: false,
  selectedStaffFilter: 'SEMUA',
};

export const useConsoleUiStore = create<ConsoleUiState>()(
  persist(
    (set) => ({
      ...DEFAULT_SLICE,
      switchTenant: (slug) =>
        set({
          activeTenantSlug: slug,
          drawerOpen: false,
          selectedStaffFilter: 'SEMUA',
        }),
      setDrawerOpen: (open) => set({ drawerOpen: open }),
      toggleCompactDensity: () =>
        set((state) => ({ compactDensity: !state.compactDensity })),
      setStaffFilter: (staff) => set({ selectedStaffFilter: staff }),
      resetAll: () => set(DEFAULT_SLICE),
    }),
    {
      name: 'antrerapi-console-ui-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        activeTenantSlug: state.activeTenantSlug,
        compactDensity: state.compactDensity,
      }),
    },
  ),
);
```

Action `resetAll()` memang terlihat sepele, tetapi memiliki peran vital dalam higiene pengujian: di Vitest 5, store Zustand hidup sebagai modul singleton selama satu file pengujian berjalan. Memanggil `useConsoleUiStore.getState().resetAll()` pada `afterEach` menjamin setiap kasus uji dimulai dari state bersih.

### Langkah 4 · Mengisolasi re-render dengan selector atomik dan `useShallow`

Pada `src/components/console-preferences-bar.tsx`, komponen membutuhkan empat anggota dari store (`activeTenantSlug`, `compactDensity`, `switchTenant`, dan `toggleCompactDensity`). Kita membungkus selector objek dengan `useShallow` agar komponen ini tidak ikut di-render ulang ketika `drawerOpen` atau `selectedStaffFilter` berubah dari komponen lain.

```tsx
// File: src/components/console-preferences-bar.tsx
import { useShallow } from 'zustand/react/shallow';
import { type TenantSlug, useConsoleUiStore } from '../stores/console-ui-store.ts';

export function ConsolePreferencesBar({
  onRenderCount,
}: {
  onRenderCount?: () => void;
}) {
  onRenderCount?.();

  const { activeTenantSlug, compactDensity, switchTenant, toggleCompactDensity } =
    useConsoleUiStore(
      useShallow((state) => ({
        activeTenantSlug: state.activeTenantSlug,
        compactDensity: state.compactDensity,
        switchTenant: state.switchTenant,
        toggleCompactDensity: state.toggleCompactDensity,
      })),
    );

  return (
    <section className="panel" aria-labelledby="prefs-heading">
      <h2 id="prefs-heading">Preferensi konsol (Zustand 5 + useShallow + persist)</h2>
      <div className="toolbar">
        <label htmlFor="m08-tenant">Tenant aktif:</label>
        <select
          id="m08-tenant"
          value={activeTenantSlug}
          onChange={(e) => switchTenant(e.target.value as TenantSlug)}
        >
          <option value="salon-melati.antrerapi.test">salon-melati.antrerapi.test</option>
          <option value="klinik-sehat.antrerapi.test">klinik-sehat.antrerapi.test</option>
        </select>

        <button type="button" className="secondary" onClick={toggleCompactDensity}>
          Mode tampilan: {compactDensity ? 'Padat' : 'Reguler'}
        </button>
      </div>
    </section>
  );
}
```

Sebagai pembanding langsung, lihat cara `src/app.tsx` mengambil slice yang berbeda memakai **selector atomik tunggal** (primitif dan action terpisah) sehingga bahkan tanpa `useShallow`, `Object.is` tetap bekerja optimal dan tidak membutuhkan pembungkus `<Provider>` di akar aplikasi:

```tsx
// File: src/app.tsx
import { CheckinFsmPanel } from './components/checkin-fsm-panel.tsx';
import { ConsolePreferencesBar } from './components/console-preferences-bar.tsx';
import { useConsoleUiStore } from './stores/console-ui-store.ts';

export function App() {
  const drawerOpen = useConsoleUiStore((s) => s.drawerOpen);
  const setDrawerOpen = useConsoleUiStore((s) => s.setDrawerOpen);
  const selectedStaffFilter = useConsoleUiStore((s) => s.selectedStaffFilter);
  const setStaffFilter = useConsoleUiStore((s) => s.setStaffFilter);

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 08 Client State &amp; State Machine</h1>
      </header>

      <main>
        <ConsolePreferencesBar />

        <section className="panel" aria-label="Kontrol drawer dan filter staf">
          <div className="toolbar">
            <button type="button" onClick={() => setDrawerOpen(!drawerOpen)}>
              {drawerOpen ? 'Tutup drawer' : 'Buka drawer'}
            </button>
            <label htmlFor="m08-staff">Filter staf:</label>
            <select
              id="m08-staff"
              value={selectedStaffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
            >
              <option value="SEMUA">SEMUA</option>
              <option value="Rani">Rani</option>
              <option value="Dimas">Dimas</option>
            </select>
          </div>
        </section>

        <CheckinFsmPanel />
      </main>
    </div>
  );
}
```

### Langkah 5 · Menguji reducer murni, transisi UI, isolasi render, dan persistensi

Berkas `test/client-state-fsm.test.tsx` membuktikan keempat kontrak inti modul ini secara otomatis: penolakan transisi ilegal dan double-submit pada reducer murni, skenario penuh `idle -> confirming -> submitting -> conflict -> confirming -> confirmed`, pemulihan ke `failed` saat terjadi network rejection, serta pembuktian bahwa `ConsolePreferencesBar` tidak ikut di-render ulang saat slice lain berubah.

```tsx
// File: test/client-state-fsm.test.tsx
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CheckinFsmPanel } from '../src/components/checkin-fsm-panel.tsx';
import { ConsolePreferencesBar } from '../src/components/console-preferences-bar.tsx';
import { checkinFsmReducer, INITIAL_CHECKIN_STATE } from '../src/domain/checkin-fsm.ts';
import { useConsoleUiStore } from '../src/stores/console-ui-store.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
  useConsoleUiStore.getState().resetAll();
});

describe('Modul 08 · Client state & state machine', () => {
  it('menolak transisi ilegal dan double-submit pada reducer FSM murni', () => {
    const illegalFromIdle = checkinFsmReducer(INITIAL_CHECKIN_STATE, {
      type: 'SUBMIT_SUCCESS',
      receiptId: 'RCPT-BAD',
    });
    expect(illegalFromIdle).toEqual({ status: 'idle' });

    const confirming = checkinFsmReducer(INITIAL_CHECKIN_STATE, {
      type: 'OPEN_CONFIRM',
      bookingCode: 'AR-101',
      dpRupiah: 50000,
      idempotencyKey: 'key-1',
    });
    const submitting = checkinFsmReducer(confirming, { type: 'SUBMIT' });
    expect(submitting.status).toBe('submitting');

    // Double-submit diabaikan
    const doubleSubmit = checkinFsmReducer(submitting, { type: 'SUBMIT' });
    expect(doubleSubmit).toBe(submitting);
  });

  it('menjalankan transisi idle -> confirming -> submitting -> conflict -> confirming -> confirmed di UI', async () => {
    const user = userEvent.setup();
    let attempt = 0;

    render(
      <CheckinFsmPanel
        submitter={async () => {
          attempt += 1;
          if (attempt === 1) {
            return {
              ok: false,
              status: 409,
              detail: 'Slot 10:00 baru terisi.',
              alternativeSlots: ['10:30'],
            };
          }
          return { ok: true, receiptId: 'RCPT-OK-2' };
        }}
      />,
    );

    expect(screen.getByTestId('fsm-status').textContent).toBe('idle');
    await user.click(screen.getByRole('button', { name: 'Mulai konfirmasi check-in AR-101' }));
    expect(screen.getByTestId('fsm-status').textContent).toBe('confirming');

    await user.click(screen.getByRole('button', { name: 'Kirim konfirmasi' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByTestId('fsm-status').textContent).toBe('conflict');

    await user.click(screen.getByRole('button', { name: /Coba slot alternatif/ }));
    expect(screen.getByTestId('fsm-status').textContent).toBe('confirming');

    await user.click(screen.getByRole('button', { name: 'Kirim konfirmasi' }));
    expect((await screen.findByRole('status')).textContent).toContain('RCPT-OK-2');
    expect(screen.getByTestId('fsm-status').textContent).toBe('confirmed');
  });

  it('memulihkan FSM ke error saat submitter melempar rejection jaringan', async () => {
    const user = userEvent.setup();

    render(
      <CheckinFsmPanel
        submitter={async () => {
          throw new Error('Koneksi terputus');
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Mulai konfirmasi check-in AR-101' }));
    await user.click(screen.getByRole('button', { name: 'Kirim konfirmasi' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Koneksi terputus');
    expect(screen.getByTestId('fsm-status').textContent).toBe('failed');
  });

  it('mengisolasi render dengan useShallow, menyimpan persist ke localStorage, dan mereset filter saat switchTenant', async () => {
    const user = userEvent.setup();
    let renderCount = 0;

    render(<ConsolePreferencesBar onRenderCount={() => { renderCount += 1; }} />);
    expect(renderCount).toBe(1);

    // Ubah slice lain (drawerOpen / selectedStaffFilter): ConsolePreferencesBar tidak re-render
    act(() => {
      useConsoleUiStore.getState().setDrawerOpen(true);
      useConsoleUiStore.getState().setStaffFilter('Rani');
    });
    expect(renderCount).toBe(1);

    await user.click(screen.getByRole('button', { name: /Mode tampilan:/ }));
    expect(renderCount).toBe(2);

    await user.selectOptions(
      screen.getByLabelText('Tenant aktif:'),
      'klinik-sehat.antrerapi.test',
    );
    expect(useConsoleUiStore.getState().selectedStaffFilter).toBe('SEMUA');
    expect(useConsoleUiStore.getState().drawerOpen).toBe(false);

    const persisted = localStorage.getItem('antrerapi-console-ui-v1');
    expect(persisted).toContain('klinik-sehat.antrerapi.test');
    expect(persisted).toContain('"compactDensity":true');
  });
});
```

### Menjalankan dan menguji proyek pendamping

Pastikan Anda berada di lingkungan dengan Node.js `>= 26` dan pnpm `>= 10`. Jalankan instalasi, unit test, dan skrip verifikasi menyeluruh modul dari PowerShell:

```powershell
cd 01-react/bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/kode
pnpm install --frozen-lockfile
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

`pnpm test` menjalankan 4/4 pengujian pada `test/client-state-fsm.test.tsx`. Skrip `uji.ps1` memeriksa versi runtime, menjalankan `tsc --noEmit`, `vite build`, serta `vitest run` di `kode/` dan keempat folder `solusi/latihan-1..4`, memverifikasi header `File:`, memastikan berkas bebas UTF-8 BOM/NUL, dan menampilkan keluaran berikut:

```text
=== Menguji Modul 08 React · Client State & State Machine ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Vite 8 + Zustand 5 + FSM terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 08 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menyimpan access token, refresh token, nomor telepon, NIK, atau PII pelanggan sensitif ke dalam middleware `persist` yang mengarah ke `localStorage`. `localStorage` dapat dibaca oleh skrip mana pun pada origin yang sama jika terjadi celah XSS. Gunakan `partialize` untuk membatasi persistensi hanya pada preferensi UI non-sensitif (seperti `activeTenantSlug` dan `compactDensity`), dan selalu bersihkan slice filter, drawer, serta state transien saat pergantian tenant (`BR-01`) maupun logout.

Selain keamanan persistensi, beberapa konvensi berikut membantu tim skala menengah hingga besar menjaga konsistensi basis kode selama bertahun-tahun:

- **Satu transaksi, satu Discriminated Union FSM:** Setiap alur yang memiliki minimal tiga status berurutan (check-in, reschedule, pembayaran DP, pembatalan booking) harus memiliki union state dan union event sendiri di folder `src/domain/`, bebas impor React. Pisahkan kalkulasi uang ke integer Rupiah dan format hanya di lapisan tampilan memakai `Intl.NumberFormat('id-ID', ...)` (`BR-02`).
- **Terapkan exhaustiveness checking pada semua reducer:** Gunakan helper `assertNever(state)` atau aktifkan review ketat pada setiap `switch (state.status)` agar penambahan status bisnis baru di masa depan tidak pernah dibiarkan tanpa penanganan.
- **Standarkan nama key `persist` dengan versi skema:** Beri prefiks produk dan versi eksplisit (contoh: `'antrerapi-console-ui-v1'`). Ketika struktur preferensi berubah di rilis berikutnya, naikkan properti `version` dan sertakan fungsi `migrate` agar pengguna lama tidak mengalami crash saat `localStorage` di-parse ulang.
- **Gunakan pembagian tanggung jawab yang tegas di store global:** Hindari menciptakan satu store raksasa yang menampung semua modul aplikasi sekaligus. Pisahkan store berdasarkan domain UI independen (misalnya `useConsoleUiStore` untuk shell konsol dan `useQueueBoardUiStore` untuk preferensi tampilan papan antrean) serta jaga agar ukuran masing-masing tetap kecil dan mudah di-reset.
- **Lindungi operasi mutasi dengan lapisan ganda (`BR-04`):** Nonaktifkan tombol secara visual saat status `submitting`/`paying`, abaikan event ganda di reducer FSM, **dan** kirimkan `idempotencyKey` ke backend. UI saja tidak pernah cukup untuk menjamin idempotensi jika request sempat terkirim ulang oleh proxy jaringan.
- **Disiplin reset pada pengujian Vitest 5:** Selalu sediakan action `resetAll()` pada setiap store Zustand dan panggil di `afterEach` bersama `cleanup()` serta `localStorage.clear()`. Tanpa disiplin ini, urutan eksekusi test yang kebetulan berubah bisa menimbulkan kegagalan acak (*flaky test*) yang membuang waktu tim.
- **Optimalkan dengan TypeScript 7 strict flags:** Pertahankan `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, dan `erasableSyntaxOnly` seperti pada `kode/tsconfig.json`. Konfigurasi ini menangkap ketidakcocokan tipe event maupun field opsional jauh sebelum kode sampai ke tahap review.
- **Jangan membungkus semuanya dengan `React.memo` membabi buta:** Pada aplikasi modern dengan Zustand selector atomik dan `useShallow`, sumber re-render berlebih jauh lebih efektif diatasi di lapisan subscription data (plus React Compiler bila diaktifkan) daripada menaburkan `React.memo` secara manual di ratusan komponen tanpa hasil profiler nyata.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menulis selector objek seperti `const { activeTenantSlug, compactDensity } = useConsoleUiStore((s) => ({ activeTenantSlug: s.activeTenantSlug, compactDensity: s.compactDensity }))` **tanpa** membungkusnya dengan `useShallow` membuat selector mengembalikan objek referensi baru pada setiap perubahan store. Di React 19 + Zustand 5, hal ini memaksa komponen terus me-render ulang atau memicu peringatan infinite loop `Maximum update depth exceeded` dari `useSyncExternalStore`.

### 1. Mengembalikan objek baru di selector Zustand tanpa `useShallow`

```tsx
// Kode salah: setiap perubahan store membuat referensi objek literal baru
const { activeTenantSlug, compactDensity } = useConsoleUiStore((s) => ({
  activeTenantSlug: s.activeTenantSlug,
  compactDensity: s.compactDensity,
}));
```

**Akibatnya:** `Object.is` selalu menilai snapshot sebelumnya berbeda dengan objek literal baru, sehingga `ConsolePreferencesBar` ikut di-render ulang walaupun yang berubah hanya `drawerOpen` atau `selectedStaffFilter`—bahkan pada kondisi tertentu memicu loop render di React 19. **Kode benar:**

```tsx
// Kode benar: bungkus selector objek dengan useShallow atau gunakan selector primitif terpisah
const { activeTenantSlug, compactDensity } = useConsoleUiStore(
  useShallow((s) => ({
    activeTenantSlug: s.activeTenantSlug,
    compactDensity: s.compactDensity,
  })),
);
```

### 2. Memakai boolean terpisah alih-alih Discriminated Union FSM

```typescript
// Kode salah: 4 boolean membuka 16 kombinasi status (termasuk yang mustahil)
interface BadCheckinState {
  isConfirming: boolean;
  isSubmitting: boolean;
  isSuccess: boolean;
  isError: boolean;
  receiptId?: string;
  errorMessage?: string;
}
```

**Akibatnya:** Satu baris `setState({ isSuccess: true })` yang lupa menyetel `isSubmitting: false` dan `errorMessage: undefined` langsung menciptakan layar kontradiktif: tombol tetap mati, banner merah masih terpampang, sementara nomor resi ikut muncul. Selain itu, TypeScript tidak bisa membuktikan bahwa `receiptId` pasti terdefinisi saat `isSuccess` bernilai `true`. **Kode benar:**

```typescript
// Kode benar: Discriminated Union membatasi state tepat pada varian yang valid
type CheckinState =
  | { status: 'idle' }
  | { status: 'confirming'; bookingCode: string; idempotencyKey: string }
  | { status: 'submitting'; bookingCode: string; idempotencyKey: string }
  | { status: 'confirmed'; bookingCode: string; receiptId: string }
  | { status: 'failed'; bookingCode: string; errorMessage: string };
```

### 3. Menyimpan respons API mentah dan data turunan di global client store

```typescript
// Kode salah: Zustand dipaksa menjadi cache server sekaligus penampung state turunan
interface BadGlobalStore {
  bookings: Booking[];
  waitingCount: number; // Derived state yang sering basi
  isLoadingBookings: boolean;
  loadBookings: () => Promise<void>;
}
```

**Akibatnya:** Data daftar booking cepat usang ketika resepsionis lain mengubah antrean dari perangkat kedua, karena store client tidak memiliki `staleTime`, deduplikasi request, maupun background refetch otomatis. Field `waitingCount` juga mudah tidak selaras jika ada action lain yang memodifikasi `bookings` tetapi lupa menghitung ulang jumlahnya. **Kode benar:**

```typescript
// Kode benar: biarkan Zustand hanya menyimpan preferensi & state UI lintas cabang
interface CleanUiStore {
  activeTenantSlug: TenantSlug;
  compactDensity: boolean;
  selectedStaffFilter: string;
  switchTenant: (slug: TenantSlug) => void;
}
// Data bookings dikelola TanStack Query (Modul 09), dan waitingCount dihitung langsung saat render.
```

### 4. Tidak memakai `partialize` atau lupa me-reset filter saat pergantian tenant

```typescript
// Kode salah: seluruh slice disimpan ke localStorage dan switchTenant hanya mengganti slug
persist(
  (set) => ({
    activeTenantSlug: 'salon-melati.antrerapi.test',
    selectedStaffFilter: 'SEMUA',
    drawerOpen: false,
    switchTenant: (slug) => set({ activeTenantSlug: slug }),
  }),
  { name: 'antrerapi-ui' },
);
```

**Akibatnya:** Saat admin berpindah ke `klinik-sehat.antrerapi.test`, nilai `selectedStaffFilter` masih tertahan pada `'Rani'` (staf salon sebelumnya) sehingga papan jadwal tampak kosong dan membingungkan tim operasional (`BR-01`). Lebih parah lagi, setelah browser di-refresh, `drawerOpen: true` yang tidak disengaja langsung membuka panel samping kembali. **Kode benar:**

```typescript
// Kode benar: reset filter & drawer atomik saat switchTenant dan saring persist dengan partialize
persist(
  (set) => ({
    activeTenantSlug: 'salon-melati.antrerapi.test',
    selectedStaffFilter: 'SEMUA',
    drawerOpen: false,
    switchTenant: (slug) =>
      set({ activeTenantSlug: slug, drawerOpen: false, selectedStaffFilter: 'SEMUA' }),
  }),
  {
    name: 'antrerapi-console-ui-v1',
    storage: createJSONStorage(() => localStorage),
    partialize: (state) => ({ activeTenantSlug: state.activeTenantSlug }),
  },
);
```

---

## Di dunia nyata

Pada konsol operasional multi-cabang seperti layanan reservasi klinik gigi, salon kecantikan, studio terapi, atau barbershop (`*.antrerapi.test`), jam sibuk akhir pekan memunculkan kondisi stres yang jarang terlihat di lingkungan laptop pengembang. Dua resepsionis dapat membuka tablet berbeda untuk memproses antrean yang sama, koneksi Wi-Fi meja depan tiba-tiba tersendat beberapa detik tepat ketika pelanggan sudah menyerahkan bukti transfer DP, dan tombol konfirmasi ditekan berulang kali karena layar belum langsung berubah.

Dalam situasi tersebut, pemodelan dialog check-in dengan Discriminated Union FSM memberikan jaminan yang konkret secara bisnis maupun teknis. Tim front-end dan back-end memiliki bahasa yang sama persis: respons HTTP `409 Conflict` dari server dipetakan langsung ke event `SUBMIT_CONFLICT` beserta `alternativeSlots`, kegagalan jaringan atau HTTP `500` dipetakan ke `SUBMIT_FAIL` yang mempertahankan `bookingCode` untuk dicoba ulang, dan event klik ganda saat `submitting` langsung mental tanpa memicu mutasi ganda. Ketika tim QA menulis test regresi, mereka cukup menyusun urutan event ke fungsi murni `checkinFsmReducer`—eksekusi ratusan skenario tepi selesai dalam hitungan milidetik.

Di sisi lain, pemisahan tegas antara Zustand 5 (`activeTenantSlug`, `compactDensity`, `drawerOpen`, `selectedStaffFilter`) dan server cache mencegah masalah klasik di perangkat kasir atau komputer front-desk yang dipakai bersama oleh banyak cabang atau manajer area. Ketika manajer berpindah dari cabang `salon-melati.antrerapi.test` ke `klinik-sehat.antrerapi.test`, reset atomik memastikan tidak ada filter atau drawer dari cabang lama yang terbawa. Di **Modul 09**, kita akan menyambungkan batas bersih ini ke **TanStack Query** dan **anti-corruption layer**—dan di sana juga Anda akan melihat betapa mudahnya menginvalidasi cache server saat `activeTenantSlug` berganti tanpa perlu mengutak-atik reducer transaksi check-in sedikit pun.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` hingga `solusi/latihan-4`. Kerjakan setiap latihan dari nol terlebih dahulu sebelum membandingkan hasilnya dengan kode di subfolder `solusi/`, lalu jalankan `pnpm install --frozen-lockfile`, `pnpm run typecheck`, dan `pnpm test` di dalam masing-masing direktori latihan:

1. **[Dasar]** Bangun `bookingFsmReducer` murni di `src/booking-fsm.ts` dengan status `idle | editing | saving | saved | error` dan event `START | SAVE | SAVE_OK | SAVE_ERR` memakai Discriminated Union (`solusi/latihan-1/`). Pastikan `SAVE_OK` yang dikirim dari `idle` dan double `SAVE` saat `saving` diabaikan secara deterministik (mengembalikan referensi objek `state` yang sama), serta pengujian unit berjalan di `test/booking-fsm.test.ts` tanpa me-render komponen React.
   - *Kriteria selesai:* `bookingFsmReducer(idle, { type: 'SAVE_OK', bookingCode: 'AR-9' })` mengembalikan referensi `idle` (`toBe`), double `SAVE` saat `saving` mengembalikan referensi `saving` (`toBe`), transisi `SAVE_OK` dari `saving` menghasilkan `{ status: 'saved', bookingCode: 'AR-9' }`, serta `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1/` lulus.
2. **[Menengah]** Implementasikan komponen `DpPaymentMachine` berbasis `useReducer` di `src/dp-payment-machine.tsx` untuk pembayaran DP sebesar integer `75000` (diformat sebagai `Rp75.000` lewat `Intl.NumberFormat('id-ID', ...)` sesuai `BR-02`) dengan status `ready | paying | paid | failed` (`solusi/latihan-2/`). Tangani kegagalan baik dari hasil `{ ok: false, message }` maupun promise rejection dalam `try/catch` agar UI tidak pernah macet di `paying`.
   - *Kriteria selesai:* Saat promise pertama menggantung di status `paying`, tombol berubah menjadi `'Memproses...'` dan `disabled` bernilai `true`; ketika gagal dengan `'Gateway QRIS timeout.'`, teks tersebut tampil pada elemen `role="alert"`; dan percobaan ulang sukses menampilkan resi `'DP-88'` pada elemen `role="status"` serta seluruh pengujian di `test/dp-payment-machine.test.tsx` lulus.
3. **[Menengah]** Bangun `useDrawerUiStore` (`drawerOpen`, `unreadBadgeCount`, `toggleDrawer`, `setUnreadCount`) dan komponen `DrawerPanel` yang memakai Zustand 5 + `useShallow` (`solusi/latihan-3/`). Pastikan perubahan `unreadBadgeCount` di luar komponen tidak memicu re-render pada `DrawerPanel`, dan buktikan melalui callback `onRender` di `test/drawer-panel.test.tsx`.
   - *Kriteria selesai:* Nilai penghitung `renders` bernilai `1` setelah mount awal, tetap `1` setelah `useDrawerUiStore.getState().setUnreadCount(5)` dipanggil di dalam `act`, dan naik menjadi `2` hanya setelah tombol `'Buka'` diklik, serta `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3/` lulus.
4. **[Tantangan]** Implementasikan `useTenantPrefsStore` dengan middleware `persist` (`name: 'antrerapi-tenant-prefs'`) dan `partialize` agar hanya `tenantSlug` dan `compactMode` yang ditulis ke `localStorage`, sekaligus memastikan `switchTenant` langsung me-reset `staffFilter` ke `'SEMUA'` (`BR-01`) (`solusi/latihan-4/`). Verifikasi perilaku isolasi dan isi JSON `localStorage` pada `test/tenant-prefs-store.test.ts` dengan pembersihan `localStorage.clear()` di `afterEach`.
   - *Kriteria selesai:* Setelah `setStaffFilter('Rani')`, `toggleCompactMode()`, dan `switchTenant('klinik-sehat.antrerapi.test')`, nilai `staffFilter` kembali menjadi `'SEMUA'`, JSON di `localStorage.getItem('antrerapi-tenant-prefs')` memuat `'klinik-sehat.antrerapi.test'` dan `'"compactMode":true'`, tidak memuat substring `'staffFilter'`, serta `pnpm run typecheck` dan `pnpm test` lulus.

---

## Ringkasan

- Pisahkan empat kategori state sejak awal desain: **local UI state** (`useState` / `useReducer`), **URL state** (`useSearchParams`), **shared client state** (Zustand 5), dan **server state** (TanStack Query di Modul 09).
- Ganti sekumpulan boolean ambigu dengan **Finite State Machine (FSM)** berbasis **Discriminated Union** dan `useReducer` untuk mencegah impossible state, menjamin exhaustiveness checking saat compile, dan menahan double-submit (`BR-04`).
- Jaga kemurnian reducer: lakukan pembuatan `idempotencyKey` (`crypto.randomUUID()`), pemanggilan API, dan `try/catch` di event handler komponen—bukan di dalam reducer.
- Di **Zustand 5**, selalu gunakan selector atomik primitif atau bungkus selector objek dengan **`useShallow`** agar semantik `Object.is` pada `useSyncExternalStore` tidak memicu re-render berlebih di React 19.
- Gunakan middleware **`persist`** bersama **`partialize`** untuk menyimpan hanya preferensi UI non-sensitif (tanpa token/PII dan tanpa state sementara seperti `drawerOpen`), serta sertakan versi pada key storage.
- Terapkan reset atomik pada `switchTenant` agar filter staf dan drawer tenant lama tidak pernah bocor ke tenant baru (`BR-01`).
- Ketika bertemu codebase legacy (**Redux klasik**, thunk manual, atau `useReducer` raksasa), migrasikan secara bertahap: data server ke TanStack Query, preferensi UI ke Zustand 5, filter shareable ke URL, dan transaksi rumit ke FSM kecil.

---

## Referensi resmi

- [React Documentation — `useReducer` Reference](https://react.dev/reference/react/useReducer)
- [React Documentation — Extracting State Logic into a Reducer](https://react.dev/learn/extracting-state-logic-into-a-reducer)
- [React Documentation — `useSyncExternalStore` Reference](https://react.dev/reference/react/useSyncExternalStore)
- [Zustand Documentation (`useShallow` & Middleware `persist`)](https://zustand.docs.pmnd.rs/)
- [TypeScript Handbook — Discriminated Unions & Exhaustiveness Checking](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions)
- [Vitest Documentation — Guide & Test Isolation](https://vitest.dev/guide/)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2):

- [ ] Dialog konfirmasi & check-in memakai Finite State Machine berbasis Discriminated Union bebas impossible state, melindungi dari double-submit (`BR-04`), dan memetakan respons `409 Conflict` ke state `conflict`.
- [ ] Nominal DP/pembayaran pada alur state machine disimpan sebagai integer Rupiah dan diformat lewat `Intl.NumberFormat('id-ID', ...)` (`BR-02`).
- [ ] Shared client UI state konsol (`activeTenantSlug`, `compactDensity`) dikelola memakai Zustand 5 + `useShallow` + `persist` dengan `partialize` tanpa token/PII, serta me-reset `drawerOpen` dan `selectedStaffFilter` saat pergantian tenant (`BR-01`).
- [ ] Seluruh store global memiliki `resetAll()` yang dipanggil pada `afterEach` di test suite Vitest 5.

---

← [07 · Asynchronous UI & concurrent patterns](../../bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) →
