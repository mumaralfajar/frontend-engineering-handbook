# Modul 15 · Testing piramida: unit, komponen & integrasi

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md), [Testing Trophy](../../../05-lampiran/glosarium.md#testing-trophy), [Testing Library](../../../05-lampiran/glosarium.md#testing-library), [MSW](../../../05-lampiran/glosarium.md#msw), Node.js `>= 26`, dan pnpm `>= 10`

Menulis puluhan test yang hanya memeriksa apakah fungsi mock dipanggil atau mencari elemen lewat `container.querySelector('.btn-primary')` menghasilkan test suite yang rapuh saat refactor sekaligus gagal menangkap bug nyata di browser. Sebaliknya, menyusun test mengikuti **Testing Trophy** memastikan setiap lapisan—dari logika tarif integer Rupiah murni, custom hook, integrasi UI dengan [MSW 3](../../../05-lampiran/glosarium.md#msw) dan [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query), hingga audit aksesibilitas otomatis **`axe-core`**—memberikan keyakinan rilis yang tinggi dengan waktu eksekusi cepat.

Modul ini membedah secara mendalam strategi pengujian aplikasi React 19.3 pada domain AntreRapi Console (`*.antrerapi.test`) menggunakan **Vitest 5**, **React Testing Library + `user-event`** berbasis peran [ARIA](../../../05-lampiran/glosarium.md#aria) dan label aksesibel, simulasi kegagalan jaringan `409 Conflict` maupun `500 Internal Server Error` dengan `server.use` di **MSW 3**, pengujian custom hook memakai `renderHook`, serta audit kepatuhan [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 otomatis lewat **`axe-core`** di lingkungan `jsdom`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan tanggung jawab serta trade-off biaya-kepercayaan antara lapisan static analysis (TypeScript 7 strict), unit test domain murni (`BR-02`), pengujian custom hook (`renderHook`), integration test komponen UI, dan end-to-end test ([Playwright](../../../05-lampiran/glosarium.md#playwright)) dalam model **Testing Trophy**.
2. Menulis query **React Testing Library** dan skenario interaksi **`user-event`** berbasis peran ARIA dan accessible name (`getByRole`, `getByLabelText`, `findByRole`) tanpa bergantung pada selector CSS maupun detail implementasi internal komponen.
3. Mengonfigurasi **MSW 3** (`setupServer`, `onUnhandledFrame: 'error'`, `server.use(..., { once: true })`, dan `server.resetHandlers()`) untuk mensimulasikan alur sukses, konflik RFC 9457 `409 Conflict`, gangguan `500 Internal Server Error`, serta pemulihan retry secara deterministik.
4. Menguji custom hook stateful seperti `useBookingFilter` dan `useQueuePagination` memakai `renderHook` serta `act`, sekaligus menentukan kapan sebuah hook lebih baik diuji langsung lewat komponen konsumennya.
5. Mengonfigurasi audit aksesibilitas DOM otomatis di Vitest memakai **`axe-core`** (`jsdom`), termasuk memahami batasan `jsdom` terhadap aturan visual seperti `color-contrast`.
6. Men-debug dan memperbaiki kegagalan isolasi test (test flaky akibat kebocoran handler MSW, state mock in-memory, cache TanStack Query, atau DOM yang belum dibersihkan) agar seluruh suite deterministik saat dijalankan berulang atau di pipeline CI.

---

## Konsep

```mermaid
flowchart BT
    A["Static Analysis (TypeScript 7 Strict)"] --> B["Unit Tests (Domain Murni Integer IDR BR-02)"]
    B --> C["Integration Tests (RTL + TanStack Query + MSW 3 + axe-core)"]
    C --> D["E2E Tests (Playwright di Browser Nyata - Modul 16)"]
```

### Masalah yang diselesaikan

Suite test frontend sering terjebak pada dua ekstrem. Ekstrem pertama menguji detail implementasi—state internal komponen, selector CSS `ul > li > div > button`, atau snapshot JSX raksasa—sehingga setiap refactor markup langsung mematahkan puluhan test walau perilaku bagi pengguna tidak berubah. Ekstrem kedua mengganti `globalThis.fetch` dengan mock manual yang selalu mengembalikan JSON statis sehingga typo URL, method HTTP tertukar, header `Content-Type` hilang, `AbortSignal` terputus, atau kegagalan parsing `application/problem+json` lolos ke production.

**Testing Trophy** memecahkan kedua ekstrem itu dengan satu prinsip: uji komponen lewat DOM aksesibel dan interaksi pengguna nyata, serta uji integrasi jaringan lewat interceptor transport **MSW 3**. Refactor internal tetap aman, sedangkan regresi kontrak HTTP, state management, dan aksesibilitas langsung tertangkap sebelum tahap E2E.

### Model mental Testing Trophy dan alokasi biaya pengujian

Piramida klasik lahir ketika environment UI dan database lambat dijalankan. Di stack modern React 19, Vite 8, dan Vitest 5, nilai bisnis utama **AntreRapi Console** justru muncul dari kolaborasi antar-lapisan: `QueuePanel` memanggil `fetchQueue` lewat `useQuery`, menyaring hasil memakai `useBookingFilter`, menampilkan tarif lewat `formatRupiah`, lalu memicu `useMutation` untuk `POST /queue/:id/checkin` dan meng-invalidate cache query agar status berubah dari `MENUNGGU` menjadi `CHECKIN`.

| Lapisan | Contoh di AntreRapi Console | Kecepatan | Fokus Verifikasi | Batasan |
| --- | --- | --- | --- | --- |
| Static analysis | TypeScript 7 strict | Instan | Null-safety indeks, properti opsional ketat, syntax valid | Tidak memeriksa logika runtime maupun kontrak JSON |
| Unit test | `calculateServiceTotal`, `formatRupiah` (`BR-02`) | Sangat cepat (< ms) | Kalkulasi integer IDR, batas diskon, error domain | Tidak menjamin UI meneruskan parameter yang benar |
| Hook test (`renderHook`) | `useBookingFilter`, `useQueuePagination` | Cepat | Transisi state hook reusable, batas `1..totalPages`, reset | Tidak menguji ARIA role atau integrasi jaringan |
| Integration test | `QueuePanel` + `QueryClientProvider` + MSW 3 + `axe-core` | Cepat (ratusan ms–detik) | Alur fitur lengkap, `409`/`500`/retry, kontrak HTTP, a11y DOM | `jsdom` bukan browser nyata; tanpa layout & kontras piksel |
| End-to-end (E2E) | Playwright (Modul 16) | Lebih lambat | Alur lintas halaman, cookie HttpOnly, visual & kontras | Biaya maintenance tinggi untuk kombinasi edge case |

Porsi investasi terbesar diletakkan di **integration test** karena memberi rasio keyakinan tertinggi per baris test. Unit test tetap dipertahankan untuk logika domain kombinatorial (seperti diskon `0%`, `10%`, `100%`, penolakan desimal `120.5`, dan `Number.NaN`). Di bawahnya, **TypeScript 7 strict** berperan sebagai lapisan pertama: `noUncheckedIndexedAccess` mencegah akses indeks `undefined` (termasuk `params['id']`), `exactOptionalPropertyTypes` memaksa `...(signal ? { signal } : {})` agar properti opsional tidak diisi `undefined`, dan `erasableSyntaxOnly` menjaga kode tetap kompatibel dengan strip-types modern Vite 8 dan Node.js.

### Anatomi query berbasis aksesibilitas dan simulasi user-event

Prinsip [Testing Library](../../../05-lampiran/glosarium.md#testing-library) mendorong test berinteraksi layaknya pengguna manusia, termasuk pengguna keyboard dan screen reader. Saat memanggil `screen.getByRole('button', { name: 'Check-in AR-101' })`, `@testing-library/dom` menghitung implicit ARIA role dan accessible name: `<label htmlFor>` menghubungkan `'Cari pelanggan:'` ke role `'textbox'`, `<select>` menjadi `'combobox'`, `role="alert"` menjadi live region error, dan `<section aria-labelledby="queue-heading">` menjadi region landmark. Bila elemen sulit dicari dengan query aksesibel, besar kemungkinan markup komponen memang belum aksesibel.

Hierarki pemilihan query dari paling utama ke jalan terakhir adalah:

1. **Prioritas utama:** `getByRole` (dengan `name`), `getByLabelText` untuk input/select, `getByText` untuk konten non-interaktif, dan `getByDisplayValue`.
2. **Cadangan semantik:** `getByAltText` dan `getByTitle`.
3. **Escape hatch (`getByTestId`):** Hanya untuk elemen non-interaktif tanpa label teks unik, misalnya badge `<span data-testid="m15-status-AR-101">{item.status}</span>` yang nilainya berulang di banyak baris.

Pahami juga perbedaan tiga awalan query:

- **`getBy*`** sinkron dan langsung melempar error jika elemen tidak ada atau duplikat; pakai untuk elemen yang wajib sudah ter-render.
- **`queryBy*`** sinkron dan mengembalikan `null` jika tidak ada; pakai khusus untuk negative assertion seperti `expect(screen.queryByText(/Budi Santoso/)).toBeNull()`.
- **`findBy*`** asinkron (mengembalikan Promise) yang menunggu polling `waitFor` sampai timeout default; wajib dipakai untuk hasil fetch MSW, alert `409`, atau pemulihan `500`.

Untuk interaksi, selalu pakai **`userEvent.setup()`** (`await user.click(...)`, `await user.type(...)`) alih-alih `fireEvent`. `fireEvent` hanya menembakkan satu event DOM sintetis secara sinkron, sedangkan `user-event` mereproduksi urutan penuh browser (hover, pointerDown, focus, pointerUp, click, hingga keyDown/input/keyUp) sehingga lebih akurat menangkap handler rusak atau elemen berstatus `disabled`.

### Isolasi server state dan siklus hidup MSW 3

[MSW 3](../../../05-lampiran/glosarium.md#msw) (`msw/node`) mencegat request pada layer transport Node.js sebelum keluar ke DNS atau TCP. Seluruh kode produksi—konstruksi URL, `encodeURIComponent(id)`, header `Accept`/`Content-Type`, `safeReadJson`, pemeriksaan `res.ok`, serta `AbortSignal`—dijalankan 100% apa adanya tanpa monkey-patch `globalThis.fetch`.

Pada MSW 3 (`3.0.11`), opsi **`onUnhandledFrame`** menggantikan `onUnhandledRequest` untuk menyatukan intercept frame jaringan (HTTP maupun WebSocket). Mengaktifkan `server.listen({ onUnhandledFrame: 'error' })` memastikan request liar yang belum terdaftar handler-nya langsung menggagalkan test secara eksplisit, bukan bocor diam-diam ke internet.

Saat test menyuntikkan error sementara via `server.use(..., { once: true })`, MSW 3 menempatkan handler tersebut di urutan terdepan lalu otomatis mencabutnya tepat setelah mencocokkan satu request pertama:

```mermaid
sequenceDiagram
    participant Test as "Vitest Test"
    participant UI as "QueuePanel (React 19)"
    participant TQ as "TanStack Query (retry: false)"
    participant MSW as "MSW 3 (setupServer)"
    Test->>MSW: "server.use(GET /queue -> 500, once: true)"
    Test->>UI: "render(QueuePanel)"
    UI->>TQ: "useQuery(['antrerapi', 'm15', 'queue'])"
    TQ->>MSW: "GET https://api.antrerapi.test/v1/queue"
    MSW-->>TQ: "500 Internal Server Error (override dicabut)"
    TQ-->>UI: "isError = true, pesan error 500"
    UI-->>Test: "findByRole('alert') menemukan 500"
    Test->>UI: "user.click('Coba lagi')"
    UI->>TQ: "queueQuery.refetch()"
    TQ->>MSW: "GET https://api.antrerapi.test/v1/queue"
    MSW-->>TQ: "200 OK (handler default queueHandlers)"
    UI-->>Test: "findByText(/Ayu Lestari/) lulus"
```

Di sinilah `retry: false` pada `QueryClient` khusus test menjadi vital. Default TanStack Query melakukan retry 3 kali dengan exponential backoff, sehingga kegagalan `{ once: true }` akan diam-diam terpulihkan sebelum UI sempat menampilkan `role="alert"` atau menguji tombol **Coba lagi**. Selain `500`, `src/mocks/queue-handlers.ts` memodelkan `409 Conflict` berformat [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details) (`application/problem+json`), preflight `OPTIONS`, serta `resetQueueDb()` agar mutasi antar-test tidak saling mencemari.

### Menguji custom hook dengan renderHook dan batas unit vs integrasi

Custom hook tidak bisa dipanggil di luar render React. `renderHook` dari `@testing-library/react` membungkus hook dalam harness minimal dan mengembalikan `result.current` terbaru. Setiap pemanggilan updater state (seperti `setStatusFilter` atau `resetFilters`) wajib dibungkus `act(() => ...)` agar React 19 menyelesaikan re-render dan perhitungan `useMemo` sebelum assertion dijalankan.

Gunakan `renderHook` untuk hook generik dan stateful lintas halaman yang punya banyak batas logika (seperti `useBookingFilter` dan `useQueuePagination`). Sebaliknya, hook yang hanya membungkus `useQuery` atau `useMutation` spesifik satu layar lebih efektif diuji langsung lewat integration test komponen konsumennya agar tidak menduplikasi test sekaligus memastikan state loading, disabled, dan alert benar-benar tersambung ke DOM.

### Audit aksesibilitas otomatis dengan axe-core di jsdom

Memanggil `await axe.run(container)` di Vitest mendeteksi regresi [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 sejak pull request: input tanpa `<label>`, tombol tanpa accessible name, lompatan hierarki heading, duplikasi `id`, atribut ARIA ilegal, dan landmark tidak valid. Itulah sebabnya test membungkus `QueuePanel` di dalam `<main><h1>Papan Antrean</h1><QueuePanel /></main>` agar konteks heading (`h1` lalu `h2`) dan landmark tervalidasi realistis.

Batasan utamanya terletak pada `jsdom` yang tidak memiliki rendering engine grafis sehingga tidak bisa menghitung kontras warna piksel nyata maupun mendeteksi overlap CSS. Karena itu `test/a11y-helper.ts` menonaktifkan aturan `'color-contrast': { enabled: false }` di Vitest dan menyerahkan audit kontras visual ke **Playwright** pada Modul 16. Memanggil `axe-core` langsung lewat helper 11 baris juga menghindari konflik peer dependency yang sering menimpa wrapper pihak ketiga seperti `vitest-axe` pada React 19.3 dan Vitest 5.

### Strategi deterministic test dan kontrak isolasi empat lapis

Test flaky umumnya berasal dari state yang terbawa lintas test. Suite di Modul 15 menerapkan empat lapis isolasi wajib:

1. **`QueryClient` baru per test (`createTestClient()`):** Dengan `queries.retry: false` dan `mutations.retry: false` agar cache maupun error tidak terbawa.
2. **`server.resetHandlers()` di `afterEach`:** Mencabut seluruh override `server.use` dari test sebelumnya.
3. **`resetQueueDb()` di `beforeEach`:** Mengembalikan salinan baru dari `INITIAL_QUEUE` agar mutasi check-in tidak bocor.
4. **`cleanup()` eksplisit di `afterEach`:** Karena `vite.config.ts` tidak mengaktifkan `globals: true`, RTL tidak menjalankan `cleanup()` otomatis sehingga node DOM sebelumnya akan menumpuk jika tidak dibersihkan manual.

Dipadukan dengan `clearMocks: true` dan `mockReset: true`, setiap test selalu mulai dari kondisi nol baik saat dijalankan terpisah, berurutan, maupun acak.

### Legacy Bridge Note

Codebase React era 2016–2020 lazim memakai **Jest + Enzyme** (`shallow()`) yang membaca state internal dan selector class CSS:

```tsx
// Pseudo-code legacy (Jest + Enzyme), tidak untuk dijalankan
const wrapper = shallow(<QueuePanel />);
expect(wrapper.find('.queue-row').length).toBe(2);
expect(wrapper.state('statusFilter')).toBe('SEMUA');
```

Pola ini tidak mendukung React 19 modern, menyembunyikan bug integrasi komponen anak, dan mengunci nama variabel internal. Tabel berikut merangkum jalur migrasinya:

| Aspek | Pola Legacy | Pola Modern (Modul 15) |
| --- | --- | --- |
| Test runner | Jest + config Babel terpisah | Vitest 5 (native Vite 8 & TypeScript 7) |
| Render & query | Enzyme `shallow()`, `wrapper.state()` | RTL `render()`, `getByRole`/`getByLabelText` |
| Interaksi | `wrapper.simulate('click')` | `userEvent.setup()` (`await user.click`) |
| Mock jaringan | `jest.spyOn(global, 'fetch')` | MSW 3 (`setupServer`, `onUnhandledFrame: 'error'`) |
| Aksesibilitas | Audit akhir rilis / `vitest-axe` lama | Helper `axe-core` langsung di `jsdom` |

Migrasikan secara bertahap: jalankan Vitest 5 + MSW 3 berdampingan, lalu tulis ulang test berbasis RTL setiap kali suatu fitur di-refactor sebelum menghapus file Enzyme lama.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m15-testing-pyramid`) memperagakan keempat lapisan pengujian pada satu aplikasi AntreRapi Console mini dengan dependensi React `19.3.1`, `@tanstack/react-query` `5.108.7`, Vite `8.4.2`, TypeScript `7.0.2`, Vitest `5.1.2`, `@testing-library/react` `16.3.3`, `@testing-library/user-event` `14.6.15`, MSW `3.0.11`, `jsdom` `31.3.0`, dan `axe-core` `4.14.1`.

| Berkas di `kode/` | Lapisan / Peran |
| --- | --- |
| `vite.config.ts` & `tsconfig.json` | Konfigurasi Vitest (`environment: 'jsdom'`, reset mock) & TypeScript 7 strict |
| `src/domain/pricing.ts` | Logika domain murni integer IDR (`BR-02`) dan formatter `Intl.NumberFormat('id-ID')` |
| `src/hooks/use-booking-filter.ts` | Custom hook filter status & pencarian teks antrean untuk diuji lewat `renderHook` |
| `src/api/queue-api.ts` | Klien HTTP `fetchQueue` dan `checkinQueueItem` dengan `AbortSignal` & pembacaan error aman |
| `src/mocks/queue-handlers.ts` | Handler MSW 3 (`GET /queue`, `POST /queue/:id/checkin`, `OPTIONS`) dan `resetQueueDb()` |
| `src/components/queue-panel.tsx` | Komponen UI terintegrasi TanStack Query dengan label, role ARIA, alert, dan tombol retry |
| `src/app.tsx` | Shell aplikasi dengan `QueryClientProvider` (`retry: false`) |
| `test/a11y-helper.ts` | Wrapper tipis `axe.run(container)` dengan `color-contrast` dinonaktifkan di `jsdom` |
| `test/testing-pyramid.test.tsx` | Suite terpadu unit, `renderHook`, integrasi MSW 3 (`409` & `500` retry), dan `axe-core` |

### Langkah 1 · Konfigurasi Vitest 5 & TypeScript 7 strict

Vitest 5 berbagi graf modul dan plugin `@vitejs/plugin-react` secara langsung dengan Vite 8 sehingga Anda tidak perlu memelihara transformasi Babel atau config terpisah. Lingkungan `jsdom` diaktifkan agar React Testing Library dan `axe-core` memiliki implementasi DOM di Node.js.

```typescript
// File: vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    clearMocks: true,
    mockReset: true,
  },
});
```

Konfigurasi `tsconfig.json` di `kode/tsconfig.json` mengaktifkan `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `verbatimModuleSyntax: true`, dan `erasableSyntaxOnly: true` sambil memasukkan direktori `src`, `test`, dan `vite.config.ts` agar kode test mendapat proteksi tipe seketat kode produksi.

### Langkah 2 · Unit murni domain integer IDR (`BR-02`)

Fungsi bisnis perhitungan tarif dan diskon adalah kandidat ideal untuk unit test karena tidak memiliki efek samping I/O maupun ketergantungan DOM. Perhatikan bahwa semua nominal disimpan sebagai integer Rupiah (bukan float), setiap input tidak valid langsung gagal cepat (fail-fast) dengan pesan error jelas, dan pemformatan tampilan dipusatkan pada `Intl.NumberFormat('id-ID', ...)` di fungsi terpisah `formatRupiah`.

```typescript
// File: src/domain/pricing.ts
export function calculateServiceTotal(
  baseRupiah: number,
  addonsRupiah: readonly number[],
  discountPercent = 0,
): number {
  if (!Number.isInteger(baseRupiah) || baseRupiah < 0) {
    throw new Error('Tarif dasar wajib integer IDR >= 0.');
  }
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new Error('Diskon harus antara 0% sampai 100%.');
  }

  let subtotal = baseRupiah;
  for (const addon of addonsRupiah) {
    if (!Number.isInteger(addon) || addon < 0) {
      throw new Error('Add-on wajib integer IDR >= 0.');
    }
    subtotal += addon;
  }

  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  return Math.max(0, subtotal - discountAmount);
}

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}
```

### Langkah 3 · Custom hook filter antrean (`useBookingFilter`)

Logika filter status (`'SEMUA' | 'MENUNGGU' | 'CHECKIN'`) dan pencarian bebas berdasarkan nama pelanggan, nama layanan, atau kode booking diekstraksi ke custom hook `useBookingFilter`. Pemisahan ini membuat hook dapat dipakai ulang di panel lain sekaligus memungkinkan pengujian transisi state dan `resetFilters` secara langsung memakai `renderHook`.

```typescript
// File: src/hooks/use-booking-filter.ts
import { useMemo, useState } from 'react';

export interface QueueItem {
  id: string;
  customerName: string;
  serviceName: string;
  totalRupiah: number;
  status: 'MENUNGGU' | 'CHECKIN';
}

export function useBookingFilter(items: readonly QueueItem[]) {
  const [statusFilter, setStatusFilter] = useState<'SEMUA' | 'MENUNGGU' | 'CHECKIN'>('SEMUA');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'SEMUA' && item.status !== statusFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.customerName.toLowerCase().includes(q) ||
        item.serviceName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, searchQuery]);

  function resetFilters() {
    setStatusFilter('SEMUA');
    setSearchQuery('');
  }

  return {
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    filteredItems,
    resetFilters,
  };
}
```

### Langkah 4 · Lapisan API HTTP dengan `AbortSignal` dan parsing error aman

Pada `src/api/queue-api.ts`, fungsi `safeReadJson` melindungi klien apabila server maupun proxy mengembalikan body non-JSON saat gangguan `500` atau `502`. Perhatikan pola `...(signal ? { signal } : {})` yang memenuhi `exactOptionalPropertyTypes: true` di TypeScript 7, serta `encodeURIComponent(id)` pada endpoint check-in agar karakter khusus tidak merusak struktur path URL.

```typescript
// File: src/api/queue-api.ts
import type { QueueItem } from '../hooks/use-booking-filter.ts';

export const API_BASE_URL = 'https://api.antrerapi.test/v1';

async function safeReadJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export async function fetchQueue(signal?: AbortSignal): Promise<readonly QueueItem[]> {
  const res = await fetch(`${API_BASE_URL}/queue`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    ...(signal ? { signal } : {}),
  });
  const payload = (await safeReadJson(res)) as { items?: QueueItem[]; detail?: string } | null;
  if (!res.ok) {
    throw new Error(payload?.detail ?? `Gagal memuat antrean (HTTP ${res.status}).`);
  }
  return payload?.items ?? [];
}

export async function checkinQueueItem(id: string): Promise<{ id: string; status: 'CHECKIN' }> {
  const res = await fetch(`${API_BASE_URL}/queue/${encodeURIComponent(id)}/checkin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const payload = (await safeReadJson(res)) as { detail?: string } | null;
  if (!res.ok) {
    throw new Error(payload?.detail ?? `Check-in ditolak (HTTP ${res.status}).`);
  }
  return { id, status: 'CHECKIN' };
}
```

### Langkah 5 · Handler deterministik MSW 3 dengan `resetQueueDb`

Mock handler di `src/mocks/queue-handlers.ts` mereplikasi kontrak server sungguhan: data antrean awal berisi nominal integer IDR, handler preflight `OPTIONS`, endpoint `GET /queue`, serta endpoint `POST /queue/:id/checkin` yang sengaja mengembalikan `409 Conflict` berformat Problem Details (`application/problem+json`) untuk kode `AR-102` dan memperbarui state `queueDb` ke `'CHECKIN'` untuk kode `AR-101`. Fungsi `resetQueueDb()` menyalin ulang setiap objek agar tidak ada mutasi lintas test.

```typescript
// File: src/mocks/queue-handlers.ts
import { http, HttpResponse } from 'msw';
import { API_BASE_URL } from '../api/queue-api.ts';
import type { QueueItem } from '../hooks/use-booking-filter.ts';

const INITIAL_QUEUE: readonly QueueItem[] = [
  {
    id: 'AR-101',
    customerName: 'Ayu Lestari',
    serviceName: 'Potong & Cuci Premium',
    totalRupiah: 155000,
    status: 'MENUNGGU',
  },
  {
    id: 'AR-102',
    customerName: 'Budi Santoso',
    serviceName: 'Creambath Aromaterapi',
    totalRupiah: 185000,
    status: 'MENUNGGU',
  },
];

let queueDb: QueueItem[] = INITIAL_QUEUE.map((row) => ({ ...row }));

export function resetQueueDb(): void {
  queueDb = INITIAL_QUEUE.map((row) => ({ ...row }));
}

export const queueHandlers = [
  http.options('https://api.antrerapi.test/*', () =>
    new HttpResponse(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    }),
  ),

  http.get(`${API_BASE_URL}/queue`, () => HttpResponse.json({ items: queueDb })),

  http.post(`${API_BASE_URL}/queue/:id/checkin`, ({ params }) => {
    const id = String(params['id'] ?? '');
    if (id === 'AR-102') {
      return HttpResponse.json(
        {
          type: 'https://antrerapi.test/errors/slot-conflict',
          title: 'Slot sudah terisi',
          status: 409,
          detail: '409 Konflik: slot AR-102 sudah terisi.',
        },
        { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }

    const found = queueDb.find((row) => row.id === id);
    if (found) {
      found.status = 'CHECKIN';
    }
    return HttpResponse.json({ id, status: 'CHECKIN' });
  }),
];
```

### Langkah 6 · Komponen `QueuePanel` aksesibel & shell `App`

Perhatikan bagaimana markup di `src/components/queue-panel.tsx` dirancang ramah pengguna sekaligus ramah pengujian tanpa trik tambahan: `<section aria-labelledby="queue-heading">` membentuk landmark terlabel, setiap kontrol filter punya pasangan `<label htmlFor>` dan `id` eksplisit, pesan loading memakai `role="status"`, pesan error query dan mutasi memakai `role="alert"`, setiap tombol check-in memiliki accessible name unik (`Check-in AR-101`, `Check-in AR-102`), dan `data-testid` hanya diletakkan pada badge teks status non-interaktif.

```tsx
// File: src/components/queue-panel.tsx
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { checkinQueueItem, fetchQueue } from '../api/queue-api.ts';
import { formatRupiah } from '../domain/pricing.ts';
import { useBookingFilter } from '../hooks/use-booking-filter.ts';

export function QueuePanel() {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);

  const queueQuery = useQuery({
    queryKey: ['antrerapi', 'm15', 'queue'],
    queryFn: ({ signal }) => fetchQueue(signal),
  });

  const {
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    filteredItems,
    resetFilters,
  } = useBookingFilter(queueQuery.data ?? []);

  const checkinMutation = useMutation({
    mutationFn: (id: string) => checkinQueueItem(id),
    onMutate: () => {
      setMutationError(null);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['antrerapi', 'm15', 'queue'] });
    },
    onError: (err) => {
      setMutationError(err instanceof Error ? err.message : 'Check-in gagal.');
    },
  });

  return (
    <section className="panel" aria-labelledby="queue-heading">
      <h2 id="queue-heading">Daftar antrean pelanggan</h2>

      <div className="toolbar">
        <label htmlFor="m15-search">Cari pelanggan:</label>
        <input
          id="m15-search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Nama atau kode"
        />

        <label htmlFor="m15-status">Status:</label>
        <select
          id="m15-status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'SEMUA' | 'MENUNGGU' | 'CHECKIN')
          }
        >
          <option value="SEMUA">SEMUA</option>
          <option value="MENUNGGU">MENUNGGU</option>
          <option value="CHECKIN">CHECKIN</option>
        </select>

        <button type="button" onClick={resetFilters}>
          Reset filter
        </button>
      </div>

      {queueQuery.isError ? (
        <div role="alert" className="error-banner">
          <p>{queueQuery.error instanceof Error ? queueQuery.error.message : 'Gagal memuat.'}</p>
          <button type="button" onClick={() => void queueQuery.refetch()}>
            Coba lagi
          </button>
        </div>
      ) : null}

      {mutationError ? (
        <p role="alert" className="error-banner">
          {mutationError}
        </p>
      ) : null}

      {queueQuery.isPending ? <p role="status">Memuat data antrean...</p> : null}

      <ul>
        {filteredItems.map((item) => (
          <li key={item.id}>
            <strong>{item.id}</strong> — {item.customerName} ({item.serviceName}) ·{' '}
            {formatRupiah(item.totalRupiah)} ·{' '}
            <span data-testid={`m15-status-${item.id}`}>{item.status}</span>{' '}
            <button
              type="button"
              disabled={item.status !== 'MENUNGGU' || checkinMutation.isPending}
              onClick={() => checkinMutation.mutate(item.id)}
            >
              Check-in {item.id}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
```

Sementara itu, `src/app.tsx` membungkus `QueuePanel` dalam `<header><h1>...</h1></header>` dan `<main>` agar halaman nyata memenuhi struktur landmark dan heading.

```tsx
// File: src/app.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { QueuePanel } from './components/queue-panel.tsx';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="app-shell">
        <header>
          <h1>AntreRapi Console · Modul 15 Testing Piramida</h1>
        </header>
        <main>
          <QueuePanel />
        </main>
      </div>
    </QueryClientProvider>
  );
}
```

### Langkah 7 · Helper `axe-core` & suite terpadu `testing-pyramid.test.tsx`

Helper ringan `test/a11y-helper.ts` memanggil `axe-core` secara langsung di `jsdom` dan menonaktifkan pemeriksaan `color-contrast` karena `jsdom` tidak memiliki rendering engine grafis.

```typescript
// File: test/a11y-helper.ts
import axe from 'axe-core';

export async function runAxeCheck(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
    },
  });
  return results.violations;
}
```

Kemudian `test/testing-pyramid.test.tsx` menyatukan keempat pengujian dalam satu suite yang terisolasi rapi: unit test tarif integer IDR (`BR-02`), pengujian custom hook `useBookingFilter` dengan `renderHook`, integration test penuh (`axe-core`, filter lewat label, reset, check-in sukses `AR-101`, dan konflik `409` pada `AR-102`), serta skenario pemulihan error `500` memakai `server.use(..., { once: true })`.

```tsx
// File: test/testing-pyramid.test.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../src/api/queue-api.ts';
import { QueuePanel } from '../src/components/queue-panel.tsx';
import { calculateServiceTotal } from '../src/domain/pricing.ts';
import { type QueueItem, useBookingFilter } from '../src/hooks/use-booking-filter.ts';
import { queueHandlers, resetQueueDb } from '../src/mocks/queue-handlers.ts';
import { runAxeCheck } from './a11y-helper.ts';

