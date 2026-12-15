# Modul 04 · Dependency sharing & code reuse

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [03 · Reactivity, lifecycle & side effect](../03-reactivity-lifecycle-dan-side-effect/README.md)

Di Modul 03 Anda sudah mengendalikan state lokal dan efek samping di satu komponen. Begitu **AntreRapi Console** tumbuh menjadi puluhan layar—mulai dari papan antrean harian, daftar layanan, hingga riwayat pelanggan lintas cabang tenant—menyalin logika filter berulang kali dan mengoper `tenantSlug` beserta fungsi `dispatch` melewati enam tingkat komponen (prop drilling) akan membuat kode sulit dirawat. Modul ini membahas tiga teknik berbagi logika dan dependensi paling idiomatik di React 19: **Custom Hook** yang terpisah dari DOM, pemisahan **State vs Dispatch Context** memakai sintaksis baru `<Context value={...}>` untuk mencegah re-render massal, serta pola **[Compound Components](../../../05-lampiran/glosarium.md#compound-component)** dan Headless UI hook untuk membangun design system internal.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengekstrak logika stateful yang berulang menjadi **Custom Hook** terketik ketat dan mengujinya secara terisolasi dari DOM menggunakan `renderHook`.
2. Mengganti pola `<Context.Provider>` lama dengan `<Context value={...}>` langsung di React 19 serta memisahkan **State Context** dan **Dispatch Context** agar komponen pemanggil aksi tidak ikut re-render saat state berubah.
3. Merancang **[Compound Components](../../../05-lampiran/glosarium.md#compound-component)** dan Headless UI hook lengkap dengan atribut aksesibilitas ARIA (`role="tablist"`, `aria-selected`, `useId`) tanpa memaksa gaya visual kaku.
4. Membaca, merawat, dan memigrasikan pola warisan `<Context.Provider>` maupun Higher-Order Components (HOC) menuju Custom Hook modern.

## Konsep

### Masalah yang diselesaikan

Pertimbangkan dua gesekan umum saat beberapa engineer bekerja serentak pada konsol **AntreRapi**:

1. **Prop drilling lintas banyak lapisan:** Komponen tombol `Tambah Walk-in` yang tersembunyi di dalam header bar dan panel antrean sama-sama membutuhkan informasi cabang aktif (`tenantSlug`) dan fungsi pengubahnya. Bila hanya ada satu `TenantContext` yang menggabungkan `{ state, dispatch }`, setiap kali nilai `quickIncrementCount` naik, seluruh komponen yang hanya memanggil `dispatch` ikut di-render ulang walaupun tampilannya sama sekali tidak bergantung pada angka hitungan tersebut.
2. **Duplikasi logika filter dan state modal:** Tiga halaman berbeda menulis `useState` pencarian teks, `useState` status filter, dan handler reset yang hampir identik. Ketika aturan bisnis meminta filter ikut ter-reset saat cabang tenant berganti (`BR-01`), developer harus menyunting tiga berkas terpisah dan berisiko melewatkan salah satunya.

### Ekstraksi logika berulang menjadi Custom Hooks teruji

**Custom Hook** ialah fungsi JavaScript biasa yang namanya diawali `use` (seperti `useBookingFilter` atau `useDisclosure`) dan memanggil hook React bawaan di dalamnya. Prinsip pentingnya: **Custom Hook berbagi logika stateful, bukan berbagi state yang sama!** Dua komponen berbeda yang memanggil `useBookingFilter()` masing-masing memperoleh instance `searchText` dan `statusFilter` independen. Apabila Anda memang ingin dua komponen di lokasi berjauhan membaca dan mengubah nilai yang satu sumber, barulah hasil state tersebut diangkat ke komponen induk bersama atau dibagikan melalui Context API.

Karena terpisah dari markup HTML/JSX, Custom Hook dapat diuji secara murni memakai `renderHook` dari `@testing-library/react`. Perhatikan `kode/src/hooks/use-booking-filter.ts`:

```typescript
// File: src/hooks/use-booking-filter.ts
import { useState } from 'react';

export type BookingStatusFilter = 'all' | 'waiting' | 'checked-in';

export interface BookingRecord {
  readonly bookingId: string;
  readonly customerName: string;
  readonly tenantSlug: string;
  readonly status: 'waiting' | 'checked-in';
}

export function useBookingFilter(records: readonly BookingRecord[]) {
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatusFilter>('all');

  const q = searchText.trim().toLowerCase();
  const filtered = records.filter((rec) => {
    const matchesStatus = statusFilter === 'all' || rec.status === statusFilter;
    const matchesText = q.length === 0 || rec.customerName.toLowerCase().includes(q);
    return matchesStatus && matchesText;
  });

  const resetFilters = () => {
    setSearchText('');
    setStatusFilter('all');
  };

  return {
    searchText,
    setSearchText,
    statusFilter,
    setStatusFilter,
    filtered,
    resetFilters,
  };
}
```

Perhatikan bagaimana hook ini tidak menyentuh `document` maupun elemen JSX sama sekali—komponen UI bebas memilih memakai `<input>`, `<select>`, atau tombol reset apa pun selama memanggil fungsi yang dikembalikan `useBookingFilter`.

Saat merancang nilai kembalian Custom Hook untuk tim besar, perhatikan pula kontrak kestabilan referensi fungsinya. Jika fungsi seperti `resetFilters` nantinya sering dipasang di dalam `useEffect` dependency array milik pemanggil, Anda dapat membungkusnya memakai `useCallback` atau mengandalkan React Compiler (yang dibahas di bagian akhir track ini) agar referensinya tetap identik antar-render. Selain itu, kembalikan selalu objek literal bertipe jelas daripada array tuple acak ketika hook mengekspos lebih dari dua properti, supaya pemanggil tidak terikat urutan destructuring dan bebas mengambil properti yang ia butuhkan saja.

### React 19 `<Context value={...}>` & pemisahan State vs Dispatch Context

Context API memungkinkan komponen induk membagikan nilai ke seluruh sub-pohon komponen di bawahnya tanpa meneruskan prop satu per satu. Mulai **React 19**, Anda cukup me-render komponen Context itu sendiri sebagai provider: **`<TenantStateContext value={state}>`** tanpa `.Provider`.

Lebih jauh lagi, perhatikan arsitektur pemisahan dua konteks pada diagram berikut:

```mermaid
flowchart TD
    PROV["TenantProvider (useReducer)"] -->|"state berubah -> value baru"| SCTX["TenantStateContext (hanya data)"]
    PROV -->|"dispatch referensi tetap"| DCTX["TenantDispatchContext (hanya fungsi)"]
    SCTX --> HEADER["Header Info Tenant (re-render saat state berubah)"]
    DCTX --> BTN["WalkinCounterButton (TIDAK ikut re-render!)"]
```

Ketika `<TenantProvider>` memanggil `useReducer`, React menjamin referensi fungsi `dispatch` **selalu stabil sepanjang masa hidup komponen**. Dengan meletakkan `state` dan `dispatch` di dua Context berbeda pada `kode/src/context/tenant-context.tsx`, komponen yang hanya mengonsumsi `useTenantDispatch()` tetap bertahan pada 1 kali render saja walau `state.quickIncrementCount` diperbarui puluhan kali! Selain itu, kita membungkus `useContext` di dalam custom hook berpenjaga (`if (ctx === null) throw new Error(...)`) agar kesalahan lupa memasang Provider langsung ketahuan lewat pesan jelas:

```tsx
// File: src/context/tenant-context.tsx
import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react';

export interface TenantState {
  readonly tenantSlug: string;
  readonly outletLabel: string;
  readonly quickIncrementCount: number;
}

export type TenantAction =
  | { readonly type: 'SWITCH_TENANT'; readonly tenantSlug: string; readonly outletLabel: string }
  | { readonly type: 'INCREMENT_WALKIN' };

const TenantStateContext = createContext<TenantState | null>(null);
const TenantDispatchContext = createContext<Dispatch<TenantAction> | null>(null);

function tenantReducer(state: TenantState, action: TenantAction): TenantState {
  switch (action.type) {
    case 'SWITCH_TENANT':
      return {
        tenantSlug: action.tenantSlug,
        outletLabel: action.outletLabel,
        quickIncrementCount: 0,
      };
    case 'INCREMENT_WALKIN':
      return {
        ...state,
        quickIncrementCount: state.quickIncrementCount + 1,
      };
  }
}

export function TenantProvider({
  initialSlug = 'salon-melati',
  initialLabel = 'Salon Melati (Jakarta)',
  children,
}: {
  readonly initialSlug?: string | undefined;
  readonly initialLabel?: string | undefined;
  readonly children: ReactNode;
}) {
  const [state, dispatch] = useReducer(tenantReducer, {
    tenantSlug: initialSlug,
    outletLabel: initialLabel,
    quickIncrementCount: 0,
  });

  return (
    <TenantStateContext value={state}>
      <TenantDispatchContext value={dispatch}>{children}</TenantDispatchContext>
    </TenantStateContext>
  );
}

export function useTenantState(): TenantState {
  const ctx = useContext(TenantStateContext);
  if (ctx === null) {
    throw new Error('useTenantState wajib dipanggil di dalam <TenantProvider>.');
  }
  return ctx;
}

export function useTenantDispatch(): Dispatch<TenantAction> {
  const ctx = useContext(TenantDispatchContext);
  if (ctx === null) {
    throw new Error('useTenantDispatch wajib dipanggil di dalam <TenantProvider>.');
  }
  return ctx;
}
```

### Pola Compound Components & Headless UI Hooks

Saat membangun komponen sistem desain seperti Tabs, Accordion, atau Dropdown Menu, jangan memaksa pemanggil menyuplai array konfigurasi besar `tabs={[{ title, content, icon }]}`. Pola **[Compound Component](../../../05-lampiran/glosarium.md#compound-component)** membagi satu fitur UI menjadi subkomponen kohesif (`BookingTabs`, `BookingTabs.List`, `BookingTabs.Trigger`, `BookingTabs.Panel`) yang saling berkomunikasi secara diam-diam melalui Context privat dan menghasilkan ID unik aman tabrakan lewat `useId()`:

```tsx
// File: src/components/booking-tabs.tsx
import { createContext, useContext, useId, useMemo, useState, type ReactNode } from 'react';

interface TabsContextValue {
  readonly baseId: string;
  readonly activeTab: string;
  readonly setActiveTab: (tabId: string) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (ctx === null) {
    throw new Error('Subkomponen BookingTabs wajib berada di dalam <BookingTabs>.');
  }
  return ctx;
}

function BookingTabsRoot({
  defaultTab,
  children,
}: {
  readonly defaultTab: string;
  readonly children: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState(defaultTab);
  const baseId = useId();
  const ctxValue = useMemo(() => ({ baseId, activeTab, setActiveTab }), [baseId, activeTab]);

  return <TabsContext value={ctxValue}>{children}</TabsContext>;
}

function TabList({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <div className="tab-list" role="tablist" aria-label={label}>
      {children}
    </div>
  );
}

function TabTrigger({ value, children }: { readonly value: string; readonly children: ReactNode }) {
  const { baseId, activeTab, setActiveTab } = useTabsContext();
  const isSelected = activeTab === value;

  return (
    <button
      type="button"
      role="tab"
      className="tab-btn"
      id={`${baseId}-tab-${value}`}
      aria-selected={isSelected}
      aria-controls={`${baseId}-panel-${value}`}
      onClick={() => setActiveTab(value)}
    >
      {children}
    </button>
  );
}

function TabPanel({ value, children }: { readonly value: string; readonly children: ReactNode }) {
  const { baseId, activeTab } = useTabsContext();
  if (activeTab !== value) return null;

  return (
    <div role="tabpanel" id={`${baseId}-panel-${value}`} aria-labelledby={`${baseId}-tab-${value}`}>
      {children}
    </div>
  );
}

export const BookingTabs = Object.assign(BookingTabsRoot, {
  List: TabList,
  Trigger: TabTrigger,
  Panel: TabPanel,
});
```

Pasangannya adalah **Headless UI hook** (seperti `useDisclosure` pada Latihan 1): hook hanya mengembalikan state serta objek helper prop ARIA (`getTriggerProps`, `getPanelProps`) tanpa menyertakan satu elemen HTML atau kelas CSS pun, sehingga sangat fleksibel dipadukan dengan Tailwind CSS maupun sistem desain apa pun. Sementara itu, pada Compound Component `BookingTabs`, pengikatan subkomponen melalui `Object.assign(BookingTabsRoot, { List: TabList, Trigger: TabTrigger, Panel: TabPanel })` mempertahankan kejelasan dot-notation `<BookingTabs.Trigger>` sekaligus tetap ramah terhadap static type-checking TypeScript 7.0 tanpa deklarasi namespace tambahan yang rumit.

Penting juga diperhatikan kapan memilih Context vs membiarkan props mengalir dua tingkat saja: jika sebuah data hanya diteruskan dari komponen Halaman ke Kartu lalu ke Tombol (kedalaman dua langkah), mengoper prop atau memakai komposisi `children` jauh lebih eksplisit dan mudah ditelusuri daripada membungkus halaman dengan Context Provider baru. Gunakan Context hanya untuk kebutuhan lintas sub-pohon nyata seperti konteks tenant aktif, tema visual, sesi pengguna, atau state internal Compound Components.

### Legacy Bridge Note

Saat membaca codebase React generasi 2018–2023, Anda sering menemui dua pola lama berikut:

| Pola lama | Padanan React 19 modern | Catatan pemeliharaan |
|---|---|---|
| `<TenantContext.Provider value={...}>` | `<TenantContext value={...}>` | `.Provider` masih berfungsi untuk kompatibilitas sementara di React 19, namun `Context` langsung kini menjadi standar baru |
| Higher-Order Components (`withAuth(withTenant(Page))`) | Custom Hook (`useTenantState()`, `useBookingFilter()`) | HOC menimbulkan "wrapper hell" di React DevTools dan risiko bentrokan nama prop implisit; migrasikan bertahap menjadi Custom Hook bila komponen tersebut sudah dikonversi ke Function Component |

## Praktik

Project `kode/` modul 04 mengintegrasikan `TenantProvider` (pemisahan State vs Dispatch Context), `useBookingFilter`, dan Compound Components `BookingTabs` dalam satu layar kerja **AntreRapi Console**.

### Langkah 1 · Telusuri integrasi pada `src/app.tsx`

Buka `kode/src/app.tsx` dan amati bagaimana `<WalkinCounterButton />` hanya memanggil `useTenantDispatch()` sehingga tetap ringan saat hitungan walk-in bertambah, sementara panel daftar dan ringkasan di dalam `<BookingTabs>` membaca `useTenantState()`:

```tsx
// File: src/app.tsx
// ...
export function WalkinCounterButton() {
  const dispatch = useTenantDispatch();
  return (
    <button type="button" onClick={() => dispatch({ type: 'INCREMENT_WALKIN' })}>
      Tambah Walk-in
    </button>
  );
}
// ...
```

Selanjutnya pelajari berkas pengujian `kode/test/reuse-context.test.tsx`. Perhatikan dua teknik verifikasi utama yang dipakai: pertama, `renderHook(() => useBookingFilter(records))` menguji hook secara langsung tanpa perlu merakit elemen HTML dummy; kedua, `DispatchOnlyProbe` menghitung berapa kali fungsi komponen tersebut dipanggil (`dispatchButtonRenderCount`) sebelum dan sesudah tombol diklik—membuktikan secara objektif di pipeline CI bahwa pemisahan State dan Dispatch Context benar-benar mencegah re-render yang tidak perlu.

### Langkah 2 · Jalankan dev server Vite 8 dan uji perpindahan cabang serta tab

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\04-dependency-sharing-dan-code-reuse\kode
pnpm install
pnpm run dev
```

Coba klik **Tambah Walk-in**, berpindah ke tab **Ringkasan Cabang**, lalu tekan **Ganti Cabang** untuk melihat bagaimana domain dan daftar booking langsung terisolasi ke cabang `klinik-sehat.antrerapi.test`.

### Langkah 3 · Eksekusi typecheck, build, test `renderHook`, dan skrip `uji.ps1`

```powershell
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: uji `renderHook`, pembuktian nol re-render pada tombol `dispatch-only`, uji tab ARIA, dan seluruh solusi latihan lulus dengan keluaran:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 04 React).
```

## Konvensi & best practice production

- **Pisahkan Context menjadi `StateContext` dan `DispatchContext` sejak awal:** Komponen tombol pemicu atau formulir pengirim aksi tidak perlu ikut di-render ulang tiap kali bagian state global berubah.
- **Jangan menaruh state yang sering berubah tiap frame ke Context akar:** Posisi kursor mouse, timer berdetik tiap 100 ms, atau ketikan teks pencarian lebih baik tinggal di state lokal komponen terdekat atau store eksternal khusus (`useSyncExternalStore` / Zustand) agar seluruh pohon aplikasi tidak terkena re-render beruntun.
- **Ekspos custom hook berpenjaga, jangan ekspor objek `Context` mentah:** Mengekspor `useTenantState()` yang melempar error deskriptif bila dipanggil di luar `<TenantProvider>` membantu rekan tim menemukan sumber bug lebih cepat daripada berhadapan dengan nilai `null` atau `undefined` membingungkan.
- **Gunakan `useId()` di dalam Compound Components untuk menghubungkan ARIA:** Menjamin atribut `id`, `aria-controls`, dan `aria-labelledby` tidak pernah bertabrakan meskipun dua komponen `<BookingTabs>` dipasang berdampingan pada halaman yang sama.
- **Berikan nama `use*` hanya untuk fungsi yang benar-benar memanggil Hook React:** Mematuhi aturan penamaan ini membuat linter `eslint-plugin-react-hooks` dan **React Compiler** otomatis memverifikasi aturan pemanggilan Hook dengan tepat. Sebaliknya, fungsi helper utilitas biasa yang tidak memanggil `useState`, `useEffect`, atau `useContext` (seperti `formatRupiah`) wajib diberi nama kata kerja normal agar tidak mengacaukan aturan Hooks.

> [!IMPORTANT]
> **Di production:** meletakkan nilai objek literal baru `<AuthContext value={{ user, logout }}>` langsung di komponen induk menyebabkan seluruh pemanggil `useAuth()` ikut di-render ulang setiap kali komponen induk re-render—meski isi `user` sama sekali tidak berubah—karena `{ ... }` selalu menciptakan referensi objek baru di memori! Selalu pisahkan state dan aksi ke dua Context terpisah atau pastikan nilai objek Context distabilkan.

## Kesalahan umum (anti-pattern)

### 1. Menyatukan seluruh state aplikasi raksasa dan setter dalam satu objek Context tunggal

Menjejalkan state user, daftar antrean, notifikasi toast, serta seluruh fungsi setter ke satu `<AppContext value={{ user, queues, setQueues, notify }}>` merusak isolasi performa aplikasi:

```tsx
// File: src/context/tenant-context.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  // Setiap kali count berubah, objek baru { count, setCount } tercipta dan me-render ulang semua consumer!
  return <BrokenContext value={{ count, setCount }}>{children}</BrokenContext>;
}
```

Akibatnya: setiap perubahan kecil pada satu field memaksa seluruh komponen yang mengonsumsi Context tersebut me-render ulang dirinya meskipun hanya membutuhkan fungsi `setCount`.

Perbaikannya: pisahkan `TenantStateContext` dan `TenantDispatchContext` di `kode/src/context/tenant-context.tsx`.

### 2. Memanggil Hook secara kondisional di dalam `if` atau perulangan `.map()`

React melacak state Hooks berdasarkan **urutan pemanggilan yang persis sama** di setiap render. Memasang `useState` atau custom hook di balik cabang `if` langsung merusak indeks internal Fiber:

```tsx
// File: src/hooks/use-booking-filter.ts (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenConditionalHook(isReady: boolean) {
  if (!isReady) return null; // Return dini sebelum memanggil Hook di bawah!
  const [query, setQuery] = useState(''); // Bug: Hook hanya dipanggil saat isReady === true!
  return query;
}
```

Akibatnya: React melempar error fatal `Rendered more hooks than during the previous render` saat nilai `isReady` berubah dari `false` menjadi `true`.

Perbaikannya: panggil seluruh Hook dan Custom Hook tanpa syarat di baris paling atas tubuh fungsi komponen, barulah letakkan return kondisional atau cabang JSX sesudahnya.

> [!WARNING]
> **Jebakan:** di proyek dengan `strict: true` dan TypeScript 7, menulis `createContext(undefined)` tanpa anotasi generic eksplisit membuat tipe Context terkunci menjadi `Context<undefined>` saja! Selalu tulis tipe union eksplisit seperti `createContext<TenantState | null>(null)` disertai fungsi helper penjaga yang mempersempit tipe dari `TenantState | null` menjadi `TenantState`.

## Di dunia nyata

- **Portal manajemen multi-cabang (`AntreRapi`):** Pemisahan `TenantStateContext` dan `TenantDispatchContext` menjaga tombol aksi cepat di sidebar tetap statis pada 1 kali render sementara panel daftar pelanggan dan ringkasan kapasitas memperbarui diri secara reaktif saat cabang diubah (`BR-01`).
- **Sistem desain internal perusahaan SaaS:** Komponen Compound `<BookingTabs>`, `<Accordion>`, dan `<Dialog>` dipadukan dengan Headless UI hook (`useDisclosure`) supaya tim produk bebas menata layout dan kelas CSS tanpa menduplikasi perilaku keyboard atau atribut ARIA.

## Latihan

Empat latihan di bawah tersedia lengkap dengan implementasi referensi dan unit test **Vitest 5** pada `solusi/latihan-1` hingga `solusi/latihan-4`. Selesaikan secara mandiri terlebih dahulu sebelum memeriksa solusi.

1. **[Dasar] Headless UI Hook `useDisclosure` (`solusi/latihan-1`)**: tulis custom hook `useDisclosure(defaultOpen)` di `src/use-disclosure.ts` yang mengembalikan `isOpen`, `open`, `close`, `toggle`, serta helper prop ARIA `getTriggerProps` dan `getPanelProps` berbasis `useId()`.
   - *Kriteria selesai:* `tsc --noEmit` dan `vitest run` (`renderHook`) di `solusi/latihan-1` memastikan status `aria-expanded` dan `hidden` selalu berbalikan sinkron.
2. **[Menengah] Split Context React 19 `OutletProvider` (`solusi/latihan-2`)**: bangun `OutletProvider` di `src/outlet-context.tsx` memakai `<OutletStateContext value={...}>` dan `<OutletDispatchContext value={...}>` terpisah beserta hook berpenjaga.
   - *Kriteria selesai:* test `solusi/latihan-2` membuktikan tombol pemanggil `useOutletDispatch()` tetap di-render tepat `1` kali meski `activeStaffCount` bertambah setelah klik.
3. **[Menengah] Compound Component `<Accordion>` Aksesibel (`solusi/latihan-3`)**: implementasikan `Accordion`, `Accordion.Item`, `Accordion.Trigger`, dan `Accordion.Content` pada `src/accordion.tsx` dengan validasi error bila subkomponen dipakai di luar induk serta sinkronisasi atribut `aria-expanded`.
   - *Kriteria selesai:* test `solusi/latihan-3` berhasil membuka panel kedua, menutup panel pertama, dan memperbarui `aria-expanded`.
4. **[Tantangan] Migrasi HOC ke Custom Hook Isolasi Tenant (`solusi/latihan-4`)**: ganti pola HOC lama menjadi custom hook `useTenantBookingFilter(tenantSlug, allBookings)` di `src/use-tenant-booking-filter.ts` yang menyaring data cabang aktif serta me-reset `query` otomatis saat `tenantSlug` berpindah (`BR-01`) tanpa `useEffect`.
   - *Kriteria selesai:* test `renderHook` di `solusi/latihan-4` memastikan perpindahan slug dari `'salon-melati'` ke `'klinik-sehat'` langsung mengosongkan `query` dan menampilkan daftar cabang baru.

## Ringkasan

- Ekstrak logika stateful yang berulang menjadi **Custom Hook** bebas DOM (`useBookingFilter`, `useDisclosure`) agar dapat dipakai ulang dan diuji cepat lewat `renderHook`.
- Di React 19, gunakan **`<Context value={...}>`** secara langsung tanpa `.Provider`, dan pisahkan **State Context** dari **Dispatch Context** agar komponen pemanggil `dispatch` tidak ikut re-render.
- Gunakan **Compound Components** bersama `useId()` serta **Headless UI hook** untuk membentuk komponen UI yang kohesif, aksesibel, dan fleksibel tanpa prop drilling.
- Tinggalkan pola warisan `<Context.Provider>` dan HOC untuk fitur baru, serta hindari menaruh state yang sering berubah ke satu objek Context raksasa.

## Referensi resmi

- [React Docs · Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
- [React Docs · Passing Data Deeply with Context & Scaling Up with Reducer and Context](https://react.dev/learn/scaling-up-with-reducer-and-context)
- [React 19 Blog · `<Context>` as a provider](https://react.dev/blog/2024/12/05/react-19#context-as-a-provider)
- [WAI-ARIA Authoring Practices · Tabs & Accordion Patterns](https://www.w3.org/WAI/ARIA/apg/patterns/)

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Konteks tenant (`BR-01`) dikelola memakai split State/Dispatch Context dengan `<Context value={...}>` dan me-reset filter cabang aktif saat tenant berganti.
- [ ] Logika penyaringan jadwal dan kontrol buka/tutup modal/panel konsol diekstrak menjadi Custom Hook teruji lewat `renderHook`.

---

← [03 · Reactivity, lifecycle & side effect](../03-reactivity-lifecycle-dan-side-effect/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [05 · Routing & navigasi](../05-routing-dan-navigasi/README.md) →
