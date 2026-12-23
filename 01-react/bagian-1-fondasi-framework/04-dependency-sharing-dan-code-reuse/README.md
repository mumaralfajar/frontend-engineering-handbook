# Modul 04 · Dependency sharing & code reuse

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [03 · Reactivity, lifecycle & side effect](../03-reactivity-lifecycle-dan-side-effect/README.md)

Di Modul 03 Anda sudah mengendalikan state lokal dan efek samping di dalam satu komponen. Begitu **AntreRapi Console** tumbuh menjadi puluhan layar operasional—papan antrean harian, daftar slot layanan, jadwal staf, hingga riwayat pelanggan lintas cabang tenant—menyalin logika filter dan meneruskan `tenantSlug` beserta `dispatch` melewati banyak lapisan komponen (prop drilling) akan cepat merusak keterawatan kode. Modul ini membedah tiga mekanisme berbagi logika dan dependensi paling idiomatik di React 19: **Custom Hook** bebas DOM, pemisahan **State vs Dispatch Context** dengan `<Context value={...}>`, serta **[Compound Components](../../../05-lampiran/glosarium.md#compound-component)** dan **[Headless UI](../../../05-lampiran/glosarium.md#headless-ui)** hook untuk design system internal.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengekstrak logika stateful yang berulang menjadi **Custom Hook** bertipe ketat (TypeScript 7.0 strict) dan mengujinya secara terisolasi lewat `renderHook` di Vitest 5.
2. Membedakan kapan memakai props eksplisit, komposisi `children`, Custom Hook, Context API, atau store eksternal berdasarkan kedalaman pohon dan frekuensi ubah state.
3. Mengganti `<Context.Provider>` lama dengan `<Context value={...}>` React 19 serta memisahkan **State Context** dan **Dispatch Context** agar pemanggil aksi tidak ikut di-render ulang.
4. Merancang **[Compound Components](../../../05-lampiran/glosarium.md#compound-component)** dan **[Headless UI](../../../05-lampiran/glosarium.md#headless-ui)** hook lengkap dengan atribut **[ARIA](../../../05-lampiran/glosarium.md#aria)** (`role="tablist"`, `aria-selected`, `aria-controls`, `aria-expanded`, `useId`).
5. Menerapkan isolasi state multi-tenant (`BR-01`) menggunakan `key` remount maupun penyesuaian state selama render tanpa `useEffect` tambahan.
6. Membaca, merawat, dan memigrasikan pola warisan `<Context.Provider>`, Class Component `contextType`, Render Props, dan Higher-Order Components (HOC) ke Custom Hook modern.

## Konsep

### Masalah yang diselesaikan

Saat **AntreRapi Console** berkembang melampaui satu layar prototipe, tiga gesekan arsitektur hampir selalu muncul bersamaan ketika beberapa engineer bekerja paralel:

1. **Prop drilling lintas banyak lapisan:** Tombol `Tambah Walk-in` di header, toolbar, dan kartu ringkasan sama-sama memerlukan `tenantSlug` serta `dispatch`. Komponen perantara seperti `WorkspaceShell` dan `HeaderBar` yang tidak memakai data tersebut tetap dipaksa meneruskan prop dan ikut diubah tiap kali kontrak tipe bergeser.
2. **Ledakan re-render akibat Context tunggal:** Menyatukan `{ state, dispatch }` ke dalam satu `TenantContext` membuat provider mengalokasikan objek literal baru setiap kali `quickIncrementCount` bertambah. Karena React membandingkan nilai Context dengan `Object.is`, seluruh consumer—termasuk tombol yang hanya memanggil `dispatch`—ikut di-render ulang secara sia-sia.
3. **Duplikasi logika stateful dan perilaku aksesibilitas:** Tiga halaman berbeda menulis `useState` pencarian, filter status, dan fungsi reset yang identik. Begitu aturan bisnis `BR-01` mewajibkan filter di-reset saat cabang berpindah dari `salon-melati.antrerapi.test` ke `klinik-sehat.antrerapi.test`, menyunting tiga berkas terpisah sangat rawan menghasilkan satu halaman yang terlewat. Hal serupa menimpa widget Tabs dan Accordion: menyalin atribut ARIA manual berisiko menimbulkan ID DOM kembar.

### Ekstraksi logika berulang menjadi Custom Hooks teruji

**Custom Hook** adalah fungsi JavaScript biasa berawalan `use` (seperti `useBookingFilter` atau `useDisclosure`) yang memanggil hook React bawaan di dalamnya. Prinsip dasarnya mutlak: **Custom Hook berbagi logika stateful, bukan berbagi state yang sama**. Ketika `QueueTable` dan `HistoryTable` sama-sama memanggil `useBookingFilter(records)`, React mengalokasikan linked list node hook terpisah pada masing-masing instance Fiber. Mengetik `"Siti"` di `QueueTable` tidak memengaruhi `searchText` di `HistoryTable`. Bila dua komponen berjauhan memang perlu membaca satu sumber data hidup yang sama, angkat state ke induk bersama atau bagikan lewat Context API.

Secara internal, React melacak urutan hook berdasarkan indeks posisi di linked list Fiber, bukan nama variabel. Inilah alasan Custom Hook wajib dipanggil tanpa syarat di baris teratas fungsi komponen atau hook lain—tidak di dalam `if`, loop, atau event handler. Jika satu pemanggilan terlewat, seluruh indeks state setelahnya bergeser dan nilai antar-variabel tertukar. Awalan `use` juga dipakai `eslint-plugin-react-hooks` dan **[React Compiler](../../../05-lampiran/glosarium.md#react-compiler)** untuk memvalidasi Rules of Hooks secara statis.

Karena bebas dari markup JSX maupun DOM, Custom Hook dapat diuji cepat menggunakan `renderHook` dari `@testing-library/react`. Perhatikan `kode/src/hooks/use-booking-filter.ts`:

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

Cermati empat keputusan desainnya. Pertama, input `records` bertipe `readonly BookingRecord[]` dan seluruh field pada `BookingRecord` ditandai `readonly` sehingga hook tidak pernah dapat memutasi array milik komponen pemanggil secara diam-diam. Kedua, `filtered` tidak disimpan dalam `useState`, melainkan dihitung sebagai derived state saat render agar tidak pernah tertinggal atau tidak sinkron dengan `searchText` maupun `statusFilter`. Ketiga, hook mengembalikan objek literal bernama daripada array tuple karena jumlah properti lebih dari dua; pemanggil bebas mengambil field yang dibutuhkan saja lewat destructuring bernama tanpa harus menghafal urutan indeks. Keempat, perhatikan perilaku closure pada fungsi `resetFilters`: fungsi ini selalu aman terhadap masalah *stale closure* karena memanggil setter konstan `setSearchText('')` dan `setStatusFilter('all')` yang tidak bergantung pada nilai lama. Jika Anda menulis fungsi pengubah yang bergantung pada nilai sebelumnya (seperti `toggle` pada `useDisclosure` di Latihan 1), selalu gunakan bentuk *functional updater* `setIsOpen((prev) => !prev)` agar beberapa pembaruan berurutan dalam satu batch React tetap akurat.

Untuk sebagian besar Custom Hook internal, membiarkan TypeScript 7.0 menginferensi tipe kembalian objek secara otomatis sudah ringkas dan menjaga sumber kebenaran tetap di satu tempat. Namun, ketika sebuah hook dipublikasikan ke paket design system atau di-import oleh banyak squad, menambahkan `interface` tipe kembalian eksplisit membantu mengunci kontrak publik sehingga perubahan nama properti tidak merusak pemanggil secara tidak sengaja. Demikian pula, bila `resetFilters` kelak sering dipasang pada dependency array `useEffect` pemanggil, bungkus dengan `useCallback` atau serahkan kepada **[React Compiler](../../../05-lampiran/glosarium.md#react-compiler)** agar referensinya stabil antar-render. Untuk ukuran data puluhan hingga beberapa ratus antrean per cabang, memfilter array langsung saat render jauh lebih ringan dan mudah dirawat dibandingkan menambahkan `useMemo` prematur yang membawa beban perbandingan dependensi di setiap siklus render.

### Memilih strategi berbagi dependensi

Jangan memperlakukan Context API sebagai pengganti universal untuk props. Sebelum membuat Provider baru, uji dulu apakah masalahnya selesai dengan **komposisi `children`** atau slot JSX. Jika `ConsoleLayout` menerima `headerSlot={<TenantHeaderInfo label={tenant.outletLabel} />}`, layout tersebut tidak perlu tahu tipe `TenantState` dan aliran data tetap terbaca jelas dari atas ke bawah.

| Mekanisme | Kapan dipakai | Kelebihan | Trade-off |
|---|---|---|---|
| Props eksplisit | Kedalaman 1–2 tingkat | Paling transparan dan mudah di-refactor | Bising bila menembus banyak perantara |
| Komposisi `children` / slot | Shell layout, kartu, toolbar | Menghapus prop drilling tanpa Context | Komponen perakit sedikit lebih panjang |
| Custom Hook | Logika stateful berulang | Bebas DOM, cepat diuji `renderHook` | State terpisah per pemanggil |
| Split Context React 19 | Data lintas sub-pohon (tenant, tema, UI grup) | Bawaan React, isolasi re-render baik | Tanpa selector per-field granular |
| Store eksternal | Frekuensi ubah tinggi atau selector per-field | Hanya pembaca field berubah yang render | Menambah konvensi dan isolasi test |

```mermaid
flowchart TD
    START["Butuh berbagi logika atau state?"] --> Q1{"Berbagi state hidup yang sama?"}
    Q1 -->|"Tidak, hanya logika"| HOOK["Custom Hook (uji via renderHook)"]
    Q1 -->|"Ya, satu sumber"| Q2{"Kedalaman <= 2 tingkat?"}
    Q2 -->|"Ya"| PROPS["Props eksplisit atau children"]
    Q2 -->|"Tidak, lintas sub-pohon"| Q3{"Berubah tiap ketikan atau 100 ms?"}
    Q3 -->|"Ya"| STORE["State lokal atau store eksternal"]
    Q3 -->|"Tidak (tenant, tema, UI)"| CTX["Split State & Dispatch Context"]
```

Itulah sebabnya di `kode/`, state pencarian `searchText` tetap tinggal lokal di `QueueTabContent` via `useBookingFilter` dan tidak dinaikkan ke `TenantContext`. Sebaliknya, pada kasus yang memang membutuhkan pembaruan real-time berfrekuensi tinggi—misalnya papan monitor antrean publik dengan ratusan event WebSocket per detik atau ticker estimasi waktu tunggu—menaruh state di Context akan memaksa seluruh halaman di-render ulang terus-menerus. Untuk skenario seperti itu, store eksternal berbasis `useSyncExternalStore` (seperti Zustand) lebih cocok karena setiap kartu hanya berlangganan potongan state yang benar-benar ia tampilkan. Sementara itu, bila suatu layout shell seperti `SidebarLayout` hanya bertugas menata posisi header dan konten utama, komposisi melalui `children` atau prop `headerSlot` sudah cukup untuk menghapus prop drilling tanpa menambahkan satu pun Context baru ke pohon Fiber.

### React 19 `<Context value={...}>` & pemisahan State vs Dispatch Context

Mulai **React 19**, komponen Context dapat di-render langsung sebagai provider: **`<TenantStateContext value={state}>`** tanpa `.Provider`. Namun kunci performa utamanya adalah **memisahkan dua Context**: `TenantStateContext` untuk data dan `TenantDispatchContext` untuk fungsi `dispatch`. Karena `TenantProvider` memakai `useReducer`, React menjamin referensi `dispatch` selalu identik sepanjang masa hidup komponen (`Object.is(prevDispatch, nextDispatch) === true`).

```mermaid
flowchart TD
    PROV["TenantProvider (useReducer)"] -->|"state baru (Object.is = false)"| SCTX["TenantStateContext (data)"]
    PROV -->|"dispatch stabil (Object.is = true)"| DCTX["TenantDispatchContext (aksi)"]
    SCTX --> HEADER["ConsoleWorkspace (re-render)"]
    DCTX --> BTN["WalkinCounterButton (tetap 1x render)"]
```

Saat pengguna mengklik `Tambah Walk-in`, event handler memanggil `dispatch({ type: 'INCREMENT_WALKIN' })`, lalu React menjalankan `tenantReducer` dan menghasilkan objek `state` baru dengan nilai `quickIncrementCount` bertambah satu. React segera membandingkan nilai provider lama dan baru dengan `Object.is`. Pada `<TenantStateContext value={state}>`, referensi objek baru berbeda sehingga seluruh consumer `TenantStateContext` ditandai untuk di-render ulang. Pada `<TenantDispatchContext value={dispatch}>`, referensi fungsi `dispatch` identik sehingga consumer `TenantDispatchContext` dilewati sepenuhnya oleh propagasi Context.

Ada dua mekanisme tambahan yang membuat pola ini begitu tangguh di aplikasi nyata. Pertama, **reconciliation `children` di sekitar Provider**: ketika `TenantProvider` menerima `<ConsoleWorkspace />` sebagai `children` (seperti di `src/app.tsx`) atau `<DispatchOnlyProbe />` dan `<StateDisplayProbe />` secara terpisah (seperti di `test/reuse-context.test.tsx`), elemen-elemen JSX tersebut dibuat oleh komponen *induk* dari `TenantProvider`. Saat `TenantProvider` me-render ulang karena `state` internalnya berubah, referensi objek elemen `props.children` tidak berubah sehingga React hanya me-render ulang subkomponen yang benar-benar berlangganan `TenantStateContext`. Sebaliknya, jika tombol pengirim aksi ditulis langsung di dalam JSX `ConsoleWorkspace` yang *sendiri* membaca `useTenantState()`, render ulang induk tetap akan mengeksekusi ulang tombol anak kecuali tombol tersebut dipisahkan sebagai `children` atau dibungkus `memo`. Anda dapat membuktikan perilaku ini secara objektif lewat **[React DevTools Profiler](../../../05-lampiran/glosarium.md#react-devtools-profiler)**. Kedua, **transisi atomik dengan `useReducer`**: ketika aksi `SWITCH_TENANT` dikirim, `tenantSlug`, `outletLabel`, dan `quickIncrementCount: 0` berubah serentak dalam satu objek state baru. Tidak pernah ada momen sesaat di mana label menampilkan `Klinik Sehat (Makassar)` tetapi angka walk-in masih milik `Salon Melati (Jakarta)`.

Berikut implementasi lengkap `kode/src/context/tenant-context.tsx`:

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

Tiga detail TypeScript 7.0 di sini layak diikuti: `TenantAction` memakai **[discriminated union](../../../05-lampiran/glosarium.md#discriminated-union)** sehingga `switch` melakukan **[type narrowing](../../../05-lampiran/glosarium.md#type-narrowing)** otomatis; properti opsional ditulis `readonly initialSlug?: string | undefined` demi kompatibilitas `exactOptionalPropertyTypes: true`; dan kedua objek Context tidak di-export agar seluruh akses melewati hook berpenjaga yang langsung gagal cepat jika `<TenantProvider>` terlewat.

### Reset state berbasis perubahan tenant tanpa `useEffect` ekstra

Pada SaaS multi-tenant seperti **AntreRapi Console**, isolasi antar-cabang (`BR-01`) mencegah admin melihat daftar kosong membingungkan atau sisa kata kunci pencarian cabang sebelumnya. Menghapus filter memakai `useEffect(() => setSearchText(''), [tenantSlug])` memicu satu frame render campuran sebelum efek berjalan dan me-render ulang untuk kedua kalinya.

Dua pola bebas `useEffect` yang jauh lebih bersih dipakai langsung pada modul ini:

1. **Reset via `key` (di `kode/src/app.tsx`):** `<QueueTabContent key={tenant.tenantSlug} tenantRecords={tenantRecords} />` memaksa React memperlakukan kedua cabang sebagai dua identitas Fiber yang berbeda. Ketika `tenantSlug` berubah dari `'salon-melati'` ke `'klinik-sehat'`, alur eksekusinya bersifat satu langkah: React me-unmount instance lama (membersihkan seluruh `useState` di `useBookingFilter`, state tab aktif `BookingTabs`, dan efek samping apa pun di dalamnya), lalu me-mount instance baru yang murni dari nilai awal. Trade-off-nya: posisi scroll dan fokus elemen di dalam sub-pohon tersebut juga ikut di-reset—yang justru diinginkan saat berpindah tenant agar admin tidak salah klik baris data milik cabang sebelumnya.
2. **Penyesuaian state selama render (di `solusi/latihan-4/src/use-tenant-booking-filter.ts`):** bila sub-pohon DOM tidak ingin di-remount (misalnya agar transisi animasi atau elemen fokus di luar daftar tetap utuh), simpan `prevTenant` pada `useState`; saat `prevTenant !== tenantSlug`, panggil `setPrevTenant(tenantSlug)` dan `setQuery('')` langsung di tubuh hook. React langsung membatalkan commit render kotor tersebut dan mengulang render dengan `query` kosong secara sinkron sebelum browser sempat melakukan Paint. Perhatikan aturan ketat pola ini: Anda hanya boleh memanggil setter state milik komponen atau hook *itu sendiri*, tidak pernah memanggil setter milik komponen induk lain selama render.

Sementara itu, untuk nilai tarif layanan atau deposit DP di panel ringkasan cabang, simpan selalu sebagai bilangan bulat (integer) Rupiah agar bebas galat pembulatan floating point, lalu format di batas tampilan:

```typescript
const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amountInteger: number): string {
  return rupiahFormatter.format(amountInteger);
}
```

### Pola Compound Components & Headless UI Hooks

Alih-alih membebani komponen UI seperti Tabs atau Accordion dengan array konfigurasi besar `items={[{ id, label, icon, badge, content }]}`, pola **[Compound Component](../../../05-lampiran/glosarium.md#compound-component)** membagi antarmuka menjadi subkomponen kohesif (`BookingTabs`, `BookingTabs.List`, `BookingTabs.Trigger`, `BookingTabs.Panel`) yang saling terhubung melalui Context privat layaknya `<select>` dan `<option>` di HTML.

```mermaid
flowchart TD
    ROOT["BookingTabs (TabsContext: baseId, activeTab, setActiveTab)"] --> LIST["BookingTabs.List (role tablist)"]
    ROOT --> PANEL["BookingTabs.Panel (role tabpanel)"]
    LIST --> T1["BookingTabs.Trigger queue (aria-selected)"]
    LIST --> T2["BookingTabs.Trigger ringkasan (aria-controls)"]
```

Amati `kode/src/components/booking-tabs.tsx`:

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

Penggunaan `useId()` menjamin `id`, `aria-controls`, dan `aria-labelledby` tidak pernah bertabrakan meski dua `<BookingTabs>` di-render berdampingan—syarat penting standar **[WCAG](../../../05-lampiran/glosarium.md#wcag)** level AA. Sementara itu, `ctxValue` di-memoize dengan `useMemo` agar render ulang induk tidak menyebarkan referensi baru ke seluruh tab, dan `Object.assign` menghasilkan dot-notation ramah `erasableSyntaxOnly: true` di TypeScript 7.0.

Pasangannya adalah **[Headless UI](../../../05-lampiran/glosarium.md#headless-ui)** hook (Latihan 1: `useDisclosure`), yang tidak me-render JSX sama sekali melainkan mengembalikan fungsi *prop getter* seperti `getTriggerProps()` dan `getPanelProps()`. Pendekatan ini memisahkan logika ARIA sepenuhnya dari kelas CSS sehingga fleksibel dipakai bersama Tailwind CSS maupun token sistem desain internal. Saat memperluas prop getter di aplikasi nyata agar dapat menerima handler kustom pemanggil (misalnya `getTriggerProps({ onClick: logAnalytics })`), pastikan Anda merangkai kedua fungsi (`userOnClick?.(event); toggle();`) alih-alih menimpa `onClick` internal supaya fitur buka-tutup tidak diam-diam rusak. Selain itu, bila komponen primitif kelak perlu menerima tab aktif dari luar (mode *controlled*) sekaligus tetap praktis dipakai sendiri (mode *uncontrolled*), Anda dapat mengevolusikan `BookingTabsRoot` agar mendukung pasangan prop opsional `value` + `onValueChange` dengan fallback ke state internal `defaultTab`. Dan berkat React 19, bila salah satu subkomponen seperti `TabTrigger` perlu menerima `ref` untuk manajemen fokus keyboard (`ArrowLeft`, `ArrowRight`, `Home`, `End`, `Escape`), cukup terima `ref` langsung sebagai prop biasa tanpa pembungkus `forwardRef`. Untuk kasus aksesibilitas kompleks yang membutuhkan focus trap, roving tabindex, dan portal, pertimbangkan mengadopsi library headless matang seperti Radix UI atau React Aria.

### Legacy Bridge Note

Saat memelihara codebase React generasi 2018–2023 (bekas Create React App atau Webpack manual), Anda akan sering menemui pola warisan berikut:

| Pola warisan | Padanan React 19 modern | Catatan migrasi |
|---|---|---|
| `<TenantContext.Provider value={...}>` | `<TenantContext value={...}>` | `.Provider` masih jalan sementara; gunakan `<Context>` langsung di kode baru |
| `Context.Consumer` / `static contextType` | Custom Hook pembungkus `useContext` | Class Component hanya mendukung satu `contextType` |
| HOC (`withAuth(withTenant(Page))`) | Custom Hook (`useAuth()`, `useTenantState()`) | Hindari wrapper hell dan bentrokan prop; migrasikan bertahap lewat pola wrap-then-replace |
| Render Props untuk berbagi logika | Custom Hook / Compound Components | Kode jauh lebih datar dan ramah inferensi tipe |
| `forwardRef` pada komponen UI | Prop `ref` biasa di React 19 | Mengurangi boilerplate wrapper komponen |
| `PropTypes` runtime | TypeScript 7.0 strict | Runtime check `prop-types` sudah dihapus di React 19 |
| Store Redux monolitik untuk UI lokal | `useState`, `useDisclosure`, atau Split Context | Simpan filter dan state modal dekat konsumennya |

Bila menemukan bootstrap `ReactDOM.render` atau pengambilan konteks di `componentDidMount`, proyek modul ini sudah berdiri di atas `createRoot` + `StrictMode` (lihat `src/main.tsx`). Untuk memigrasikan HOC warisan seperti `withTenantContext(QueuePage)` tanpa membekukan rilis produk, gunakan strategi bertahap **wrap-then-replace**: pertama, ekstrak logika internal HOC menjadi Custom Hook `useTenantState()`; kedua, ubah isi HOC lama agar memanggil hook baru tersebut dan meneruskan hasilnya sebagai prop sehingga puluhan layar lama tetap berjalan normal; ketiga, migrasikan layar pemanggil satu per satu saat layar tersebut memang sedang disentuh oleh task sprint. Setelah tidak ada lagi pemanggil tersisa, barulah HOC lama dapat dihapus dengan aman tanpa risiko regresi besar.

## Praktik

Folder `kode/` merakit `TenantProvider`, `useBookingFilter`, dan `BookingTabs` menjadi satu konsol **AntreRapi**. Kita akan menelusuri berkas nyatanya lalu menjalankan verifikasi lengkap.

### Langkah 1 · Telusuri titik masuk `src/main.tsx`, `src/app.tsx`, dan `src/styles.css`

Titik masuk `kode/src/main.tsx` memakai `createRoot` dan `StrictMode` agar hook tidak murni langsung terdeteksi saat pengembangan:

```tsx
// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './styles.css';

const rootEl = document.getElementById('root');
if (rootEl === null) {
  throw new Error('Elemen #root tidak ditemukan.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

Di `kode/src/app.tsx`, `App` membungkus `ConsoleWorkspace` dengan `<TenantProvider>`, `WalkinCounterButton` hanya memanggil `useTenantDispatch()`, dan `<QueueTabContent key={tenant.tenantSlug} ... />` me-reset filter serta tab aktif otomatis saat cabang berpindah:

```tsx
// File: src/app.tsx
import { BookingTabs } from './components/booking-tabs.tsx';
import { TenantProvider, useTenantDispatch, useTenantState } from './context/tenant-context.tsx';
import { useBookingFilter, type BookingRecord } from './hooks/use-booking-filter.ts';

const SAMPLE_RECORDS: readonly BookingRecord[] = [
  { bookingId: 'BK-01', customerName: 'Siti Rahma', tenantSlug: 'salon-melati', status: 'waiting' },
  { bookingId: 'BK-02', customerName: 'Budi Santoso', tenantSlug: 'salon-melati', status: 'checked-in' },
  { bookingId: 'BK-03', customerName: 'Dewi Lestari', tenantSlug: 'klinik-sehat', status: 'waiting' },
];

export function WalkinCounterButton() {
  const dispatch = useTenantDispatch();
  return (
    <button type="button" onClick={() => dispatch({ type: 'INCREMENT_WALKIN' })}>
      Tambah Walk-in
    </button>
  );
}

function QueueTabContent({
  tenantRecords,
}: {
  readonly tenantRecords: readonly BookingRecord[];
}) {
  const { searchText, setSearchText, statusFilter, setStatusFilter, filtered, resetFilters } =
    useBookingFilter(tenantRecords);

  return (
    <BookingTabs defaultTab="queue">
      <BookingTabs.List label="Navigasi Panel Konsol">
        <BookingTabs.Trigger value="queue">Daftar Antrean</BookingTabs.Trigger>
        <BookingTabs.Trigger value="ringkasan">Ringkasan Cabang</BookingTabs.Trigger>
      </BookingTabs.List>
      <BookingTabs.Panel value="queue">
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <input
            type="search"
            aria-label="Cari pelanggan"
            value={searchText}
            onChange={(e) => setSearchText(e.currentTarget.value)}
          />
          <select
            aria-label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.currentTarget.value as 'all' | 'waiting' | 'checked-in')}
          >
            <option value="all">Semua</option>
            <option value="waiting">Menunggu</option>
            <option value="checked-in">Hadir</option>
          </select>
          <button type="button" onClick={resetFilters}>
            Reset Filter
          </button>
        </div>
        <ul>
          {filtered.map((item) => (
            <li key={item.bookingId}>
              {item.customerName} ({item.status})
            </li>
          ))}
        </ul>
      </BookingTabs.Panel>
      <BookingTabs.Panel value="ringkasan">
        <p data-testid="summary-panel">Total booking cabang aktif: {tenantRecords.length}</p>
      </BookingTabs.Panel>
    </BookingTabs>
  );
}

function ConsoleWorkspace() {
  const tenant = useTenantState();
  const dispatch = useTenantDispatch();
  const tenantRecords = SAMPLE_RECORDS.filter((rec) => rec.tenantSlug === tenant.tenantSlug);

  return (
    <main className="console-box">
      <header>
        <h1>{tenant.outletLabel}</h1>
        <p data-testid="tenant-domain">Domain: {tenant.tenantSlug}.antrerapi.test</p>
        <p data-testid="walkin-count">Walk-in hari ini: {tenant.quickIncrementCount}</p>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
          <WalkinCounterButton />
          <button
            type="button"
            onClick={() =>
              dispatch({
                type: 'SWITCH_TENANT',
                tenantSlug: tenant.tenantSlug === 'salon-melati' ? 'klinik-sehat' : 'salon-melati',
                outletLabel:
                  tenant.tenantSlug === 'salon-melati'
                    ? 'Klinik Sehat (Makassar)'
                    : 'Salon Melati (Jakarta)',
              })
            }
          >
            Ganti Cabang
          </button>
        </div>
      </header>

      {/* key={tenant.tenantSlug} otomatis me-reset filter saat cabang berpindah (BR-01) */}
      <QueueTabContent key={tenant.tenantSlug} tenantRecords={tenantRecords} />
    </main>
  );
}

export function App() {
  return (
    <TenantProvider>
      <ConsoleWorkspace />
    </TenantProvider>
  );
}
```

Styling tab aktif pada `kode/src/styles.css` langsung menempel pada atribut `aria-selected='true'` sehingga kebenaran visual dan aksesibilitas selalu terkunci pada satu sumber:

```css
/* File: src/styles.css */
:root {
  color-scheme: light;
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
  line-height: 1.5;
  color: #0f172a;
  background-color: #f8fafc;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 1.5rem;
}

.console-box {
  max-width: 56rem;
  margin: 0 auto;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 0.75rem;
  padding: 1.25rem;
}

.tab-list {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.tab-btn[aria-selected='true'] {
  font-weight: 700;
  text-decoration: underline;
}
```

### Langkah 2 · Bedah unit test `test/reuse-context.test.tsx`

Buka `kode/test/reuse-context.test.tsx` untuk melihat tiga pola verifikasi utama: `renderHook` dengan `act(...)`, pembuktian nol re-render pada tombol `dispatch-only`, serta negative test saat hook dipanggil di luar `<TenantProvider>`:

```tsx
// File: test/reuse-context.test.tsx
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { TenantProvider, useTenantDispatch, useTenantState } from '../src/context/tenant-context.tsx';
import { useBookingFilter, type BookingRecord } from '../src/hooks/use-booking-filter.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 04 React · Custom Hooks, Split Context React 19 & Compound Components', () => {
  it('menguji logika useBookingFilter terisolasi memakai renderHook', () => {
    const records: readonly BookingRecord[] = [
      { bookingId: '1', customerName: 'Siti', tenantSlug: 'a', status: 'waiting' },
      { bookingId: '2', customerName: 'Budi', tenantSlug: 'a', status: 'checked-in' },
    ];
    const { result } = renderHook(() => useBookingFilter(records));
    expect(result.current.filtered).toHaveLength(2);

    act(() => {
      result.current.setStatusFilter('waiting');
    });
    expect(result.current.filtered.map((r) => r.customerName)).toEqual(['Siti']);

    act(() => {
      result.current.resetFilters();
    });
    expect(result.current.filtered).toHaveLength(2);
  });

  it('pemisahan TenantStateContext & TenantDispatchContext mencegah re-render pada tombol dispatch-only', async () => {
    const user = userEvent.setup();
    let dispatchButtonRenderCount = 0;

    function DispatchOnlyProbe() {
      dispatchButtonRenderCount += 1;
      const dispatch = useTenantDispatch();
      return (
        <button type="button" onClick={() => dispatch({ type: 'INCREMENT_WALKIN' })}>
          Tambah Probe
        </button>
      );
    }

    function StateDisplayProbe() {
      const state = useTenantState();
      return <span data-testid="probe-count">{state.quickIncrementCount}</span>;
    }

    render(
      <TenantProvider>
        <DispatchOnlyProbe />
        <StateDisplayProbe />
      </TenantProvider>,
    );

    expect(dispatchButtonRenderCount).toBe(1);
    await user.click(screen.getByRole('button', { name: 'Tambah Probe' }));
    expect(screen.getByTestId('probe-count').textContent).toBe('1');
    expect(dispatchButtonRenderCount).toBe(1);
  });

  it('Compound Components BookingTabs berganti panel & melempar error di luar Provider', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: 'Ringkasan Cabang' }));
    expect(screen.getByTestId('summary-panel').textContent).toContain('Total booking cabang aktif: 2');

    function OrphanConsumer() {
      useTenantState();
      return null;
    }
    expect(() => render(<OrphanConsumer />)).toThrow(/TenantProvider/);
  });
});
```

Karena `DispatchOnlyProbe` dan `StateDisplayProbe` dipasang berdampingan sebagai `children` dari `<TenantProvider>`, klik `Tambah Probe` menaikkan `probe-count` ke `'1'` sementara `dispatchButtonRenderCount` tetap tepat `1`. Apabila suatu hari Anda melihat `dispatchButtonRenderCount` melonjak menjadi `2` di CI, periksa dua penyebab paling umum: pertama, apakah sebuah komponen perantara di atas `DispatchOnlyProbe` ikut membaca `useTenantState()` sehingga memaksa render ulang ke seluruh anaknya; kedua, apakah ada nilai objek literal baru yang dibuat langsung di JSX `<TenantDispatchContext value={{ dispatch }}>` alih-alih meneruskan fungsi `dispatch` mentah.

Perhatikan pula konfigurasi pengujian pada `kode/vite.config.ts` yang menjalankan Vitest 5 di lingkungan `happy-dom` dengan `clearMocks: true` dan `mockReset: true`, dipadukan dengan `afterEach(() => { cleanup(); })` di tiap berkas test komponen agar sisa node DOM dari skenario sebelumnya tidak mencemari skenario berikutnya. Pada sisi TypeScript 7.0, opsi `allowImportingTsExtensions: true` di `kode/tsconfig.json` memungkinkan impor eksplisit memakai ekstensi `.ts` dan `.tsx` seperti `../src/app.tsx` yang selaras langsung dengan resolusi native Vite 8 tanpa langkah transpiler tersembunyi.

### Langkah 3 · Jalankan dev server Vite 8

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\04-dependency-sharing-dan-code-reuse\kode
pnpm install
pnpm run dev
```

Coba ketik `"Siti"` di **Cari pelanggan**, klik **Tambah Walk-in** beberapa kali (filter tetap utuh), pindah ke tab **Ringkasan Cabang** sambil mengecek atribut `aria-selected` dan `aria-controls` di DevTools, lalu tekan **Ganti Cabang** untuk menyaksikan domain beralih ke `klinik-sehat.antrerapi.test` dan seluruh filter serta tab kembali bersih (`BR-01`).

### Menjalankan dan menguji

```powershell
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` memverifikasi versi Node.js (`>= 26`) dan pnpm (`>= 10`), `typecheck`/`build`/`test` di `kode/`, `typecheck`/`test` di `solusi/latihan-1..4`, komentar header `File:`, bebas UTF-8 BOM/NUL, kelengkapan dokumen serta `pnpm-lock.yaml`, dan build production Vite 8. Keluaran akhir yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 04 React).
```

## Konvensi & best practice production

- **Pisahkan `StateContext` dan `DispatchContext` sejak awal:** komponen pemicu aksi cukup membaca `DispatchContext` yang stabil sehingga kebal terhadap pembaruan data global.
- **Jauhkan state berfrekuensi tinggi dari Context akar:** posisi kursor, timer per-100 ms, dan ketikan pencarian lebih tepat berada di state lokal atau store eksternal dengan selector granular.
- **Jangan ekspor objek `Context` mentah:** sediakan hook berpenjaga yang langsung melempar error deskriptif bila dipakai di luar Provider agar bug konfigurasi langsung terlihat saat pengembangan maupun test.
- **Pakai `useId()` untuk setiap relasi ARIA:** menjamin dua instance `<BookingTabs>` atau `<Accordion>` di halaman yang sama tidak pernah memiliki bentrokan `id`, `aria-controls`, maupun `aria-labelledby`.
- **Jaga disiplin awalan `use*`:** beri awalan `use` hanya pada fungsi yang memanggil Hook React. Fungsi murni seperti `formatRupiah` wajib bernama normal agar linter dan React Compiler akurat.
- **Aktifkan opsi ketat TypeScript 7.0:** `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, dan `erasableSyntaxOnly` (seperti pada `kode/tsconfig.json`) menjaga kontrak Provider dan impor `type` tetap tegas.
- **Hindari [barrel file](../../../05-lampiran/glosarium.md#barrel-file) berlapis:** mengimpor langsung dari berkas asli mengurangi risiko circular dependency dan membantu **[tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking)** Vite 8.
- **Pasang Provider sedekat mungkin dengan sub-pohon yang membutuhkan:** jangan membungkus seluruh `main.tsx` dengan lima belas Provider fitur sekaligus. Jika `BookingTabsContext` hanya relevan di dalam satu layar detail booking, pasang Provider-nya di layar tersebut agar state-nya otomatis hilang saat pengguna keluar dari halaman dan tidak membebani pohon aplikasi global.
- **Sertakan negative test untuk guard Context:** setiap kali membuat hook berpenjaga seperti `useTenantState()`, tulis minimal satu pengujian yang membuktikan pemanggilan di luar Provider benar-benar melempar error deskriptif (seperti skenario `OrphanConsumer`).
- **Ukur sebelum melakukan [memoization](../../../05-lampiran/glosarium.md#memoization):** pakai React DevTools Profiler sebelum menyebar `useCallback` atau `useMemo` manual, kecuali pada objek `ctxValue` Context non-split seperti `BookingTabsRoot`.

> [!IMPORTANT]
> **Di production:** meletakkan nilai objek literal baru `<AuthContext value={{ user, logout }}>` langsung di komponen induk memaksa seluruh pemanggil `useAuth()` ikut di-render ulang setiap kali komponen induk re-render—meski isi `user` tidak berubah—karena `{ ... }` selalu menciptakan referensi baru di memori! Selalu pisahkan state dan aksi ke dua Context terpisah atau memoize nilai objek Context tersebut.

## Kesalahan umum (anti-pattern)

### 1. Menyatukan seluruh state aplikasi dan setter dalam satu Context tunggal

Menjejalkan user, daftar antrean, toast, dan seluruh setter ke satu `<AppContext value={{ user, queues, setQueues, notify }}>` merusak isolasi performa:

```tsx
// File: src/context/tenant-context.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  // Objek baru { count, setCount } tercipta tiap render dan memicu semua consumer!
  return <BrokenContext value={{ count, setCount }}>{children}</BrokenContext>;
}
```

Akibatnya: setiap perubahan kecil pada satu field memicu cascade re-render pada seluruh consumer, termasuk tombol yang hanya memakai `setCount`. Di **React DevTools Profiler**, gejala ini tampak jelas sebagai puluhan batang komponen berwarna terang dengan alasan *"Context changed"* padahal tidak ada satu pun teks atau layout pada tombol tersebut yang berubah.

Perbaikannya: pisahkan `TenantStateContext` dan `TenantDispatchContext` berbasis `useReducer` seperti di `kode/src/context/tenant-context.tsx`.

### 2. Memanggil Hook secara kondisional di dalam `if` atau `.map()`

React melacak slot Hook berdasarkan urutan pemanggilan yang identik tiap render:

```tsx
// File: src/hooks/use-booking-filter.ts (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenConditionalHook(isReady: boolean) {
  if (!isReady) return null; // Return dini sebelum memanggil Hook!
  const [query, setQuery] = useState(''); // Bug: terlewat saat isReady === false
  return query;
}
```

Akibatnya: React melempar error fatal `Rendered more hooks than during the previous render` saat `isReady` berubah menjadi `true`.

Perbaikannya: panggil seluruh Hook dan Custom Hook tanpa syarat di bagian paling atas fungsi sebelum cabang `if` atau `return null`.

### 3. Mengekspor Context mentah dengan nilai default palsu

Mengisi `createContext` dengan nilai no-op agar tidak perlu menulis pengecekan `null`:

```tsx
// File: src/context/tenant-context.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
export const UnsafeTenantContext = createContext({
  tenantSlug: '',
  switchTenant: () => {}, // No-op diam-diam!
});
```

Akibatnya: saat komponen dipakai tanpa `<TenantProvider>`, tombol tampak berfungsi tetapi tidak melakukan apa pun dan `tenantSlug` terkirim kosong secara diam-diam.

Perbaikannya: gunakan `createContext<TenantState | null>(null)` tanpa mengekspornya dan wajibkan akses melalui hook berpenjaga `useTenantState()`.

### 4. Memakai `useEffect` untuk me-reset state filter saat tenant berganti

Menyinkronkan reset filter di dalam efek:

```tsx
// File: src/hooks/use-tenant-booking-filter.ts (salah)
// Pseudo-code, tidak untuk dijalankan
function useBrokenTenantFilter(tenantSlug: string) {
  const [query, setQuery] = useState('');
  useEffect(() => {
    setQuery(''); // Memicu render kedua sesudah state lama sempat tampil!
  }, [tenantSlug]);
  return { query, setQuery };
}
```

Akibatnya: muncul satu frame *stale render* di mana cabang baru tampil memakai kata kunci cabang lama sebelum efek mengosongkannya.

Perbaikannya: pasang `key={tenant.tenantSlug}` seperti di `kode/src/app.tsx`, atau gunakan penyesuaian state selama render (`prevTenant !== tenantSlug`) seperti pada `solusi/latihan-4/src/use-tenant-booking-filter.ts`.

> [!WARNING]
> **Jebakan:** di proyek `strict: true` dengan TypeScript 7, menulis `createContext(undefined)` tanpa anotasi generic eksplisit mengunci tipe Context menjadi `Context<undefined>` saja! Selalu tulis union eksplisit seperti `createContext<TenantState | null>(null)` disertai hook penjaga yang mempersempit tipenya menjadi `TenantState`.

## Di dunia nyata

- **Konsol operasional multi-cabang (`AntreRapi Console`):** admin regional rutin berpindah antara `salon-melati.antrerapi.test` dan `klinik-sehat.antrerapi.test`. Split State/Dispatch Context menjaga tombol aksi cepat di sidebar tetap statis pada 1 kali render, sementara `key={tenant.tenantSlug}` menegakkan isolasi `BR-01` tanpa kebocoran filter lintas outlet.
- **Library design system internal lintas squad:** tim platform umumnya mempublikasikan primitif Tabs, Accordion, dan Modal sebagai Compound Components serta Headless UI hook (`useDisclosure`). Tim produk bebas mengatur tata letak dan warna tanpa menduplikasi perilaku ARIA atau menimbulkan ID DOM kembar.
- **Meja resepsionis berfrekuensi klik tinggi:** menjaga filter pencarian tetap lokal di `useBookingFilter` membuat ratusan klik check-in dan walk-in di jam sibuk tetap responsif pada perangkat berspesifikasi menengah.
- **Migrasi bertahap dari React lama ke React 19:** tim yang mewarisi `<Context.Provider>`, HOC berlapis, dan `prop-types` dapat mengganti HOC satu per satu menjadi Custom Hook teruji `renderHook` tanpa menghentikan rilis fitur produk.

## Latihan

Empat latihan berikut tersedia lengkap beserta solusi dan unit test **Vitest 5** di `solusi/latihan-1` hingga `solusi/latihan-4`. Kerjakan mandiri lebih dahulu, lalu jalankan `pnpm install`, `pnpm run typecheck`, dan `pnpm test` di tiap folder latihan. Perhatikan pula edge case yang diuji oleh masing-masing rangkaian test:

1. **[Dasar] Headless UI Hook `useDisclosure` (`solusi/latihan-1`)**: buat `useDisclosure(defaultOpen = false)` di `src/use-disclosure.ts` dengan `open`, `close`, `toggle` (pakai functional updater `prev => !prev`), serta helper ARIA berbasis `useId()`: `getTriggerProps()` (`aria-expanded`, `aria-controls`, `onClick`) dan `getPanelProps()` (`id`, `hidden`). Pastikan hook ini bebas JSX dan bebas nama class CSS agar dapat dipasang di tombol mana pun.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` (`renderHook`) di `solusi/latihan-1` lulus serta membuktikan `aria-expanded` dan `hidden` selalu berbalikan sinkron saat `toggle()` maupun `close()` dipanggil.
2. **[Menengah] Split Context React 19 `OutletProvider` (`solusi/latihan-2`)**: bangun `OutletProvider` di `src/outlet-context.tsx` memakai `useReducer` (`'ADD_STAFF'`, `'REMOVE_STAFF'` dengan penjagaan `Math.max(0, state.activeStaffCount - 1)` agar jumlah staf tidak pernah negatif), `<OutletStateContext value={state}>` dan `<OutletDispatchContext value={dispatch}>` terpisah, serta hook berpenjaga `useOutletState()` dan `useOutletDispatch()`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2` lulus dan membuktikan tombol pemanggil `useOutletDispatch()` tetap di-render tepat `1` kali meski `activeStaffCount` bertambah dari `2` ke `3` setelah klik.
3. **[Menengah] Compound Component `<Accordion>` Aksesibel (`solusi/latihan-3`)**: implementasikan `Accordion`, `Accordion.Item`, `Accordion.Trigger`, dan `Accordion.Content` di `src/accordion.tsx` dengan dua Context privat (`AccordionContext` dan `ItemContext`), `useCallback` pada `toggleId`, `useMemo` pada nilai kedua Context, `useId()` per item, dan panel `role="region"` ber-`aria-labelledby` valid. Pastikan subkomponen gagal cepat apabila diletakkan di luar `<Accordion>` maupun di luar `<Accordion.Item>`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3` lulus: item kedua terbuka dengan `aria-expanded="true"` dan `aria-controls` cocok ke `id` region aktif, item pertama tertutup, dan `Accordion.Trigger` di luar `<Accordion>` melempar error.
4. **[Tantangan] Migrasi HOC ke Custom Hook Isolasi Tenant (`solusi/latihan-4`)**: ganti HOC lama menjadi `useTenantBookingFilter(tenantSlug, allBookings)` di `src/use-tenant-booking-filter.ts` yang menyaring data sesuai `tenantSlug` aktif dan me-reset `query` otomatis saat `tenantSlug` berpindah (`BR-01`) lewat pola `prevTenant !== tenantSlug` selama render tanpa `useEffect`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` (`renderHook`) di `solusi/latihan-4` lulus dan memastikan saat `rerender` mengubah slug dari `'salon-melati'` ke `'klinik-sehat'`, `query` langsung kembali ke `''` serta `visibleBookings` hanya berisi pelanggan cabang baru.

## Ringkasan

- **Custom Hook berbagi logika stateful, bukan state hidup yang sama:** tiap pemanggil mendapat slot state terpisah pada Fiber dan mudah diuji lewat `renderHook`.
- **Pilih abstraksi paling ringan:** utamakan props dan komposisi `children` untuk pohon dangkal, simpan state berfrekuensi tinggi lokal atau di store eksternal, dan pakai Context untuk data lintas sub-pohon nyata.
- **Gunakan `<Context value={...}>` React 19 dan pisahkan State vs Dispatch Context:** identitas `dispatch` dari `useReducer` selalu stabil sehingga mencegah re-render massal pada tombol pemicu aksi.
- **Lindungi batas Context dengan hook berpenjaga:** jangan ekspor objek Context mentah; pakai `createContext<T | null>(null)` agar kontrak TypeScript 7.0 strict aman dan gagal cepat.
- **Compound Components dan Headless UI hooks memisahkan struktur, logika, dan gaya:** gunakan `useId()` serta atribut ARIA supaya komponen design system bebas tabrakan ID.
- **Reset isolasi tenant (`BR-01`) tanpa `useEffect`:** terapkan `key={tenant.tenantSlug}` atau penyesuaian state selama render untuk menghindari stale render.
- **Migrasi warisan bertahap:** konversikan `<Context.Provider>`, `contextType`, `prop-types`, `forwardRef`, dan HOC menjadi Custom Hook secara inkremental per fitur.

## Referensi resmi

- [React Docs · Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)
- [React Docs · Passing Data Deeply with Context](https://react.dev/learn/passing-data-deeply-with-context)
- [React Docs · Scaling Up with Reducer and Context](https://react.dev/learn/scaling-up-with-reducer-and-context)
- [React Docs · Adjusting Some State When a Prop Changes](https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes)
- [React 19 Blog · `<Context>` as a provider](https://react.dev/blog/2024/12/05/react-19#context-as-a-provider)
- [WAI-ARIA Authoring Practices · Tabs & Accordion Patterns](https://www.w3.org/WAI/ARIA/apg/patterns/)

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Konteks tenant (`BR-01`) dikelola memakai split State/Dispatch Context dengan `<Context value={...}>`, diekspos lewat hook berpenjaga, dan me-reset filter cabang aktif tanpa `useEffect`.
- [ ] Logika penyaringan jadwal dan kontrol buka/tutup modal/panel diekstrak menjadi Custom Hook bebas DOM yang teruji lewat `renderHook` di Vitest 5.
- [ ] Navigasi panel (Tabs atau Accordion) dirakit sebagai Compound Component dengan `useId()` dan relasi atribut ARIA yang terverifikasi unit test.

---

← [03 · Reactivity, lifecycle & side effect](../03-reactivity-lifecycle-dan-side-effect/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [05 · Routing & navigasi](../05-routing-dan-navigasi/README.md) →