const server = setupServer(...queueHandlers);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => resetQueueDb());
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

function createTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

describe('Modul 15 · Testing Piramida (Unit, Hook, Integrasi MSW 3 & A11y)', () => {
  it('unit: menghitung total integer IDR dengan diskon dan menolak nilai tidak valid', () => {
    expect(calculateServiceTotal(120000, [35000], 10)).toBe(139500);
    expect(() => calculateServiceTotal(120.5, [])).toThrow();
    expect(() => calculateServiceTotal(120000, [], Number.NaN)).toThrow();
  });

  it('hook: menguji useBookingFilter dengan renderHook untuk filter & reset', () => {
    const sample: QueueItem[] = [
      { id: 'AR-1', customerName: 'Ayu', serviceName: 'Potong', totalRupiah: 120000, status: 'MENUNGGU' },
      { id: 'AR-2', customerName: 'Budi', serviceName: 'Creambath', totalRupiah: 185000, status: 'CHECKIN' },
    ];
    const { result } = renderHook(() => useBookingFilter(sample));

    expect(result.current.filteredItems).toHaveLength(2);
    act(() => result.current.setStatusFilter('CHECKIN'));
    expect(result.current.filteredItems.map((i) => i.id)).toEqual(['AR-2']);

    act(() => result.current.resetFilters());
    expect(result.current.filteredItems).toHaveLength(2);
  });

  it('integrasi + a11y: check-in via MSW 3, pemulihan error 500 via server.use, dan 0 pelanggaran axe-core', async () => {
    const user = userEvent.setup();
    const client = createTestClient();

    const { container } = render(
      <QueryClientProvider client={client}>
        <main>
          <h1>Papan Antrean</h1>
          <QueuePanel />
        </main>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Ayu Lestari/)).toBeTruthy();

    // A11y audit lewat axe-core pada DOM ter-render
    const violations = await runAxeCheck(container);
    expect(violations).toHaveLength(0);

    // Filter menggunakan query berbasis label aksesibel
    await user.type(screen.getByLabelText('Cari pelanggan:'), 'Ayu');
    expect(screen.queryByText(/Budi Santoso/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Reset filter' }));
    expect(screen.getByText(/Budi Santoso/)).toBeTruthy();

    // Check-in AR-101 sukses
    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));
    await waitFor(() => {
      expect(screen.getByTestId('m15-status-AR-101').textContent).toBe('CHECKIN');
    });

    // Check-in AR-102 ditolak 409
    await user.click(screen.getByRole('button', { name: 'Check-in AR-102' }));
    expect((await screen.findByRole('alert')).textContent).toContain('409 Konflik');
  });

  it('integrasi error 500: memulihkan daftar saat endpoint /queue awalnya gagal 500', async () => {
    server.use(
      http.get(
        `${API_BASE_URL}/queue`,
        () => HttpResponse.json({ detail: 'Server sedang gangguan (500).' }, { status: 500 }),
        { once: true },
      ),
    );

    const user = userEvent.setup();
    const client = createTestClient();

    render(
      <QueryClientProvider client={client}>
        <QueuePanel />
      </QueryClientProvider>,
    );

    expect((await screen.findByRole('alert')).textContent).toContain('500');
    await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByText(/Ayu Lestari/)).toBeTruthy();
  });
});
```

Perhatikan satu detail kecil yang menarik pada kode nyata `test/testing-pyramid.test.tsx`: pada baris 56, judul test ketiga masih mencantumkan kalimat `pemulihan error 500 via server.use`, padahal skenario pemulihan `500` tersebut dipisahkan dengan bersih menjadi test keempat (`it('integrasi error 500: ...')`) agar satu kegagalan pada skenario retry tidak ikut menutupi hasil audit `axe-core` maupun check-in `409`. Dalam suite produksi Anda, jaga deskripsi `it(...)` selalu spesifik menggambarkan assertion yang benar-benar ada di dalamnya agar laporan CI mudah dibaca saat test merah.

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari root repositori untuk memasang dependency, menjalankan typecheck, build, test Vitest, dan skrip verifikasi lengkap modul (`kode/` + `solusi/latihan-1..4`):

```powershell
cd 01-react/bagian-3-production-ready/15-testing-piramida-unit-komponen-dan-integrasi/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 15 React · Testing Piramida: Unit, Komponen & Integrasi ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Testing Piramida (Vitest + RTL + MSW + axe) terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 15 React).
```

Pada `pnpm test` di `kode/`, seluruh 4/4 test pada `test/testing-pyramid.test.tsx` harus lulus tanpa warning unhandled frame dari MSW 3.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu panggil `server.listen({ onUnhandledFrame: 'error' })` di `beforeAll`, reset handler lewat `server.resetHandlers()` dan bersihkan DOM via `cleanup()` di `afterEach`, reset state in-memory mock database di `beforeEach`, serta buat instance `QueryClient` baru dengan `retry: false` per test agar tidak ada request liar, handler override, atau cache yang bocor antar-test.

- **Prioritaskan query aksesibel (`getByRole`, `getByLabelText`, `findByRole`):** Jadikan `getByTestId` sebagai jalan terakhir khusus untuk elemen non-interaktif yang tidak memiliki label teks unik (misalnya badge status `m15-status-AR-101` yang nilainya berulang di banyak baris). Setiap kali tombol sulit dipilih lewat `getByRole('button', { name: ... })`, perlakukan hal itu sebagai sinyal bug aksesibilitas di komponen, bukan alasan menambah `data-testid`.
- **Gunakan `findBy*` dan `waitFor` alih-alih timer arbitrer:** Jangan pernah menulis `await new Promise((r) => setTimeout(r, 300))` di dalam test. Timer statis membuat suite lambat di mesin cepat dan tetap flaky di runner CI yang sedang sibuk. `findBy*` dan `waitFor` langsung selesai begitu kondisi terpenuhi dan memberi diagnostik pohon DOM lengkap jika gagal.
- **Pelihara satu sumber kebenaran handler MSW 3 per domain:** Simpan handler default (`queueHandlers`) di `src/mocks/` agar dapat dipakai ulang oleh seluruh integration test maupun mode pengembangan browser opsional (dengan MSW Service Worker). Pastikan respons error meniru kontrak RFC 9457 (`Content-Type: application/problem+json` + `type`, `title`, `status`, `detail`) sesuai spesifikasi backend nyata, termasuk handler `OPTIONS` bila origin berbeda (`https://api.antrerapi.test`).
- **Tulis `it(...)` untuk perilaku bisnis, bukan metrik coverage mentah:** Angka line coverage `95%` tidak menjamin aplikasi bebas bug bila assertion hanya memeriksa `expect(container).toBeTruthy()`. Fokuskan coverage pada cabang berisiko tinggi: perhitungan uang integer IDR (`BR-02`), validasi form, transisi status `MENUNGGU → CHECKIN`, error `409 Conflict`, error `422 Unprocessable Entity`, kegagalan `500`, dan pemulihan retry.
- **Pisahkan audit `jsdom` dan browser nyata secara tegas:** Jalankan `axe.run(container)` di Vitest (`jsdom`) dengan `color-contrast` dinonaktifkan agar setiap PR mendapat feedback aksesibilitas semantik dalam hitungan detik. Verifikasi kontras piksel, fokus keyboard visual, dan tata letak responsif dilakukan di Playwright pada Modul 16.
- **Jaga hygiene data fiktif sesuai UU PDP:** Jangan pernah menyalin data pelanggan asli, nomor telepon sungguhan, atau token autentikasi production ke dalam fixture test maupun handler MSW. Gunakan domain fiktif `*.test` (seperti `api.antrerapi.test`), nama sintetis (`Ayu Lestari`, `Budi Santoso`), dan nominal integer Rupiah yang di-format lewat `Intl.NumberFormat('id-ID', ...)`.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menggunakan `vi.spyOn(globalThis, 'fetch')` dengan objek respons dummy seadanya tampak cepat, tetapi melewatkan validasi URL, method HTTP (`GET` vs `POST`), header `Content-Type`, perilaku serialisasi body, penanganan `AbortSignal`, serta parsing `application/problem+json` saat status bukan 2xx.

