# Modul 07 · Asynchronous UI & concurrent patterns

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
> **Prasyarat:** [Modul 06 · Forms & validasi kompleks](../06-forms-dan-validasi-kompleks/README.md), Node.js `>= 26`, dan pnpm `>= 10`

Di meja depan **AntreRapi Console** (`PT Antre Rapi Nusantara`), resepsionis sering mengetik nama pelanggan di kotak pencarian sambil berpindah tenant aktif antara `salon-melati.antrerapi.test` (WIB) dan `klinik-sehat.antrerapi.test` (WITA) di tengah koneksi Wi-Fi yang naik-turun. Tanpa pembatalan request yang deterministik dan pemisahan prioritas render, respons pencarian lama dapat tiba belakangan lalu menimpa hasil terbaru ([race condition](../../../05-lampiran/glosarium.md#race-condition)), sementara pembaruan daftar berat membuat kotak input tersendat ([INP](../../../05-lampiran/glosarium.md#inp) `> 200ms`). Modul ini membangun fondasi arsitektur UI asinkron memakai [Concurrency / Concurrent rendering](../../../05-lampiran/glosarium.md#concurrency) React 19.3, [AbortController](../../../05-lampiran/glosarium.md#abort-controller), serta [`use()` API](../../../05-lampiran/glosarium.md#use-api) di dalam [`<Suspense>`](../../../05-lampiran/glosarium.md#streaming-ssr) dan [`ErrorBoundary`](../../../05-lampiran/glosarium.md#error-boundary).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan pembaruan mendesak (ketikan input, klik navigasi) dengan pembaruan transisi non-mendesak memakai `useTransition` dan `useDeferredValue` berdasarkan model penjadwalan [React Fiber](../../../05-lampiran/glosarium.md#fiber).
2. Memilih strategi yang tepat antara `useTransition`, `useDeferredValue`, [debounce](../../../05-lampiran/glosarium.md#debounce), dan [throttle](../../../05-lampiran/glosarium.md#throttle) sesuai akar masalah (beban CPU main thread vs beban request jaringan).
3. Mencegah [race condition](../../../05-lampiran/glosarium.md#race-condition) out-of-order dan kebocoran data lintas tenant dengan mengintegrasikan [AbortController / AbortSignal](../../../05-lampiran/glosarium.md#abort-controller) ke dalam cleanup `useEffect`.
4. Membaca `Promise` secara deklaratif dengan React 19 [`use()` API](../../../05-lampiran/glosarium.md#use-api) di dalam batas `<Suspense>` dengan memanfaatkan Promise cache terindeks agar tidak memicu loop suspend tanpa henti.
5. Menangkap rejection `Promise` dari `use()` menggunakan `ErrorBoundary` dan menerapkan mekanisme pemulihan (`Coba lagi`) yang membersihkan cache gagal sebelum me-reset state error.
6. Menguji alur asinkron, pembatalan request, perpindahan tenant, serta transisi pending-resolved-rejected secara deterministik di Vitest 5 menggunakan `act`, deferred `Promise`, dan [Happy DOM](../../../05-lampiran/glosarium.md#happy-dom).

---

## Konsep

### Masalah yang diselesaikan

Aplikasi operasional seperti konsol penjadwalan jarang berhadapan dengan satu request HTTP sederhana yang selesai berurutan. Resepsionis bisa mengetik lima huruf dalam satu detik, mengganti cabang sebelum hasil muncul, lalu membuka detail slot di tengah jitter Wi-Fi ratusan milidetik. Situasi ini memunculkan tiga persoalan teknis berbeda.

Pertama, **masalah temporal dan jaringan**: request yang dikirim lebih awal tidak dijamin tiba lebih awal. Respons lama dari query `"A"` atau tenant `salon-melati.antrerapi.test` dapat selesai belakangan lalu menimpa tampilan terbaru untuk query `"Ayu"` atau tenant `klinik-sehat.antrerapi.test`. Kedua, **responsivitas main thread**: browser menjalankan JavaScript, DOM, layout, dan input pada satu thread yang sama. Saat setiap huruf langsung memicu [reconciliation](../../../05-lampiran/glosarium.md#reconciliation) ratusan baris secara sinkron, browser tidak sempat menggambar frame baru sehingga input tersendat dan [INP](../../../05-lampiran/glosarium.md#inp) melonjak di atas 200ms. Ketiga, **fragmentasi state asinkron**: pola klasik menulis tiga state manual (`data`, `isLoading`, `error`) beserta percabangan berulang di `useEffect`, yang rawan menciptakan impossible state dan menyulitkan koordinasi loading lintas panel.

```mermaid
flowchart LR
    A["Input Cepat atau Ganti Tenant"] --> B["Urgent Update (Input Tetap Responsif)"]
    A --> C["Transition / Deferred Value"]
    C --> D["useEffect + AbortController"]
    D -->|"signal.aborted = true"| E["Request Lama Dibatalkan"]
    D -->|"Request Terbaru Selesai"| F["State Konsisten Bebas Race Condition"]
    G["Promise Cache (tenantSlug:slotId)"] --> H["React 19 use() di dalam Suspense"]
    H -->|"Pending"| I["Fallback Status Loading"]
    H -->|"Fulfilled"| J["Detail Slot Tampil"]
    H -->|"Rejected"| K["AsyncErrorBoundary + Coba lagi"]
```

### 1. Model penjadwalan React Fiber: urgent updates vs transitions

Pada Stack Reconciler lama sebelum React 16, proses render bersifat rekursif dan tidak dapat dihentikan sampai call stack selesai. [React Fiber](../../../05-lampiran/glosarium.md#fiber) mengubah unit kerja render menjadi node Fiber di heap sehingga React dapat menjeda, melanjutkan, membuang, atau memprioritaskan ulang render. Saat aplikasi di-mount memakai `createRoot()`, React 19 membedakan dua prioritas pembaruan:

- **Urgent updates:** Interaksi langsung yang harus terlihat seketika pada frame berikutnya, seperti mengetik di `<input>` atau menekan tombol.
- **Transition updates:** Perubahan tampilan yang masih wajar memiliki jeda singkat, seperti mengganti tab jadwal outlet atau menyaring ratusan baris antrean.

Untuk transisi, React mempertahankan tampilan aktif sembari menyusun work-in-progress tree baru secara bertahap. Di sela potongan kerja, main thread dikembalikan ke browser agar event baru tetap diproses. Bila pengguna memilih tab baru sebelum transisi selesai, pekerjaan transisi usang dibuang. Fase commit ke DOM tetap berlangsung atomik sehingga tampilan bebas **tearing**. Karena fungsi komponen dapat dipanggil ulang pada transisi yang diinterupsi, patuhi [Rules of React](../../../05-lampiran/glosarium.md#rules-of-react) dengan menjaga render tetap murni tanpa side effect.

### 2. Memilih `useTransition`, `useDeferredValue`, `debounce`, dan `throttle`

Keempat teknik ini bekerja pada lapisan yang berbeda sehingga tidak saling menggantikan:

- **`useTransition()`** dipakai ketika Anda mengendalikan fungsi pengubah state (misalnya klik tombol tab). Hook ini mengembalikan `[isPending, startTransition]`. Membungkus `onTenantChange(nextTenant)` dalam `startTransition` langsung menyalakan `isPending` agar indikator `"Berpindah tenant..."` tampil sementara konten utama di-render sebagai transisi. Di React 19, `startTransition` juga mendukung fungsi `async` sehingga `isPending` bertahan sampai operasi selesai.
- **`useDeferredValue(value)`** dipakai ketika Anda hanya menerima nilai cepat (seperti `query`). Input tetap diperbarui secara mendesak, sedangkan `deferredQuery` menyusul setelah render latar belakang siap. Perbandingan `query !== deferredQuery` menandakan hasil sedang stale sehingga UI dapat menampilkan petunjuk visual halus (`stale-hint` atau `data-stale="true"`).
- **[Debounce](../../../05-lampiran/glosarium.md#debounce)** dan **[throttle](../../../05-lampiran/glosarium.md#throttle)** adalah penjadwal timer JavaScript untuk mengurangi frekuensi eksekusi event atau request HTTP.

| Teknik | Lapisan kerja | Mengurangi request HTTP? | Memprioritaskan main thread? | Kasus pakai di AntreRapi Console |
| --- | --- | --- | --- | --- |
| `useTransition` | Scheduler React Fiber | Tidak langsung | Ya (dapat diinterupsi) | Pergantian tab tenant/cabang |
| `useDeferredValue` | Scheduler React Fiber | Tidak langsung | Ya (input tetap urgent) | Menyaring 500–2.000 baris antrean |
| `debounce` | Timer JS (`setTimeout`) | Ya | Tidak | Menahan hit API pencarian publik |
| `throttle` | Timer/interval JS | Ya | Tidak | Event scroll atau resize kontinu |

Debounce selalu menambahkan jeda tetap bahkan pada perangkat cepat, sedangkan `useDeferredValue` dan `useTransition` beradaptasi dengan kecepatan CPU pengguna. Untuk hemat kuota jaringan sekaligus bebas race condition, padukan debounce singkat dengan `AbortController` — bukan menggantikan pembatalan request.

```tsx
// Contoh konseptual perbedaan urutan prioritas
// Pseudo-code, tidak untuk dijalankan
const [query, setQuery] = useState('');
const deferredQuery = useDeferredValue(query);
const isStale = query !== deferredQuery;

// React me-render ulang input dengan `query` terlebih dahulu (urgent),
// lalu menjadwalkan render daftar berat dengan `deferredQuery` (transition).
```

### 3. Pembatalan request dengan `AbortController` dan pencegahan race condition

Menggunakan `useDeferredValue` memperhalus pengalaman mengetik, tetapi **tidak membatalkan request jaringan yang sudah telanjur terbang**. Bayangkan resepsionis mengetik `"A"` lalu 80ms kemudian melanjutkan menjadi `"Ayu"`. Jika server kebetulan membutuhkan 500ms untuk memproses query `"A"` (karena mencocokkan ratusan nama) dan hanya 40ms untuk query `"Ayu"` (karena indeks lebih spesifik), urutan waktu eksekusinya tampak seperti diagram berikut.

```mermaid
sequenceDiagram
    participant U as Resepsionis
    participant R as React Effect
    participant API as API Pencarian
    U->>R: Ketik "A"
    R->>API: GET ?q=A (controller1.signal)
    U->>R: Ketik "Ayu"
    R->>R: Cleanup effect lama -> controller1.abort()
    Note over R,API: Request "A" dibatalkan di transport layer
    R->>API: GET ?q=Ayu (controller2.signal)
    API-->>R: 200 OK hasil "Ayu" (40ms)
    R-->>U: Tampilkan daftar "Ayu Lestari"
    API--xR: Request "A" ditolak AbortError (diabaikan)
```

[AbortController / AbortSignal](../../../05-lampiran/glosarium.md#abort-controller) adalah Web API standar untuk membatalkan operasi asinkron (`fetch`, `ReadableStream`, event listener). Alur deterministiknya di `useEffect`:

1. Buat `const controller = new AbortController()` pada setiap eksekusi effect.
2. Teruskan `controller.signal` ke lapisan API (`fetch(url, { signal })` atau `searchFetcher`).
3. Kembalikan cleanup `return () => controller.abort()`. React menjalankannya sebelum effect berikutnya dimulai atau saat komponen di-unmount.
4. Tetap periksa `if (!controller.signal.aborted)` di blok `.then()` sebagai pengaman bila Promise sudah telanjur masuk ke [microtask queue](../../../05-lampiran/glosarium.md#microtask-queue).
5. Di blok `.catch()`, abaikan `DOMException` bernama `'AbortError'` agar pembatalan normal tidak memunculkan pesan gagal palsu.

Dalam arsitektur multi-tenant, `AbortController` sekaligus menjaga isolasi tenant (`BR-01`): perubahan `tenantSlug` membatalkan pencarian tenant lama sebelum responsnya sempat menimpa tampilan tenant baru. Mekanisme ini juga tahan terhadap double-invocation `<StrictMode>` di mode development.

### 4. React 19 `use()` API, `<Suspense>`, dan Promise cache

Jika `useEffect` + `AbortController` sangat tepat untuk pencarian interaktif yang berubah tiap ketikan, bagaimana dengan pembacaan data berbasis resource yang ingin ditampilkan secara deklaratif — seperti panel detail slot yang sedang dipilih? React 19 memperkenalkan [`use(resource)`](../../../05-lampiran/glosarium.md#use-api) sebagai primitif baru yang terintegrasi erat dengan batas [`<Suspense>`](../../../05-lampiran/glosarium.md#streaming-ssr).

Ada dua karakteristik yang membedakan `use()` dari hook klasik seperti `useState` dan `useEffect`:

- **Boleh dipanggil secara kondisional:** Tidak seperti hook klasik, `use()` sah dipanggil di dalam blok `if` atau setelah early return selama berada di dalam komponen React atau custom hook.
- **Bekerja langsung dengan `Promise` dan `Context`:** Saat menerima Promise berstatus pending, `use()` menangguhkan render dan menampilkan `fallback` dari `<Suspense>` terdekat. Saat fulfilled, `use()` mengembalikan nilai resolusinya secara sinkron; saat rejected, ia melempar error ke [`ErrorBoundary`](../../../05-lampiran/glosarium.md#error-boundary) terdekat.

Syarat mutlak pemakaian `use()` adalah **referensi `Promise` wajib stabil antar-render**. Memanggil `use(fetchSlotDetail(slotId))` langsung di badan komponen tanpa caching menciptakan Promise pending baru tiap render sehingga memicu infinite suspend loop. Pada SPA React + Vite, simpan Promise di **Promise cache** (`Map<string, Promise<SlotRecord>>`) di luar siklus render dengan kunci `${tenantSlug}:${slotId}`. Ketika `App` me-render ulang dengan tenant dan slot sama, identitas Promise tetap identik sehingga tidak terjadi suspend ulang. Pendekatan ini juga memusatkan indikator loading di `<Suspense>` induk sehingga komponen daun hanya berfokus pada tampilan data.

### 5. `ErrorBoundary`, pemulihan deterministik, dan isolasi multi-tenant

`<Suspense>` hanya menangani status **pending**. Ia tidak menangkap kegagalan jaringan, timeout, atau respons `404 Not Found` ketika `Promise` di-reject. Tanpa `ErrorBoundary` di atas `<Suspense>`, satu saja error Promise yang tidak tertangkap akan mematahkan seluruh pohon React dan menyebabkan layar putih kosong bagi pengguna (**white screen of death**), selain berpotensi memicu event [unhandled rejection](../../../05-lampiran/glosarium.md#unhandled-rejection) bila tidak ada boundary yang menangkapnya.

Susunan komponen yang benar selalu berbentuk tumpukan hierarkis: `ErrorBoundary` di luar, `<Suspense>` di tengah, dan komponen pemanggil `use()` di dalam. Urutan ini menjamin bahwa saat `use(slotPromise)` melempar alasan rejection, error merambat keluar melewati `<Suspense>` lalu ditangkap dengan aman oleh `AsyncErrorBoundary`.

Untuk membuat pengalaman pengguna benar-benar dapat dipulihkan (recoverable), tombol **`Coba lagi`** harus melakukan **dua hal sekaligus**:

1. **Menghapus entri `Promise` yang gagal dari cache** (`clearSlotDetailCache(tenantSlug, slotId)`). Jika entri cache tidak dibersihkan, render ulang berikutnya akan langsung menerima kembali objek `Promise` yang sudah ter-reject secara permanen dan langsung jatuh kembali ke layar error tanpa pernah mencoba request baru.
2. **Me-reset state error boundary dan membuat kunci pembaruan baru** (`retryNonce`). Pada `App`, prop `key={`${tenantSlug}:${selectedSlotId}:${retryNonce}`}` dipasang pada `<SlotDetailSuspense>`. Kombinasi ini menjamin bahwa baik perpindahan tenant, pemilihan slot lain, maupun klik tombol `Coba lagi` selalu me-remount boundary dalam kondisi bersih dengan `Promise` segar.

Desain ini juga sangat penting bagi isolasi data multi-tenant. Karena kunci cache menyertakan `tenantSlug` sebelum `slotId`, slot milik `salon-melati.antrerapi.test` tidak akan pernah tertukar atau terbaca dari cache ketika resepsionis beralih ke `klinik-sehat.antrerapi.test`, bahkan jika keduanya kebetulan memiliki ID numerik yang sama di backend.

### Legacy Bridge Note

Bila Anda masuk ke codebase React produksi berusia 3–6 tahun — misalnya proyek berbasis Create React App atau Webpack dengan React 16/17 — pola asinkron yang paling sering Anda temui sangat berbeda dari arsitektur React 19 ini. Pada era tersebut, aplikasi masih di-boot dengan `ReactDOM.render(<App />, root)` yang berjalan dalam mode sinkron penuh tanpa dukungan concurrent rendering (`useTransition` atau `useDeferredValue` sama sekali tidak tersedia sebelum beralih ke `createRoot` dari `react-dom/client`).

Untuk pencegahan race condition di `useEffect`, developer lama umumnya menulis pola flag boolean lokal:

```ts
// Pseudo-code, tidak untuk dijalankan
useEffect(() => {
  let isCancelled = false;
  fetchSlots(query).then((data) => {
    if (!isCancelled) {
      setResults(data);
    }
  });
  return () => {
    isCancelled = true;
  };
}, [query]);
```

Pola `isCancelled` memang mencegah pemanggilan `setResults` usang di memori JavaScript, **tetapi tidak pernah menghentikan request HTTP yang berjalan**. Koneksi jaringan browser tetap penuh (terutama pada HTTP/1.1 yang membatasi jumlah koneksi paralel per origin), backend tetap membuang CPU untuk menyelesaikan query yang sudah tidak relevan, dan listener callback tetap tertahan sampai respons tiba. Menggantinya dengan `AbortController` membatalkan operasi di tingkat browser/transport sekaligus menjaga kebersihan state.

Demikian pula pada Class Component klasik, pengambilan data ditaruh di `componentDidMount` dan diperbarui secara manual di `componentDidUpdate` (sering disertai boilerplate Redux Thunk/Saga atau Context lama berisi `isLoading`, `error`, `data`, dan puluhan action type seperti `FETCH_SLOT_REQUEST`, `FETCH_SLOT_SUCCESS`, `FETCH_SLOT_FAILURE`). Perlu dicatat satu fakta penting di React 19: **untuk `ErrorBoundary`, React masih belum menyediakan hook fungsional bawaan**, sehingga `class AsyncErrorBoundary extends Component` dengan `static getDerivedStateFromError` dan `componentDidCatch` tetap merupakan pola resmi yang sah (atau memakai library ringan seperti `react-error-boundary`). Namun untuk seluruh komponen presentasi dan data, bermigrasi dari `componentDidMount` dan tiga state manual menuju `use()` + `<Suspense>` + `ErrorBoundary` secara drastis mengurangi boilerplate dan menghilangkan kelas bug sinkronisasi state.

---

## Praktik

Proyek pendamping di direktori [`kode/`](kode/README.md) (`antrerapi-m07-async-concurrent`) mengimplementasikan konsol AntreRapi mini dengan React `19.3.1`, TypeScript `7.0.2`, Vite `8.4.2`, dan Vitest `5.1.2`. Aplikasi ini menggabungkan dua pola inti: pencarian slot anti race condition lintas tenant (`salon-melati.antrerapi.test` dan `klinik-sehat.antrerapi.test`) serta panel detail booking berbasis React 19 `use()` + `<Suspense>` + `AsyncErrorBoundary`.

### Langkah 1 · Domain model, API abortable, dan Promise cache

Langkah pertama adalah memisahkan kontrak data, utilitas pemformatan lokal Indonesia, fungsi pencarian yang mendukung `AbortSignal`, serta Promise cache di dalam satu modul domain murni tanpa ketergantungan React. Perhatikan bahwa tarif layanan disimpan sebagai integer Rupiah (`priceRupiah`), waktu disimpan dalam ISO UTC lalu diformat ke `Asia/Jakarta` (WIB) atau `Asia/Makassar` (WITA), dan nomor telepon pelanggan di-mask (`0812-****-8901`) demi kepatuhan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp).

```ts
// File: src/domain/slot-search-api.ts
export type TenantSlug = 'salon-melati.antrerapi.test' | 'klinik-sehat.antrerapi.test';

export interface SlotRecord {
  id: string;
  tenantSlug: TenantSlug;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  stylistName: string;
  priceRupiah: number;
  startIsoUtc: string;
  timeZone: 'Asia/Jakarta' | 'Asia/Makassar';
}

export const SLOT_CATALOG: readonly SlotRecord[] = [
  {
    id: 'slot-101',
    tenantSlug: 'salon-melati.antrerapi.test',
    customerName: 'Ayu Lestari',
    customerPhone: '081234568901',
    serviceName: 'Potong & Cuci Premium',
    stylistName: 'Rani',
    priceRupiah: 120000,
    startIsoUtc: '2026-12-16T03:00:00.000Z',
    timeZone: 'Asia/Jakarta',
  },
  {
    id: 'slot-102',
    tenantSlug: 'salon-melati.antrerapi.test',
    customerName: 'Budi Santoso',
    customerPhone: '081398765432',
    serviceName: 'Creambath Aromaterapi',
    stylistName: 'Dimas',
    priceRupiah: 185000,
    startIsoUtc: '2026-12-16T04:30:00.000Z',
    timeZone: 'Asia/Jakarta',
  },
  {
    id: 'slot-201',
    tenantSlug: 'klinik-sehat.antrerapi.test',
    customerName: 'Citra Wijaya',
    customerPhone: '081122334455',
    serviceName: 'Konsultasi Perawatan Kulit',
    stylistName: 'dr. Nadia',
    priceRupiah: 250000,
    startIsoUtc: '2026-12-16T02:00:00.000Z',
    timeZone: 'Asia/Makassar',
  },
];

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}

export function formatSlotTime(isoUtc: string, timeZone: 'Asia/Jakarta' | 'Asia/Makassar'): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
    hour12: false,
  }).format(new Date(isoUtc));
}

export function maskPhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 8) {
    return rawPhone;
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

export type SlotSearchFetcher = (params: {
  tenantSlug: TenantSlug;
  query: string;
  signal: AbortSignal;
}) => Promise<readonly SlotRecord[]>;

export function defaultSearchSlots({
  tenantSlug,
  query,
  signal,
}: {
  tenantSlug: TenantSlug;
  query: string;
  signal: AbortSignal;
}): Promise<readonly SlotRecord[]> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Pencarian dibatalkan', 'AbortError'));
      return;
    }

    const timerId = setTimeout(() => {
      const normalized = query.trim().toLowerCase();
      const matched = SLOT_CATALOG.filter((item) => {
        if (item.tenantSlug !== tenantSlug) {
          return false;
        }
        if (normalized.length === 0) {
          return true;
        }
        return (
          item.customerName.toLowerCase().includes(normalized) ||
          item.serviceName.toLowerCase().includes(normalized) ||
          item.stylistName.toLowerCase().includes(normalized)
        );
      });
      resolve(matched);
    }, 30);

    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timerId);
        reject(new DOMException('Pencarian dibatalkan', 'AbortError'));
      },
      { once: true },
    );
  });
}

const slotDetailPromiseCache = new Map<string, Promise<SlotRecord>>();

export function getSlotDetailPromise(
  tenantSlug: TenantSlug,
  slotId: string,
  loader?: (tenantSlug: TenantSlug, slotId: string) => Promise<SlotRecord>,
): Promise<SlotRecord> {
  const cacheKey = `${tenantSlug}:${slotId}`;
  const cached = slotDetailPromiseCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const nextPromise = loader
    ? loader(tenantSlug, slotId)
    : Promise.resolve().then(() => {
        const found = SLOT_CATALOG.find(
          (item) => item.tenantSlug === tenantSlug && item.id === slotId,
        );
        if (!found) {
          throw new Error(`Slot ${slotId} tidak ditemukan pada tenant ${tenantSlug}.`);
        }
        return found;
      });

  slotDetailPromiseCache.set(cacheKey, nextPromise);
  return nextPromise;
}

export function clearSlotDetailCache(tenantSlug?: TenantSlug, slotId?: string): void {
  if (tenantSlug && slotId) {
    slotDetailPromiseCache.delete(`${tenantSlug}:${slotId}`);
    return;
  }
  slotDetailPromiseCache.clear();
}
```

Perhatikan tiga detail penting pada `defaultSearchSlots`: pertama, pengecekan awal `if (signal.aborted)` memastikan sinyal yang sudah dibatalkan sebelum dipanggil langsung me-reject tanpa membuat timer. Kedua, listener `'abort'` memakai `{ once: true }` agar tidak menumpuk di memori dan segera memanggil `clearTimeout(timerId)`. Ketiga, tipe `SlotSearchFetcher` memungkinkan dependency injection sederhana saat pengujian unit/integrasi tanpa harus memodifikasi implementasi komponen.

### Langkah 2 · Komponen pencarian concurrent dengan `useTransition`, `useDeferredValue`, dan `AbortController`

Selanjutnya, komponen `ConcurrentSlotSearch` menyatukan tiga mekanisme sekaligus: `startTransition` untuk tombol perpindahan tenant, `useDeferredValue` untuk menjaga input pencarian tetap sinkron, dan `AbortController` di dalam `useEffect` untuk membatalkan request yang tertinggal. Penanda visual `stale-hint` diaktifkan ketika `query !== deferredQuery`, sehingga resepsionis tetap mendapatkan umpan balik bahwa daftar hasil sedang disegarkan.

```tsx
// File: src/components/concurrent-slot-search.tsx
import { useDeferredValue, useEffect, useState, useTransition } from 'react';
import {
  defaultSearchSlots,
  formatRupiah,
  formatSlotTime,
  maskPhoneNumber,
  type SlotRecord,
  type SlotSearchFetcher,
  type TenantSlug,
} from '../domain/slot-search-api.ts';

interface ConcurrentSlotSearchProps {
  tenantSlug: TenantSlug;
  onTenantChange: (nextTenant: TenantSlug) => void;
  onSelectSlot: (slotId: string) => void;
  searchFetcher?: SlotSearchFetcher;
}

export function ConcurrentSlotSearch({
  tenantSlug,
  onTenantChange,
  onSelectSlot,
  searchFetcher = defaultSearchSlots,
}: ConcurrentSlotSearchProps) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [results, setResults] = useState<readonly SlotRecord[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [isPendingTenant, startTransition] = useTransition();

  useEffect(() => {
    const controller = new AbortController();
    setIsFetching(true);

    searchFetcher({
      tenantSlug,
      query: deferredQuery,
      signal: controller.signal,
    })
      .then((items) => {
        if (!controller.signal.aborted) {
          setResults(items);
          setIsFetching(false);
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setIsFetching(false);
      });

    return () => {
      controller.abort();
    };
  }, [tenantSlug, deferredQuery, searchFetcher]);

  const isStaleQuery = query !== deferredQuery;

  return (
    <section className="panel" aria-labelledby="concurrent-search-heading">
      <h2 id="concurrent-search-heading">Pencarian slot bebas race condition</h2>

      <div className="toolbar" role="group" aria-label="Pilih tenant aktif">
        <button
          type="button"
          onClick={() => startTransition(() => onTenantChange('salon-melati.antrerapi.test'))}
          aria-pressed={tenantSlug === 'salon-melati.antrerapi.test'}
        >
          Salon Melati (WIB)
        </button>
        <button
          type="button"
          onClick={() => startTransition(() => onTenantChange('klinik-sehat.antrerapi.test'))}
          aria-pressed={tenantSlug === 'klinik-sehat.antrerapi.test'}
        >
          Klinik Sehat (WITA)
        </button>
        {isPendingTenant ? <span role="status">Berpindah tenant...</span> : null}
      </div>

      <div className="toolbar">
        <label htmlFor="slot-search-input">Cari pelanggan / layanan:</label>
        <input
          id="slot-search-input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Contoh: Ayu atau Creambath"
        />
        {isFetching ? <span role="status">Memuat slot...</span> : null}
      </div>

      <ul className={`slot-list ${isStaleQuery ? 'stale-hint' : ''}`}>
        {results.map((slot) => (
          <li key={slot.id} className="slot-item">
            <div>
              <strong>{slot.customerName}</strong> ({maskPhoneNumber(slot.customerPhone)}) —{' '}
              {slot.serviceName} · {formatSlotTime(slot.startIsoUtc, slot.timeZone)} ·{' '}
              {formatRupiah(slot.priceRupiah)}
            </div>
            <button type="button" onClick={() => onSelectSlot(slot.id)}>
              Lihat detail
            </button>
          </li>
        ))}
        {!isFetching && results.length === 0 ? <li>Tidak ada slot yang cocok.</li> : null}
      </ul>
    </section>
  );
}
```

### Langkah 3 · `AsyncErrorBoundary` dan pemulihan terkontrol

Karena TypeScript 7 pada proyek ini mengaktifkan `noImplicitOverride` dan `exactOptionalPropertyTypes`, perhatikan penggunaan kata kunci `override` pada `state`, `componentDidCatch`, serta `render`, dan penulisan tipe prop `onRetry?: (() => void) | undefined`. Saat pengguna menekan tombol `Coba lagi`, `handleRetry` memanggil callback `onRetry` milik parent terlebih dahulu (untuk menghapus entri Promise cache gagal) sebelum me-reset `this.state.error` kembali ke `null`.

```tsx
// File: src/components/async-error-boundary.tsx
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AsyncErrorBoundaryProps {
  children: ReactNode;
  onRetry?: (() => void) | undefined;
}

interface AsyncErrorBoundaryState {
  error: Error | null;
}

export class AsyncErrorBoundary extends Component<
  AsyncErrorBoundaryProps,
  AsyncErrorBoundaryState
> {
  override state: AsyncErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AsyncErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Telemetry produksi akan diteruskan ke OpenTelemetry pada Bagian III.
  }

  private handleRetry = (): void => {
    this.props.onRetry?.();
    this.setState({ error: null });
  };

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="error-box" role="alert">
          <p>
            <strong>Gagal memuat detail slot:</strong> {this.state.error.message}
          </p>
          <button type="button" onClick={this.handleRetry}>
            Coba lagi
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
```

### Langkah 4 · Panel detail dengan React 19 `use()`, `<Suspense>`, dan orkestrasi di `App`

Komponen `SlotDetailContent` sengaja dibuat ramping: ia hanya membaca `use(slotPromise)` dan langsung me-render detail pelanggan, staf, jam terkonversi ke zona waktu outlet, serta tarif dalam format Rupiah. Tanggung jawab pending dan error sepenuhnya didelegasikan ke `<Suspense>` dan `AsyncErrorBoundary` pada komponen pembungkus `SlotDetailSuspense`.

```tsx
// File: src/components/slot-detail-suspense.tsx
import { Suspense, use } from 'react';
import {
  formatRupiah,
  formatSlotTime,
  maskPhoneNumber,
  type SlotRecord,
} from '../domain/slot-search-api.ts';
import { AsyncErrorBoundary } from './async-error-boundary.tsx';

function SlotDetailContent({ slotPromise }: { slotPromise: Promise<SlotRecord> }) {
  const slot = use(slotPromise);

  return (
    <article aria-label={`Detail slot ${slot.id}`}>
      <h3>{slot.serviceName}</h3>
      <p>
        Pelanggan: <strong>{slot.customerName}</strong> ({maskPhoneNumber(slot.customerPhone)})
      </p>
      <p>
        Staf: {slot.stylistName} · Pukul {formatSlotTime(slot.startIsoUtc, slot.timeZone)} (
        {slot.timeZone}) · Tarif {formatRupiah(slot.priceRupiah)}
      </p>
    </article>
  );
}

export function SlotDetailSuspense({
  slotPromise,
  onRetry,
}: {
  slotPromise: Promise<SlotRecord>;
  onRetry?: () => void;
}) {
  return (
    <section className="panel" aria-labelledby="slot-detail-heading">
      <h2 id="slot-detail-heading">Detail Slot via React 19 use() &amp; Suspense</h2>
      <AsyncErrorBoundary onRetry={onRetry}>
        <Suspense fallback={<p role="status">Memuat detail slot...</p>}>
          <SlotDetailContent slotPromise={slotPromise} />
        </Suspense>
      </AsyncErrorBoundary>
    </section>
  );
}
```

Di komponen akar `src/app.tsx`, kita menyatukan keduanya. Perhatikan cara `slotPromise` diperoleh melalui `getSlotDetailPromise(tenantSlug, selectedSlotId)` sehingga identitas `Promise` stabil selama `tenantSlug` dan `selectedSlotId` tidak berubah, serta bagaimana prop `key={`${tenantSlug}:${selectedSlotId}:${retryNonce}`}` me-reset boundary secara bersih saat berpindah tenant, memilih slot baru, atau menekan `Coba lagi`.

```tsx
// File: src/app.tsx
import { useState } from 'react';
import { ConcurrentSlotSearch } from './components/concurrent-slot-search.tsx';
import { SlotDetailSuspense } from './components/slot-detail-suspense.tsx';
import {
  clearSlotDetailCache,
  getSlotDetailPromise,
  type TenantSlug,
} from './domain/slot-search-api.ts';

export function App() {
  const [tenantSlug, setTenantSlug] = useState<TenantSlug>('salon-melati.antrerapi.test');
  const [selectedSlotId, setSelectedSlotId] = useState('slot-101');
  const [retryNonce, setRetryNonce] = useState(0);

  function handleTenantChange(nextTenant: TenantSlug) {
    setTenantSlug(nextTenant);
    setSelectedSlotId(nextTenant === 'salon-melati.antrerapi.test' ? 'slot-101' : 'slot-201');
  }

  function handleRetryDetail() {
    clearSlotDetailCache(tenantSlug, selectedSlotId);
    setRetryNonce((n) => n + 1);
  }

  const slotPromise = getSlotDetailPromise(tenantSlug, selectedSlotId);

  return (
    <main className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 07 Asynchronous UI &amp; Concurrent Patterns</h1>
        <p>Tenant aktif: {tenantSlug}</p>
      </header>

      <ConcurrentSlotSearch
        tenantSlug={tenantSlug}
        onTenantChange={handleTenantChange}
        onSelectSlot={setSelectedSlotId}
      />

      <SlotDetailSuspense key={`${tenantSlug}:${selectedSlotId}:${retryNonce}`} slotPromise={slotPromise} onRetry={handleRetryDetail} />
    </main>
  );
}
```

Seluruh kemampuan concurrent React 19 tersebut baru aktif karena titik masuk `src/main.tsx` menggunakan `createRoot` dari `react-dom/client` di dalam `<StrictMode>`.

```tsx
// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

### Langkah 5 · Menguji skenario race condition dan `<Suspense>` secara deterministik

Menguji race condition tidak boleh bergantung pada `setTimeout` acak yang membuat test flaky di CI. Pada `test/async-concurrent.test.tsx`, kita menyuntikkan `controlledFetcher` yang menyimpan callback `resolve` setiap request di dalam array `pendingRequests`, sehingga test dapat memaksa request terbaru selesai **lebih dulu** lalu menyelesaikan request lama **belakangan**. Untuk pengujian `<Suspense>` + `use()`, setiap langkah render, rejection, klik `Coba lagi`, dan resolusi kedua dibungkus dalam `await act(async () => ...)` agar microtask React selesai diproses di lingkungan [Happy DOM](../../../05-lampiran/glosarium.md#happy-dom).

```tsx
// File: test/async-concurrent.test.tsx
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConcurrentSlotSearch } from '../src/components/concurrent-slot-search.tsx';
import { SlotDetailSuspense } from '../src/components/slot-detail-suspense.tsx';
import {
  SLOT_CATALOG,
  type SlotRecord,
  type SlotSearchFetcher,
  type TenantSlug,
} from '../src/domain/slot-search-api.ts';

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('Modul 07 · Asynchronous UI & concurrent patterns', () => {
  it('membatalkan request lama dengan AbortController sehingga hasil out-of-order tidak menimpa query baru', async () => {
    const user = userEvent.setup();
    const pendingRequests: Array<{
      query: string;
      signal: AbortSignal;
      resolve: (items: readonly SlotRecord[]) => void;
    }> = [];

    const controlledFetcher: SlotSearchFetcher = ({ query, signal }) =>
      new Promise<readonly SlotRecord[]>((resolve) => {
        pendingRequests.push({ query, signal, resolve });
      });

    render(
      <ConcurrentSlotSearch
        tenantSlug="salon-melati.antrerapi.test"
        onTenantChange={() => {}}
        onSelectSlot={() => {}}
        searchFetcher={controlledFetcher}
      />,
    );

    const searchInput = screen.getByLabelText('Cari pelanggan / layanan:');
    await user.type(searchInput, 'A');
    await waitFor(() => {
      expect(pendingRequests.some((req) => req.query === 'A')).toBe(true);
    });

    await user.type(searchInput, 'yu');
    await waitFor(() => {
      expect(pendingRequests.some((req) => req.query === 'Ayu')).toBe(true);
    });

    const reqA = pendingRequests.find((req) => req.query === 'A')!;
    const reqAyu = pendingRequests.find((req) => req.query === 'Ayu')!;

    expect(reqA.signal.aborted).toBe(true);
    expect(reqAyu.signal.aborted).toBe(false);

    // Selesaikan request terbaru lebih dulu, lalu request lama belakangan
    reqAyu.resolve([SLOT_CATALOG[0]!]);
    reqA.resolve([SLOT_CATALOG[1]!]);

    await waitFor(() => {
      expect(screen.getByText('Ayu Lestari')).toBeTruthy();
    });
    expect(screen.queryByText('Budi Santoso')).toBeNull();
  });

  it('berpindah tenant memakai useTransition dengan hasil tenant sasaran', async () => {
    const user = userEvent.setup();

    function TenantHarness() {
      const [tenant, setTenant] = useState<TenantSlug>('salon-melati.antrerapi.test');
      return (
        <ConcurrentSlotSearch
          tenantSlug={tenant}
          onTenantChange={setTenant}
          onSelectSlot={() => {}}
        />
      );
    }

    render(<TenantHarness />);
    expect(await screen.findByText('Ayu Lestari')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Klinik Sehat (WITA)' }));
    expect(await screen.findByText('Citra Wijaya')).toBeTruthy();
  });

  it('merender Suspense + React 19 use() dan memulihkan rejection lewat ErrorBoundary', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});

    let rejectFirst!: (err: Error) => void;
    const firstPromise = new Promise<SlotRecord>((_, reject) => {
      rejectFirst = reject;
    });
    let resolveSecond!: (slot: SlotRecord) => void;
    const secondPromise = new Promise<SlotRecord>((resolve) => {
      resolveSecond = resolve;
    });

    function DetailHarness() {
      const [attempt, setAttempt] = useState(0);
      const [promise, setPromise] = useState<Promise<SlotRecord>>(firstPromise);

      return (
        <SlotDetailSuspense
          key={attempt}
          slotPromise={promise}
          onRetry={() => {
            setPromise(secondPromise);
            setAttempt((n) => n + 1);
          }}
        />
      );
    }

    await act(async () => {
      render(<DetailHarness />);
    });
    expect(screen.getByRole('status').textContent).toBe('Memuat detail slot...');

    await act(async () => {
      rejectFirst(new Error('Koneksi terputus sementara'));
    });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Koneksi terputus sementara');

    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
    });
    await act(async () => {
      resolveSecond(SLOT_CATALOG[0]!);
    });
    expect(await screen.findByText('Potong & Cuci Premium')).toBeTruthy();
    expect(screen.getByText('Ayu Lestari')).toBeTruthy();
  });
});
```

Konfigurasi pendukung di `tsconfig.json` memastikan seluruh kode memakai standar ketat TypeScript 7 (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, dan `allowImportingTsExtensions`), sedangkan `vite.config.ts` menetapkan `environment: 'happy-dom'` dengan `clearMocks: true` dan `mockReset: true` agar setiap test terisolasi bersih.

### Menjalankan dan menguji

Jalankan perintah berikut di PowerShell dari direktori `kode/` untuk memasang dependensi, memeriksa tipe TypeScript, menjalankan unit/integration test di [Vitest](../../../05-lampiran/glosarium.md#vitest), dan memverifikasi seluruh modul lewat skrip otomatis `uji.ps1`:

```powershell
cd 01-react/bagian-1-fondasi-framework/07-asynchronous-ui-dan-concurrent-patterns/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pwsh -NoProfile -File .\uji.ps1` yang diharapkan adalah:

```text
=== Menguji Modul 07 React · Asynchronous UI & Concurrent Patterns ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production Vite 8 + React 19.3 Concurrent terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 07 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah membuat `Promise` baru secara langsung di dalam fungsi render komponen yang memanggil `use(promise)` tanpa cache. Selalu gunakan Promise cache terindeks komposit (`${tenantSlug}:${slotId}`), loader router, atau library server state seperti [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) agar React 19 `use()` tidak memicu loop suspend tanpa henti maupun request duplikat.

Selain disiplin Promise cache di atas, terapkan konvensi berikut saat membawa pola asinkron ke lingkungan operasional nyata:

- **Teruskan `AbortSignal` sampai ke transport HTTP dan padukan dengan timeout.** Pada panggilan `fetch()` nyata, gunakan `AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])` (tersedia pada runtime browser modern) agar request yang menggantung tetap diputus otomatis meskipun pengguna tidak berpindah halaman. Hindari memutus aliran `signal` hanya di lapisan UI sementara service HTTP di bawahnya berjalan tanpa sinyal pembatalan.
- **Sertakan identitas tenant dalam setiap kunci cache.** Pada aplikasi SaaS multi-tenant seperti AntreRapi Console, `slot-101` milik `salon-melati.antrerapi.test` berbeda total dengan `slot-101` milik `klinik-sehat.antrerapi.test`. Pastikan seluruh cache lokal maupun cache library selalu mengawali key dengan `tenantSlug`, dan bersihkan cache tersebut saat pengguna keluar sesi (logout) demi mencegah kebocoran data pribadi antar-tenant ([UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)).
- **Rancang batas `<Suspense>` dan `ErrorBoundary` berdasarkan unit kegagalan independen.** Jangan hanya menaruh satu `<Suspense>` di puncak `<App />`. Bungkus panel pencarian, daftar antrean, dan panel detail pada boundary terpisah agar keterlambatan memuat ringkasan satu booking tidak menyembunyikan tabel jadwal utama yang sudah siap dipakai resepsionis.
- **Hindari waterfall pada `use()`.** Jika sebuah komponen perlu membaca dua resource independen, inisiasi kedua `Promise` lebih dulu sebelum memanggil `use(promiseA)` dan `use(promiseB)`. Jika Anda memanggil `getDetailPromise()` **setelah** baris `use(promiseA)`, request kedua tidak akan pernah dimulai sampai request pertama selesai.
- **Jaga aksesibilitas indikator loading dan error.** Pasang `role="status"` pada pesan pending ringan (seperti `"Memuat slot..."` atau `"Berpindah tenant..."`) dan `role="alert"` pada pesan kegagalan `ErrorBoundary` agar screen reader mengumumkan perubahan status asinkron secara otomatis kepada operator.
- **Pisahkan logika bisnis uang dan waktu di lapisan domain.** Simpan seluruh nilai nominal dalam integer Rupiah lalu format hanya di lapisan tampilan melalui `Intl.NumberFormat('id-ID', ...)`, dan konversikan timestamp ISO UTC ke zona waktu cabang (`Asia/Jakarta` / `Asia/Makassar`) saat me-render. Jangan pernah membocorkan nomor telepon mentah ke log error telemetry di dalam `componentDidCatch`.
- **Siapkan pengujian jaringan realistis dengan [MSW](../../../05-lampiran/glosarium.md#msw).** Controlled deferred Promise sangat bagus untuk memverifikasi kontrak `AbortSignal` dan urutan out-of-order secara presisi di unit/integration test komponen. Ketika aplikasi berkembang memakai `fetch` sungguhan ke endpoint REST pada Bagian II, lengkapi pengujian tersebut dengan handler MSW 3 yang dapat menyuntikkan latensi terukur serta respons `500`/`429` tanpa memalsukan modul internal.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menangani `AbortError` seperti error jaringan biasa di blok `.catch()` akan memunculkan banner gagal setiap kali pengguna mengetik huruf baru dengan cepat atau berpindah tenant. Selalu periksa `if (error instanceof DOMException && error.name === 'AbortError') return;` sebelum mengubah state error maupun mengirim telemetry ke server pemantauan.

### 1. Memanggil `use(fetch(...))` langsung di dalam fungsi render

```tsx
// Salah — Pseudo-code, tidak untuk dijalankan
function DetailTanpaCache({ slotId }: { slotId: string }) {
  const data = use(fetch(`/api/slots/${slotId}`).then((res) => res.json()));
  return <p>{data.serviceName}</p>;
}
```

**Akibatnya:** Setiap kali React mencoba melanjutkan render setelah suspend selesai, fungsi `DetailTanpaCache` dieksekusi ulang dan menciptakan objek `Promise` baru berstatus pending. React mengira data belum siap lalu men-suspend ulang komponen secara tak terbatas, memicu badai request HTTP ke backend hingga browser membeku.

```tsx
// Benar — Pseudo-code, ambil Promise dari cache terindeks di luar badan komponen
function DetailDenganCache({
  tenantSlug,
  slotId,
}: {
  tenantSlug: TenantSlug;
  slotId: string;
}) {
  const slot = use(getSlotDetailPromise(tenantSlug, slotId));
  return <p>{slot.serviceName}</p>;
}
```

### 2. Mengandalkan flag `let isCancelled = false` tanpa `AbortController`

```ts
// Salah — Pseudo-code, tidak untuk dijalankan
useEffect(() => {
  let isCancelled = false;
  fetch(`/api/search?q=${encodeURIComponent(query)}`)
    .then((res) => res.json())
    .then((items) => {
      if (!isCancelled) {
        setResults(items);
      }
    });
  return () => {
    isCancelled = true;
  };
}, [query]);
```

**Akibatnya:** Walaupun tampilan tidak lagi tertimpa hasil lama, seluruh request HTTP sebelumnya tetap berjalan sampai selesai di jaringan. Pada koneksi seluler lambat atau tablet meja depan, koneksi paralel browser tersumbat oleh request usang dan server harus mengeksekusi puluhan query yang hasilnya langsung dibuang di client.

```ts
// Benar — Pseudo-code, batalkan sampai lapisan transport
useEffect(() => {
  const controller = new AbortController();
  fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
    .then((res) => res.json())
    .then((items) => {
      if (!controller.signal.aborted) {
        setResults(items);
      }
    })
    .catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setErrorMessage('Gagal memuat daftar slot.');
    });
  return () => controller.abort();
}, [query]);
```

### 3. Me-reset `ErrorBoundary` tanpa menghapus Promise gagal dari cache

```tsx
// Salah — Pseudo-code, tidak untuk dijalankan
function handleRetry() {
  setRetryNonce((n) => n + 1); // Lupa membersihkan cache!
}
```

**Akibatnya:** Meskipun `ErrorBoundary` di-remount dengan `key` baru, pemanggilan `getSlotDetailPromise(tenantSlug, slotId)` mengembalikan instance `Promise` lama yang sudah berada dalam status rejected secara permanen. Tombol `Coba lagi` hanya mengedipkan layar lalu seketika kembali menampilkan banner error yang sama, sehingga pengguna terjebak tanpa cara memulihkan halaman selain hard refresh browser.

```tsx
// Benar — Pseudo-code, bersihkan entri gagal lalu naikkan retryNonce
function handleRetry() {
  clearSlotDetailCache(tenantSlug, slotId);
  setRetryNonce((n) => n + 1);
}
```

### 4. Menguji `<Suspense>` + `use()` tanpa `await act(async () => ...)` atau menyamakan `useDeferredValue` dengan `debounce`

```tsx
// Salah — Pseudo-code, tidak untuk dijalankan
render(<SlotDetailSuspense slotPromise={promise} />);
resolvePromise(mockSlot);
// Tanpa await act(async () => ...), listener internal Suspense belum selesai menempel!
```

**Akibatnya:** Di lingkungan test seperti Vitest + Happy DOM, komponen yang langsung suspend saat mount awal kadang tertahan di fallback status atau memunculkan peringatan `act(...)` karena attachment microtask listener React tidak sempat dituntaskan sebelum assertion berjalan. **Perbaikannya:** Selalu bungkus `render(...)`, resolusi/penolakan Promise, dan interaksi pengguna yang memicu perubahan status Suspense di dalam `await act(async () => { ... })`, seperti terlihat pada `test/async-concurrent.test.tsx`. Demikian pula, jangan menulis asumsi di test bahwa `useDeferredValue` menunggu 300ms seperti debounce — `useDeferredValue` tidak memiliki timer tetap dan menjadwalkan render berdasarkan beban main thread.

---

## Di dunia nyata

Pada aplikasi SaaS multi-tenant operasional seperti **AntreRapi Console**, jam sibuk check-in biasanya terjadi serentak pada akhir pekan pukul 09:00 hingga 12:00. Di satu meja depan, resepsionis membuka dua jenis beban kerja berbeda: pencarian instan pelanggan yang sedang berdiri di depan kasir, serta pengecekan detail layanan dan jadwal terapis lintas cabang (`salon-melati.antrerapi.test` yang berada di zona WIB dan `klinik-sehat.antrerapi.test` di zona WITA). Kondisi jaringan di ruko atau klinik tidak selalu berupa fiber simetris stabil; sering kali laptop terhubung ke Wi-Fi publik atau tether 4G dengan latensi yang melompat dari 40ms ke 1.200ms.

Dalam skenario seperti itu, kombinasi pola dari modul ini langsung menyelesaikan tiga insiden operasional yang mahal:

1. **Menghilangkan bug "hasil hantu" saat pencarian cepat.** Sebelum menggunakan `AbortController`, laporan keluhan pengguna paling klasik adalah daftar pelanggan tiba-tiba berubah sendiri setengah detik setelah mereka berhenti mengetik, menyebabkan salah klik check-in. Pembatalan transport memastikan daftar di layar selalu sejalan dengan kata kunci terakhir di kotak input.
2. **Menjaga responsivitas pengetikan di perangkat kelas menengah.** Banyak outlet memakai laptop kerja lawas atau tablet terjangkau di meja resepsionis. Dengan `useDeferredValue` pada penyaringan ratusan baris antrean dan `useTransition` pada perpindahan tab cabang, huruf yang diketik tetap muncul seketika dan metrik lapangan [INP](../../../05-lampiran/glosarium.md#inp) dapat dipertahankan di bawah batas sehat 200ms.
3. **Menyediakan degradasi halus saat API detail bermasalah.** Saat endpoint ringkasan booking mengalami gangguan sesaat, isolasi `<Suspense>` dan `AsyncErrorBoundary` memastikan hanya panel detail yang menampilkan `role="alert"` beserta tombol `Coba lagi`, sementara kolom pencarian dan check-in tetap dapat diakses.

Secara evolusi arsitektur, pola manual Promise cache + `AbortController` di Bagian I ini sengaja dipelajari dari nol agar Anda memahami mekanisme fundamental yang dijalankan di balik layar. Pada Bagian II nanti, ketika Anda mengadopsi [TanStack Query](../../../05-lampiran/glosarium.md#tanstack-query) 5, semua konsep yang Anda bangun hari ini — kunci cache terindeks tenant, pembatalan otomatis lewat `signal`, pemulihan error deterministik, dan integrasi `useSuspenseQuery` — tetap menjadi prinsip kerja yang sama, hanya saja dikelola secara lebih ringkas dengan dukungan `staleTime`, `gcTime`, deduplikasi request, dan background refetch otomatis.

---

## Latihan

Seluruh latihan mandiri beserta kunci solusi dan pengujian otomatisnya tersedia di subfolder `solusi/latihan-1/` sampai `solusi/latihan-4/`. Setiap folder berdiri sendiri sehingga Anda dapat menjalankan `pnpm install --frozen-lockfile`, `pnpm run typecheck`, dan `pnpm test` langsung di masing-masing folder latihan.

1. **[Dasar] Custom hook `useAbortableSearch` (`solusi/latihan-1/`)** — Ekstrak pola `AbortController`, guard `!controller.signal.aborted`, dan pengabaian `AbortError` dari `ConcurrentSlotSearch` ke dalam custom hook generik `useAbortableSearch<T>` di `src/use-abortable-search.ts`. Buktikan ketahanannya lewat skenario request out-of-order di `test/use-abortable-search.test.tsx`.
   - *Kriteria selesai:* Saat query berubah dari `'a'` ke `'ab'`, `pending['a']?.signal.aborted` bernilai `true`, `pending['ab']?.signal.aborted` bernilai `false`, dan teks `data-testid="out"` tetap menampilkan `'Hasil AB'` meskipun `'Hasil A Lama'` di-resolve belakangan.

2. **[Menengah] Tab jadwal outlet dengan `useTransition` (`solusi/latihan-2/`)** — Bangun komponen `TenantScheduleTabs` (`src/tenant-schedule-tabs.tsx`) dengan aksesibilitas `role="tablist"` dan `role="tab"` untuk berpindah antara cabang `Salon Melati (WIB)` dan `Klinik Sehat (WITA)`. Bungkus pergantian state `activeTab` dengan `startTransition` dan tampilkan pesan status `role="status"` saat `isPending` bernilai `true`.
   - *Kriteria selesai:* Klik tab `Klinik Sehat (WITA)` menampilkan jadwal `Konsultasi Kulit (WITA)`, `pnpm run typecheck` lulus tanpa error, dan pengujian `test/tenant-schedule-tabs.test.tsx` lulus seluruhnya.

3. **[Menengah] Filter 500 antrean memakai `useDeferredValue` (`solusi/latihan-3/`)** — Implementasikan komponen `DeferredBookingList` (`src/deferred-booking-list.tsx`) yang menyaring 500 data antrean (`BIG_BOOKINGS`) menggunakan `useDeferredValue` dan `useMemo`, serta tandai elemen `<ul>` memakai atribut `data-stale={String(isStale)}` ketika `query !== deferredQuery`.
   - *Kriteria selesai:* Mengetik `Nadia Kusuma` pada input `Cari dari 500 antrean` menampilkan item `BK-043 — Nadia Kusuma`, nilai `data-stale` mencerminkan ketertinggalan `deferredQuery`, dan `test/deferred-booking-list.test.tsx` lulus.

4. **[Tantangan] React 19 `use()`, `<Suspense>`, dan `ErrorBoundary` (`solusi/latihan-4/`)** — Buat komponen `BookingDetailSuspense` (`src/booking-detail-suspense.tsx`) yang membaca `Promise<BookingSummary>` memakai `use()` di dalam `<Suspense fallback={<p role="status">Memuat ringkasan...</p>}>` dan dilindungi class `DetailBoundary` (`getDerivedStateFromError`).
   - *Kriteria selesai:* Fallback `Memuat ringkasan...` tampil saat Promise masih pending, teks `BK-77: Laras — Hair Spa` tampil saat resolve, pesan `Server gagal merespons` muncul dalam elemen `role="alert"` saat reject, dan kedua skenario di `test/booking-detail-suspense.test.tsx` lulus.

---

## Ringkasan

- Masalah UI asinkron terbagi menjadi dua akar berbeda: **urutan jaringan out-of-order** (diselesaikan lewat pembatalan request) dan **beban main thread** (diselesaikan lewat penjadwalan concurrent React Fiber).
- Gunakan **`useTransition`** ketika Anda mengendalikan pembaruan state perpindahan tampilan (seperti tab tenant), dan **`useDeferredValue`** ketika Anda hanya ingin menunda pemrosesan nilai cepat (seperti kata kunci pencarian) sambil menjaga input tetap instan.
- Bedakan hook concurrent React dengan `debounce` atau `throttle`: hook React tidak menahan request dengan timer tetap, melainkan memprioritaskan main thread agar [INP](../../../05-lampiran/glosarium.md#inp) tetap responsif.
- Selalu pasangkan efek pencarian asinkron dengan **`AbortController`**, teruskan `signal` ke lapisan API/`fetch`, lakukan guard `!controller.signal.aborted`, dan abaikan `DOMException` bernama `'AbortError'` di blok `.catch()`.
- Gunakan **React 19 `use(promise)`** untuk membuka `Promise` secara deklaratif di dalam **`<Suspense>`**, namun **wajib** menstabilkan identitas `Promise` melalui cache terindeks (`${tenantSlug}:${slotId}`) agar tidak memicu loop suspend tanpa akhir.
- Lindungi setiap `<Suspense>` data dengan **`ErrorBoundary`** (`getDerivedStateFromError` + `componentDidCatch`) dan pastikan aksi `Coba lagi` membersihkan entri cache yang gagal sebelum me-reset boundary.
- Di pengujian Vitest + Happy DOM, gunakan controlled deferred `Promise` untuk menguji race condition secara deterministik serta bungkus render dan resolusi `<Suspense>` dengan `await act(async () => ...)`.

---

## Referensi resmi

- [React 19 `use()` API Reference](https://react.dev/reference/react/use)
- [React `useTransition` Reference](https://react.dev/reference/react/useTransition)
- [React `useDeferredValue` Reference](https://react.dev/reference/react/useDeferredValue)
- [React `<Suspense>` Reference](https://react.dev/reference/react/Suspense)
- [MDN `AbortController` Web API](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)
- [web.dev · Interaction to Next Paint (INP)](https://web.dev/articles/inp)
- [Vitest Documentation](https://vitest.dev/guide/)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M1):

- [ ] Pencarian slot dan pelanggan AntreRapi membatalkan request lama memakai `AbortController`, mengabaikan `AbortError`, serta menjaga input tetap responsif memakai `useTransition` dan `useDeferredValue`.
- [ ] Perpindahan tenant antara cabang WIB dan WITA membatalkan request tenant sebelumnya agar tidak ada kebocoran data lintas tenant.
- [ ] Panel detail booking memakai React 19 `use()` di dalam `<Suspense>` + `ErrorBoundary` dengan Promise cache terindeks `${tenantSlug}:${slotId}` dan tombol `Coba lagi` yang membersihkan cache gagal.

---

← [06 · Forms & validasi kompleks](../06-forms-dan-validasi-kompleks/README.md) · [Bagian I](../README.md) · [Silabus](../../../SILABUS.md) · [08 · Client state & state machine](../../bagian-2-state-data-dan-ui/08-client-state-dan-state-machine/README.md) →
