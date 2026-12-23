# Modul 19 · Design patterns & clean architecture di frontend

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** [Modul 18 · Arsitektur folder, Feature-Sliced Design & boundaries](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md), [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern), [Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern), [Command pattern](../../../05-lampiran/glosarium.md#command-pattern), Node.js `>= 26`, dan pnpm `>= 10`

Design patterns di React bukan berarti meniru arsitektur backend OOP berisi puluhan class `RepositoryImpl`, `AbstractServiceFactory`, dan container dependency injection manual. Clean Architecture yang tepat guna di frontend memisahkan logika domain murni (perhitungan tarif, pemetaan DTO, dan riwayat aksi reversibel) dari komponen UI, lalu menyembunyikan kerumitan koordinasi tersebut di balik Custom Hook Facade yang tipis, bertipe ketat, dan cepat diuji.

Modul ini membedah batas sehat antara Clean Architecture ringan dan over-engineering di aplikasi React 19.3 dengan TypeScript 7.0 strict. Anda akan menerapkan [Adapter / ACL](../../../05-lampiran/glosarium.md#acl), [Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern), [Command pattern](../../../05-lampiran/glosarium.md#command-pattern) (Undo/Redo), dan [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern) secara konkret pada **AntreRapi Console** milik PT Antre Rapi Nusantara (`*.antrerapi.test`), sekaligus mempelajari cara membongkar God Component dan tumpukan Higher-Order Component (HOC) warisan secara bertahap tanpa menghentikan pengembangan fitur.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membedakan batas tanggung jawab antara **domain murni**, **Adapter / Anti-Corruption Layer (ACL)**, **Facade Hook**, dan **komponen UI** di dalam aplikasi React tanpa jatuh ke jebakan over-abstraksi class OOP.
2. Merancang dan mengimplementasikan **Adapter / ACL** (`adaptBookingDtoToDomain`) untuk mengisolasi kontrak DTO API `snake_case` dari model UI sekaligus menegakkan masking nomor telepon sesuai `BR-05` dan normalisasi nilai Rupiah (`BR-02`).
3. Mengganti percabangan `if/else` perhitungan tarif yang rawan melebar menjadi peta **Strategy pattern** bertipe ketat (`PricingStrategy`) menggunakan aritmatika integer Rupiah bebas floating-point drift.
4. Membangun **Command pattern** yang [immutable](../../../05-lampiran/glosarium.md#immutability) (`applyCommand`, `undoCommand`, `redoCommand`) untuk fitur Undo/Redo pemindahan jadwal outlet dengan pengelolaan linimasa `past`/`future` yang konsisten.
5. Merangkum orkestrasi Adapter, Strategy, dan Command di balik satu **Facade Hook** (`useBookingConsoleFacade`) dan menguji seluruh lapisannya secara tepat sasaran memakai Vitest 5 serta React Testing Library (`render` dan `renderHook`).
6. Menyusun strategi migrasi bertahap untuk membongkar God Component, folder `components/` datar raksasa, dan HOC berlapis menjadi modul domain murni serta Custom Hook yang idiomatik.

---

## Konsep

```mermaid
flowchart LR
    DTO["Legacy DTO (snake_case)"] --> ADAPTER["Adapter / ACL (Domain + BR-05)"]
    ADAPTER --> FACADE["Facade Hook (useBookingConsoleFacade)"]
    STRATEGY["Strategy Map (PricingTier BR-02)"] --> FACADE
    COMMAND["Command History (Undo / Redo)"] --> FACADE
    FACADE --> UI["React Component (Tipis & Deklaratif)"]
```

### Masalah yang diselesaikan

Pada awal pengembangan SaaS seperti AntreRapi Console, menaruh pemanggilan API, konversi field `snake_case` ke `camelCase`, rumus diskon member, validasi telepon, dan riwayat pembatalan langsung di dalam satu komponen React terasa paling cepat. Namun begitu jumlah tenant (`salon-melati.antrerapi.test`, `klinik-sehat.antrerapi.test`), variasi promo, dan peran operator bertambah, pendekatan itu runtuh ke dua ekstrem yang sama-sama mahal.

Ekstrem pertama adalah **God Component**: satu file JSX membengkak hingga ratusan baris yang mencampur detail protokol backend (`customer_phone`, `total_idr`), aturan keuangan (`BR-02`), privasi (`BR-05`), efek samping jaringan, dan tata letak UI. Satu perubahan kolom di endpoint reservasi memicu regresi di banyak layar, dan menguji satu rumus diskon memaksa engineer me-render seluruh DOM beserta provider palsu.

Ekstrem kedua muncul ketika tim menyalin arsitektur backend secara mentah: membuat `IBookingRepository`, `BookingRepositoryImpl`, `GetBookingsUseCase`, dan service locator manual hanya untuk meneruskan satu panggilan `fetch`. Pola itu melipatgandakan boilerplate, mematahkan ergonomi React Hooks, dan memperlambat review Pull Request.

Di antara keduanya, pegang satu pertanyaan sebelum menulis abstraksi: **apakah abstraksi ini melindungi perubahan nyata atau mencegah bug bisnis bernilai tinggi?** Jika tidak, fungsi biasa atau hook langsung jauh lebih jelas daripada hierarki class berlapis.

### Clean Architecture ringan vs arsitektur OOP backend

Prinsip terpenting Clean Architecture bukan jumlah folder, melainkan **arah ketergantungan (Dependency Rule)**: logika inti bisnis tidak boleh bergantung pada framework UI, library HTTP, maupun skema payload backend. Di Java atau C#, aturan ini lazim memakai interface, class konkret, dan container [dependency injection](../../../05-lampiran/glosarium.md#dependency-injection).

Di React dengan TypeScript 7, idiom yang paling alami adalah **fungsi murni ([pure function](../../../05-lampiran/glosarium.md#pure-function)) dan modul ES biasa**. File domain cukup mengekspor tipe dan fungsi deterministik tanpa satu pun `import` dari `react`, `react-dom`, `window`, atau `fetch`.

| Aspek | Over-engineering OOP backend | Clean Architecture ringan di React |
|---|---|---|
| Use Case | Class `RescheduleBookingUseCase` dengan `.execute()` | Fungsi murni (`applyCommand`, `getPricingStrategy`) |
| Dependensi | Constructor injection / IoC container | Parameter fungsi, closure, atau Custom Hook |
| Variasi aturan | Subclassing / inheritance berlapis | Peta `Record<Union, Strategy>` bertipe ketat |
| Isolasi API | Class mapper dengan decorator runtime | Fungsi Adapter (`adaptBookingDtoToDomain`) |
| Pengujian | Mock berlapis per interface | Unit test milidetik tanpa DOM + tes Facade tipis |
| Onboarding | Tinggi; banyak lompatan file | Rendah; aliran DTO ke UI terbaca linear |

Membatasi lapisan ke tiga zona — **Domain murni**, **Adapter / Boundary**, dan **Presentation / Facade** — memberi manfaat testability dan ketahanan perubahan tanpa beban boilerplate OOP.

### Hubungan dengan boundary Feature-Sliced Design

[Modul 18](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) menjelaskan bagaimana [Feature-Sliced Design (FSD)](../../../05-lampiran/glosarium.md#fsd) mengatur batas **antar-folder dan antar-slice** (`app → pages → widgets → features → entities → shared`) — menjawab *di mana* file boleh ditaruh.

Modul 19 melengkapinya dengan menjawab **bagaimana merancang isi di dalam slice**:

1. **Adapter / ACL** tinggal di `entities/<nama>/api` atau `model` sebagai gerbang keluar-masuk DTO.
2. **Strategy dan Command murni** tinggal di `entities/<nama>/model` atau `features/<aksi>/model` tanpa impor React.
3. **Facade Hook** tinggal di `features/<aksi>/model` atau `widgets/<panel>/model`, menyatukan state UI (atau TanStack Query/Zustand) dengan fungsi domain.
4. **Komponen JSX** tinggal di segmen `ui/` dengan tugas tunggal me-render data siap pakai dan meneruskan event ke aksi Facade.

Proyek `kode/` sengaja memakai struktur datar ringkas (`src/domain/`, `src/hooks/`, `src/app.tsx`) agar fokus Anda tetap pada keempat pola. Saat masuk ke capstone atau monorepo, file-file tersebut langsung dipindahkan ke segmen FSD yang sesuai.

### Adapter dan Anti-Corruption Layer (ACL)

Backend sering berevolusi berbeda kecepatan dengan frontend. Endpoint lama bisa mengirim `snake_case` (`booking_id`, `customer_name`, `customer_phone`, `slot_time`, `total_idr`), sementara UI AntreRapi Console memakai `camelCase`, integer Rupiah (`BR-02`), dan melarang nomor telepon mentah tampil di tabel ringkasan demi kepatuhan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-05`).

Tanpa [Adapter / ACL](../../../05-lampiran/glosarium.md#acl), properti mentah DTO merembes ke puluhan komponen dan modal. Saat backend mengganti `total_idr` menjadi `gross_amount_idr`, Anda harus menyisir seluruh repo dengan risiko melewatkan satu cabang UI. Adapter berfungsi sebagai **gerbang karantina satu arah**: seluruh ketidakkonsistenan kontrak eksternal berhenti di satu fungsi murni.

```typescript
// Pseudo-code, tidak untuk dijalankan
interface ApiDtoV2 { reservation_code: string; gross_amount_idr: number; contact_msisdn: string; }

function adaptV2(dto: ApiDtoV2): BookingDomainModel {
  return {
    id: dto.reservation_code,
    customerName: 'Tamu Outlet',
    maskedPhone: maskPhoneBr05(dto.contact_msisdn),
    slotTime: '10:00',
    baseRupiah: Math.round(dto.gross_amount_idr),
  };
}
```

Ingat: otorisasi pengungkapan data pribadi penuh tetap wajib ditegakkan di backend (`RBAC`/`ABAC`). Masking di Adapter frontend adalah lapisan defense-in-depth agar UI tidak keliru menampilkan PII mentah dari endpoint warisan.

### Strategy Pattern untuk aturan bisnis bervariasi

Aturan harga, diskon member, dan promo akhir pekan paling sering berubah di SaaS reservasi. Menumpuk `if/else` di komponen daftar booking lalu menyalinnya ke drawer pembayaran membuat cabang mudah terlewat saat tier baru (misalnya `corporate`) ditambahkan, sehingga harga di kartu jadwal berbeda dengan layar check-in.

[Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern) memodelkan setiap variasi aturan sebagai fungsi atau objek bertipe seragam di dalam peta `Record<PricingTier, PricingStrategy>`. Karena `PricingTier` berupa union literal, compiler TypeScript menolak build bila ada tier baru yang belum didaftarkan (prinsip open-closed).

Sesuai `BR-02`, setiap strategi bekerja dalam **integer Rupiah murni** agar bebas floating-point drift IEEE 754. Untuk diskon 15%, kalikan terlebih dahulu lalu bagi 100 dan bulatkan (`Math.round((base * 15) / 100)`); untuk potongan tetap, jaga batas bawah nol dengan `Math.max(0, base - 25000)`. Format `Rp` diterapkan hanya di batas akhir JSX memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.

```typescript
// Pseudo-code, tidak untuk dijalankan
type ExtendedTier = 'regular' | 'member' | 'happy-hour' | 'corporate';

const STRATEGIES: Record<ExtendedTier, (baseRupiah: number) => number> = {
  regular: (base) => base,
  member: (base) => base - Math.round((base * 15) / 100),
  'happy-hour': (base) => Math.max(0, base - 25000),
  corporate: (base) => base - Math.round((base * 10) / 100),
};
```

Gunakan Strategy saat terdapat tiga atau lebih variasi aturan yang rawan berubah atau dipakai lintas layar; untuk kondisi boolean sederhana yang statis, `if` biasa lebih ringkas.

### Command Pattern untuk aksi reversibel (Undo/Redo)

Saat jam sibuk, resepsionis mudah salah klik menggeser jadwal `AR-101` dari `10:00` ke `14:00`. Tanpa jejak aksi, pemulihan mengharuskan reload halaman yang dapat menghapus perubahan lokal lain.

[Command pattern](../../../05-lampiran/glosarium.md#command-pattern) membungkus setiap perubahan menjadi objek dengan pasangan simetris `execute(state)` dan `undo(state)` serta label audit. Riwayat disimpan dalam tiga bagian: `past` (aksi selesai), `current` (state aktif), dan `future` (aksi yang baru di-undo untuk redo).

```mermaid
stateDiagram-v2
    [*] --> Awal: createInitialHistory
    Awal --> SetelahAksi: applyCommand (past+1, future=[])
    SetelahAksi --> SetelahUndo: undoCommand (past-1, future+1)
    SetelahUndo --> SetelahRedo: redoCommand (past+1, future-1)
    SetelahUndo --> CabangBaru: applyCommand baru (future dikosongkan)
    CabangBaru --> SetelahUndo: undoCommand
```

Dua invarian wajib dipegang:

1. **Immutability penuh:** `execute` dan `undo` tidak boleh memutasi array atau objek input karena React membandingkan referensi dengan `Object.is`.
2. **Pengosongan `future` saat aksi baru masuk:** Jika pengguna menekan `Undo` lalu memilih jadwal *yang berbeda*, tumpukan `future` wajib di-reset (`future: []`) agar `Redo` tidak melompat ke linimasa usang.

Pada tab browser yang terbuka seharian, batasi kapasitas `past` (misalnya `maxHistory = 20`) untuk mengendalikan memori, dan rekonsiliasi ulang bila server mengembalikan `409 Conflict` (`BR-04`).

### Facade Pattern sebagai Custom Hook React

Jika komponen `App` meng-import langsung Adapter, Strategy, dan Command lalu merangkai `useState(history)` serta guard sendiri, logika orkestrasi kembali bocor ke UI. [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern) dalam bentuk **Custom Hook** menyatukan semuanya di satu API bersih: komponen cukup memanggil `useBookingConsoleFacade()` dan menerima data siap tampil beserta aksi bisnis.

Komponen tidak perlu mengetahui sumber data awal, format mentah backend sebelum diterjemahkan oleh Adapter, cara perhitungan `finalRupiah`, maupun mekanisme stack `past`/`future`. Anda bebas mengganti array lokal menjadi TanStack Query per tenant (`BR-01`) di dalam Facade tanpa menyentuh `src/app.tsx`. Namun jaga ukurannya: jika satu hook mulai menangani banyak domain yang tidak terkait, pecah kembali menjadi beberapa Facade kecil agar tidak berubah menjadi God Hook.

### Matriks keputusan: kapan memakai pola

| Pola | Gunakan ketika | Lewati ketika | Biaya utama |
|---|---|---|---|
| **Adapter / ACL** | Kontrak API `snake_case`, rawan berubah, butuh `BR-02`/`BR-05` | Skema shared penuh tanpa transformasi | Satu fungsi mapper + tipe DTO |
| **Strategy** | `>= 3` variasi aturan atau dipakai lintas layar | 2 cabang boolean sederhana | Peta objek + union type |
| **Command** | Butuh Undo/Redo, antrean offline, atau audit aksi | Form submit tunggal / toggle filter | Stack `past`/`future` & batas memori |
| **Facade Hook** | Koordinasi `>= 2` sumber state/domain atau reuse | Komponen sederhana dengan 1 `useState` | Risiko membengkak bila kurang kohesif |

### Legacy Bridge Note

Repositori React warisan kerap menggabungkan **folder `components/` datar raksasa**, **Higher-Order Component (HOC) berlapis**, dan **class service wrapper OOP** dengan dependency injection manual:

```typescript
// Pseudo-code, tidak untuk dijalankan
class BookingServiceWrapper {
  constructor(private readonly apiClient: ApiClient) {}
  // Memaksa DI manual untuk fungsi fetch sederhana!
}

export default withTenant(withAuth(withPricing(withReschedule(BookingPage))));
```

Hindari big-bang rewrite. Migrasikan secara bertahap: bekukan penambahan logika baru di God Component; ekstrak transformasi DTO ke Adapter dan rumus harga ke Strategy beserta unit test Vitest; satukan state dari tumpukan HOC ke satu Facade Hook (boleh dijembatani sementara oleh satu HOC tipis bagi komponen class lama); lalu hapus wrapper dan HOC usang satu per satu setelah tes domain lulus.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m19-design-patterns`) mengimplementasikan keempat pola pada modul ini memakai React `19.3.1`, TypeScript `7.0.2` (strict mode dengan `noUncheckedIndexedAccess` dan `exactOptionalPropertyTypes`), Vite `8.4.2`, serta Vitest `5.1.2` dengan environment `jsdom`.

Berikut alur kode nyata di dalam `kode/` dari lapisan terdalam (domain murni) menuju lapisan terluar (Facade Hook, UI, dan pengujian).

### Langkah 1 · Bangun Adapter DTO & masking PII (`booking-adapter.ts`)

Kita mulai dari batas paling luar masuknya data API: `src/domain/booking-adapter.ts`. File ini tidak meng-import React maupun utility browser. Ia mendefinisikan dua kontrak terpisah — `LegacyBookingDto` (mencerminkan bentuk mentah backend `snake_case`) dan `BookingDomainModel` (bentuk aman yang boleh dikonsumsi seluruh aplikasi).

```typescript
// File: src/domain/booking-adapter.ts
export interface LegacyBookingDto {
  booking_id: string;
  customer_name: string;
  customer_phone: string;
  slot_time: string;
  total_idr: number;
}

export interface BookingDomainModel {
  id: string;
  customerName: string;
  maskedPhone: string;
  slotTime: string;
  baseRupiah: number;
}

function maskPhoneBr05(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 10) {
    return '****';
  }
  return `${digits.slice(0, 4)}-****-${digits.slice(-4)}`;
}

/**
 * Adapter / Anti-Corruption Layer: memetakan DTO snake_case API
 * ke model domain UI yang aman (BR-02 integer IDR, BR-05 masking telepon).
 */
export function adaptBookingDtoToDomain(dto: LegacyBookingDto): BookingDomainModel {
  return {
    id: dto.booking_id,
    customerName: dto.customer_name,
    maskedPhone: maskPhoneBr05(dto.customer_phone),
    slotTime: dto.slot_time,
    baseRupiah: Math.round(dto.total_idr),
  };
}
```

Perhatikan tiga detail desain yang membuat fungsi ini tangguh di production. Pertama, `maskPhoneBr05` membersihkan seluruh karakter non-digit (`replace(/\D/g, '')`) sehingga input dengan spasi atau tanda hubung tetap ter-mask konsisten menjadi `0812-****-8901`, dan input terlalu pendek aman dikembalikan sebagai `'****'` agar tidak membocorkan sebagian digit pendek. Kedua, `baseRupiah` dipastikan berupa integer melalui `Math.round(dto.total_idr)` (`BR-02`). Ketiga, properti mentah `customer_phone` tidak pernah di-forward ke `BookingDomainModel`.

### Langkah 2 · Implementasikan Strategy Pattern tarif integer (`pricing-strategy.ts`)

Langkah berikutnya adalah memodelkan variasi tarif tanpa percabangan `if/else` berulang di dalam `src/domain/pricing-strategy.ts`. File ini menyimpan peta `STRATEGIES` bertipe `Record<PricingTier, PricingStrategy>` serta helper pemformatan mata uang lokal `formatRupiah`.

```typescript
// File: src/domain/pricing-strategy.ts
export type PricingTier = 'regular' | 'member' | 'happy-hour';

export interface PricingStrategy {
  readonly id: PricingTier;
  readonly label: string;
  calculateTotalRupiah: (baseRupiah: number) => number;
}

const STRATEGIES: Record<PricingTier, PricingStrategy> = {
  regular: {
    id: 'regular',
    label: 'Tarif Reguler',
    calculateTotalRupiah: (base) => base,
  },
  member: {
    id: 'member',
    label: 'Diskon Member 15%',
    calculateTotalRupiah: (base) => base - Math.round((base * 15) / 100),
  },
  'happy-hour': {
    id: 'happy-hour',
    label: 'Happy Hour -Rp 25.000',
    calculateTotalRupiah: (base) => Math.max(0, base - 25000),
  },
};

export function getPricingStrategy(tier: PricingTier): PricingStrategy {
  return STRATEGIES[tier];
}

export function formatRupiah(amountRupiah: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountRupiah);
}
```

Karena `STRATEGIES` menggunakan `Record<PricingTier, PricingStrategy>`, seluruh metadata UI (`label`) sekaligus fungsi kalkulasi (`calculateTotalRupiah`) hidup di satu sumber kebenaran. Di strategi `member`, perkalian `base * 15` dikerjakan sebelum pembagian `100` lalu dibulatkan agar hasil selalu integer Rupiah. Di strategi `happy-hour`, `Math.max(0, base - 25000)` mencegah harga negatif untuk layanan murah di bawah Rp 25.000.

### Langkah 3 · Rancang engine Command Undo/Redo generic (`command-history.ts`)

Selanjutnya kita buat mesin riwayat perintah yang tidak terikat pada domain booking saja. Berkat parameter generik `<TState>`, `src/domain/command-history.ts` dapat dipakai ulang untuk pemindahan jadwal staf, perubahan urutan antrean, maupun pengeditan konfigurasi layanan.

```typescript
// File: src/domain/command-history.ts
export interface StateCommand<TState> {
  readonly label: string;
  execute: (state: TState) => TState;
  undo: (state: TState) => TState;
}

export interface CommandHistoryState<TState> {
  current: TState;
  past: readonly StateCommand<TState>[];
  future: readonly StateCommand<TState>[];
}

export function createInitialHistory<TState>(initial: TState): CommandHistoryState<TState> {
  return { current: initial, past: [], future: [] };
}

export function applyCommand<TState>(
  history: CommandHistoryState<TState>,
  command: StateCommand<TState>,
): CommandHistoryState<TState> {
  return {
    current: command.execute(history.current),
    past: [...history.past, command],
    future: [],
  };
}

export function undoCommand<TState>(
  history: CommandHistoryState<TState>,
): CommandHistoryState<TState> {
  const last = history.past[history.past.length - 1];
  if (!last) return history;
  return {
    current: last.undo(history.current),
    past: history.past.slice(0, -1),
    future: [last, ...history.future],
  };
}

export function redoCommand<TState>(
  history: CommandHistoryState<TState>,
): CommandHistoryState<TState> {
  const next = history.future[0];
  if (!next) return history;
  return {
    current: next.execute(history.current),
    past: [...history.past, next],
    future: history.future.slice(1),
  };
}
```

Karena `tsconfig.json` mengaktifkan `noUncheckedIndexedAccess: true`, `history.past[history.past.length - 1]` dan `history.future[0]` otomatis bertipe `StateCommand<TState> | undefined`. Pengecekan `if (!last) return history;` dan `if (!next) return history;` diwajibkan oleh compiler sekaligus mencegah render ulang tak perlu saat stack kosong (referensi `history` tetap identik).

### Langkah 4 · Satukan semua di Facade Hook (`use-booking-console-facade.ts`)

Kini kita merakit ketiga modul domain murni ke dalam satu Custom Hook React di `src/hooks/use-booking-console-facade.ts`. Ini adalah satu-satunya file pada jalur bisnis yang mengenal `useState` dari React.

```typescript
// File: src/hooks/use-booking-console-facade.ts
import { useState } from 'react';
import { adaptBookingDtoToDomain, type BookingDomainModel, type LegacyBookingDto } from '../domain/booking-adapter.ts';
import {
  applyCommand,
  createInitialHistory,
  redoCommand,
  undoCommand,
} from '../domain/command-history.ts';
import { getPricingStrategy, type PricingTier } from '../domain/pricing-strategy.ts';

const INITIAL_DTOS: readonly LegacyBookingDto[] = [
  {
    booking_id: 'AR-101',
    customer_name: 'Ayu Lestari',
    customer_phone: '081234568901',
    slot_time: '10:00',
    total_idr: 160000,
  },
  {
    booking_id: 'AR-102',
    customer_name: 'Budi Santoso',
    customer_phone: '081398765432',
    slot_time: '11:30',
    total_idr: 200000,
  },
];

/**
 * Facade Hook: menyembunyikan kompleksitas Adapter DTO, Strategy tarif,
 * dan Command history (Undo/Redo) di balik satu API bersih untuk komponen UI.
 */
export function useBookingConsoleFacade() {
  const [tier, setTier] = useState<PricingTier>('regular');
  const [history, setHistory] = useState(() =>
    createInitialHistory<readonly BookingDomainModel[]>(INITIAL_DTOS.map(adaptBookingDtoToDomain)),
  );

  const strategy = getPricingStrategy(tier);
  const bookings = history.current.map((item) => ({
    ...item,
    finalRupiah: strategy.calculateTotalRupiah(item.baseRupiah),
  }));

  function rescheduleSlot(bookingId: string, nextSlotTime: string) {
    const prevBooking = history.current.find((b) => b.id === bookingId);
    if (!prevBooking || prevBooking.slotTime === nextSlotTime) return;
    const prevSlotTime = prevBooking.slotTime;

    setHistory((h) =>
      applyCommand(h, {
        label: `Geser ${bookingId} ke ${nextSlotTime}`,
        execute: (rows) =>
          rows.map((r) => (r.id === bookingId ? { ...r, slotTime: nextSlotTime } : r)),
        undo: (rows) =>
          rows.map((r) => (r.id === bookingId ? { ...r, slotTime: prevSlotTime } : r)),
      }),
    );
  }

  return {
    tier,
    setTier,
    strategyLabel: strategy.label,
    bookings,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    rescheduleSlot,
    undo: () => setHistory(undoCommand),
    redo: () => setHistory(redoCommand),
  };
}
```

Beberapa hal cerdas terjadi di hook sepanjang 72 baris ini:

- **Lazy initializer pada `useState`:** Pemetaan awal `INITIAL_DTOS.map(adaptBookingDtoToDomain)` dibungkus fungsi panah `() => createInitialHistory(...)` sehingga Adapter hanya berjalan sekali saat mount, bukan di setiap render ulang.
- **Derived state tanpa `useEffect`:** `bookings` dengan properti `finalRupiah` dihitung langsung dari kombinasi `history.current` dan `strategy` aktif. Kita tidak menyimpan duplikat `finalRupiah` di state terpisah sehingga mustahil terjadi desinkronisasi antara dropdown strategi dan harga di tabel.
- **Guard no-op di `rescheduleSlot`:** Jika booking tidak ditemukan atau `prevBooking.slotTime === nextSlotTime`, hook langsung keluar agar stack `past` tidak tercemar oleh perintah kosong yang tidak mengubah apa pun.
- **Functional state update (`setHistory((h) => applyCommand(h, ...))`):** Memastikan urutan pembaruan tetap aman ketika pengguna mengklik beberapa tombol secara cepat dalam satu batch render React 19.

### Langkah 5 · Jaga komponen UI tetap tipis dan deklaratif (`app.tsx`)

Dengan Facade Hook di tempatnya, `src/app.tsx` berubah menjadi komponen presentasi yang sangat mudah dibaca. Tidak ada logika bisnis, tidak ada referensi ke `booking_id` atau `customer_phone`, dan tidak ada manipulasi array stack.

```tsx
// File: src/app.tsx
import { formatRupiah, type PricingTier } from './domain/pricing-strategy.ts';
import { useBookingConsoleFacade } from './hooks/use-booking-console-facade.ts';

export function App() {
  const {
    tier,
    setTier,
    strategyLabel,
    bookings,
    canUndo,
    canRedo,
    rescheduleSlot,
    undo,
    redo,
  } = useBookingConsoleFacade();

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 19 Design Patterns &amp; Clean Architecture</h1>
      </header>
      <main className="app-shell">
        <section className="panel" aria-labelledby="patterns-heading">
          <h2 id="patterns-heading">Konsol Penjadwalan &amp; Tarif ({strategyLabel})</h2>
          <div className="toolbar">
            <label htmlFor="m19-tier">Strategi tarif:</label>
            <select
              id="m19-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as PricingTier)}
            >
              <option value="regular">Tarif Reguler</option>
              <option value="member">Diskon Member 15%</option>
              <option value="happy-hour">Happy Hour -Rp 25.000</option>
            </select>

            <button type="button" disabled={!canUndo} onClick={undo}>
              Undo
            </button>
            <button type="button" disabled={!canRedo} onClick={redo}>
              Redo
            </button>
          </div>

          <ul>
            {bookings.map((b) => (
              <li key={b.id}>
                <strong>{b.id}</strong> — {b.customerName} ({b.maskedPhone}) · Jam{' '}
                <span data-testid={`slot-${b.id}`}>{b.slotTime}</span> ·{' '}
                <span data-testid={`price-${b.id}`}>{formatRupiah(b.finalRupiah)}</span>{' '}
                <button type="button" onClick={() => rescheduleSlot(b.id, '14:00')}>
                  Geser {b.id} ke 14:00
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
```

Atribut `disabled={!canUndo}` dan `disabled={!canRedo}` terhubung langsung ke sinyal boolean dari Facade sehingga status aksesibilitas tombol selalu sinkron dengan isi stack. Selain itu, `formatRupiah` dipanggil tepat di titik render JSX sehingga nilai `finalRupiah` di lapisan domain tetap berupa angka murni yang mudah dihitung dan dibandingkan.

### Langkah 6 · Strategi pengujian berlapis (`design-patterns.test.tsx` & `vite.config.ts`)

Arsitektur yang bersih langsung terbayar di suite pengujian. Di `vite.config.ts`, Vitest dikonfigurasi memakai `environment: 'jsdom'` untuk seluruh file `test/**/*.test.{ts,tsx}`.

```typescript
// File: vite.config.ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

Lalu di `test/design-patterns.test.tsx`, kita menggabungkan dua unit test domain murni (cepat, tanpa `render` sama sekali) dan satu integration test tipis lewat React Testing Library untuk memastikan kabel penghubung antara UI, Facade Hook, Strategy, dan Command bekerja utuh.

```tsx
// File: test/design-patterns.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { adaptBookingDtoToDomain } from '../src/domain/booking-adapter.ts';
import { getPricingStrategy } from '../src/domain/pricing-strategy.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 19 · Design Patterns (Adapter, Strategy, Command, Facade)', () => {
  it('Adapter memetakan DTO snake_case ke domain dan me-mask nomor telepon (BR-05)', () => {
    const model = adaptBookingDtoToDomain({
      booking_id: 'AR-999',
      customer_name: 'Sari Dewi',
      customer_phone: '081234568901',
      slot_time: '09:00',
      total_idr: 150000,
    });
    expect(model).toEqual({
      id: 'AR-999',
      customerName: 'Sari Dewi',
      maskedPhone: '0812-****-8901',
      slotTime: '09:00',
      baseRupiah: 150000,
    });
  });

  it('Strategy menghitung tarif integer IDR tanpa floating-point drift (BR-02)', () => {
    expect(getPricingStrategy('regular').calculateTotalRupiah(160000)).toBe(160000);
    expect(getPricingStrategy('member').calculateTotalRupiah(160000)).toBe(136000);
    expect(getPricingStrategy('happy-hour').calculateTotalRupiah(160000)).toBe(135000);
  });

  it('Facade + Command mendukung pindah jadwal dengan Undo/Redo dan ganti strategi tarif', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('slot-AR-101').textContent).toBe('10:00');
    await user.click(screen.getByRole('button', { name: 'Geser AR-101 ke 14:00' }));
    expect(screen.getByTestId('slot-AR-101').textContent).toBe('14:00');

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByTestId('slot-AR-101').textContent).toBe('10:00');

    await user.click(screen.getByRole('button', { name: 'Redo' }));
    expect(screen.getByTestId('slot-AR-101').textContent).toBe('14:00');

    await user.selectOptions(screen.getByLabelText('Strategi tarif:'), 'member');
    expect(screen.getByTestId('price-AR-101').textContent).toContain('136.000');
  });
});
```

### Menjalankan dan menguji

Masuk ke folder `kode/`, pasang dependency terkunci, jalankan pemeriksaan tipe, build production, pengujian Vitest, atau jalankan skrip verifikasi menyeluruh `uji.ps1` yang turut memeriksa keempat solusi latihan:

```powershell
cd 01-react/bagian-4-arsitektur-skala-besar/19-design-patterns-dan-clean-architecture-di-frontend/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm test
pnpm run build
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
=== Menguji Modul 19 React · Design Patterns & Clean Architecture ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (tsc --noEmit, vite build & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, dokumentasi README, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Build production & design patterns (Adapter, Strategy, Command, Facade) terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 19 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Pertahankan fungsi domain (`Strategy`, `Adapter`, `Command`) tetap murni bebas `react`, `window`, dan efek samping jaringan agar 100% deterministik, mudah di-refactor, dan cepat diuji di Vitest.

- **Mulai dari fungsi dan Custom Hook terlebih dahulu:** Jangan membuat `class`, `abstract class`, atau interface `IXxxService` bila fungsi murni atau hook biasa sudah memenuhi kebutuhan. Terapkan abstraksi baru setelah ada bukti pengulangan atau volatilitas aturan bisnis yang nyata (Rule of Three).
- **Satukan titik pemetaan DTO di Adapter dan pasangkan dengan validasi runtime:** Komponen UI tidak boleh mengenal field backend seperti `customer_phone` atau `total_idr`. Pada panggilan API nyata (misalnya di dalam fungsi `queryFn` TanStack Query), validasi payload memakai skema Zod sebelum diteruskan ke Adapter sehingga anomali server tertangkap sedini mungkin di batas jaringan, bukan menjadi `NaN` atau crash di JSX.
- **Aktifkan opsi ketat TypeScript 7.0:** Seperti pada `kode/tsconfig.json`, aktifkan `strict: true`, `noUncheckedIndexedAccess: true`, dan `exactOptionalPropertyTypes: true`. Opsi `noUncheckedIndexedAccess` secara langsung mencegah bug runtime saat membaca elemen stack `past[past.length - 1]` atau `future[0]` pada Command pattern.
- **Gunakan integer Rupiah dan `Intl.NumberFormat('id-ID')` hanya di batas tampilan (`BR-02`):** Simpan serta kirim uang sebagai integer Rupiah (`160000`, bukan `160000.00` atau string `'Rp 160.000'`). Pembulatan hanya terjadi pada titik kalkulasi persentase di dalam Strategy, dan pemformatan dilakukan tepat saat me-render JSX.
- **Batasi ukuran history Command dan bersihkan saat pindah tenant (`BR-01`):** Jangan biarkan stack `past` tumbuh tanpa batas di browser yang terbuka 10 jam sehari di meja resepsionis. Tetapkan `maxHistory` yang wajar (misalnya 20–50 aksi) dan wajib reset stack Undo/Redo bersamaan dengan invalidation cache TanStack Query ketika operator berpindah dari `salon-melati.antrerapi.test` ke `klinik-sehat.antrerapi.test`.
- **Terapkan prinsip minimisasi PII pada Adapter dan log (`BR-05`):** Jangan menyimpan nomor telepon atau NIK mentah di objek `Command.label` yang berpotensi dikirim ke sistem error tracking atau ditampilkan pada riwayat toast. Gunakan ID reservasi (`AR-101`) dan jam slot (`14:00`) sebagai label perintah yang informatif sekaligus aman untuk audit UU PDP.
- **Pisahkan derivasi state dari `useEffect`:** Seperti `finalRupiah` di `useBookingConsoleFacade`, hitung data turunan langsung saat render (atau bungkus `useMemo` hanya bila terukur mahal secara profiling). Hindari pola menyalin state `bookings` ke state baru lewat `useEffect` setiap kali `tier` berubah.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membungkus setiap endpoint tunggal ke dalam tiga lapis `Repository → Service → UseCase → Hook` tanpa logika bisnis nyata hanya menambah file boilerplate, memperpanjang code review, dan menyembunyikan alur data sebenarnya dari tim.

### 1. Over-abstraksi wrapper berlapis tanpa logika domain

Pola ini paling sering terjadi ketika tim yang terbiasa dengan backend enterprise memindahkan struktur folder satu-ke-satu ke repositori React.

```typescript
// Pseudo-code, tidak untuk dijalankan
class BookingRepository {
  fetch() { return fetch('/api/bookings').then((r) => r.json()); }
}
class GetBookingsUseCase {
  constructor(private readonly repo: BookingRepository) {}
  execute() { return this.repo.fetch(); } // Hanya meneruskan panggilan!
}
```

**Akibatnya:** Perubahan satu parameter filter (misalnya `outletId`) memaksa engineer mengedit lima file sekaligus di berbagai folder meski tidak ada satu pun aturan bisnis yang berubah. Pengujian pun ikut rumit karena harus membuat mock untuk setiap class perantara.

**Perbaikannya:** Panggil client HTTP + Adapter DTO langsung dari lapisan query atau Facade Hook. Tambahkan fungsi domain terpisah hanya ketika benar-benar ada transformasi, validasi, perhitungan, atau orkestrasi non-trivial.

### 2. Memutasi state lama di dalam `Command`

Kesalahan klasik saat menulis Command pattern di JavaScript adalah langsung mengubah properti objek di dalam array `rows`.

```typescript
// Pseudo-code, tidak untuk dijalankan
applyCommand(history, {
  label: 'Geser AR-101',
  execute: (rows) => {
    rows[0].slotTime = '14:00'; // Mutasi referensi di tempat!
    return rows;
  },
  undo: (rows) => rows, // Referensi lama sudah berubah!
});
```

**Akibatnya:** React tidak mendeteksi perubahan karena referensi array `rows` tetap sama sehingga UI bisa gagal me-render ulang. Lebih parah lagi, ketika pengguna menekan `Undo`, objek di masa lalu sudah tertimpa menjadi `'14:00'` sehingga jadwal awal `'10:00'` hilang selamanya.

**Perbaikannya:** Selalu kembalikan salinan array dan objek baru lewat `.map()` + spread operator (immutability), lalu tangkap `prevSlotTime` sebagai nilai primitif sebelum `execute` berjalan — persis seperti implementasi di `useBookingConsoleFacade`.

### 3. Kebocoran kontrak DTO mentah dan PII ke komponen JSX

Karena terasa cepat di awal, developer terkadang langsung menyimpan respons API ke state dan membacanya di komponen tampilan.

```tsx
// Pseudo-code, tidak untuk dijalankan
function BookingRow({ dto }: { dto: LegacyBookingDto }) {
  return (
    <li>
      {dto.booking_id} · {dto.customer_phone} · Rp {dto.total_idr}
    </li>
  );
}
```

**Akibatnya:** Saat API mengubah nama kolom `customer_phone`, seluruh komponen tabel patah. Selain itu, nomor telepon mentah pelanggan langsung tercetak di DOM, screenshot laporan bug, dan potensi log error — melanggar aturan privasi `BR-05` dan prinsip perlindungan data UU PDP.

**Perbaikannya:** Paksa seluruh data melewati `adaptBookingDtoToDomain` di batas aplikasi sehingga tipe `LegacyBookingDto` tidak pernah di-import oleh komponen di lapisan `ui/`.

### 4. Lupa mengosongkan cabang `future` atau mengandalkan floating-point pada tarif

Dua bug halus yang sering lolos dari code review karena tidak melempar runtime error adalah perhitungan persen berbasis desimal langsung dan manajemen stack `redo` yang bocor.

```typescript
// Pseudo-code, tidak untuk dijalankan
const discounted = base * 0.85; // Rawan floating-point drift (mis. .00000000000001)
const nextHistory = {
  current: command.execute(history.current),
  past: [...history.past, command],
  future: history.future, // SALAH: tidak dikosongkan saat cabang baru dibuat!
};
```

**Akibatnya:** Subtotal ribuan transaksi bisa meleset Rp 1–Rp 2 saat direkonsiliasi dengan buku besar keuangan (`BR-02`), dan pengguna yang menekan `Undo` lalu memilih slot berbeda masih bisa menekan `Redo` ke aksi usang yang menimpa jadwal baru.

**Perbaikannya:** Lakukan perkalian integer sebelum pembagian lalu bulatkan (`base - Math.round((base * 15) / 100)`), serta selalu reset `future: []` di dalam `applyCommand`.

---

## Di dunia nyata

Pada aplikasi operasional multi-tenant seperti **AntreRapi Console**, empat pola pada modul ini bukan teori akademis, melainkan pengaman langsung terhadap gangguan harian di outlet jasa.

Bayangkan jam sibuk Sabtu siang di dua tenant sekaligus: `salon-melati.antrerapi.test` (zona waktu `Asia/Jakarta`, `BR-03`) dan `klinik-sehat.antrerapi.test` (zona waktu `Asia/Makassar`). Di meja depan, seorang resepsionis harus memindahkan tiga booking berturut-turut karena salah satu terapis terlambat tiba. Karena aksi pemindahan slot dikemas lewat **Command pattern** di balik Facade Hook, setiap salah klik cukup dipulihkan dengan satu tekan `Undo` tanpa menyentuh backend berulang kali sampai urutan baru benar-benar final — sekaligus meminimalkan risiko konflik `409 Conflict` (`BR-04`). Di sisi lain, tombol `Undo` tidak pernah membawa riwayat dari tenant berbeda karena stack di-reset bersamaan saat konteks tenant aktif (`BR-01`) berganti.

Beberapa minggu kemudian, tim produk meluncurkan paket promo akhir bulan baru untuk klien klinik dan salon. Karena perhitungan harga sudah diisolasi di **Strategy pattern** bertipe integer Rupiah (`BR-02`), penambahan varian promo dilakukan cukup di satu modul domain beserta unit test-nya, tanpa menyisir komponen halaman antrean, layar check-in, maupun ringkasan nota pembayaran. Risiko perbedaan harga antara kartu daftar booking dan total akhir yang dibayar pelanggan turun drastis.

Di kuartal berikutnya, tim backend mulai memigrasikan sebagian endpoint penjadwalan dari layanan lama (`snake_case` `booking_id`, `total_idr`) ke API baru (`camelCase` dengan struktur ter-normalisasi). Berkat **Adapter / ACL**, tim frontend cukup menyiapkan satu fungsi mapper baru yang memetakan format baru ke `BookingDomainModel` yang sama, lalu mengalihkannya secara bertahap lewat feature flag per tenant. Seluruh komponen UI, test interaksi, dan skrip aksesibilitas tetap berjalan tanpa modifikasi besar.

Sementara itu, saat tim keamanan dan kepatuhan melakukan audit berkala terkait [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), mereka dapat memverifikasi secara terpusat di satu file Adapter bahwa nomor telepon pelanggan di tabel ringkasan telah di-mask (`BR-05`) dan tidak ada properti mentah `customer_phone` yang diteruskan ke lapisan presentasi maupun label perintah audit. Arsitektur yang tepat guna membuat fitur cepat dikirim sekaligus tahan diaudit.

---

## Latihan

Seluruh latihan mandiri beserta kunci jawaban lengkap yang lulus `typecheck` dan `vitest run` tersedia di folder `solusi/latihan-1` sampai `solusi/latihan-4`. Setiap latihan berdiri sebagai proyek Vitest independen sehingga Anda dapat mengerjakannya secara berurutan tanpa saling mengganggu.

1. **[Dasar] Adapter DTO Legacy ke Domain Model** — Implementasikan fungsi murni `mapLegacyBookingDto` di dalam `src/legacy-adapter.ts` untuk memetakan kontrak `RawBookingDto` (`booking_id`, `customer_phone`, `total_idr`) menjadi model domain UI dengan masking telepon `BR-05` dan pembulatan integer Rupiah (`BR-02`). Lihat referensi di [solusi/latihan-1/](solusi/latihan-1/README.md) (`src/legacy-adapter.ts` dan `test/legacy-adapter.test.ts`).
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1` lulus; `booking_id`, `customer_phone`, dan `total_idr` terpetakan bersih menjadi `{ id, maskedPhone, totalRupiah }`, nomor 10+ digit ter-mask ke format `0812-****-8901`, dan nomor kurang dari 10 digit menghasilkan `'****'`.

2. **[Menengah] Strategy Pattern Tarif Integer IDR (`BR-02`)** — Implementasikan `createPricingEngine` di dalam `src/pricing-engine.ts` berbasis peta `Record<Tier, (baseRupiah: number) => number>` untuk tier `regular`, `vip` (diskon 20%), dan `promo` (potongan tetap Rp 30.000 dengan batas bawah Rp 0). Tambahkan validasi runtime yang menolak angka desimal atau negatif. Lihat referensi di [solusi/latihan-2/](solusi/latihan-2/README.md) (`src/pricing-engine.ts` dan `test/pricing-engine.test.ts`).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2` lulus; `compute('regular', 150000)` mengembalikan `150000`, `vip` dan `promo` masing-masing mengembalikan `120000`, serta input non-integer seperti `150.5` atau negatif melempar `Error('Tarif wajib integer IDR >= 0.')`.

3. **[Menengah] Command Pattern Undo/Redo dengan batas kapasitas** — Bangun `createUndoRedoStack<T>(initial, maxHistory = 20)` di dalam `src/undo-redo-stack.ts` yang menyediakan `getState`, `execute`, `undo`, dan `redo`. Pastikan riwayat `past` dipangkas maksimal sebesar `maxHistory` dan cabang `future` selalu dikosongkan setiap kali perintah baru dieksekusi. Lihat referensi di [solusi/latihan-3/](solusi/latihan-3/README.md) (`src/undo-redo-stack.ts` dan `test/undo-redo-stack.test.ts`).
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3` lulus; rangkaian `execute → undo → redo` mengembalikan state yang tepat, panggilan `undo` pada stack kosong tidak merusak state, dan jumlah riwayat `past` tidak pernah melampaui `maxHistory` (termasuk saat Anda menambahkan kasus uji ekstra untuk 3 aksi dengan `maxHistory = 2` dan uji pengosongan `future`).

4. **[Tantangan] Facade Hook `useScheduleFacade` & pengujian `renderHook`** — Buat Custom Hook `useScheduleFacade` di dalam `src/use-schedule-facade.ts` yang menyatukan state daftar `ScheduleSlot`, pengaturan `discountPercent`, perhitungan `finalRupiah` integer, `moveSlot`, dan `undoLastMove`. Uji seluruh alurnya memakai `renderHook` dan `act` dari `@testing-library/react`. Lihat referensi di [solusi/latihan-4/](solusi/latihan-4/README.md) (`src/use-schedule-facade.ts` dan `test/use-schedule-facade.test.tsx`).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4` lulus; perubahan `discountPercent` ke `10` pada tarif `100000` menghasilkan `finalRupiah` `90000`, `moveSlot('AR-1', '13:00')` memperbarui jadwal ke `'13:00'`, dan `undoLastMove()` mengembalikannya ke `'09:00'` tanpa me-render komponen UI tambahan.

---

## Ringkasan

- Terapkan **Clean Architecture ringan** di React: pisahkan fungsi domain murni (tanpa `import react` atau `fetch`) dari komponen UI, dan hindari meniru boilerplate class OOP backend yang tidak membawa nilai bisnis.
- Selaraskan dengan **Feature-Sliced Design** (Modul 18): FSD mengatur batas *di mana* file berada, sedangkan Modul 19 mengatur *bagaimana* logika di dalam slice diorganisasi agar kohesif dan tahan perubahan.
- Gunakan **Adapter / Anti-Corruption Layer** sebagai gerbang karantina tunggal antara DTO API `snake_case` dan model domain UI, sekaligus menegakkan normalisasi integer Rupiah (`BR-02`) dan masking PII (`BR-05`).
- Ganti percabangan `if/else` perhitungan harga atau promo yang mudah meluas dengan peta **Strategy pattern** bertipe `Record<Union, Strategy>` agar compiler TypeScript menjamin kelengkapan setiap tier baru.
- Bungkus aksi berisiko salah klik ke dalam **Command pattern** yang immutable (`execute`/`undo`), kosongkan cabang `future` ketika aksi baru masuk, dan batasi ukuran riwayat `past` agar memori browser tetap aman.
- Rangkum koordinasi Adapter, Strategy, dan Command di balik **Facade Hook** (`useBookingConsoleFacade`) supaya komponen JSX tetap tipis, deklaratif, dan mudah diuji dengan kombinasi unit test domain murni serta `renderHook`.
- Bongkar warisan **God Component**, folder `components/` datar raksasa, dan HOC berlapis secara bertahap dengan mengekstrak logika domain murni terlebih dahulu baru memindahkan orkestrasi state ke Facade Hook.

---

## Referensi resmi

- [React Documentation · Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks) — Panduan resmi merancang Custom Hook untuk mengekstrak dan membagikan logika stateful antar-komponen.
- [Patterns.dev · Design Patterns for Modern Web Apps](https://www.patterns.dev/) — Referensi pola desain modern khusus ekosistem JavaScript dan React (termasuk Hooks, Facade, dan pemisahan tanggung jawab).
- [Feature-Sliced Design · Official Documentation](https://feature-sliced.design/) — Panduan resmi arsitektur slice dan penempatan segmen `api`, `model`, serta `ui` agar selaras dengan modul ini.
- [TypeScript Documentation · Handbook](https://www.typescriptlang.org/docs/) — Dokumentasi resmi union types, `Record`, generics, dan konfigurasi compiler strict mode.
- [MDN Web Docs · Intl.NumberFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat) — Spesifikasi API standar browser untuk pemformatan mata uang `IDR` berbasis locale `id-ID`.
- [Vitest Documentation · Guide](https://vitest.dev/guide/) — Panduan konfigurasi test runner Vitest 5 untuk unit test domain murni dan pengujian komponen/hook berbasis `jsdom`.

---

## Checkpoint capstone

Terapkan konsep modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M4):

- [ ] Seluruh halaman dan tabel konsol berkomunikasi lewat Facade Hook dan Adapter DTO tanpa mengakses raw DTO backend (`booking_id`, `customer_phone`, `total_idr`) di dalam JSX.
- [ ] Perhitungan harga layanan, diskon, dan DP dimodelkan lewat Strategy pattern integer Rupiah bebas floating-point (`BR-02`) dan diformat dengan `Intl.NumberFormat('id-ID')` di lapisan tampilan.
- [ ] Fitur pemindahan slot jadwal atau aksi kritis operator dilengkapi Command history immutable yang dibatasi kapasitasnya serta di-reset saat pergantian tenant aktif (`BR-01`).
- [ ] Suite pengujian memiliki cakupan unit test domain murni (Adapter & Strategy) terpisah dari tes interaksi Facade/UI sehingga regresi `BR-02` dan `BR-05` tertangkap cepat di CI.

---

← [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) · [Bagian IV](../README.md) · [Silabus](../../../SILABUS.md) · [20 · Monorepo, shared design system & tooling](../20-monorepo-shared-design-system-dan-tooling/README.md) →
