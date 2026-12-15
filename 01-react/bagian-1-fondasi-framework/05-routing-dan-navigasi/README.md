# Modul 05 · Routing & navigasi

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [04 · Dependency sharing & code reuse](../04-dependency-sharing-dan-code-reuse/README.md)

Di sebuah aplikasi nyata **AntreRapi Console**, menyaring daftar antrean berdasarkan status dan staf tidak boleh hanya tinggal di dalam `useState` memori komponen; begitu resepsionis me-refresh halaman atau menyalin tautan untuk dikirim ke supervisor cabang, seluruh filter dan halaman detail yang sedang dibuka seharusnya pulih seketika dari alamat URL. Modul ini membekali Anda pola **URL sebagai Single Source of Truth** dengan `URLSearchParams`, arsitektur **React Router v8** (`react-router` dan `react-router/dom`) meliputi nested `<Outlet />`, `loader` dan `action` berbasis `<Form>`, **route-based lazy loading**, penanganan `ErrorBoundary` 404, serta perbandingan objektif dengan TanStack Router dan panduan migrasi dari `react-router-dom` v6.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Menyimpan filter daftar, pencarian, dan halaman aktif ke dalam query parameter URL (`useSearchParams`) sehingga tautan halaman konsisten dibagikan dan tahan refresh.
2. Menyusun rute bersarang menggunakan `<Outlet />`, `<NavLink>`, `loader`, `action` + `<Form>`, serta `errorElement` dengan `isRouteErrorResponse` pada React Router v8 (`react-router` & `react-router/dom`).
3. Menerapkan **[code splitting](../../../05-lampiran/glosarium.md#code-splitting)** berbasis rute memakai properti `lazy` agar chunk halaman detail hanya diunduh ketika benar-benar dibuka.
4. Membandingkan trade-off antara React Router v8 dan TanStack Router type-safe, serta memigrasikan kode lama `react-router-dom` v6 ke `react-router` v8 tanpa kebingungan ekspor paket.

## Konsep

### Masalah yang diselesaikan

Tanpa sistem routing yang terstruktur di atas URL, dua masalah besar segera menghambat operasional konsol **AntreRapi**:

1. **State URL dan tampilan terputus:** Bila status filter (`waiting` vs `checked-in`) dan nama staf hanya disimpan di `useState`, menekan tombol Back browser justru melempar pengguna keluar dari aplikasi alih-alih kembali ke saringan sebelumnya, dan menempelkan tautan ke chat tim selalu membuka daftar default kosong.
2. **Waterfall render → fetch dan ukuran bundle awal gemuk:** Mengimpor seluruh halaman detail, grafik laporan, dan pengaturan cabang di file `App.tsx` menyebabkan pengguna meja depan yang hanya membuka papan antrean harus mengunduh seluruh JavaScript aplikasi, lalu menunggu komponen mount sebelum mulai memanggil `fetch` data di `useEffect`.

### URL sebagai Single Source of Truth (`URLSearchParams`)

Aturan emas merancang daftar berfilter dan tabel paginasi: **jangan menggandakan state URL ke `useState`!** Cukup baca langsung dari `URLSearchParams`, sanitasi nilai mentahnya (karena pengguna bebas menyunting teks apa pun di address bar browser), lalu tulis kembali ke URL dengan `setSearchParams(...)` saat kontrol filter diubah. Nilai default (`status=all`, `staff=""`, `page=1`) sebaiknya dihapus dari query string supaya URL tetap ringkas dan kanonis. Ketika pengguna membagikan URL `/bookings?status=waiting&staff=Andi` ke rekan shift berikutnya, server statis menyajikan `index.html` yang sama, lalu router langsung menjalankan `bookingsLoader` dengan parameter tersebut sehingga layar pulih identik tanpa langkah ekstra.

Amati parser deterministik di `kode/src/domain/booking-data.ts`:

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

### React Router v8: nested `<Outlet />`, `loader`, `action`, & route-based lazy loading

Mulai v7 hingga **React Router v8 (`8.5.4`)**, paketnya disederhanakan menjadi satu dependensi `react-router`: simbol inti (`NavLink`, `Outlet`, `Form`, `createBrowserRouter`, `createMemoryRouter`, `useLoaderData`) diimpor dari `'react-router'`, sedangkan komponen DOM seperti `<RouterProvider />` diimpor dari `'react-router/dom'`.

Alur navigasi Data Router di React Router v8 memutus waterfall fetch-on-render karena pengambilan data (`loader`) dan pengunduhan kode rute (`lazy`) berjalan serempak sebelum layar digambar:

```mermaid
flowchart LR
    NAV["Klik Link /bookings/BK-101"] --> MATCH["Cocokkan Route & Param"]
    MATCH --> LAZY["Unduh Chunk Lazy & Jalankan loader Paralel"]
    LAZY -->|200 OK| RENDER["Render <Outlet /> + BookingDetailPage"]
    LAZY -->|throw Response 404| ERR["Render ConsoleErrorBoundary"]
    ACT["Submit <Form method='post'>"] --> RUN_ACT["Eksekusi bookingsAction"]
    RUN_ACT --> REVAL["Revalidasi Otomatis Semua loader Aktif"]
```

Amati layout induk dengan `<NavLink>`, `<Outlet />`, dan `ConsoleErrorBoundary` di `kode/src/routes/console-layout.tsx`:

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

Selanjutnya, perhatikan bagaimana `kode/src/routes/bookings-page.tsx` membaca parameter URL langsung di dalam `bookingsLoader`, mengeksekusi mutasi check-in lewat `bookingsAction` + `<Form method="post">`, dan memperbarui `searchParams` URL tanpa menyalin state ke `useState`:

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

Untuk memecah bundle halaman detail `/bookings/:bookingId` secara otomatis saat `vite build`, kita mendaftarkan properti `lazy` pada `kode/src/router.tsx` (dan menggunakan `HydrateFallback` pada rute akar). Amati pula implementasi halaman tujuan di `kode/src/routes/booking-detail-page.tsx` yang mengekspor `loader` dan `Component` secara terpisah sehingga keduanya otomatis masuk ke chunk terpisah saat di-import dinamis:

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

Mengapa pola `loader` + `action` React Router v8 ini jauh lebih bersih dibanding pola klasik memanggil `fetch` di dalam `useEffect`? Pertama, ketika pengguna mengklik `<Link to="/bookings/BK-101">`, pengunduhan kode komponen dan eksekusi `loader` langsung berjalan paralel sebelum halaman berpindah—bukan menunggu komponen selesai mount baru menembak API (waterfall). Kedua, ketika form `<Form method="post">` di `BookingsPage` dikirim, React Router mengeksekusi `bookingsAction`, lalu otomatis me-revalidate semua `loader` yang aktif di layar sehingga daftar booking ter-update serentak tanpa Anda perlu menyinkronkan cache manual. Ketiga, bila suatu parameter ID salah, melempar `new Response(..., { status: 404 })` memicu `ConsoleErrorBoundary` di level rute terkait tanpa mematahkan menu navigasi di `ConsoleLayout`.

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

### Membandingkan React Router v8 vs TanStack Router

Banyak tim React SPA menanyakan kapan memakai **React Router v8** versus **TanStack Router**:

| Aspek | React Router v8 | TanStack Router |
|---|---|---|
| Type safety URL & `searchParams` | Memerlukan konvensi parser manual (`parseBookingSearch`) | Type-safe penuh dari akar hingga `search` & `params` dengan skema Zod |
| Ekosistem & migrasi legacy | Jalur upgrade langsung dari `react-router-dom` v6 | Membutuhkan penulisan ulang definisi rute dan file-based Vite plugin |
| Integrasi mutasi & loader | Bawaan `loader`, `action`, `<Form>`, `ErrorBoundary` | Loader bawaan + sangat serasi dipasangkan dengan TanStack Query |

Pilih **React Router v8** bila tim Anda menginginkan konvensi standar industri yang ringan, pola `loader`/`action` sederhana, atau sedang memigrasikan aplikasi `react-router-dom` yang sudah ada. Pertimbangkan **TanStack Router** untuk aplikasi dashboard sangat kompleks yang mewajibkan validasi skema `searchParams` terketik otomatis di puluhan rute sekaligus.

### Legacy Bridge Note

Bila Anda masuk ke proyek React yang masih memakai **`react-router-dom` v5 atau v6**, perhatikan langkah migrasi modern menuju React Router v8 (`8.5.4`):

- **Satukan impor dari `react-router-dom` menjadi `react-router` dan `react-router/dom`:** Jangan lagi memasang paket `react-router-dom` terpisah untuk aplikasi v7/v8 baru.
- **Gantikan `<Switch>` (v5) / `<BrowserRouter><Routes>` tanpa Data Router menjadi `createBrowserRouter` + `RouterProvider`:** Menggunakan `createBrowserRouter` membuka fitur `loader`, `action`, `errorElement`, dan route-based `lazy` (`splitRouteModules`), serta membuat pengujian test jauh lebih bersih dengan `createMemoryRouter`.

## Praktik

Project `kode/` modul 05 mendemonstrasikan routing konsol **AntreRapi** menggunakan `createBrowserRouter` di `src/main.tsx` dan `createMemoryRouter` di `test/routing.test.tsx`.

### Langkah 1 · Jalankan build produksi dan amati chunk lazy terpisah

```powershell
Set-Location .\01-react\bagian-1-fondasi-framework\05-routing-dan-navigasi\kode
pnpm install
pnpm run build
```

Perhatikan output `vite build`: Vite 8 otomatis memisahkan `booking-detail-page-*.js` menjadi file chunk terpisah dari `index-*.js` berkat properti `lazy` pada `src/router.tsx`.

### Langkah 2 · Jalankan dev server & uji filter URL di browser

```powershell
pnpm run dev
```

Buka browser, ubah dropdown **Status** ke **Menunggu** dan **Staf** ke **Andi**, amati URL berubah menjadi `/bookings?status=waiting&staff=Andi`. Tekan **Refresh (`F5`)** di browser untuk membuktikan hasil saringan bertahan utuh, klik tombol **Check-in** untuk melihat revalidasi otomatis, lalu klik tautan nama pelanggan untuk masuk ke halaman detail lazy. Coba juga arahkan URL ke `/bookings/UNKNOWN` untuk melihat tampilan `ConsoleErrorBoundary` (`HTTP 404`).

### Langkah 3 · Eksekusi typecheck, Vitest `createMemoryRouter`, dan `uji.ps1`

```powershell
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh skenario filter URL, mutasi `<Form>`, lazy route, 404 error boundary, serta empat latihan solusi lulus dengan keluaran akhir:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 05 React).
```

## Konvensi & best practice production

- **Pisahkan array definisi rute (`createAppRoutes()`) dari `createBrowserRouter(...)`:** Memungkinkan entry `src/main.tsx` memakai `createBrowserRouter` sementara test integrasi Vitest menginjeksikan rute yang persis sama ke `createMemoryRouter(..., { initialEntries: [...] })`.
- **Simpan state yang layak dibagikan di URL, jangan di global store:** Filter tabel, kata kunci pencarian, tab aktif, dan nomor halaman hampir selalu lebih tepat tinggal di `URLSearchParams` daripada Zustand atau Context.
- **Jangan melempar string mentah atau gagal diam-diam di dalam `loader`:** Kembalikan `throw new Response(..., { status: 404 })` untuk kasus entitas tidak ditemukan agar `isRouteErrorResponse(error)` di `errorElement` menampilkan halaman pemulihan terstruktur.
- **Sediakan `HydrateFallback` pada rute root bila memakai `lazy` atau `loader` asinkron:** Mencegah layar berkedip kosong dan menghilangkan peringatan runtime React Router saat inisialisasi router.
- **Pasang prop `end` pada `<NavLink>` rute induk atau indeks:** Menghindari tautan "Daftar Booking" atau "Beranda" terus terlihat aktif ketika pengguna sebenarnya sedang membuka sub-halaman di bawahnya. `<NavLink>` otomatis menambahkan atribut standar aksesibilitas `aria-current="page"` pada tautan aktif, yang jauh lebih aman dipakai sebagai selector CSS (`nav a[aria-current='page']`) maupun assertion pengujian daripada menebak nama class visual.

> [!IMPORTANT]
> **Di production:** meletakkan `<RouterProvider>` pada server static SPA seperti Nginx atau Cloudflare Pages tanpa aturan fallback rewrite (`try_files $uri /index.html;` di Nginx) akan menghasilkan HTTP `404` langsung dari server file statis ketika pengguna membuka langsung `/bookings/BK-101` atau menekan `F5`! Pastikan konfigurasi server static Anda selalu mengembalikan `index.html` untuk seluruh rute non-aset agar React Router dapat mengambil alih di browser.

## Kesalahan umum (anti-pattern)

### 1. Menggandakan `useSearchParams` ke dalam `useState` sehingga URL dan UI cepat tidak sinkron

Menyalin isi `searchParams.get('status')` ke `useState` memutus manfaat tombol Back browser:

```tsx
// File: src/routes/bookings-page.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
function BrokenBookingsFilter() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState(searchParams.get('status') ?? 'all'); // Membeku saat user menekan tombol Back browser!
  return <select value={status} onChange={(e) => setStatus(e.target.value)} />;
}
```

Akibatnya: ketika pengguna menekan tombol Back/Forward di browser atau mengklik menu navigasi untuk me-reset query string, nilai `status` di `useState` tetap tertahan pada nilai lama.

Perbaikannya: baca `query.status` langsung dari `useLoaderData()` atau `parseBookingSearch(searchParams)` dan perbarui via `setSearchParams(...)` seperti pada `kode/src/routes/bookings-page.tsx`.

### 2. Mengimpor semua halaman berat secara sinkron di file router

Menulis `import { HugeReportPage } from './huge-report'` di atas berkas `router.tsx` menggagalkan pemisahan chunk rute:

```tsx
// File: src/router.tsx (salah)
// Pseudo-code, tidak untuk dijalankan
import { HugeAnalyticsPage } from './routes/huge-analytics'; // Memaksa library grafik 300 KB ikut diunduh di layar login!

const brokenRoutes = [{ path: '/analytics', element: <HugeAnalyticsPage /> }];
```

Akibatnya: seluruh pengguna yang hanya ingin melakukan check-in harian di halaman awal ikut terbebani waktu unduh serta parse JavaScript milik halaman lain.

Perbaikannya: gunakan properti `lazy` asinkron pada objek rute sehingga Vite 8 memecahnya menjadi chunk terpisah yang baru diunduh saat rute dikunjungi.

> [!WARNING]
> **Jebakan:** di proyek React Router v8 dengan `package.json` baru, memasang `react-router-dom` versi v6 bersamaan dengan `react-router` v8 sering memicu error ganda Context di runtime (`useLocation() may be used only in the context of a <Router> component`) akibat dua salinan instance router! Pastikan hanya ada **satu** paket `react-router` (`8.5.4`) dan impor `<RouterProvider>` dari `'react-router/dom'`.

## Di dunia nyata

- **Konsol operasional cabang (`AntreRapi`):** Staf meja depan dapat menyalin URL filter antrean spesialis aktif (`/bookings?status=waiting&staff=Andi`) lalu mengirimkannya via pesan internal; cabang penerima langsung melihat daftar antrean identik saat tautan dibuka (`M1`).
- **Optimasi waktu muat aplikasi enterprise:** Pemisahan modul halaman analitik dan laporan ekspor menggunakan route `lazy` memangkas ukuran bundle awal hingga puluhan persen tanpa mengubah satu baris komponen UI pun.

## Latihan

Empat latihan di bawah tersedia lengkap dengan implementasi referensi dan unit test **Vitest 5** pada `solusi/latihan-1` hingga `solusi/latihan-4`. Selesaikan secara mandiri terlebih dahulu sebelum memeriksa solusi.

1. **[Dasar] Parser & Serializer `URLSearchParams` (`solusi/latihan-1`)**: tulis `parseFilterParams` dan `buildFilterQuery` di `src/url-filter.ts` yang memvalidasi enum `status`, menormalkan angka `page >= 1`, serta menghapus parameter bernilai default agar URL tetap ringkas.
   - *Kriteria selesai:* `tsc --noEmit` dan `vitest run` di `solusi/latihan-1` memastikan input rusak (`?status=hack&page=-5`) otomatis pulih ke nilai aman `{ status: 'all', page: 1 }`.
2. **[Menengah] Nested Layout `<Outlet />` & `<NavLink>` (`solusi/latihan-2`)**: susun rute bersarang `nestedConsoleRoutes` di `src/nested-console-routes.tsx` dengan prop `end` pada rute indeks serta verifikasi pergantian atribut `aria-current="page"` via `createMemoryRouter`.
   - *Kriteria selesai:* test `solusi/latihan-2` memastikan berpindah ke `/services` menonaktifkan `aria-current` pada tautan `'Ringkasan'` dan mengaktifkannya pada `'Layanan'`.
3. **[Menengah] Data `loader` & Mutasi `action` via `<Form>` (`solusi/latihan-3`)**: bangun `createQueueRoutes()` di `src/booking-loader-action.tsx` yang memuat status awal lewat `loader`, menandai booking hadir saat `<Form method="post">` dikirim ke `action`, dan otomatis me-refresh tampilan UI.
   - *Kriteria selesai:* test `@testing-library/user-event` di `solusi/latihan-3` berhasil mengubah status `'waiting'` menjadi `'checked-in'` hanya melalui submit `<Form>`.
4. **[Tantangan] Route Lazy Loading & `ErrorBoundary` 404 (`solusi/latihan-4`)**: rancang `lazyDetailRoutes` pada `src/lazy-detail-router.tsx` yang mengunduh `lazy-detail-screen.tsx` via `lazy`, melempar `Response` 404 untuk ID tak dikenal, dan menampilkannya lewat `errorElement`.
   - *Kriteria selesai:* test `solusi/latihan-4` meloloskan pemuatan rute `/services/SVC-1` serta menangkap `'HTTP 404'` pada rute `/services/NOPE`.

## Ringkasan

- Jadikan **URL (`URLSearchParams`) sebagai Single Source of Truth** untuk filter, pencarian, dan halaman aktif—jangan menggandakannya ke `useState` terpisah.
- Di **React Router v8**, impor primitif routing dari `'react-router'` dan `<RouterProvider>` dari `'react-router/dom'`, lalu pisahkan `createAppRoutes()` agar identik dipakai `createBrowserRouter` maupun `createMemoryRouter`.
- Manfaatkan **`loader`**, **`action` + `<Form>`**, **`errorElement`**, dan properti **`lazy`** untuk mengambil data serta memecah chunk JavaScript secara paralel per rute.
- Pastikan aturan fallback `index.html` di server file statis (seperti Nginx) sudah aktif agar navigasi langsung ke sub-URL pada SPA tidak memicu `404` dari server web.

## Referensi resmi

- [React Router Docs · Routing, Loaders, Actions & Lazy Routes](https://reactrouter.com/start/data/routing)
- [React Router Docs · `useSearchParams` & URL Search Params](https://reactrouter.com/api/hooks/useSearchParams)
- [TanStack Router Docs · Type-Safe Routing Comparison](https://tanstack.com/router/latest/docs/framework/react/overview)
- [MDN Web Docs · `URLSearchParams`](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Shell konsol menggunakan React Router v8 (`createBrowserRouter` + `<Outlet />` + `ErrorBoundary`) dan filter status/staf tersimpan utuh di URL `searchParams`.
- [ ] Halaman detail booking maupun formulir baru dimuat memakai route-based lazy loading dan teruji lintas rute melalui `createMemoryRouter`.

---

← [04 · Dependency sharing & code reuse](../04-dependency-sharing-dan-code-reuse/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [06 · Forms & validasi kompleks](../06-forms-dan-validasi-kompleks/README.md) →
