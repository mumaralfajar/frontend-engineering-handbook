# Modul 05 · Routing & navigasi

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [04 · Dependency sharing & code reuse](../04-dependency-sharing-dan-code-reuse/README.md)

Pada aplikasi operasional multi-tenant seperti **AntreRapi Console**, state navigasi dan filter daftar antrean tidak boleh terkurung di dalam memori lokal komponen; ketika resepsionis me-refresh tab browser atau mengirimkan tautan kepada supervisor cabang `salon-melati.antrerapi.test`, seluruh filter status, pilihan staf, dan detail booking yang sedang dibuka wajib pulih seketika dari alamat URL. Modul ini memandu Anda membangun arsitektur routing modern memakai **URL sebagai Single Source of Truth**, **React Router v8** (`react-router` dan `react-router/dom`) dengan nested `<Outlet />`, `loader`, `action` berbasis `<Form>`, **route-based lazy loading**, isolasi `errorElement` untuk HTTP 404, serta strategi migrasi bertahap dari ekosistem React klasik menuju pola Data Router masa kini.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang penyimpanan filter daftar, kata kunci pencarian, dan nomor halaman di dalam `URLSearchParams` menggunakan `useSearchParams` sehingga tautan layar konsisten dibagikan, tahan refresh, dan ramah riwayat tombol Back/Forward browser.
2. Menyusun hierarki rute bersarang dengan `<Outlet />`, `<NavLink>` ber-atribut aksesibel `aria-current="page"`, `loader`, mutasi `action` melalui `<Form>`, serta `errorElement` dengan `isRouteErrorResponse` pada React Router v8 (`react-router` dan `react-router/dom`).
3. Menerapkan **[code splitting](../../../05-lampiran/glosarium.md#code-splitting)** berbasis rute memakai properti `lazy` pada Vite 8 sehingga chunk halaman detail hanya diunduh ketika benar-benar dibuka oleh pengguna.
4. Membedakan pendekatan klasik render-then-fetch (`useEffect` + `fetch`) dari siklus paralel Data Router serta menjelaskan mekanisme revalidasi otomatis setelah mutasi `<Form>`.
5. Menguji alur navigasi, filter query string, mutasi check-in, lazy route, dan pemulihan error 404 secara deterministik menggunakan `createMemoryRouter`, Vitest 5, dan Testing Library.
6. Membandingkan trade-off arsitektural antara React Router v8 dan TanStack Router type-safe, sekaligus merencanakan migrasi dari pola legacy (`react-router-dom` v5/v6, Class Component dengan `withRouter`, dan fetch di `componentDidMount`).

## Konsep

### Masalah yang diselesaikan

Pada aplikasi single-page ([CSR](../../../05-lampiran/glosarium.md#csr)) seperti **AntreRapi Console**, ada tiga masalah struktural ketika routing tidak bertumpu pada URL secara disiplin:

1. **State tampilan terputus dari URL.** Bila filter status (`waiting` vs `checked-in`), nama staf, atau halaman tabel hanya tinggal di `useState`, tombol **Back** dan **Forward** berhenti mencerminkan riwayat kerja pengguna. Staf yang menyalin tautan ke pesan internal selalu mengirim halaman default kosong tanpa konteks filter.
2. **Waterfall render → fetch.** Mengimpor seluruh halaman di akar aplikasi, me-render spinner, lalu baru memanggil `fetch` di `useEffect` (atau `componentDidMount`) membuat browser mengunduh bundle besar sebelum tahu data apa yang diperlukan. Pada rute bersarang, jeda ini berlipat ganda.
3. **Error rute tidak terisolasi.** Tanpa [error boundary](../../../05-lampiran/glosarium.md#error-boundary) di level rute, URL seperti `/bookings/ID-TIDAK-ADA` dapat merobohkan seluruh pohon React menjadi layar putih polos sehingga navigasi utama hilang.

Data Router menyelesaikan ketiganya sekaligus: URL menjadi kontrak tunggal untuk lokasi dan filter, kode rute serta data di-fetch paralel, mutasi `<Form>` otomatis me-revalidate layar, dan error tertahan tepat di batas rute terkait.

### Model mental URL sebagai Single Source of Truth

Browser sudah menyediakan state manager yang tahan refresh: **URL dan History API**. Prinsip utamanya adalah **jangan menggandakan `URLSearchParams` ke `useState`**. Menyalin `searchParams.get('status')` ke state lokal menciptakan dua sumber kebenaran yang rawan tidak sinkron saat tombol Back ditekan. Sebaliknya, baca query string dari `request.url` di `loader` (atau `useSearchParams()`), validasi lewat parser murni, lalu jadikan hasilnya satu-satunya input untuk filter dan kontrol dropdown.

Tiga aturan merancang kontrak `URLSearchParams` yang aman:

1. **Anggap URL sebagai input tidak tepercaya.** Pengguna bebas menyunting teks di address bar. Parser wajib memvalidasi enum (`'waiting'`, `'checked-in'`, atau fallback `'all'`), melakukan `trim()` pada string staf, dan memastikan `page` berupa bilangan bulat positif.
2. **Hapus parameter default agar URL kanonis.** `/bookings` lebih ringkas daripada `/bookings?status=all&staff=&page=1` dan mencegah duplikasi cache untuk tampilan yang identik.
3. **Hindari data pribadi di query string.** Sesuai prinsip [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), URL tercatat di riwayat browser, log proxy, dan header `Referer`. Simpan hanya pengenal non-sensitif seperti `status`, `staff`, atau `bookingId`—bukan NIK, nomor telepon, email, atau token.

Karena parser berupa [pure function](../../../05-lampiran/glosarium.md#pure-function), logikanya bisa diuji tanpa DOM maupun React. Di `kode/src/domain/booking-data.ts`, tarif layanan (`priceIdr`) juga disimpan sebagai integer Rupiah (`85_000`, `120_000`, `150_000`) untuk menghindari bug pembulatan floating-point sebelum diformat dengan `Intl.NumberFormat('id-ID', ...)`.

```typescript
// File: src/domain/booking-data.ts
export type BookingStatus = 'waiting' | 'checked-in';

export interface BookingItem {
  readonly bookingId: string;
  readonly customerName: string;
  readonly staffName: string;
  readonly serviceName: string;
  readonly priceIdr: number;
  readonly status: BookingStatus;
}

export interface BookingSearchQuery {
  readonly status: 'all' | BookingStatus;
  readonly staff: string;
}

const SEED_BOOKINGS: readonly BookingItem[] = [
  {
    bookingId: 'BK-101',
    customerName: 'Siti Rahma',
    staffName: 'Andi',
    serviceName: 'Potong Rambut',
    priceIdr: 85_000,
    status: 'waiting',
  },
  {
    bookingId: 'BK-102',
    customerName: 'Budi Santoso',
    staffName: 'Rina',
    serviceName: 'Creambath Herbal',
    priceIdr: 120_000,
    status: 'checked-in',
  },
  {
    bookingId: 'BK-103',
    customerName: 'Dewi Lestari',
    staffName: 'Andi',
    serviceName: 'Hair Spa',
    priceIdr: 150_000,
    status: 'waiting',
  },
];

let store: BookingItem[] = SEED_BOOKINGS.map((item) => ({ ...item }));

export function resetBookingStore(): void {
  store = SEED_BOOKINGS.map((item) => ({ ...item }));
}

export function parseBookingSearch(searchParams: URLSearchParams): BookingSearchQuery {
  const rawStatus = searchParams.get('status');
  const status: BookingSearchQuery['status'] =
    rawStatus === 'waiting' || rawStatus === 'checked-in' ? rawStatus : 'all';
  const staff = (searchParams.get('staff') ?? '').trim();
  return { status, staff };
}

export function getFilteredBookings(query: BookingSearchQuery): readonly BookingItem[] {
  return store.filter((item) => {
    const statusOk = query.status === 'all' || item.status === query.status;
    const staffOk =
      query.staff.length === 0 || item.staffName.toLowerCase() === query.staff.toLowerCase();
    return statusOk && staffOk;
  });
}

export function findBookingById(bookingId: string): BookingItem | undefined {
  return store.find((item) => item.bookingId === bookingId);
}

export function checkInBooking(bookingId: string): boolean {
  const idx = store.findIndex((item) => item.bookingId === bookingId);
  if (idx === -1) return false;
  const current = store[idx];
  if (current === undefined) return false;
  store[idx] = { ...current, status: 'checked-in' };
  return true;
}
```

Dengan `noUncheckedIndexedAccess: true` di TypeScript 7 strict, `store[idx]` bertipe `BookingItem | undefined` sehingga pengecekan `if (current === undefined) return false;` membuktikan keamanan tipe tanpa operator `!`. Fungsi `resetBookingStore()` mengembalikan store ke kondisi awal sebelum setiap pengujian.

### Cara kerja React Router v8 dan siklus hidup Data Router

Mulai v7 hingga **React Router v8 (`8.5.4`)**, tidak perlu lagi memasang paket `react-router-dom` terpisah untuk proyek web baru. Impornya dipisah tegas menjadi dua jalur:

- **`'react-router'`** mengekspor primitif inti netral lingkungan: `createBrowserRouter`, `createMemoryRouter`, `redirect`, `isRouteErrorResponse`, `NavLink`, `Link`, `Outlet`, `Form`, `useLoaderData`, `useSearchParams`, `useRouteError`, dan tipe TypeScript terkait.
- **`'react-router/dom'`** mengekspor adaptor DOM seperti `<RouterProvider />`.

Pemisahan ini memungkinkan satu factory `createAppRoutes()` dipakai ulang baik oleh `createBrowserRouter` di browser maupun `createMemoryRouter` di [Vitest](../../../05-lampiran/glosarium.md#vitest).

Berbeda dari `<BrowserRouter><Routes>` yang memicu fetch setelah komponen di-render, **Data Router** mengenali seluruh rute anak sejak klik pertama sehingga pengunduhan chunk (`lazy`) dan eksekusi `loader` berjalan paralel. Router juga membatalkan navigasi sebelumnya saat pengguna berpindah cepat menggunakan mekanisme mirip [AbortController](../../../05-lampiran/glosarium.md#abort-controller), mencegah [race condition](../../../05-lampiran/glosarium.md#race-condition) ketika respons lama tiba terlambat.

Alur navigasi detail sekaligus siklus mutasi dan revalidasi otomatis `<Form method="post">`:

```mermaid
flowchart LR
    NAV["Klik Link /bookings/BK-101"] --> MATCH["Cocokkan Hierarki Route & Param"]
    MATCH --> LAZY["Unduh Chunk Lazy & Jalankan loader Paralel"]
    LAZY -->|"200 OK"| RENDER["Render Outlet + BookingDetailPage"]
    LAZY -->|"throw Response 404"| ERR["Render ConsoleErrorBoundary"]
    ACT["Submit Form (method='post')"] --> RUN_ACT["Eksekusi bookingsAction"]
    RUN_ACT --> REVAL["Revalidasi Otomatis Semua loader Aktif"]
    REVAL --> RENDER
```

Bandingkan alur waktu pola klasik fetch-on-render dan Data Router paralel:

```mermaid
flowchart TD
    subgraph Classic["Pola Klasik (Waterfall Berurutan)"]
        C1["1. Unduh & Parse Seluruh Bundle"] --> C2["2. Render Layout + Spinner"]
        C2 --> C3["3. useEffect Trigger fetch List"]
        C3 --> C4["4. Render Child + Spinner"]
        C4 --> C5["5. useEffect Trigger fetch Detail"]
    end
    subgraph DataRouter["React Router v8 Data Router (Paralel)"]
        D1["1. Match Route /bookings/BK-101"] --> D2["2a. Unduh Chunk Lazy Detail"]
        D1 --> D3["2b. Jalankan bookingsLoader + detail loader"]
        D2 --> D4["3. Commit UI Sekaligus Tanpa Spinner Bertingkat"]
        D3 --> D4
    end
```

Saat `<Form method="post">` dikirim, React Router mencegat submit browser, mengubah input form menjadi `FormData`, lalu meneruskannya ke `action` rute aktif. Setelah `action` selesai, seluruh `loader` aktif otomatis **di-revalidate** tanpa perlu memperbarui state manual. Ketika URL aktif adalah `/bookings?status=waiting&staff=Andi` dan staf menekan **Check-in BK-101**, baris Siti Rahma langsung menghilang karena query URL yang sama dijalankan ulang. Pada integrasi API nyata, teruskan `request.signal` di dalam `loader` ke `fetch(url, { signal: request.signal })` agar request usang dibatalkan di tingkat jaringan.

### Nested routes, `<Outlet />`, dan navigasi aksesibel dengan `<NavLink>`

Struktur berulang seperti header cabang, `<nav>`, dan area konten utama dimodelkan lewat properti `children` pada `RouteObject[]`. Rute induk me-render `ConsoleLayout`, dan **`<Outlet />`** menjadi slot tempat rute anak di-render sehingga shell tidak pernah di-unmount saat berpindah dari `/bookings` ke `/staff`.

Gunakan `<Link>` untuk tautan biasa (misalnya nama pelanggan di daftar) dan `<NavLink>` untuk menu navigasi karena ia otomatis menambahkan atribut [ARIA](../../../05-lampiran/glosarium.md#aria) `aria-current="page"` pada rute aktif. Memakai selector `nav a[aria-current='page']` lebih aman daripada bergantung pada nama class visual. Pada `<NavLink>` rute induk atau daftar yang punya sub-rute (seperti `/` atau `/bookings`), wajib pasang prop **`end`** agar tidak ikut aktif saat pengguna membuka `/bookings/BK-101`.

### Route-based lazy loading dan pemecahan chunk di Vite 8

Pengguna layar antrean harian tidak perlu mengunduh kode halaman detail, kalender multi-bulan, atau grafik laporan yang belum tentu dibuka. Dengan **[code splitting](../../../05-lampiran/glosarium.md#code-splitting)** lewat properti **`lazy`** pada objek rute, [Vite](../../../05-lampiran/glosarium.md#vite) 8 (berbasis bundler Rust [Rolldown](../../../05-lampiran/glosarium.md#rolldown)) otomatis memisahkan `booking-detail-page.tsx` menjadi chunk tersendiri di `dist/assets/`.

Berbeda dari `React.lazy()` yang hanya menunda komponen UI (berisiko tetap menimbulkan waterfall saat `fetch` di dalam komponen), properti `lazy` memuat `loader` dan `Component` secara terpadu begitu rute cocok. Ekspor `loader` dan `Component` dengan huruf besar `C` pada file tujuan, dan selalu sediakan **`HydrateFallback`** pada rute root agar tidak muncul kedipan kosong atau peringatan runtime saat menunggu chunk pertama.

### Penanganan error terisolasi dengan `errorElement` dan `Response`

Pisahkan dua jenis kegagalan navigasi di React Router:

1. **Error HTTP domain** (`404 Not Found`, `403 Forbidden`): lempar `new Response(..., { status: 404, statusText: 'Not Found' })` di dalam `loader` atau `action` agar kode status HTTP tetap utuh sampai UI pemulihan.
2. **Error runtime tak terduga**: kesalahan JavaScript atau jaringan gagal mengunduh chunk lazy.

Di dalam `errorElement`, `useRouteError()` mengembalikan `unknown`. Gunakan type guard resmi `isRouteErrorResponse(error)` untuk mempersempit tipe secara aman di TypeScript strict sebelum menampilkan status HTTP, lalu cek `error instanceof Error` sebagai jalur kedua. Penempatan `errorElement` pada rute root melindungi seluruh pohon; untuk aplikasi dengan sidebar kompleks, Anda juga dapat menempatkannya pada rute anak tertentu agar layout utama tetap hidup saat satu halaman detail gagal.

### Membandingkan React Router v8 vs TanStack Router

Dua kandidat utama routing SPA React modern adalah **React Router v8** dan **TanStack Router**:

| Aspek | React Router v8 | TanStack Router |
|---|---|---|
| Type safety URL & `searchParams` | Parser manual (`parseBookingSearch` atau [Zod](../../../05-lampiran/glosarium.md#zod)) | Type-safe penuh dari konfigurasi rute hingga `search` & `params` |
| Migrasi codebase legacy | Jalur upgrade lurus dari `react-router-dom` v5/v6/v7 | Perlu menulis ulang definisi rute dan plugin file-based Vite |
| Data & mutasi | Bawaan `loader`, `action`, `<Form>`, `errorElement` | Loader bawaan, sangat cocok bersama [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) |
| Kurva belajar | Landai dan akrab bagi mayoritas tim React | Lebih curam karena generasi tipe route tree yang ketat |
| Kasus ideal | SaaS operasional, migrasi legacy, tim pragmatis | Dashboard kompleks dengan puluhan filter URL terketik otomatis |

Untuk **AntreRapi Console**, **React Router v8** memberi keseimbangan terbaik: cukup satu dependensi produksi (`react-router`), berbasis Web Standard (`URLSearchParams`, `FormData`, `Response`), dan mudah dipelajari.

### Legacy Bridge Note

Di codebase perusahaan yang sudah berjalan beberapa tahun, pola routing legacy umumnya bercampur dengan **Class Component**, `ReactDOM.render`, `componentDidMount`, `prop-types`, Create React App / Webpack, dan **`react-router-dom` v5 atau v6**. Panduan migrasinya:

1. **Satukan paket ke `react-router` dan `react-router/dom`.** Hapus dependensi `react-router-dom` terpisah; pindahkan semua impor inti ke `'react-router'` dan `<RouterProvider />` ke `'react-router/dom'`.
2. **Ganti `<Switch>` (v5) / `<BrowserRouter><Routes>` menjadi `createBrowserRouter` + `<RouterProvider />`.** Migrasi entry point dari `ReactDOM.render` ke `createRoot` langsung membuka `loader`, `action`, `errorElement`, dan route-based `lazy`, sekaligus mempermudah pengujian via `createMemoryRouter`.
3. **Lepaskan HOC `withRouter`, `componentDidMount`, dan `prop-types`.** Ubah Class Component menjadi function component TypeScript strict, pindahkan pengambilan data dari `componentDidMount` ke `loader({ params, request })`, dan ganti `this.props.history.push` dengan `<Link>`, `<Form>`, atau `useNavigate`. Untuk komponen besar yang belum di-refactor, bungkus sementara dengan adapter tipis pemanggil hooks.
4. **Hapus sinkronisasi URL ke Redux/Context lama.** Library seperti `connected-react-router` tidak lagi relevan; simpan lokasi/filter di URL dan sisakan [Zustand](../../../05-lampiran/glosarium.md#zustand) atau Context hanya untuk client state sementara.
5. **Padanan SPA fallback Webpack ke Vite 8.** Pengaturan `historyApiFallback: true` pada `webpack.config.js` sudah aktif default di Vite 8 dev/preview, namun aturan rewrite tetap wajib di web server production (Nginx/CDN).

## Praktik

Pada bagian ini, kita akan menelusuri berkas nyata di dalam folder `./kode/` proyek **AntreRapi Console** Modul 05. Seluruh kode di bawah diambil langsung dari proyek contoh agar Anda dapat melihat bagaimana setiap konsep terhubung secara utuh dengan **React 19.3.1**, **React Router 8.5.4**, **TypeScript 7.0.2**, **Vite 8.4.2**, dan **Vitest 5.1.2**.

### Langkah 1 · Periksa konfigurasi paket dan entry point (`package.json` & `src/main.tsx`)

Pertama, pastikan dependensi produksi hanya memuat `react`, `react-dom`, dan satu paket `react-router` tanpa `react-router-dom`. Di `src/main.tsx`, kita membuat router browser dari fungsi factory `createAppRoutes()` lalu me-render `<RouterProvider>` yang diimpor khusus dari `'react-router/dom'`.

```tsx
// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createAppRoutes } from './router.tsx';
import './styles.css';

const router = createBrowserRouter(createAppRoutes());

const rootEl = document.getElementById('root');
if (rootEl === null) {
  throw new Error('Elemen #root tidak ditemukan.');
}

createRoot(rootEl).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
```

Perhatikan pengecekan eksplisit `if (rootEl === null)` sebelum memanggil `createRoot(rootEl)`. Ini adalah kebiasaan TypeScript strict yang mencegah error runtime kabur jika elemen `#root` pada `index.html` suatu saat berubah nama atau terhapus secara tidak sengaja.

### Langkah 2 · Bangun shell layout `<Outlet />` dan `ConsoleErrorBoundary` (`src/routes/console-layout.tsx`)

Selanjutnya, susun layout induk yang menjaga identitas cabang multi-tenant (`salon-melati.antrerapi.test`), navigasi `<NavLink>` dengan prop `end` pada tautan `/bookings`, serta batas error `ConsoleErrorBoundary` yang membedakan `Response` HTTP dari `Error` JavaScript biasa.

```tsx
// File: src/routes/console-layout.tsx
import { isRouteErrorResponse, NavLink, Outlet, useRouteError } from 'react-router';

export function ConsoleLayout() {
  return (
    <div className="shell">
      <header>
        <h1>AntreRapi Console · salon-melati.antrerapi.test</h1>
        <nav aria-label="Menu utama konsol">
          <NavLink to="/bookings" end>
            Daftar Booking
          </NavLink>
          <NavLink to="/staff">Jadwal Staf</NavLink>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

export function ConsoleErrorBoundary() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `HTTP ${error.status}: ${error.statusText || String(error.data)}`
    : error instanceof Error
      ? error.message
      : 'Terjadi kesalahan navigasi tak terduga.';

  return (
    <section role="alert" className="shell">
      <h2>Halaman tidak dapat dimuat</h2>
      <p data-testid="route-error">{message}</p>
      <NavLink to="/bookings">Kembali ke Daftar Booking</NavLink>
    </section>
  );
}
```

Amati juga styling aktif pada `src/styles.css`: aturan CSS menempel langsung pada selector standar aksesibilitas `nav a[aria-current='page']`, bukan pada class custom buatan sendiri.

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

.shell {
  max-width: 56rem;
  margin: 0 auto;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 0.75rem;
  padding: 1.25rem;
}

nav a {
  margin-right: 1rem;
  color: #1d4ed8;
  text-decoration: none;
}

nav a[aria-current='page'] {
  font-weight: 700;
  text-decoration: underline;
}
```

### Langkah 3 · Implementasikan filter URL, `loader`, dan mutasi `<Form>` (`src/routes/bookings-page.tsx`)

Di dalam `bookings-page.tsx`, seluruh interaksi daftar booking disatukan dalam satu alur data satu arah: `bookingsLoader` membaca `request.url` untuk memfilter data, `BookingsPage` me-render nilai dropdown langsung dari `query` hasil loader (tanpa `useState`), `updateParam` menghapus nilai default dari `URLSearchParams`, dan tombol **Check-in** membungkus aksi mutasi dalam `<Form method="post">` yang ditangani oleh `bookingsAction`.

```tsx
// File: src/routes/bookings-page.tsx
import {
  Form,
  Link,
  useLoaderData,
  useSearchParams,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import {
  checkInBooking,
  getFilteredBookings,
  parseBookingSearch,
  type BookingItem,
  type BookingSearchQuery,
} from '../domain/booking-data.ts';

interface BookingsLoaderData {
  readonly query: BookingSearchQuery;
  readonly items: readonly BookingItem[];
}

export function bookingsLoader({ request }: LoaderFunctionArgs): BookingsLoaderData {
  const url = new URL(request.url);
  const query = parseBookingSearch(url.searchParams);
  return {
    query,
    items: getFilteredBookings(query),
  };
}

export async function bookingsAction({ request }: ActionFunctionArgs): Promise<{ readonly ok: boolean }> {
  const formData = await request.formData();
  const bookingId = String(formData.get('bookingId') ?? '');
  return { ok: checkInBooking(bookingId) };
}

export function BookingsPage() {
  const { query, items } = useLoaderData<BookingsLoaderData>();
  const [searchParams, setSearchParams] = useSearchParams();

  const updateParam = (key: 'status' | 'staff', val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val.length === 0 || val === 'all') {
      next.delete(key);
    } else {
      next.set(key, val);
    }
    setSearchParams(next);
  };

  return (
    <section aria-label="Daftar Booking">
      <div style={{ display: 'flex', gap: '0.75rem', margin: '1rem 0' }}>
        <label>
          Status{' '}
          <select
            aria-label="Filter status"
            value={query.status}
            onChange={(e) => updateParam('status', e.currentTarget.value)}
          >
            <option value="all">Semua</option>
            <option value="waiting">Menunggu</option>
            <option value="checked-in">Hadir</option>
          </select>
        </label>
        <label>
          Staf{' '}
          <select
            aria-label="Filter staf"
            value={query.staff}
            onChange={(e) => updateParam('staff', e.currentTarget.value)}
          >
            <option value="">Semua Staf</option>
            <option value="Andi">Andi</option>
            <option value="Rina">Rina</option>
          </select>
        </label>
      </div>

      <ul>
        {items.map((item) => (
          <li key={item.bookingId}>
            <Link to={`/bookings/${item.bookingId}`}>{item.customerName}</Link> — {item.serviceName} (Staf:{' '}
            {item.staffName}) [{item.status}]{' '}
            {item.status === 'waiting' ? (
              <Form method="post" style={{ display: 'inline' }}>
                <input type="hidden" name="bookingId" value={item.bookingId} />
                <button type="submit">Check-in {item.bookingId}</button>
              </Form>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
```

Perhatikan bagaimana `<Form method="post">` tidak memerlukan properti `action` tambahan karena target defaultnya adalah rute aktif saat ini (`/bookings`), tempat `bookingsAction` terdaftar. Begitu `bookingsAction` selesai mengembalikan `{ ok: true }`, React Router otomatis memanggil ulang `bookingsLoader` menggunakan URL lengkap beserta query string yang sedang aktif (`?status=waiting&staff=Andi`), sehingga baris yang baru di-check-in langsung diperbarui atau disaring keluar sesuai filter aktif.

### Langkah 4 · Buat halaman detail lazy dengan `Response` 404 (`src/routes/booking-detail-page.tsx`)

Halaman detail mengekspor `loader` dan `Component` secara terpisah agar mudah dimuat oleh properti `lazy` pada konfigurasi rute. Bila `bookingId` tidak ditemukan di store, kita melempar `new Response(..., { status: 404, statusText: 'Not Found' })` yang otomatis ditangkap `ConsoleErrorBoundary`. Harga `priceIdr` yang berupa integer Rupiah diformat di lapisan UI menggunakan `Intl.NumberFormat('id-ID', ...)`.

```tsx
// File: src/routes/booking-detail-page.tsx
import { Link, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { findBookingById, type BookingItem } from '../domain/booking-data.ts';

export function loader({ params }: LoaderFunctionArgs): BookingItem {
  const bookingId = params.bookingId ?? '';
  const found = findBookingById(bookingId);
  if (found === undefined) {
    throw new Response('Booking tidak ditemukan.', { status: 404, statusText: 'Not Found' });
  }
  return found;
}

export function Component() {
  const booking = useLoaderData<BookingItem>();
  const formattedPrice = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(booking.priceIdr);

  return (
    <article aria-label={`Detail ${booking.bookingId}`}>
      <h2>Detail Booking {booking.bookingId}</h2>
      <p>Pelanggan: {booking.customerName}</p>
      <p>Layanan: {booking.serviceName}</p>
      <p>Staf: {booking.staffName}</p>
      <p data-testid="detail-price">Tarif: {formattedPrice}</p>
      <p data-testid="detail-status">Status: {booking.status}</p>
      <Link to="/bookings">Kembali</Link>
    </article>
  );
}
```

### Langkah 5 · Rangkai pohon rute dan route-based lazy loading (`src/router.tsx`)

File `src/router.tsx` memisahkan deklarasi pohon rute (`createAppRoutes()`) dari instansiasi browser router. Rute indeks `'/'` langsung mengarahkan pengguna ke `'/bookings'` memakai fungsi `redirect` di dalam `loader`, sehingga kita tidak perlu me-render komponen `<Navigate />` tambahan hanya untuk mengalihkan halaman.

```tsx
// File: src/router.tsx
import { redirect, type RouteObject } from 'react-router';
import { bookingsAction, bookingsLoader, BookingsPage } from './routes/bookings-page.tsx';
import { ConsoleErrorBoundary, ConsoleLayout } from './routes/console-layout.tsx';

function StaffOverviewPage() {
  return (
    <section aria-label="Jadwal Staf">
      <h2>Jadwal Staf Cabang</h2>
      <p>Staf aktif hari ini: Andi (10:00–18:00 WIB) dan Rina (09:00–17:00 WIB).</p>
    </section>
  );
}

export function createAppRoutes(): RouteObject[] {
  return [
    {
      path: '/',
      element: <ConsoleLayout />,
      errorElement: <ConsoleErrorBoundary />,
      HydrateFallback: () => <p>Memuat konsol...</p>,
      children: [
        {
          index: true,
          loader: () => redirect('/bookings'),
        },
        {
          path: 'bookings',
          loader: bookingsLoader,
          action: bookingsAction,
          element: <BookingsPage />,
        },
        {
          path: 'bookings/:bookingId',
          lazy: async () => {
            const mod = await import('./routes/booking-detail-page.tsx');
            return {
              loader: mod.loader,
              Component: mod.Component,
            };
          },
        },
        {
          path: 'staff',
          element: <StaffOverviewPage />,
        },
      ],
    },
  ];
}
```

### Langkah 6 · Tulis pengujian integrasi lintas rute (`test/routing.test.tsx`)

Karena `createAppRoutes()` terpisah dari `createBrowserRouter`, pengujian integrasi dengan [Vitest](../../../05-lampiran/glosarium.md#vitest), [Happy DOM](../../../05-lampiran/glosarium.md#happy-dom), dan [Testing Library](../../../05-lampiran/glosarium.md#testing-library) dapat menyuntikkan array rute yang persis sama ke `createMemoryRouter`. Kita dapat mensimulasikan URL awal (`initialEntries`), mengklik tombol submit `<Form>`, memeriksa perubahan `router.state.location.search`, mengunduh lazy route detail, dan memverifikasi tampilan 404 pada `ConsoleErrorBoundary`.

```tsx
// File: test/routing.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetBookingStore } from '../src/domain/booking-data.ts';
import { createAppRoutes } from '../src/router.tsx';

beforeEach(() => {
  resetBookingStore();
});

afterEach(() => {
  cleanup();
});

describe('Modul 05 React · React Router v8, SearchParams, Loader/Action & Lazy Route', () => {
  it('merender nested Outlet, memfilter URL searchParams, dan menjalankan action check-in', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/bookings?status=waiting&staff=Andi'],
    });

    render(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(screen.getByText('Siti Rahma')).toBeTruthy();
    });
    expect(screen.getByText('Dewi Lestari')).toBeTruthy();
    expect(screen.queryByText('Budi Santoso')).toBeNull();

    // Uji aksi check-in melalui React Router Form + Action
    await user.click(screen.getByRole('button', { name: 'Check-in BK-101' }));
    await waitFor(() => {
      expect(screen.queryByText('Siti Rahma')).toBeNull();
    });
    expect(router.state.location.search).toBe('?status=waiting&staff=Andi');

    // Reset filter ke Semua melalui dropdown status
    await user.selectOptions(screen.getByLabelText('Filter status'), 'all');
    await waitFor(() => {
      expect(screen.getByText('Siti Rahma')).toBeTruthy();
    });
    expect(router.state.location.search).toBe('?staff=Andi');
  });

  it('memuat lazy detail route dan menangkap HTTP 404 di ConsoleErrorBoundary', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/bookings'],
    });

    render(<RouterProvider router={router} />);
    await waitFor(() => {
      expect(screen.getByText('Siti Rahma')).toBeTruthy();
    });

    await user.click(screen.getByRole('link', { name: 'Siti Rahma' }));
    await waitFor(() => {
      expect(screen.getByText('Detail Booking BK-101')).toBeTruthy();
    });
    expect(screen.getByTestId('detail-price').textContent).toMatch(/Rp\s*85\.000/);

    // Navigasi ke ID tidak dikenal -> 404 ErrorBoundary
    const errorRouter = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/bookings/UNKNOWN'],
    });
    cleanup();
    render(<RouterProvider router={errorRouter} />);
    await waitFor(() => {
      expect(screen.getByTestId('route-error').textContent).toContain('HTTP 404');
    });
  });
});
```

### Menjalankan dan menguji

Buka PowerShell dari root repository lalu masuk ke direktori `kode/` modul ini. Jalankan instalasi, pemeriksaan tipe TypeScript 7, build produksi Vite 8, suite Vitest, dan skrip verifikasi `uji.ps1` yang juga menguji keempat solusi latihan sekaligus:

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\05-routing-dan-navigasi\kode
pnpm install
pnpm run typecheck
pnpm run build
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Saat menjalankan `pnpm run build`, amati output berkas di folder `dist/assets/`. Vite 8 memisahkan `booking-detail-page-*.js` (berukuran sekitar 0,9 KB pada proyek contoh ini) dari chunk utama `index-*.js`, membuktikan bahwa route-based lazy loading bekerja nyata di build produksi. Anda juga dapat menjalankan `pnpm run dev`, membuka `/bookings` di browser, memilih **Status: Menunggu** dan **Staf: Andi**, menekan `F5` untuk membuktikan filter bertahan dari URL, mengklik **Check-in BK-101** untuk melihat revalidasi otomatis, lalu mengunjungi `/bookings/UNKNOWN` guna menyaksikan `ConsoleErrorBoundary` menampilkan `HTTP 404: Not Found`.

Keluaran akhir yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 05 React).
```

## Konvensi & best practice production

Saat membawa pola routing ini dari contoh belajar ke codebase SaaS production yang melayani ratusan cabang, disiplin arsitektur berikut mencegah regresi halus maupun masalah UX:

- **Pisahkan array definisi rute (`createAppRoutes()`) dari `createBrowserRouter(...)`:** Memastikan entry produksi `src/main.tsx` dan test integrasi Vitest menggunakan peta rute yang persis sama sehingga perbedaan jalur produksi dan test tidak pernah terjadi.
- **Letakkan state yang layak dibagikan di URL, bukan di store global:** Filter tabel, kata kunci pencarian, urutan sorting, tab aktif, dan nomor halaman hampir selalu lebih tepat tinggal di `URLSearchParams`. Simpan di Zustand atau Context hanya state sementara seperti status modal yang sedang dibuka atau draft yang belum di-submit.
- **Teruskan `request.signal` ke setiap panggilan HTTP di dalam `loader`:** Ketika pengguna mengklik tiga tautan berbeda secara beruntun dalam waktu singkat, React Router otomatis memicu `abort` pada sinyal navigasi yang dibatalkan. Meneruskan `signal` ke `fetch` mencegah pemborosan server dan memblokir race condition dari respons lambat.
- **Kembalikan `throw new Response(..., { status })` untuk error HTTP domain:** Jangan melempar string mentah atau mengembalikan `null` diam-diam dari `loader`. Melempar objek `Response` memungkinkan `errorElement` membedakan 404 (data tidak ada), 403 (akses cabang ditolak), dan 500 (gangguan server) secara presisi.
- **Pasang `HydrateFallback` dan prop `end` secara konsisten:** `HydrateFallback` di rute root menghilangkan kedipan kosong serta peringatan runtime saat inisialisasi `loader`/`lazy`, sedangkan prop `end` pada `<NavLink>` menjaga atribut aksesibilitas `aria-current="page"` selalu akurat di seluruh hierarki menu.
- **Siapkan rute catch-all (`path: '*'`) untuk URL tak dikenal:** Selain menangani ID tidak valid pada `bookings/:bookingId`, aplikasi production sebaiknya mendaftarkan rute wildcard `path: '*'` di dalam shell layout yang melempar `Response` 404 agar pengguna yang salah mengetik `/bookigns` tetap mendapatkan halaman panduan ramah dengan navigasi kembali ke menu utama.
- **Pantau ukuran chunk rute di CI:** Gunakan batas [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di pipeline build agar penambahan library besar secara tidak sengaja ke file router utama langsung terdeteksi sebelum di-merge.

> [!IMPORTANT]
> **Di production:** meletakkan SPA `<RouterProvider>` pada web server statis seperti Nginx, Caddy, atau Cloudflare Pages tanpa aturan fallback rewrite (`try_files $uri /index.html;` di Nginx) akan menghasilkan HTTP `404` langsung dari server file statis ketika pengguna membuka tautan dalam `/bookings/BK-101` secara langsung atau menekan `F5`! Di localhost masalah ini tidak terlihat karena dev server Vite otomatis mengembalikan `index.html`. Pastikan konfigurasi server static Anda selalu mengarahkan seluruh rute non-aset (kecuali `/assets/*` dan `/api/*`) ke `index.html` dengan header `Cache-Control: no-cache` untuk `index.html` sementara aset ber-hash di-cache jangka panjang (`immutable`).

## Kesalahan umum (anti-pattern)

### 1. Menggandakan `useSearchParams` ke dalam `useState`

Menyalin isi query parameter ke state lokal komponen terlihat praktis saat baru belajar, tetapi langsung memutus sinkronisasi dengan tombol Back/Forward browser:

```tsx
// File: src/routes/bookings-page.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenBookingsFilter() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState(searchParams.get('status') ?? 'all');
  return <select value={status} onChange={(e) => setStatus(e.target.value)} />;
}
```

Akibatnya: saat pengguna mengklik tombol **Back**, menekan tautan reset menu di header, atau menempelkan URL dengan parameter baru, `useState` tidak diinisialisasi ulang sehingga dropdown tetap membeku pada nilai lama sementara data di bawahnya berubah mengikuti URL.

Perbaikannya: baca `query.status` langsung dari `useLoaderData()` (atau `parseBookingSearch(searchParams)`), lalu perbarui hanya lewat `setSearchParams(next)` seperti di `kode/src/routes/bookings-page.tsx`.

### 2. Mengimpor halaman berat secara sinkron di file router utama

Menulis static `import` untuk semua halaman aplikasi di bagian atas `src/router.tsx` menggagalkan pemisahan chunk rute yang diharapkan dari Vite 8:

```tsx
// File: src/router.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
import { HugeAnalyticsPage } from './routes/huge-analytics.tsx';

const brokenRoutes = [{ path: '/analytics', element: <HugeAnalyticsPage /> }];
```

Akibatnya: meskipun resepsionis tidak pernah membuka halaman analitik, browser tetap dipaksa mengunduh dan mem-parse seluruh library grafik maupun ekspor laporan saat pertama kali masuk ke papan antrean. Ini menurunkan metrik kecepatan muat awal dan menghabiskan kuota data staf di jaringan mobile cabang.

Perbaikannya: gunakan properti `lazy` asinkron dengan dynamic `import('./routes/huge-analytics.tsx')` sehingga bundler memecahnya menjadi chunk terpisah yang baru diminta saat rute benar-benar dikunjungi.

### 3. Melupakan prop `end` pada `<NavLink>` rute induk atau indeks

Membuat tautan menu beranda atau induk daftar tanpa `end` menyebabkan indikator aktif terus menyala di semua halaman anak:

```tsx
// File: src/routes/console-layout.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
<nav aria-label="Menu utama konsol">
  <NavLink to="/">Ringkasan</NavLink>
  <NavLink to="/bookings">Daftar Booking</NavLink>
</nav>
```

Akibatnya: saat pengguna berpindah ke `/bookings` atau `/bookings/BK-101`, tautan **Ringkasan** (`to="/"`) tetap memiliki `aria-current="page"` dan terlihat aktif bersamaan dengan **Daftar Booking**, membingungkan baik pengguna visual maupun teknologi screen reader.

Perbaikannya: selalu tambahkan prop `end` pada `<NavLink to="/" end>` dan pada tautan daftar yang memiliki sub-rute detail seperti `<NavLink to="/bookings" end>`.

### 4. Memakai `useEffect` untuk melakukan redirect setelah render atau fetch tanpa pembatalan

Sebagian developer membawa kebiasaan lama dengan me-render komponen halaman terlebih dahulu, lalu memanggil `navigate('/bookings')` di dalam `useEffect` saat rute indeks `/` dibuka:

```tsx
// File: src/router.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenIndexRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate('/bookings', { replace: true });
  }, [navigate]);
  return <p>Mengalihkan...</p>;
}
```

Akibatnya: pengguna mengalami kedipan satu frame tampilan "Mengalihkan...", serta menambah siklus render dan commit yang tidak perlu sebelum router akhirnya mengeksekusi `bookingsLoader`.

Perbaikannya: jalankan `loader: () => redirect('/bookings')` tepat pada objek rute indeks seperti di `kode/src/router.tsx`. Router langsung mengalihkan navigasi sebelum komponen apa pun sempat di-render.

> [!WARNING]
> **Jebakan:** di proyek React Router v8 baru, memasang paket `react-router-dom` versi v6 bersamaan dengan `react-router` v8 sering memicu error ganda Context di runtime (`useLocation() may be used only in the context of a <Router> component`) akibat adanya dua salinan instance Context router berbeda di dalam bundle! Pastikan hanya ada **satu** paket `react-router` (`8.5.4`) di `package.json`, hapus `react-router-dom` jika tidak lagi dibutuhkan, dan selalu impor `<RouterProvider>` dari `'react-router/dom'`.

## Di dunia nyata

Dalam operasional harian **AntreRapi Console**, sebuah platform SaaS booking multi-tenant yang melayani puluhan hingga ratusan cabang layanan dengan domain khusus seperti `salon-melati.antrerapi.test` dan `klinik-senja.antrerapi.test`, keputusan arsitektur routing terasa dampaknya pada setiap pergantian shift:

1. **Koordinasi meja depan dan supervisor cabang (`M1`).** Ketika antrean layanan populer menumpuk pada akhir pekan, staf meja depan cukup menyalin URL `/bookings?status=waiting&staff=Andi` dan mengirimkannya melalui grup operasional internal. Supervisor cabang yang membukanya dari laptop berbeda langsung melihat irisan antrean identik tanpa perlu mengetik ulang filter atau menjelaskan langkah klik satu per satu. Saat pelanggan tiba dan dikonfirmasi hadir, klik **Check-in** memicu `<Form method="post">` dan me-refresh daftar secara otomatis tanpa menghilangkan filter aktif di URL.
2. **Pemangkasan beban bundle di jaringan tablet resepsionis.** Banyak cabang hanya memakai perangkat tablet kelas menengah di jaringan seluler toko. Dengan memisahkan rute jarang dibuka—seperti halaman detail histori booking, formulir konfigurasi slot layanan kompleks, atau layar laporan omzet bulanan dalam Rupiah—memakai properti `lazy`, beban awal yang harus diunduh saat tablet baru dinyalakan tetap ringan sehingga papan check-in siap dipakai jauh lebih cepat.
3. **Pemulihan aman dari tautan kadaluarsa.** Setelah reservasi lama diarsipkan atau dipindahkan, staf terkadang masih mengklik tautan dari notifikasi chat minggu lalu. Karena `loader` secara disiplin melempar `Response` 404 dan ditangkap `ConsoleErrorBoundary`, staf mendapatkan pesan error jelas beserta tombol satu klik kembali ke **Daftar Booking** tanpa pernah menemui layar putih kosong yang menghentikan pelayanan pelanggan.

## Latihan

Empat latihan di bawah tersedia lengkap dengan implementasi referensi dan unit test **Vitest 5** pada direktori `solusi/latihan-1` hingga `solusi/latihan-4`. Kerjakan masing-masing tantangan secara mandiri terlebih dahulu sebelum membandingkannya dengan solusi referensi.

1. **[Dasar] Parser & Serializer `URLSearchParams` (`solusi/latihan-1`)**: tulis fungsi `parseFilterParams` dan `buildFilterQuery` di `src/url-filter.ts` yang memvalidasi enum `status` (`'all' | 'waiting' | 'checked-in'`), melakukan `trim()` pada `staff`, menormalkan angka `page >= 1`, serta menghapus parameter bernilai default (`status=all`, `staff=""`, `page=1`) agar URL yang dibentuk selalu ringkas.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1` lulus serta membuktikan input rusak (`status=hack&staff=%20Andi%20&page=-5`) dipulihkan menjadi `{ status: 'all', staff: 'Andi', page: 1 }`, sedangkan `buildFilterQuery({ status: 'all', staff: '  ', page: 1 }).toString()` mengembalikan string kosong `''`.
2. **[Menengah] Nested Layout `<Outlet />` & `<NavLink>` (`solusi/latihan-2`)**: susun array rute bersarang `nestedConsoleRoutes` di `src/nested-console-routes.tsx` lengkap dengan `ShellLayout`, `<Outlet />`, rute indeks `'/'`, rute anak `'services'`, dan prop `end` pada tautan beranda agar indikator aktif tidak salah menyala di sub-halaman.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2` lulus serta memverifikasi bahwa saat berpindah dari `/` ke `/services`, atribut `aria-current` pada tautan `'Ringkasan'` berubah menjadi `null` sementara tautan `'Layanan'` bernilai `'page'`.
3. **[Menengah] Data `loader` & Mutasi `action` via `<Form>` (`solusi/latihan-3`)**: bangun fungsi factory `createQueueRoutes()` di `src/booking-loader-action.tsx` dengan closure state terisolasi `currentStatus`, `loader` pembaca status awal, dan `action` yang membaca `request.formData()` untuk memproses submit `<Form method="post">` ber-intent `'check-in'`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3` lulus dengan simulasi `@testing-library/user-event` yang mengubah teks `queue-status` dari `'Status: waiting'` menjadi `'Status: checked-in'` hanya melalui klik tombol submit `<Form>` tanpa memanggil `useState`.
4. **[Tantangan] Route Lazy Loading & `ErrorBoundary` 404 (`solusi/latihan-4`)**: rancang `lazyDetailRoutes` di `src/lazy-detail-router.tsx` dan modul tujuan `src/lazy-detail-screen.tsx` yang memuat `loader` serta `Component` melalui properti `lazy`, menyertakan `HydrateFallback`, melempar `new Response(..., { status: 404, statusText: 'Not Found' })` untuk ID layanan di luar `Set(['SVC-1', 'SVC-2'])`, dan menampilkan pesan status lewat `errorElement`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4` lulus dengan dua verifikasi `createMemoryRouter`: rute `/services/SVC-1` me-render judul `'Layanan SVC-1'` dan rute `/services/NOPE` menampilkan `'HTTP 404'` pada elemen `err-box`.

## Ringkasan

- Perlakukan **URL (`URLSearchParams`) sebagai Single Source of Truth** untuk filter, pencarian, dan halaman aktif—jangan pernah menggandakannya ke `useState` terpisah yang rawan tidak sinkron saat tombol Back ditekan.
- Validasi setiap parameter URL sebagai input tidak tepercaya dan hapus kunci bernilai default agar tautan operasional tetap aman, bersih, dan kanonis; jangan menaruh data pribadi (UU PDP) di query string.
- Di **React Router v8**, impor primitif routing dari `'react-router'` dan `<RouterProvider>` dari `'react-router/dom'` saja tanpa memasang `react-router-dom` terpisah guna mencegah konflik dua instance Context.
- Pisahkan fungsi factory `createAppRoutes()` dari `createBrowserRouter` agar peta rute identik bisa dipakai ulang pada `createMemoryRouter` di pengujian integrasi Vitest 5.
- Gunakan **`loader`**, **`action` + `<Form>`**, **`redirect`**, dan properti **`lazy`** untuk menghilangkan waterfall fetch-on-render, memecah chunk bundle produksi Vite 8 per rute, serta menikmati revalidasi otomatis setelah mutasi.
- Selalu pasangkan `errorElement` dengan type guard `isRouteErrorResponse(error)` untuk menangani `throw new Response(..., { status: 404 })` secara terisolasi tanpa merobohkan seluruh shell navigasi.
- Pastikan aturan fallback SPA (`try_files $uri /index.html;` atau padanannya) aktif di server produksi agar refresh maupun akses langsung ke sub-URL tidak mengembalikan 404 dari web server.

## Referensi resmi

- [React Router Docs · Routing, Loaders, Actions & Lazy Routes](https://reactrouter.com/start/data/routing)
- [React Router Docs · `useSearchParams` & URL Search Params](https://reactrouter.com/api/hooks/useSearchParams)
- [TanStack Router Docs · Type-Safe Routing Overview](https://tanstack.com/router/latest/docs/framework/react/overview)
- [MDN Web Docs · `URLSearchParams`](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)
- [MDN Web Docs · History API](https://developer.mozilla.org/en-US/docs/Web/API/History_API)
- [Vite Docs · Code Splitting & Dynamic Import](https://vite.dev/guide/features.html#dynamic-import)

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Shell konsol menggunakan React Router v8 (`createBrowserRouter` + `<Outlet />` + `ErrorBoundary`) dengan impor tunggal `react-router` & `react-router/dom`, serta filter status/staf tersimpan utuh di URL `searchParams`.
- [ ] Halaman detail booking maupun formulir baru dimuat memakai route-based lazy loading dan teruji lintas rute melalui `createMemoryRouter` lengkap dengan skenario `HTTP 404`.
- [ ] Tautan navigasi utama memakai `<NavLink>` dengan prop `end` pada rute induk/daftar dan indikator aktif berbasiskan `aria-current="page"`.

---

← [04 · Dependency sharing & code reuse](../04-dependency-sharing-dan-code-reuse/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [06 · Forms & validasi kompleks](../06-forms-dan-validasi-kompleks/README.md) →