### 1. Memilih elemen memakai selector class CSS atau struktur DOM internal

```tsx
// Kode salah: bergantung pada hierarki tag dan class CSS internal
expect(container.querySelector('.panel ul li button')).toBeTruthy();
```

**Akibatnya:** Ketika developer mengubah layout dari daftar `<ul><li>` menjadi `<table>` atau me-refactor class CSS Tailwind, puluhan test langsung gagal padahal fungsi check-in berjalan sempurna di browser. Test juga tidak pernah mendeteksi jika tombol kehilangan label aksesibel. **Perbaikannya:**

```tsx
// Kode benar: query berbasis peran ARIA dan accessible name yang dilihat pengguna
expect(screen.getByRole('button', { name: 'Check-in AR-101' })).toBeTruthy();
```

### 2. Lupa memanggil `server.resetHandlers()` dan me-reset state mock antar-test

```typescript
// Kode salah: override runtime membocor ke test berikutnya
server.use(
  http.get('https://api.antrerapi.test/v1/queue', () =>
    HttpResponse.json({ detail: 'Down' }, { status: 500 }),
  ),
);
// Tanpa server.resetHandlers() & resetQueueDb(), urutan test menentukan lulus/gagal
```

**Akibatnya:** Suite test menjadi flaky—lulus jika file dijalankan sendirian, tetapi gagal secara acak ketika Vitest menjalankan beberapa test berurutan atau dengan urutan acak. **Perbaikannya:**

