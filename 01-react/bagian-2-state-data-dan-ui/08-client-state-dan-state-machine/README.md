# Modul 08 · Client state & state machine

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 07 · Asynchronous UI & concurrent patterns](../../bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md), [FSM](../../../05-lampiran/glosarium.md#fsm), Node.js `>= 26`, dan pnpm `>= 10`

Mengelola state di konsol operasional **AntreRapi** (`PT Antre Rapi Nusantara`) menuntut pemisahan batas yang jelas. Ketika tim memasukkan respons server mentah, filter URL, serta status dialog konfirmasi ke dalam satu global store, UI cepat dipenuhi bug state usang dan kondisi mustahil (**impossible state**) seperti `isLoading: true` sekaligus `isSuccess: true`.

Modul ini membahas taksonomi empat kategori state di aplikasi React, merancang **Finite State Machine (FSM)** berbasis Discriminated Union dengan `useReducer`, memakai **Zustand 5** (`useShallow` dan middleware `persist`) untuk client state bersama yang terisolasi, serta cara membaca dan memigrasi codebase **Redux klasik**.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan **local UI state**, **URL state**, **shared client state**, dan **server state** agar tidak menaruh data API mentah di global client store.
2. Memodelkan alur mutasi berstatus eksplisit memakai **Discriminated Union** dan `useReducer` sehingga **impossible state** dan double-submit tercegah oleh compiler TypeScript.
3. Mengimplementasikan **Zustand 5** dengan selector atomik (`useShallow`), middleware `persist` (`localStorage`), dan pembersihan slice saat perpindahan tenant (`BR-01`).
4. Membaca dan memigrasi kode **Redux klasik** (`action type`, `reducer`, `connect` / `useSelector`) ke pola Zustand 5 dan `useReducer`.

---

## Konsep

```mermaid
flowchart LR
    A["Taksonomi State"] --> B["Local UI (useState / useReducer FSM)"]
    A --> C["URL State (useSearchParams)"]
    A --> D["Shared Client UI (Zustand 5 + useShallow)"]
    A --> E["Server State (TanStack Query — Modul 09)"]
```

### Masalah yang diselesaikan

Tanpa batas tegas antara state lokal, URL, global UI, dan server cache, konsol SaaS multi-tenant mudah mengalami dua masalah besar: kombinasi flag boolean yang kontradiktif saat transaksi check-in, dan re-render massal ketika seluruh komponen berlangganan pada satu store global tanpa selector terisolasi.

### 1. Taksonomi State di Aplikasi React Modern

Sebelum memilih library, pisahkan state ke dalam empat kategori:

| Jenis State | Contoh di AntreRapi | Alat Utama |
|---|---|---|
| **Local UI state** | Drawer detail terbuka, langkah wizard, siklus konfirmasi FSM | `useState`, `useReducer` |
| **URL state** | Filter `?status=MENUNGGU&staff=Rani` agar tautan bisa dibagikan | React Router `useSearchParams` |
| **Shared client state** | Kepadatan tabel, tenant aktif, panel preferensi konsol | Zustand 5 (`useShallow` + `persist`) |
| **Server state** | Daftar booking, jadwal staf, cache API dengan invalidation | TanStack Query (Modul 09) |

Menyimpan respons API ke global client store sering membuat data cepat basi karena client store tidak memiliki konsep `staleTime`, deduplikasi request, maupun background refetch.

### 2. Finite State Machine dengan `useReducer` & Discriminated Union

Menggunakan tiga boolean terpisah (`isLoading`, `isConflict`, `isSuccess`) membuka peluang **8 kombinasi status**, padahal alur check-in AntreRapi hanya punya 6 status valid (`idle`, `confirming`, `submitting`, `confirmed`, `conflict`, `failed`). Dengan **Discriminated Union**, setiap varian hanya menyimpan properti yang sah untuk status tersebut—misalnya `receiptId` hanya ada di varian `confirmed`, dan `alternativeSlots` hanya ada di varian `conflict`.

Di dalam `checkinFsmReducer(state, event)`, switch atas `state.status` memastikan event `SUBMIT` saat `state.status === 'submitting'` langsung mengembalikan `state` yang sama sehingga double-submit tidak pernah memicu transisi ganda (`BR-04`).

### 3. Zustand 5 (`useShallow` & Middleware `persist`)

Zustand 5 tidak mewajibkan komponen membungkus akar aplikasi dengan `<Provider>`. Namun, kesalahan paling umum saat memakai store adalah mengambil seluruh objek store (`useConsoleUiStore()`), yang membuat komponen ikut re-render setiap kali slice mana pun berubah.

Gunakan selector atomik (`useConsoleUiStore((s) => s.drawerOpen)`) atau **`useShallow`** (diimpor dari `'zustand/react/shallow'`) saat mengambil beberapa properti sekaligus. Untuk preferensi yang perlu bertahan setelah browser di-refresh (seperti `compactDensity` dan `activeTenantSlug`), pasangkan middleware `persist` dengan `partialize` agar state sementara (`drawerOpen`, `selectedStaffFilter`) tidak ikut tersimpan ke `localStorage`. Saat `switchTenant` dipanggil, reset filter staf dan tutup drawer sesuai `BR-01`.

### Legacy Bridge Note

Pada aplikasi React lama (2016–2021), shared client state hampir selalu memakai **Redux klasik**:

```typescript
// Pseudo-code, tidak untuk dijalankan
const SET_FILTER = 'ui/SET_FILTER';
function uiReducer(state = { staffFilter: 'SEMUA' }, action: { type: string; payload?: string }) {
  switch (action.type) {
    case SET_FILTER:
      return { ...state, staffFilter: action.payload ?? 'SEMUA' };
    default:
      return state;
  }
}
```

Kode lama tersebut memisahkan konstanta `action type`, `action creator`, switch `reducer`, dan pembungkus `connect(mapStateToProps)(Component)` atau `useSelector`. Saat merawat atau memigrasi modul lama, Anda dapat memetakan setiap feature slice Redux non-API ke satu store **Zustand 5** yang lebih ringkas, sementara data API dipindahkan ke **TanStack Query** (Modul 09).

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m08-client-state-fsm`) menerapkan FSM `checkinFsmReducer` serta Zustand 5 store `useConsoleUiStore`.

### Langkah 1 · Discriminated Union FSM untuk Check-in AntreRapi

```typescript
// File: src/domain/checkin-fsm.ts
// ...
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
```

### Langkah 2 · Zustand 5 Store dengan `persist` & Reset Tenant (`BR-01`)

```typescript
// File: src/stores/console-ui-store.ts
// ...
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

### Langkah 3 · Selector Atomik dengan `useShallow`

```tsx
// File: src/components/console-preferences-bar.tsx
// ...
  const { activeTenantSlug, compactDensity, switchTenant, toggleCompactDensity } =
    useConsoleUiStore(
      useShallow((state) => ({
        activeTenantSlug: state.activeTenantSlug,
        compactDensity: state.compactDensity,
        switchTenant: state.switchTenant,
        toggleCompactDensity: state.toggleCompactDensity,
      })),
    );
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 08 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menyimpan token autentikasi atau PII pelanggan sensitif ke dalam middleware `persist` `localStorage`. Simpan hanya preferensi UI non-sensitif (`compactDensity`, `activeTenantSlug`) menggunakan `partialize`, dan bersihkan slice filter/drawer saat perpindahan tenant (`BR-01`).

- **Gunakan Discriminated Union untuk alur berstatus:** Hindari kombinasi boolean (`isLoading`, `isError`, `isDone`) yang saling bertentangan.
- **Batasi lingkup global store:** Hanya state UI yang benar-benar dibagi lintas cabang pohon komponen yang masuk ke Zustand; state lokal cukup memakai `useState` atau `useReducer`.
- **Sediakan helper `resetAll()` untuk pengujian:** Di Vitest, reset store global dan bersihkan `localStorage` di `afterEach` agar antar-test tidak saling bocor.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menulis `const { a, b } = useConsoleUiStore((s) => ({ a: s.a, b: s.b }))` **tanpa** `useShallow` membuat selector mengembalikan objek referensi baru pada setiap pembaruan store sehingga komponen selalu re-render dan dapat memicu peringatan infinite loop di React 19.

### 1. Mengembalikan objek baru di selector Zustand tanpa `useShallow`

```tsx
// Pseudo-code, tidak untuk dijalankan
const { activeTenantSlug, compactDensity } = useConsoleUiStore((s) => ({
  activeTenantSlug: s.activeTenantSlug,
  compactDensity: s.compactDensity,
}));
```

**Akibatnya:** `Object.is` membandingkan objek literal baru setiap state berubah dan memaksa komponen re-render terus-menerus. **Perbaikannya:**

```tsx
// Kode benar: selector objek dibungkus useShallow
const { activeTenantSlug, compactDensity } = useConsoleUiStore(
  useShallow((s) => ({
    activeTenantSlug: s.activeTenantSlug,
    compactDensity: s.compactDensity,
  })),
);
```

### 2. Memakai boolean terpisah alih-alih Discriminated Union FSM

```typescript
// Pseudo-code, tidak untuk dijalankan
interface BadState { isLoading: boolean; isSuccess: boolean; isError: boolean; }
```

**Akibatnya:** Kondisi mustahil seperti `isLoading: true` dan `isSuccess: true` bisa terjadi bersamaan saat lupa me-reset salah satu flag. **Perbaikannya:**

```typescript
// Kode benar: Discriminated Union FSM mencegah impossible state
type CheckinState =
  | { status: 'idle' }
  | { status: 'submitting'; bookingCode: string }
  | { status: 'confirmed'; receiptId: string }
  | { status: 'error'; errorMessage: string };
```

---

## Di dunia nyata

Dalam aplikasi kasir, meja resepsionis, dan sistem pembayaran multi-tenant, bug transaksi ganda hampir selalu berawal dari state boolean yang longgar. Memodelkan dialog check-in dengan Discriminated Union FSM dan membatasi global store ke preferensi UI membuat perilaku aplikasi tetap terprediksi saat terhubung dengan TanStack Query di Modul 09.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Bangun `bookingFsmReducer` murni (`idle | editing | saving | saved | error`) dengan Discriminated Union dan buktikan transisi ilegal ditolak (`solusi/latihan-1/`).
   - *Kriteria selesai:* `SAVE_OK` dari `idle` dan double `SAVE` saat `saving` mengembalikan state sebelumnya, dan `pnpm test` lulus.
2. **[Menengah]** Implementasikan komponen pembayaran DP Rp75.000 (`BR-02`) berbasis `useReducer` dengan status `ready | paying | paid | failed` dan pemulihan saat gagal (`solusi/latihan-2/`).
   - *Kriteria selesai:* Tombol nonaktif saat `paying`, pesan gagal muncul pada `role="alert"`, dan percobaan ulang sukses menampilkan resi `DP-88`.
3. **[Menengah]** Buktikan komponen `DrawerPanel` yang memakai Zustand 5 + `useShallow` tidak ikut re-render saat `unreadBadgeCount` pada store berubah (`solusi/latihan-3/`).
   - *Kriteria selesai:* Nilai `renders` tetap `1` setelah `setUnreadCount(5)` dan naik ke `2` hanya saat `toggleDrawer` diklik.
4. **[Tantangan]** Simpan preferensi ke `localStorage` dengan middleware `persist` + `partialize`, lalu pastikan `switchTenant` me-reset `staffFilter` (`solusi/latihan-4/`).
   - *Kriteria selesai:* `localStorage` menyimpan `tenantSlug` dan `compactMode` tanpa `staffFilter`, serta `switchTenant` mengembalikan `staffFilter` ke `'SEMUA'`.

---

## Ringkasan

- Pisahkan **local UI**, **URL state**, **shared client state**, dan **server state** sejak awal desain.
- Gunakan **`useReducer` + Discriminated Union** untuk membentuk Finite State Machine yang bebas impossible state dan menangani kegagalan jaringan di `try/catch`.
- Gunakan **Zustand 5** dengan **`useShallow`** untuk isolasi render, **`persist` + `partialize`** untuk preferensi aman, dan action `switchTenant` untuk isolasi tenant (`BR-01`).
- Kenali pola **Redux klasik** (`action type`, `switch` reducer, `useSelector`) agar mudah membaca maupun memigrasikan codebase lama secara bertahap.

---

## Referensi resmi

- [React `useReducer` Reference](https://react.dev/reference/react/useReducer)
- [Zustand Documentation (`useShallow` & `persist`)](https://zustand.docs.pmnd.rs/)
- [TypeScript Discriminated Unions](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M2):

- [ ] Dialog konfirmasi & check-in memakai Finite State Machine bebas impossible state dan double-submit (`BR-04`).
- [ ] Global UI state konsol (`activeTenantSlug`, `compactDensity`) dikelola memakai Zustand 5 + `useShallow` dan di-reset bersih saat pergantian tenant (`BR-01`).

---

← [07 · Asynchronous UI & concurrent patterns](../../bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/README.md) · [Bagian II](../README.md) · [Silabus](../../../SILABUS.md) · [09 · Integrasi API, caching & anti-corruption layer](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) →
