# F11 · TypeScript 2: generics, utility/mapped types & discriminated union

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±5 jam
>
> **Prasyarat:** [F10 · TypeScript 1: tipe dasar, union, narrowing & strict tsconfig](../F10-typescript-1-tipe-dasar-union-narrowing-dan-strict-tsconfig/README.md)

Di aplikasi frontend berukuran nyata, kita tidak menulis ulang definisi fungsi pengindeksan untuk setiap entitas atau menduplikasi interface setiap kali mengirim payload edit parsial ke API. Modul ini membahas cara membangun abstraksi aman sekaligus lentur di TypeScript melalui **[generics](../../05-lampiran/glosarium.md#generics)**, state machine bebas status mustahil memakai **[discriminated union](../../05-lampiran/glosarium.md#discriminated-union)**, derivasi kontrak tipe otomatis dengan **[utility type](../../05-lampiran/glosarium.md#utility-types)** dan **[mapped type](../../05-lampiran/glosarium.md#mapped-type)**, serta **[branded type](../../05-lampiran/glosarium.md#branded-type)** untuk mencegah ID domain tertukar.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang generic function, generic interface, default type parameter, dan constraint `extends` / `keyof` sehingga logika koleksi dapat dipakai ulang tanpa mengorbankan presisi tipe.
2. Memodelkan [finite state machine (FSM)](../../05-lampiran/glosarium.md#fsm) UI dengan discriminated union serta menjaga kelengkapan cabang lewat [exhaustiveness checking](../../05-lampiran/glosarium.md#exhaustiveness-checking) berbasis `never`.
3. Menurunkan kontrak DTO dan bentuk state dari satu sumber kebenaran memakai utility type (`Pick`, `Omit`, `Partial`, `Required`, `Record`, `Readonly`, `ReturnType`, `Awaited`).
4. Menerapkan mapped type dasar, key remapping (`as`), conditional type sederhana (`infer`), serta branded type untuk memisahkan tipe ID bernilai string pada waktu kompilasi.

## Konsep

### Masalah yang diselesaikan

Tanpa kemampuan komposisi tipe tingkat lanjut, developer terjebak dalam dua ekstrem yang sama-sama mahal. Ekstrem pertama adalah menyalin-tempel fungsi utilitas yang sama berkali-kali—misalnya `indexOrdersById`, `indexCustomersById`, lalu `indexProductsById`—atau membuat duplikasi tipe `CustomerResponse`, `CustomerCreateBody`, dan `CustomerUpdateBody` secara terpisah sehingga perubahan satu nama field mengharuskan penyuntingan di belasan lokasi. Ekstrem kedua justru lebih berbahaya: menyerah memakai `any` atau `Record<string, unknown>` sehingga seluruh keuntungan autocomplete dan pencegahan bug pada editor lenyap.

Masalah klasik kedua terjadi di manajemen status asinkron UI. Banyak tim memodelkan proses pemuatan data memakai tiga bendera boolean independen: `isLoading: boolean`, `isError: boolean`, dan `data: Product[] | null`. Struktur itu membiarkan **impossible state** lahir secara sah di mata compiler—misalnya `isLoading: true` bersamaan dengan `isError: true` dan `data: [...]`—sehingga layar bisa memutar spinner loading sekaligus menumpuk pesan error merah akibat pengembang lupa me-reset satu boolean saat mengulang request.

Masalah ketiga berasal dari sifat [structural typing](../../05-lampiran/glosarium.md#structural-typing) TypeScript: apabila `customerId` dan `orderId` sama-sama diketik sebagai `string`, pemanggilan `cancelOrder(customerId, orderId)` padahal kontrak aslinya `(orderId, customerId)` tetap lolos kompilasi hijau! Seluruh fitur TypeScript lanjutan pada modul ini hadir untuk memindahkan jenis kesalahan struktural tersebut dari browser pengguna ke garis merah editor detik itu juga.

### Generic function, interface, default parameter, dan constraint (`extends`, `keyof`)

**[Generics](../../05-lampiran/glosarium.md#generics)** dapat dibayangkan sebagai **parameter variabel untuk tipe**, bukan untuk nilai. Alih-alih mengunci fungsi `indexBy` hanya untuk array produk atau array nasabah, kita memperkenalkan placeholder tipe `<T>` yang otomatis menangkap tipe elemen sebenarnya saat fungsi dipanggil (**type argument inference**).

Agar parameter `<T>` tidak terlalu liar—misalnya pemanggil mencoba mengirim angka tunggal atau meminta nama kolom yang tidak ada di objek—kita memasang batas (**constraint**) menggunakan kata kunci **`extends`** dan **`keyof`**:

- **`T extends object`:** Memastikan tipe `T` adalah struktur objek, bukan primitif telanjang seperti `null` atau `number`.
- **`K extends keyof T`:** Mengunci parameter `key` hanya pada gabungan literal kunci milik `T`. Jika item punya properti `sku` dan `name`, memanggil `indexBy(products, 'harga')` langsung ditolak saat compile time.
- **`T[K]` (Indexed Access Type):** Menurunkan tipe nilai properti yang tepat pada posisi kunci `K`, sehingga `Map<T[K], T>` langsung tahu apakah kunci map berupa `string` atau `number`.
- **Default type parameter (`TMeta = PageMeta`):** Memungkinkan interface generic dipakai ringkas dalam kasus umum (`PaginatedResponse<Product>`) sambil tetap terbuka untuk dikustomisasi bila endpoint tertentu mengembalikan metadata khusus.

Perhatikan implementasi lengkap utilitas koleksi pada `kode/src/generics-collection.ts`:

```typescript
// File: src/generics-collection.ts
export interface PageMeta {
  readonly page: number;
  readonly perPage: number;
  readonly total: number;
}

export interface PaginatedResponse<TItem, TMeta = PageMeta> {
  readonly items: readonly TItem[];
  readonly meta: TMeta;
}

export type Result<TData, TError = Error> =
  | { readonly ok: true; readonly data: TData }
  | { readonly ok: false; readonly error: TError };

export function okResult<TData>(data: TData): Result<TData, never> {
  return { ok: true, data };
}

export function errResult<TError>(error: TError): Result<never, TError> {
  return { ok: false, error };
}

export function getProperty<T extends object, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

export function pluck<T extends object, K extends keyof T>(
  items: readonly T[],
  key: K,
): Array<T[K]> {
  return items.map((item) => item[key]);
}

export function indexBy<T extends object, K extends keyof T>(
  items: readonly T[],
  key: K,
): Map<T[K], T> {
  const index = new Map<T[K], T>();
  for (const item of items) {
    index.set(item[key], item);
  }
  return index;
}
```

Amati bagaimana `indexBy` memilih `Map<T[K], T>` ketimbang objek biasa `{}`: `Map` tidak mewarisi properti `Object.prototype` seperti `toString` maupun `constructor` dan menjaga tipe kunci asli (`T[K]`) tanpa memaksa konversi kunci angka menjadi string.

### Discriminated union untuk state machine UI & exhaustiveness check (`never`)

**[Discriminated union](../../05-lampiran/glosarium.md#discriminated-union)** (disebut juga tagged union) adalah gabungan beberapa tipe objek yang masing-masing berbagi satu **properti pembeda literal** (**discriminant**) dengan nama yang sama—umumnya `status` atau `type`. Begitu Anda memeriksa nilai properti pembeda melalui `switch` atau `if`, TypeScript secara otomatis mempersempit cabang tersebut sehingga field khusus cabang lain tidak dapat diakses secara keliru.

Memakai discriminated union mengubah status pemuatan asinkron menjadi [finite state machine (FSM)](../../05-lampiran/glosarium.md#fsm) yang secara matematis mustahil mengalami kombinasi status bertentangan:

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> loading : FETCH_START
    loading --> success : FETCH_SUCCESS
    loading --> error : FETCH_ERROR
    success --> loading : FETCH_START (simpan previousData)
    error --> loading : FETCH_START
    success --> idle : RESET
    error --> idle : RESET
```

Dengan memadukan discriminated union `AsyncState<TData, TError>` dan `AsyncEvent<TData, TError>` bersama fungsi penjaga **`assertNever(value: never)`**, compiler TypeScript memastikan setiap kasus di `switch (event.type)` dan `switch (state.status)` tertangani seluruhnya. Jika kelak tim produk menambahkan status `'cancelled'` ke union tanpa memperbarui fungsi reducer maupun renderer UI, perintah `tsc --noEmit` langsung gagal di baris `return assertNever(...)`.

Lihat implementasi reducer state machine di `kode/src/async-state-machine.ts`:

```typescript
// File: src/async-state-machine.ts
export type AsyncState<TData, TError = string> =
  | { readonly status: 'idle' }
  | { readonly status: 'loading'; readonly attempt: number; readonly previousData?: TData }
  | { readonly status: 'success'; readonly data: TData; readonly updatedAtIso: string }
  | { readonly status: 'error'; readonly message: TError; readonly retryable: boolean };

export type AsyncEvent<TData, TError = string> =
  | { readonly type: 'FETCH_START' }
  | { readonly type: 'FETCH_SUCCESS'; readonly data: TData; readonly updatedAtIso: string }
  | { readonly type: 'FETCH_ERROR'; readonly message: TError; readonly retryable: boolean }
  | { readonly type: 'RESET' };

export function assertNever(value: never): never {
  throw new Error(`State atau event tidak tertangani: ${JSON.stringify(value)}`);
}

export function transitionAsyncState<TData, TError = string>(
  state: AsyncState<TData, TError>,
  event: AsyncEvent<TData, TError>,
): AsyncState<TData, TError> {
  switch (event.type) {
    case 'FETCH_START': {
      const nextAttempt = state.status === 'loading' ? state.attempt + 1 : 1;
      if (state.status === 'success') {
        return { status: 'loading', attempt: nextAttempt, previousData: state.data };
      }
      if (state.status === 'loading' && state.previousData !== undefined) {
        return { status: 'loading', attempt: nextAttempt, previousData: state.previousData };
      }
      return { status: 'loading', attempt: nextAttempt };
    }
    case 'FETCH_SUCCESS':
      return {
        status: 'success',
        data: event.data,
        updatedAtIso: event.updatedAtIso,
      };
    case 'FETCH_ERROR':
      return {
        status: 'error',
        message: event.message,
        retryable: event.retryable,
      };
    case 'RESET':
      return { status: 'idle' };
    default:
      return assertNever(event);
  }
}
```

Perhatikan bagaimana cabang `loading` turut mematuhi flag ketat `exactOptionalPropertyTypes: true` dari modul F10: saat memuat data awal tanpa riwayat sukses sebelumnya, kita sengaja mengembalikan `{ status: 'loading', attempt: nextAttempt }` alih-alih menulis `previousData: undefined`.

### Utility type bawaan TypeScript untuk derivasi kontrak DTO

Daripada menyalin daftar field berulang-ulang antara model entitas, payload formulir pembuatan data, payload pembaruan parsial, dan tipe hasil panggilan fungsi, TypeScript menyediakan **[utility type](../../05-lampiran/glosarium.md#utility-types)** bawaan yang bekerja langsung di level sistem tipe tanpa menyisakan jejak kode runtime sedikit pun:

| Utility type | Fungsi transformasi tipe | Contoh kasus pakai frontend |
|---|---|---|
| `Pick<T, K>` | Mengambil hanya himpunan kunci `K` dari `T` | Ringkasan kartu tabel (`Pick<CustomerRecord, 'id' \| 'fullName' \| 'tier'>`) |
| `Omit<T, K>` | Membuang himpunan kunci `K` dari `T` | Form pembuatan entitas sebelum `id` dan `createdAtIso` dibuat server |
| `Partial<T>` | Mengubah seluruh properti `T` menjadi opsional (`?`) | Payload HTTP `PATCH` untuk pembaruan beberapa kolom saja |
| `Required<T>` | Kebalikan `Partial`: mewajibkan seluruh properti yang semula opsional | Objek konfigurasi internal sesudah nilai default terisi |
| `Readonly<T>` | Menandai seluruh properti tingkat atas tidak boleh dimutasi ulang | Menjaga prinsip immutability parameter props atau state reducer |
| `Record<K, V>` | Membangun tipe kamus objek dengan tipe kunci `K` dan nilai `V` | Peta label status transaksi yang wajib lengkap sesuai union |
| `ReturnType<F>` | Mengekstrak tipe nilai kembalian dari fungsi `F` (`typeof fn`) | Menurunkan tipe objek state dari factory function tanpa menulis interface manual |
| `Awaited<T>` | Membuka bungkusan `Promise` (termasuk nested Promise) menjadi nilai hasilnya | Menggabungkan `Awaited<ReturnType<typeof fetchOrder>>` untuk mengekstrak DTO respons |
| `NonNullable<T>` | Menghapus `null` dan `undefined` dari union tipe `T` | Mempersempit hasil lookup opsional sesudah validasi |

Kapan memilih `Pick` vs `Omit`? Secara aturan umum, gunakan `Pick` ketika komponen atau kartu ringkasan hanya membutuhkan 2–3 field spesifik agar penambahan field sensitif (seperti `internalNote` atau `costPrice`) pada model entitas tidak ikut terbawa diam-diam; gunakan `Omit` hanya ketika jelas ingin membuang satu atau dua kolom buatan server (seperti `id` saat registrasi awal).

Sementara itu, kombinasi **`Awaited<ReturnType<typeof fetchOrder>>`** sangat berharga pada batas antara layer pengambil data server dan komponen UI pemanggilnya. Alih-alih mengetik ulang interface respons dari nol setiap kali fungsi pengambil data di-refactor, Anda membiarkan sistem tipe menurunkan kontrak hasil akhir yang sudah terbuka dari pembungkus `Promise`-nya secara otomatis, sehingga komponen tampilan langsung mendapat peringatan kompilasi apabila struktur pengembalian API berubah.

### Mapped type, key remapping (`as`), conditional type dasar, dan Branded Type

Jika utility type bawaan belum mencukupi kebutuhan transformasi bentuk objek, kita dapat menulis resep transformasinya sendiri memakai **[mapped type](../../05-lampiran/glosarium.md#mapped-type)**. Sintaks `[K in keyof T]` melakukan iterasi atas setiap kunci milik `T` pada waktu kompilasi dan menghasilkan properti baru—misalnya `FieldValidationMap<T>` yang memetakan setiap kunci menjadi `boolean`, atau menambahkan modifikator `readonly` dan `?`. Trade-off-nya perlu dijaga: mapped type satu lapis menjaga pesan error compiler tetap ringkas dan ramah pemula, sedangkan rantai conditional type yang terlalu dalam cepat mengaburkan akar kesalahan tipe di editor.

Lebih jauh lagi, klausa **`as`** di dalam deklarasi mapped type (**key remapping**) mengizinkan pengubahan nama kunci secara terprogram bersama literal template string. Sebagai contoh, `EventHandlerMap<TEvents>` mengubah `{ click: number }` menjadi `{ readonly onClick?: (payload: number) => void }`, sementara **conditional type** `T extends Promise<infer U> ? U : T` memperkenalkan pola pencabangan `if/else` dan ekstraksi tipe dalam via kata kunci `infer` di level tipe statis.

Bagian penting lain di aplikasi berisiko tinggi (khususnya transaksi Rupiah dan ID nasabah) adalah **branded type** (disebut juga opaque type). Dengan menggabungkan tipe dasar (`string` atau `number`) bersama properti simbol tersembunyi `readonly [__brand]: TName` lewat `declare const __brand: unique symbol`, TypeScript menolak mentah-mentah jika Anda mencoba melewatkan `OrderId` ke parameter yang mengharapkan `CustomerId`, atau memasukkan nominal float mentah `number` ke fungsi yang meminta `IdrAmount` tervalidasi—semuanya dengan **nol overhead objek pembungkus saat runtime** di browser maupun Node.js 26!

Amati penggabungan utility type, mapped type, conditional type, serta branded type dalam `kode/src/branded-types.ts`:

```typescript
// File: src/branded-types.ts
declare const __brand: unique symbol;

export type Brand<TValue, TName extends string> = TValue & {
  readonly [__brand]: TName;
};

export type CustomerId = Brand<string, 'CustomerId'>;
export type OrderId = Brand<string, 'OrderId'>;
export type IdrAmount = Brand<number, 'IdrAmount'>;

export interface CustomerRecord {
  readonly id: CustomerId;
  readonly fullName: string;
  readonly email: string;
  readonly tier: 'reguler' | 'prioritas';
  readonly createdAtIso: string;
}

export type CustomerSummary = Pick<CustomerRecord, 'id' | 'fullName' | 'tier'>;
export type CustomerCreateInput = Omit<CustomerRecord, 'id' | 'createdAtIso'>;
export type CustomerPatchInput = Partial<CustomerCreateInput>;
export type RequiredCustomerPatch = Required<CustomerPatchInput>;

export type FieldValidationMap<T> = {
  readonly [K in keyof T]: boolean;
};

export type EventHandlerMap<TEvents extends Record<string, unknown>> = {
  readonly [K in keyof TEvents as `on${Capitalize<string & K>}`]?: (payload: TEvents[K]) => void;
};

export type UnwrapPromise<T> = T extends Promise<infer U> ? U : T;
```

## Praktik

Pada direktori `kode/` modul F11 terdapat empat berkas TypeScript strict (`src/generics-collection.ts`, `src/async-state-machine.ts`, `src/branded-types.ts`, dan `src/demo.ts`) beserta suite unit test di `test/typescript-advanced.test.ts` yang berjalan di atas **TypeScript 7.0** dan **Node.js 26 LTS**.

### Langkah 1 · Amati smart constructor branded ID dan helper utility di `src/branded-types.ts`

Tiga fungsi smart constructor di bagian bawah `kode/src/branded-types.ts` bertugas sebagai satu-satunya gerbang resmi yang mensertifikasi nilai mentah dari input API atau pengguna menjadi tipe ber-brand domain yang sah:

```typescript
// File: src/branded-types.ts
export function createCustomerId(raw: string): CustomerId {
  const trimmed = raw.trim();
  if (!/^CUS-\d{4,}$/.test(trimmed)) {
    throw new TypeError(`Format CustomerId tidak valid: "${raw}" (contoh: CUS-1001).`);
  }
  return trimmed as CustomerId;
}

export function createOrderId(raw: string): OrderId {
  const trimmed = raw.trim();
  if (!/^ORD-\d{4,}$/.test(trimmed)) {
    throw new TypeError(`Format OrderId tidak valid: "${raw}" (contoh: ORD-2026).`);
  }
  return trimmed as OrderId;
}

export function createIdrAmount(amount: number): IdrAmount {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new RangeError('Nominal IdrAmount harus bilangan bulat Rupiah >= 0.');
  }
  return amount as IdrAmount;
}

export function addIdrAmounts(a: IdrAmount, b: IdrAmount): IdrAmount {
  return createIdrAmount(a + b);
}

export function formatReceiptLine(
  customerId: CustomerId,
  orderId: OrderId,
  total: IdrAmount,
): string {
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(total);
  return `${customerId} · ${orderId} · ${formatted}`;
}
```

Perhatikan satu hal penting: `as CustomerId` hanya ditaruh tepat setelah regex `/^CUS-\d{4,}$/` benar-benar lulus verifikasi runtime. Akibatnya, di seluruh bagian lain aplikasi, setiap fungsi yang menerima `CustomerId` memperoleh jaminan ganda—tidak mungkin tertukar dengan `OrderId` pada compile time, dan pasti berformat `CUS-...` saat runtime.

### Langkah 2 · Pasang dependency lokal, jalankan demo, dan cek typecheck

Masuk ke folder `kode/` modul F11 lalu pasang lockfile serta jalankan contoh demo:

```powershell
Set-Location .\00-fondasi\F11-typescript-2-generics-utility-mapped-types-dan-discriminated-union\kode
pnpm install
pnpm start
pnpm run typecheck
```

Amati keluaran CLI yang mencetak receipt ber-brand, transisi FSM asinkron dari `idle` → `loading` → `success`, serta hasil pencarian `Map` dari `indexBy` yang sepenuhnya type-safe.

### Langkah 3 · Jalankan automated test dan skrip verifikasi modul F11

```powershell
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: typecheck `tsc --noEmit` dan suite test pada `kode/` serta keempat direktori `solusi/latihan-1..4` lulus sempurna dengan penutup:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F11).
```

## Konvensi & best practice production

- **Gunakan discriminated union untuk setiap state asinkron komponen, bukan boolean terpisah:** Gabungan `'idle' | 'loading' | 'success' | 'error'` menghilangkan seluruh bug spinner macet atau pesan error ganda sekaligus memudahkan pengujian transisi di Vitest tanpa mock UI rumit.
- **Selalu pasangkan helper `assertNever` di cabang `default` statement `switch`:** Jangan pernah menulis `default: return null` pada switch terhadap state atau event penting, karena baris fallback diam-diam menelan kasus baru di masa depan tanpa peringatan compiler.
- **Batasi tingkat kerumitan type-level logic agar tetap terbaca rekan tim:** Gunakan generics, utility type standar (`Pick`/`Omit`/`Partial`/`Awaited`), dan mapped type satu lapis; hindari conditional type bersarang empat tingkat yang sulit dipahami dan memperlambat error message editor kecuali Anda sedang membangun library publik.
- **Pusatkan smart constructor untuk setiap branded type:** Jangan pernah mengizinkan `rawId as CustomerId` bertebaran di file komponen atau halaman; bungkus pengecekan format di satu modul domain saja supaya invariants tetap terjaga.
- **Pakai `Readonly<T>` dan `readonly` pada kontrak state dan DTO:** Karena JavaScript melewatkan objek melalui referensi, menandai properti reducer maupun hasil `Pick`/`Omit` sebagai `readonly` membantu TypeScript mencegah mutasi tidak sengaja di dalam helper UI.

> [!IMPORTANT]
> **Di production:** `Partial<T>` dan `Pick<T, K>` hanya membuat salinan **kontrak statis** saat kompilasi, bukan menyaring properti di runtime! Jika Anda mengirim seluruh objek state `record` ke `fetch()` padahal tipe parameternya ditulis `PublicProductCard`, field rahasia seperti `internalCostIdr` tetap terkirim di jaringan karena TypeScript sudah terhapus saat runtime. Selalu susun objek baru secara eksplisit di mapper `toCustomerSummary` atau `toPublicProductCard` sebelum mengirim payload atau me-render ke client.

## Kesalahan umum (anti-pattern)

### 1. Memodelkan state UI dengan beberapa boolean independen tanpa discriminated union

Menulis bendera status secara terpisah mengundang kombinasi status bertentangan di layar pengguna:

```typescript
// File: src/async-state-machine.ts (salah)
// Pseudo-code, tidak untuk dijalankan
interface BrokenUiState {
  isLoading: boolean;
  isError: boolean;
  data: string[] | null;
  errorMessage: string | null;
}
// Sah menurut compiler, tetapi mustahil di UI: isLoading: true + isError: true + data: ['Lama']!
```

Akibatnya: komponen UI menampilkan pesan error bersamaan dengan animasi loading spinner, atau mencoba mengakses `state.data.length` saat `data` masih `null` apabila satu cabang lupa diperiksa.

Perbaikannya: rangkai keempat fase sebagai union terikat tag literal `status` sehingga data hanya ada saat `status === 'success'`:

```typescript
// File: src/async-state-machine.ts (benar)
export type AsyncState<TData, TError = string> =
  | { readonly status: 'idle' }
  | { readonly status: 'loading'; readonly attempt: number; readonly previousData?: TData }
  | { readonly status: 'success'; readonly data: TData; readonly updatedAtIso: string }
  | { readonly status: 'error'; readonly message: TError; readonly retryable: boolean };
```

> [!WARNING]
> **Jebakan:** di proyek React atau Angular yang mengaktifkan `noUncheckedIndexedAccess: true`, mencampur nilai opsional pada state `loading` memakai `previousData: undefined` saat flag `exactOptionalPropertyTypes: true` aktif akan ditolak compiler—selalu pilih antara mengisi nilai nyata atau menghilangkan properti `previousData` sama sekali dari literal objek.

### 2. Menggunakan `string` polos untuk semua ID domain hingga tertukar urutan argumen

Tanpa branded type, structural typing membuat dua ID berbeda saling menimpa secara diam-diam:

```typescript
// File: src/branded-types.ts (salah)
// Pseudo-code, tidak untuk dijalankan
function issueRefundRaw(customerId: string, orderId: string, amount: number) {
  return `${customerId}:${orderId}:${amount}`;
}
// Compiler MELOLOSKAN panggilan terbalik di bawah ini tanpa peringatan apa pun!
issueRefundRaw('ORD-2026', 'CUS-1001', 99.5);
```

Akibatnya: endpoint pembatalan transaksi mengirim parameter terbalik atau mengirim angka float Rupiah `99.5` ke sistem pembayaran sebelum sempat terdeteksi di lingkungan lokal.

Perbaikannya: bungkus setiap ID dan nominal rupiah dengan branded type dan smart constructor tervalidasi:

```typescript
// File: src/branded-types.ts (benar)
export function formatReceiptLine(
  customerId: CustomerId,
  orderId: OrderId,
  total: IdrAmount,
): string {
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(total);
  return `${customerId} · ${orderId} · ${formatted}`;
}
```

## Di dunia nyata

- **Portal operasional perbankan (FinCore):** Tim menerapkan branded type (`AccountId`, `TransferId`, `IdrAmount`) pada seluruh layanan persetujuan maker-checker sehingga `tsc --noEmit` langsung menghentikan build PR apabila developer salah menukar urutan parameter rekening pengirim dan rekening penerima.
- **Konsol booking SaaS (AntreRapi):** Mesin status pemuatan jadwal dokter memakai discriminated union `AsyncState<ScheduleSlot[]>` beserta `assertNever`; penambahan status baru `'revalidating'` langsung menunjukkan seluruh komponen yang perlu memperbarui badge statusnya di editor.
- **Platform katalog consumer (NusaMarket):** Payload update sebagian (`PATCH /api/products/:id`) serta komponen kartu produk publik diturunkan langsung via `Partial<Omit<...>>`, `Pick<...>`, dan `Awaited<ReturnType<...>>` dari layer DTO server, memotong drastis duplikasi interface di repository frontend.

## Latihan

Setiap latihan di bawah dilengkapi solusi lengkap dan test TypeScript 7.0 + Node.js 26 pada `solusi/latihan-1` sampai `solusi/latihan-4`. Selesaikan secara mandiri terlebih dahulu sebelum memeriksa referensi jawaban.

1. **[Dasar] Utilitas Koleksi Generic dengan `extends` & `keyof` (`solusi/latihan-1`)**: implementasikan `groupByKey<T extends object, K extends keyof T>(items, key)` yang mengembalikan `Map<T[K], T[]>` serta `sortByNumericKey` dengan helper conditional type `NumericKeys<T>` agar hanya kolom bertipe angka yang boleh diurutkan.
   - *Kriteria selesai:* `tsc --noEmit` dan test di `solusi/latihan-1` membuktikan `sortByNumericKey` tidak memutasi array asal dan `groupByKey` menjaga kunci sesuai properti item.
2. **[Menengah] State Machine Checkout dengan Discriminated Union (`solusi/latihan-2`)**: rancang tipe union `CheckoutState` (`editing` | `submitting` | `paid` | `failed`), union `CheckoutEvent`, dan fungsi transisi `transitionCheckout` dengan `assertNever` untuk menolak submit saat keranjang kosong dan mengabaikan double-submit setelah status `paid`.
   - *Kriteria selesai:* seluruh skenario transisi dan penjagaan double-submit lulus di `tsc --noEmit` serta `node --test` pada `solusi/latihan-2`.
3. **[Menengah] Mapper DTO API via Utility Type (`solusi/latihan-3`)**: turunkan `PublicProductCard`, `CreateProductDto`, `PatchProductDto`, dan `FetchedProduct = Awaited<ReturnType<typeof fetchProductRecord>>` dari satu interface `ProductEntity` tanpa menyalin daftar field manual maupun membocorkan `internalCostIdr` ke objek hasil `toPublicProductCard`.
   - *Kriteria selesai:* `solusi/latihan-3` lolos typecheck dan membuktikan objek kartu publik bebas dari kunci sensitif `internalCostIdr`.
4. **[Tantangan] Branded ID Domain & Mapped Validation Schema (`solusi/latihan-4`)**: bangun tipe `AccountId`, `TransferId`, dan `IdrAmount` memakai `unique symbol` brand, smart constructor yang menolak format salah atau transfer ke rekening identik, serta mapped type `FieldErrors<T>` pada `validateTransferDraft`.
   - *Kriteria selesai:* seluruh validasi format, nominal Rupiah bulat, dan mapped error schema lulus di `solusi/latihan-4`.

## Ringkasan

- Generics (`<T extends ..., K extends keyof T>`) memungkinkan satu fungsi atau interface dipakai ulang di banyak entitas sekaligus menjaga ketepatan tipe kunci (`T[K]`) pada saat kompilasi.
- Discriminated union berbasis properti tag literal ditambah `assertNever(value: never)` memodelkan state machine UI tanpa status mustahil serta mengunci kelengkapan seluruh cabang switch.
- Utility type standar (`Pick`, `Omit`, `Partial`, `Required`, `Readonly`, `Record`, `ReturnType`, `Awaited`) menurunkan kontrak turunan dari satu entitas sumber, namun pembuangan field sensitif tetap wajib diwujudkan melalui mapper objek saat runtime.
- Mapped type (`[K in keyof T]`, remapping `as`), conditional type sederhana (`infer`), dan branded type berbasis `unique symbol` memberi lapisan keamanan tambahan untuk membedakan ID domain maupun nominal Rupiah tanpa menambah beban bundle runtime.

## Referensi resmi

- [TypeScript Handbook · Generics](https://www.typescriptlang.org/docs/handbook/2/generics.html)
- [TypeScript Official Documentation · Utility Types](https://www.typescriptlang.org/docs/handbook/utility-types.html)
- [TypeScript Handbook · Mapped Types & Conditional Types](https://www.typescriptlang.org/docs/handbook/2/mapped-types.html)
- [TypeScript Handbook · Narrowing & Discriminated Unions](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions)

---

← [F10 · TypeScript 1: tipe dasar, union, narrowing & strict tsconfig](../F10-typescript-1-tipe-dasar-union-narrowing-dan-strict-tsconfig/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F12 · Tooling modern: Node.js, pnpm, bundler, Vite & linter](../F12-tooling-modern-nodejs-pnpm-bundler-vite-dan-linter/README.md) →