```typescript
// Kode benar: kontrak isolasi penuh di beforeEach dan afterEach
beforeEach(() => resetQueueDb());
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
```

### 3. Memakai `fireEvent` dan `queryBy*` untuk transisi asinkron

```tsx
// Kode salah: fireEvent melewatkan urutan event manusia & queryBy tidak menunggu fetch
fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
expect(screen.queryByText(/Ayu Lestari/)).toBeTruthy();
```

**Akibatnya:** `queryByText` langsung dieksekusi sebelum promise `fetchQueue` selesai sehingga mengembalikan `null` dan gagal acak. Selain itu `fireEvent.click` tetap dapat menembakkan event pada kontrol yang secara praktis terhalang atau belum siap menerima interaksi fokus seperti di browser nyata. **Perbaikannya:**

```tsx
// Kode benar: simulasi user-event penuh dan query asinkron findBy*
const user = userEvent.setup();
await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
expect(await screen.findByText(/Ayu Lestari/)).toBeTruthy();
```

### 4. Menguji error state dengan `QueryClient` default (`retry: 3`)

```tsx
// Kode salah: default retry TanStack Query menahan state isError selama beberapa detik
const client = new QueryClient();
render(
  <QueryClientProvider client={client}>
    <QueuePanel />
  </QueryClientProvider>,
);
```

**Akibatnya:** Saat handler error memakai `{ once: true }`, TanStack Query diam-diam me-retry request kedua ke handler sukses sehingga banner `role="alert"` tidak pernah muncul dan test menganggap fitur error handling bekerja padahal tidak pernah teruji. Bila override error bersifat permanen, test malah terkena timeout karena menunggu 3 kali backoff. **Perbaikannya:**

```tsx
// Kode benar: QueryClient khusus test dengan retry dimatikan
function createTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}
```

---

## Di dunia nyata

Bayangkan tim engineering produk SaaS multi-tenant seperti **AntreRapi Console** yang melayani ratusan cabang klinik, salon, dan bengkel melalui subdomain `*.antrerapi.test`. Pada jam sibuk Sabtu pagi, dua resepsionis di meja depan sering membuka daftar antrean cabang yang sama secara bersamaan. Jika satu resepsionis sudah menekan tombol **Check-in AR-102**, lalu setengah detik kemudian resepsionis lain menekan tombol yang sama di tab browser lain, server harus menolak permintaan kedua dengan `409 Conflict` berformat Problem Details. Di sisi lain, gangguan jaringan singkat di gateway pembayaran atau backend cabang dapat memicu `500 Internal Server Error` selama beberapa detik.

Tanpa integration test berbasis Testing Trophy, tim produk biasanya hanya menemukan bug semacam ini setelah laporan masuk dari operasional cabang: tombol check-in tidak me-disable dirinya saat mutasi berlangsung (memicu double-submit), pesan error `409` tidak terbaca karena parsing body `application/problem+json` crash, angka diskon persen menghasilkan pecahan Rupiah seperti `Rp139.499,99`, atau input pencarian di meja kasir tidak memiliki `<label>` sehingga tidak ramah pengguna keyboard maupun screen reader.

Dengan menjaga suite Vitest 5 + RTL + MSW 3 + `axe-core` berjalan dalam hitungan detik di mesin developer dan di setiap pull request, tim dapat menerapkan aturan kerja yang sehat: setiap perbaikan bug wajib didahului satu regression test di lapisan serendah mungkin yang tetap mereproduksi bug tersebut secara nyata. Logika perhitungan Rupiah dan batas pagination cukup dijaga oleh unit test dan `renderHook`. Alur check-in, konflik `409`, pemulihan `500`, serta struktur ARIA dijaga oleh integration test dengan MSW 3. Akhirnya, hanya beberapa alur bisnis paling kritis lintas halaman—seperti login, checkout booking lengkap, dan audit kontras visual—yang dikirim ke Playwright pada Modul 16. Pembagian beban ini menjaga biaya maintenance tetap rendah dan waktu CI tetap singkat bahkan saat codebase tumbuh menjadi puluhan fitur.

---

## Latihan

Seluruh latihan memiliki solusi lengkap yang dapat dijalankan mandiri di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Bangun dan uji fungsi murni `calculateDiscountedTotal` (`BR-02`) di `src/pricing.ts` dengan kasus batas diskon `0%`, `10%`, `100%`, serta validasi penolakan angka desimal (`150.5`) dan `Number.NaN` ([solusi/latihan-1/](solusi/latihan-1/README.md)). Jalankan `pnpm run typecheck` dan `pnpm test` dari dalam folder latihan.
   - *Kriteria selesai:* Seluruh kasus batas (`150000` dengan diskon `10%` → `135000`, `0%` → `150000`, `100%` → `0`) dan assertion `expect(...).toThrow()` untuk desimal serta `NaN` lulus `pnpm test` tanpa error TypeScript.
2. **[Menengah]** Uji custom hook `useQueuePagination(totalPages)` menggunakan `renderHook` dan `act` untuk memverifikasi navigasi halaman berada di rentang `1..totalPages` serta mendukung `reset()` ([solusi/latihan-2/](solusi/latihan-2/README.md)). Perhatikan bahwa pemanggilan `prevPage()` saat berada di halaman `1` maupun `nextPage()` berulang kali melewati `totalPages` harus di-clamp dengan aman.
   - *Kriteria selesai:* `page` dimulai dari `1`, `prevPage()` tidak turun di bawah `1`, `nextPage()` berhenti tepat di `totalPages` (misalnya `3`), `reset()` kembali ke `1`, dan `pnpm run typecheck` serta `pnpm test` lulus.
3. **[Menengah]** Bangun komponen `ErrorRetryPanel` (lengkap dengan `AbortController` di `useEffect` agar unmount bersih) dan uji pemulihan error `500` pada endpoint `https://api.antrerapi.test/v1/slots` memakai `server.use(..., { once: true })` di MSW 3 ([solusi/latihan-3/](solusi/latihan-3/README.md)). Pastikan handler `OPTIONS` juga terdaftar serta `server.listen({ onUnhandledFrame: 'error' })` aktif.
   - *Kriteria selesai:* Alert `role="alert"` berisi `HTTP 500` muncul saat fetch pertama gagal, lalu tergantikan daftar slot (`09:00`, `10:00`) setelah pengguna mengklik tombol **Muat ulang** melalui `userEvent`.
4. **[Tantangan]** Bandingkan komponen `AccessibleBookingForm` (dengan `<label htmlFor>` dan accessible name tombol jelas) melawan `BrokenBookingForm` (input hanya mengandalkan `placeholder` dan `<button type="submit" />` kosong) menggunakan `axe.run(container)` di `jsdom` ([solusi/latihan-4/](solusi/latihan-4/README.md)). Jangan lupa memanggil `cleanup()` di antara dua render agar pelanggaran dari form pertama dan kedua tidak tercampur.
   - *Kriteria selesai:* `AccessibleBookingForm` mencatat tepat `0` pelanggaran `axe-core` (dengan `color-contrast` dinonaktifkan di `jsdom`) sementara `BrokenBookingForm` menghasilkan pelanggaran `> 0`.

---

## Ringkasan

- Terapkan **Testing Trophy** dengan menempatkan TypeScript 7 strict sebagai fondasi, unit test untuk logika domain integer IDR (`BR-02`) yang cepat, dan porsi kepercayaan utama pada integration test komponen UI.
- Pilih query **React Testing Library** dari sudut pandang pengguna dan teknologi bantu (`getByRole`, `getByLabelText`, `findByRole`), gunakan `queryBy*` hanya untuk memverifikasi ketiadaan elemen, dan jalankan interaksi memakai `userEvent.setup()`.
- Gunakan **`renderHook`** dan `act` untuk custom hook stateful yang reusable seperti `useBookingFilter` dan `useQueuePagination`, namun hindari duplikasi dengan menguji hook spesifik satu halaman lewat komponen konsumennya.
- Pencegatan jaringan dengan **MSW 3** (`onUnhandledFrame: 'error'`, `server.use(..., { once: true })`) menguji kontrak HTTP sesungguhnya—termasuk header, `AbortSignal`, status `409 Conflict` berformat RFC 9457, dan pemulihan error `500`—jauh melampaui spy `globalThis.fetch`.
- Jaga determinisme suite lewat isolasi empat lapis: `QueryClient` baru dengan `retry: false` per test, `server.resetHandlers()` di `afterEach`, `cleanup()` di `afterEach`, dan `resetQueueDb()` di `beforeEach`.
- Jalankan **`axe-core`** langsung lewat helper ringan di Vitest (`jsdom`) dengan `color-contrast` dinonaktifkan untuk menangkap regresi label, role, dan heading sejak PR, sembari menyerahkan audit kontras piksel serta visual ke Playwright di Modul 16.
- Tinggalkan pola legacy Jest + Enzyme `shallow()` karena terikat implementasi internal komponen dan tidak lagi relevan dengan React 19.

---

## Referensi resmi

- [Vitest Guide](https://vitest.dev/guide/)
- [Testing Library · About Queries & Priority](https://testing-library.com/docs/queries/about)
- [Testing Library · `user-event` Introduction](https://testing-library.com/docs/user-event/intro)
- [Mock Service Worker (MSW) Documentation](https://mswjs.io/docs/)
- [axe-core Repository & Rules API](https://github.com/dequelabs/axe-core)
- [TanStack Query · Testing Overview](https://tanstack.com/query/latest/docs/framework/react/guides/testing)
- [MDN Web Docs · ARIA & Accessibility](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA)
- [RFC 9457 · Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Seluruh fungsi kalkulasi tarif, diskon, dan formatting Rupiah (`BR-02`) memiliki unit test Vitest yang menguji kasus batas dan menolak nilai non-integer.
- [ ] Seluruh route inti konsol memiliki suite Vitest + RTL + MSW 3 (`onUnhandledFrame: 'error'`) untuk alur sukses serta error RFC 9457 `409`/`422`/`500` lengkap dengan skenario retry.
- [ ] Setiap test menggunakan `QueryClient` terisolasi (`retry: false`), `server.resetHandlers()`, `cleanup()`, dan reset mock database tanpa kebocoran antar-test.
- [ ] Audit `axe-core` otomatis terintegrasi pada pengujian komponen kritis dengan `0` pelanggaran struktural WCAG 2.2 di `jsdom`.

---

← [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) →
