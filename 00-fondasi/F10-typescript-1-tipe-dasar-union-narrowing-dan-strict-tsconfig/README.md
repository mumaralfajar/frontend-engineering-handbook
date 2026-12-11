# F10 · TypeScript 1: tipe dasar, union, narrowing & strict tsconfig

> **Bagian:** 00 · Fondasi bersama · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** [F08 · JavaScript 3: Event Loop, Promise, async/await & fetch](../F08-javascript-3-event-loop-promise-async-await-dan-fetch/README.md)

Di project nyata, bug paling sering terjadi di perbatasan antara data eksternal yang bentuknya tidak terjamin dan logika bisnis yang mengasumsikan semua properti selalu tersedia. Modul ini membahas bagaimana **TypeScript 7.0** menjaga keamanan kontrak tipe secara ketat mulai dari konfigurasi `tsconfig.json`, penggunaan literal dan `satisfies`, pembedaan `unknown` vs `any` vs `never`, hingga type narrowing yang aman tanpa mematikan pemeriksaan compiler.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengonfigurasi `tsconfig.json` strict pada TypeScript 7.0 (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, dan `erasableSyntaxOnly`) beserta kompatibilitas native TypeScript di Node.js 26 LTS.
2. Memanfaatkan literal type, `as const`, dan operator `satisfies` untuk memvalidasi struktur konfigurasi tanpa kehilangan ketepatan tipe kunci dan nilainya.
3. Membedakan peran union, intersection, [structural typing](../../05-lampiran/glosarium.md#structural-typing), serta kontrak `unknown`, `any`, dan `never` pada batas sistem.
4. Menulis alur [type narrowing](../../05-lampiran/glosarium.md#type-narrowing) memakai `typeof`, `in`, `instanceof`, [type predicate](../../05-lampiran/glosarium.md#type-predicate) (`value is T`), dan assertion function (`asserts value is T`).

## Konsep

### Masalah yang diselesaikan

JavaScript menunda penemuan kesalahan tipe hingga kode benar-benar dieksekusi di browser atau server. Saat sebuah respons API tiba dengan field `amountIdr` berupa string alih-alih angka, atau saat pengembang membaca elemen `items[0]` dari array kosong lalu memanggil `.toUpperCase()`, aplikasi baru runtuh di komputer pengguna berjam-jam setelah kode digabung ke branch utama. Masalah ini makin terasa di codebase frontend beranggotakan banyak engineer karena perubahan kecil pada kontrak respons DTO di satu berkas tidak memberi peringatan apa pun pada puluhan komponen pemanggilnya.

Banyak tim mengadopsi TypeScript sekadar untuk mendapatkan saran teks di editor sambil menyisipkan tipe `any` di mana-mana atau memasang konfigurasi `tsconfig.json` yang longgar. Pendekatan setengah hati semacam itu justru menciptakan rasa aman palsu: status build terlihat hijau, tetapi kesalahan `Cannot read properties of undefined` tetap menembus ke production karena akses indeks array tidak diperiksa, properti opsional dapat berisi `undefined` secara liar, atau payload JSON langsung dicor memakai operator `as`.

TypeScript menyelesaikan akar masalah ini secara statis pada waktu kompilasi (**compile time**), bahkan sebelum satu baris JavaScript pun dikirim ke browser pengguna. Pada **TypeScript 7.0**, compiler ditulis ulang secara native dalam bahasa Go sehingga pemeriksaan proyek skala besar berjalan jauh lebih cepat dan hemat memori, sekaligus membawa standar default strict sejak awal agar kontrak antara UI, domain bisnis, dan batas jaringan terjaga disiplin.

### Konfigurasi `tsconfig.json` strict di TypeScript 7.0

Pada baseline handbook ini, kita menggunakan **TypeScript 7.0** sebagai compiler utama untuk fondasi, React, dan Next.js. Pergeseran arsitektur ke compiler native Go mengubah sejumlah perilaku bawaan maupun flag lama yang sebelumnya sering terlewat saat menginisialisasi proyek:

- **`strict: true` menjadi bawaan:** Di TypeScript 7.0, mode strict (`strictNullChecks`, `noImplicitAny`, `strictFunctionTypes`, dan kawan-kawannya) aktif secara default. Meski demikian, menulis `"strict": true` secara eksplisit di `tsconfig.json` tetap merupakan konvensi bagus agar pembaca kode dan alat bantu lain langsung melihat kontrak keselamatan proyek dengan jelas.
- **`types` default-nya array kosong (`[]`):** Berbeda dengan versi TypeScript lama yang otomatis memindai seluruh folder `node_modules/@types/*` sehingga memperlambat editor dan membocorkan tipe global yang tidak diminta, TypeScript 7.0 mewajibkan Anda menyebut paket deklarasi global secara eksplisit (misalnya `"types": ["node"]` untuk proyek Node.js atau `"types": ["vite/client"]` untuk aplikasi Vite).
- **Penghapusan opsi usang:** Opsi warisan seperti `"target": "es5"`, `"moduleResolution": "node"`, dan `"baseUrl"` sudah dihapus di TypeScript 7.0 dan memicu error konfigurasi jika dibiarkan. Gunakan `"module": "nodenext"` + `"moduleResolution": "nodenext"` untuk skrip Node.js atau `"moduleResolution": "bundler"` untuk aplikasi frontend berbasis Vite 8.

Di atas `strict: true`, empat flag tambahan menutup celah paling fatal di kode frontend modern:

1. **`noUncheckedIndexedAccess: true`:** Setiap akses indeks array (`items[0]`) maupun lookup kamus (`record[dynamicKey]`) otomatis bertipe `T | undefined`. Compiler memaksa Anda memeriksa apakah nilainya ada sebelum memanggil method apa pun di atasnya.
2. **`exactOptionalPropertyTypes: true`:** Membedakan tegas antara properti yang **boleh tidak ditulis** (`subtitle?: string`) dan properti yang secara eksplisit diisi `{ subtitle: undefined }`. Opsi ini mencegah bug ketika logika `Object.hasOwn()` atau `Object.keys()` mengirim key bernilai `undefined` ke payload JSON maupun state form.
3. **`verbatimModuleSyntax: true`:** Mewajibkan pemakaian `import type { ... }` untuk simbol yang murni berupa tipe dan hanya ada saat compile time, sehingga runtime JS tidak pernah gagal mencari ekspor tipe yang sudah terhapus.
4. **`erasableSyntaxOnly: true`** ([erasable syntax](../../05-lampiran/glosarium.md#erasable-syntax-only)): Memastikan seluruh kode TypeScript hanya memakai sintaks yang dapat langsung dihapus anotasinya oleh Node.js 26 tanpa memerlukan langkah transpilasi tambahan (tidak memakai `enum`, `namespace` runtime, atau parameter properti di constructor class).

Berikut konfigurasi penuh pada berkas `kode/tsconfig.json` untuk proyek Node.js 26 + TypeScript 7.0:

```json
{
  "compilerOptions": {
    "target": "es2024",
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "types": ["node"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "allowImportingTsExtensions": true,
    "noEmit": true
  },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

```mermaid
flowchart LR
    RAW["Sumber TS (.ts)"] --> CHECK["Typecheck tsc --noEmit (TypeScript 7.0)"]
    RAW --> NODE["Eksekusi langsung Node.js 26"]
    CHECK -->|Lulus kontrak strict| OK["Aman di-bundle oleh Vite / dijalankan Node"]
    NODE -->|Butuh erasableSyntaxOnly dan import type| OK
```

> [!NOTE]
> Jika Anda berpindah ke track Angular (`03-angular`), perhatikan bahwa Angular 22 mematok peer dependency TypeScript `6.0` (`>=6.0 <6.1`) di `@angular/compiler-cli` sebelum ekosistem compiler Angular bermigrasi ke TypeScript 7.0. Seluruh konsep tipe dasar, union, narrowing, dan flag keselamatan di modul ini berlaku identik di kedua versi tersebut.

### Tipe dasar, literal type, `as const`, dan operator `satisfies`

Selain tipe primitif dasar (`string`, `number`, `boolean`, `bigint`, `symbol`, `null`, `undefined`), TypeScript mendukung **literal type** yang mempersempit nilai ke konstanta persis seperti `'qris' | 'va_bca' | 'bank_transfer'` atau template literal `` `/${string}` ``. Kelebihan utama literal type adalah kesalahan ketik nama kanal pembayaran langsung ditolak oleh editor bahkan sebelum test dijalankan.

Ketika kita menulis konstanta objek konfigurasi di JavaScript biasa (`const obj = { qris: { ... } }`), TypeScript melakukan **type widening**: properti `qris.settlementMode` tidak dianggap `'instant'`, melainkan `string` umum karena properti objek JS secara default masih dapat diubah (`mutable`). Untuk menguncinya, kita menulis `as const` agar seluruh properti menjadi `readonly` dan setiap nilai menyempit menjadi literal persis.

Namun muncul dilema baru: jika kita menulis anotasi tipe `: Record<string, PaymentChannelConfig>` pada objek konfigurasi, TypeScript langsung membuang daftar nama kunci spesifik `'qris' | 'va_bca' | 'bank_transfer'` dan menggantinya dengan `string` sembarang! Di sinilah **[`satisfies`](../../05-lampiran/glosarium.md#satisfies-operator)** berperan: operator ini memeriksa bahwa bentuk objek memenuhi kontrak `Record<string, PaymentChannelConfig>`, sambil **mempertahankan tipe literal sempit** dari kunci dan isi aslinya.

Perhatikan contoh implementasi nyata di `kode/src/config-tokens.ts`:

```typescript
// File: src/config-tokens.ts
export type SettlementMode = 'instant' | 'batch';

export interface PaymentChannelConfig {
  readonly label: string;
  readonly feeBasisPoints: number;
  readonly maxSingleTxIdr: number;
  readonly settlementMode: SettlementMode;
}

export const PAYMENT_CHANNELS = {
  qris: {
    label: 'QRIS Dinamis',
    feeBasisPoints: 70,
    maxSingleTxIdr: 10_000_000,
    settlementMode: 'instant',
  },
  va_bca: {
    label: 'Virtual Account BCA',
    feeBasisPoints: 40,
    maxSingleTxIdr: 50_000_000,
    settlementMode: 'instant',
  },
  bank_transfer: {
    label: 'Transfer Kliring H+1',
    feeBasisPoints: 25,
    maxSingleTxIdr: 250_000_000,
    settlementMode: 'batch',
  },
} as const satisfies Record<string, PaymentChannelConfig>;

export type PaymentChannelId = keyof typeof PAYMENT_CHANNELS;
```

Karena memakai `as const satisfies Record<string, PaymentChannelConfig>`, tipe `PaymentChannelId` secara otomatis menjadi `'qris' | 'va_bca' | 'bank_transfer'`, bukan sekadar `string` longgar. Sekalipun demikian, jika seorang developer salah mengeja `settlementMode: 'instan'` di salah satu entri, compiler langsung menandai baris itu sebagai error kontrak.

Jangan sekali-kali menyamakan `satisfies` dengan **type assertion (`as`)**. Operator `satisfies` selalu **memvalidasi** bahwa nilai sisi kiri benar-benar memenuhi tipe sisi kanan, sedangkan `as` memaksa compiler bungkam dan percaya buta sekalipun data nyatanya salah besar saat runtime.

### Structural typing, union/intersection, dan `unknown` vs `any` vs `never`

Sistem tipe TypeScript bekerja berdasarkan **[structural typing](../../05-lampiran/glosarium.md#structural-typing)** (sering dijuluki duck typing pada waktu kompilasi), bukan nominal typing seperti Java atau C#. Dua `interface` atau `type` dengan nama berbeda tetap dianggap kompatibel selama seluruh properti wajib beserta tipenya cocok. Sifat ini sangat nyaman untuk komponen UI dan test mock tanpa perlu mewarisi class induk yang sama, tetapi menuntut ketelitian agar dua nilai ID bertipe `string` tidak tertukar begitu saja—topik yang akan diperdalam memakai branded type di Modul F11.

Untuk memodelkan data di dunia nyata, kita mengandalkan dua komposisi aljabar:

1. **Union type (`A | B`):** Nilai bisa berupa salah satu dari beberapa kemungkinan bentuk, misalnya `WebhookEvent = PaymentReceivedEvent | RefundIssuedEvent`. Anda hanya boleh mengakses properti bersama kecuali tipe sudah dipersempit lebih dulu.
2. **Intersection type (`A & B`):** Menggabungkan seluruh properti dari kedua tipe sekaligus, sering dipakai untuk menambah metadata audit (`{ readonly requestId: string } & CustomerPayload`). Hati-hati jika kedua tipe punya properti bernama sama dengan tipe primitif berbeda (`string & number`), hasilnya langsung menyusut menjadi `never` karena tidak ada nilai di alam semesta yang bisa sekaligus menjadi string dan angka.

Tiga tipe puncak/dasar sering membuat pemula bingung saat menangani input luar:

| Tipe | Arti semantik | Keamanan saat mengakses properti | Kapan dipakai |
|---|---|---|---|
| `any` | Mematikan pemeriksaan tipe seluruhnya | Diizinkan bebas tanpa cek (berbahaya!) | Hindari total di kode baru; hanya jembatan darurat saat migrasi kode JS lama |
| [`unknown`](../../05-lampiran/glosarium.md#unknown-type) | Tipe apa pun yang **belum diketahui** | Dilarang menyentuh properti sebelum dipersempit | Seluruh batas eksternal (`JSON.parse()`, `catch (err)`, respons HTTP mentah, `localStorage`) |
| `never` | Himpunan kosong — nilai yang **mustahil ada** | Tidak bisa di-assign nilai apa pun | Fungsi yang selalu melempar error dan penjagaan [exhaustiveness checking](../../05-lampiran/glosarium.md#exhaustiveness-checking) |

Pada blok berikutnya di `kode/src/config-tokens.ts`, fungsi `assertNever` memanfaatkan tipe `never` supaya setiap penambahan anggota `SettlementMode` di masa depan memaksa TypeScript melaporkan baris `switch` yang lupa diperbarui:

```typescript
// File: src/config-tokens.ts
export function assertNever(value: never, context = 'nilai tak terduga'): never {
  throw new Error(`Kasus tidak tertangani (${context}): ${String(value)}`);
}

export function describeSettlementMode(mode: SettlementMode): string {
  switch (mode) {
    case 'instant':
      return 'Dana tercatat seketika setelah verifikasi sukses';
    case 'batch':
      return 'Dana direkonsiliasi pada siklus kliring akhir hari';
    default:
      return assertNever(mode, 'SettlementMode');
  }
}
```

### Type narrowing: `typeof`, `in`, `instanceof`, type predicate, dan assertion function

Karena nilai dari batas luar datang bertipe `unknown`, kita harus mempersempit tipenya secara bertahap lewat proses bernama **[type narrowing](../../05-lampiran/glosarium.md#type-narrowing)**. Setiap kali JavaScript menjalankan pemeriksaan runtime yang meyakinkan, TypeScript otomatis menyempitkan tipe variabel tersebut pada blok kode setelahnya (sering disebut control flow analysis):

1. **`typeof` guard:** Menyempitkan tipe primitif (`typeof v === 'string'`, `'number'`, `'boolean'`). Ingat jebakan klasik JavaScript: `typeof null` menghasilkan `'object'` dan `typeof []` juga menghasilkan `'object'`, sehingga helper `isRecord(value)` selalu wajib memeriksa `value !== null && !Array.isArray(value)`.
2. **`in` operator narrowing:** Memeriksa keberadaan nama properti di objek (`'status' in err`) ketika membedakan dua interface atau menangani error HTTP non-`Error`.
3. **`instanceof` narrowing:** Memeriksa apakah suatu nilai merupakan instansi class tertentu pada runtime (`err instanceof Error` atau `err instanceof HttpError`). Perlu dicatat bahwa `instanceof Error` di blok `catch (err: unknown)` aman dipakai lintas kode lokal, tetapi hati-hati jika objek datang dari `JSON.parse()` karena hasil parsing tidak membawa prototipe class kustom apa pun.
4. **Custom [type predicate](../../05-lampiran/glosarium.md#type-predicate) (`value is WebhookEvent`):** Memisahkan logika validasi kompleks ke dalam fungsi boolean murni yang mengembalikan `boolean` sekaligus memberi tahu compiler tipe pasti apabila hasilnya `true`.
5. **Assertion function (`asserts value is string`):** Alih-alih mengembalikan boolean, fungsi ini langsung melempar error jika kondisi gagal; bila eksekusi berhasil lanjut ke baris berikutnya, compiler menganggap nilai tersebut pasti bertipe target.

Lihat bagaimana seluruh teknik narrowing berkolaborasi bersih di `kode/src/narrowing.ts`:

```typescript
// File: src/narrowing.ts
import { assertNever } from './config-tokens.ts';

export interface PaymentReceivedEvent {
  readonly type: 'payment.received';
  readonly orderId: string;
  readonly amountIdr: number;
}

export interface RefundIssuedEvent {
  readonly type: 'refund.issued';
  readonly orderId: string;
  readonly reason: string;
}

export type WebhookEvent = PaymentReceivedEvent | RefundIssuedEvent;

export interface NotificationInput {
  readonly title: string;
  readonly timestampIso: string;
  readonly subtitle?: string;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function assertNonEmptyString(value: unknown, fieldName: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`Field "${fieldName}" wajib berupa string non-kosong.`);
  }
}

export function isWebhookEvent(value: unknown): value is WebhookEvent {
  if (!isRecord(value)) return false;
  if (typeof value.orderId !== 'string' || value.orderId.trim().length === 0) return false;

  if (value.type === 'payment.received') {
    return typeof value.amountIdr === 'number' && Number.isInteger(value.amountIdr) && value.amountIdr > 0;
  }

  if (value.type === 'refund.issued') {
    return typeof value.reason === 'string' && value.reason.trim().length > 0;
  }

  return false;
}

export function parseWebhookPayload(rawJson: string): WebhookEvent {
  assertNonEmptyString(rawJson, 'rawJson');
  const parsed: unknown = JSON.parse(rawJson);
  if (!isWebhookEvent(parsed)) {
    throw new TypeError('Payload webhook tidak memenuhi kontrak WebhookEvent.');
  }
  return parsed;
}
```

Perhatikan satu detail penting pada `parseWebhookPayload`: pada standard library JavaScript, `JSON.parse()` secara historis diketik mengembalikan `any` agar kompatibel dengan codebase lama. Dengan langsung menampungnya ke variabel beranotasi `const parsed: unknown = JSON.parse(rawJson)`, kita menutup pintu masuk `any` sejak baris pertama dan memaksa compiler menuntut validasi `isWebhookEvent(parsed)` terlebih dahulu sebelum nilai tersebut keluar dari fungsi.

## Praktik

Project contoh pada direktori `kode/` modul F10 dijalankan memakai **TypeScript 7.0** (`tsc --noEmit`) untuk pemeriksaan tipe statis sekaligus dieksekusi langsung oleh **Node.js 26 LTS** tanpa langkah kompilasi perantara berkat dukungan native erasable TypeScript.

### Langkah 1 · Pahami pemeriksaan `instanceof`, indeks aman, dan properti opsional ketat di `src/narrowing.ts`

Bagian kedua `kode/src/narrowing.ts` menunjukkan tiga pola harian saat menghadapi error dari luar, akses indeks array dengan `noUncheckedIndexedAccess: true`, serta pembuatan objek dengan `exactOptionalPropertyTypes: true`:

```typescript
// File: src/narrowing.ts
export function formatBoundaryError(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  if (isRecord(err) && 'status' in err && typeof err.status === 'number') {
    const code = 'code' in err && typeof err.code === 'string' ? err.code : 'UNKNOWN_STATUS';
    return `HTTP ${err.status} (${code})`;
  }
  if (typeof err === 'string' && err.trim().length > 0) {
    return err;
  }
  return 'Terjadi error tak dikenal pada batas API.';
}

export function readChannelLabelAt(channels: readonly string[], index: number): string {
  const item = channels[index];
  if (item === undefined) {
    throw new RangeError(`Indeks kanal ${index} berada di luar jangkauan array.`);
  }
  return item.toUpperCase();
}

export function createNotificationInput(
  title: string,
  timestampIso: string,
  subtitle?: string,
): NotificationInput {
  assertNonEmptyString(title, 'title');
  assertNonEmptyString(timestampIso, 'timestampIso');

  if (subtitle !== undefined && subtitle.trim().length > 0) {
    return { title: title.trim(), timestampIso, subtitle: subtitle.trim() };
  }
  // Dengan exactOptionalPropertyTypes: true, properti opsional tidak boleh diset { subtitle: undefined }
  return { title: title.trim(), timestampIso };
}
```

Amati bagaimana `createNotificationInput` sengaja tidak menulis `subtitle: undefined` pada objek return kedua. Ketika flag `exactOptionalPropertyTypes: true` menyala, menaruh key bernilai `undefined` langsung ditolak oleh TypeScript 7.0 sehingga objek hasil `JSON.stringify` pun bebas dari field hantu yang sebenarnya tidak dikirim.

### Langkah 2 · Pasang dependency lokal, jalankan demo, dan cek typecheck

Masuk ke folder `kode/` modul F10 lalu jalankan instalasi lockfile serta skrip demonstrasi:

```powershell
Set-Location .\00-fondasi\F10-typescript-1-tipe-dasar-union-narrowing-dan-strict-tsconfig\kode
pnpm install
pnpm start
pnpm run typecheck
```

Amati bahwa `pnpm run typecheck` memanggil `tsc --noEmit` versi lokal **7.0.2** dari `node_modules/.bin`, memastikan hasil pemeriksaan seragam di setiap laptop tim maupun runner CI Linux terlepas dari versi global yang terpasang di sistem operasi.

### Langkah 3 · Jalankan automated test dan skrip verifikasi modul F10

```powershell
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan: seluruh test `node:test` di `kode/` dan `solusi/latihan-1..4` lulus bersama pemeriksaan `tsc --noEmit`, header berkas, dan bebas BOM/NUL hingga tercetak:

```text
SEMUA LULUS (6/6 pemeriksaan Modul F10).
```

## Konvensi & best practice production

- **Wajibkan `tsc --noEmit` sebagai gerbang wajib di CI PR check:** Dev server bundler modern (seperti Vite 8 dengan Oxc) men-strip anotasi tipe demi kecepatan tanpa menjalankan pengecekan tipe penuh! Jika CI tidak memanggil `tsc --noEmit`, kode yang gagal compile tipe tetap lolos build production.
- **Anggap setiap input batas sistem bertipe `unknown`, jangan pernah `as`:** Data dari `fetch()`, `JSON.parse()`, `window.postMessage()`, parameter URL, dan `localStorage` berpotensi berubah bentuk kapan saja di luar kendali frontend; selalu sempitkan memakai type predicate atau validator skema seperti Zod.
- **Aktifkan `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, dan `verbatimModuleSyntax` sejak hari pertama:** Menyalakan ketiga flag ini di proyek yang sudah terlanjur berisi ratusan berkas memicu ribuan baris error sekaligus, sedangkan menyalakannya sejak inisialisasi menjaga biaya kepatuhan tetap hampir nol.
- **Gunakan union literal + `as const satisfies`, hindari `enum` runtime:** Sejak era Node.js 26 dan TypeScript `erasableSyntaxOnly: true`, union literal (`type Role = 'admin' | 'member'`) dan objek `as const satisfies ...` jauh lebih ringan, bebas kode tambahan di hasil bundle, dan dapat dijalankan langsung oleh runtime tanpa transpiler.
- **Perketat type guard hingga ke nilai di dalam properti, bukan sekadar cek key:** Pemeriksaan `typeof value.amountIdr === 'number'` saja masih meloloskan `NaN` atau pecahan float; padukan dengan `Number.isInteger()` dan validasi rentang angka bila berhubungan dengan nominal Rupiah atau indeks.

> [!IMPORTANT]
> **Di production:** `as SomeDto` setelah `await res.json()` tidak melakukan verifikasi runtime satu byte pun—ia hanya membungkam TypeScript! Apabila tim backend mengubah field `price` menjadi string atau mengganti `customer_name` menjadi `customerName`, komponen React/Next.js/Angular akan menerima tipe palsu dan meledak di browser pelanggan. Selalu perlakukan respons jaringan sebagai `unknown` di layer boundary dan lakukan validasi eksplisit sebelum masuk ke state aplikasi.

## Kesalahan umum (anti-pattern)

### 1. Memberi tipe `any` pada hasil `JSON.parse()` atau melakukan blind casting `as` di batas API

Pemula sering merasa cepat dengan langsung memercayai bentuk payload JSON menggunakan `as`:

```typescript
// File: src/narrowing.ts (salah)
// Pseudo-code, tidak untuk dijalankan
function unsafeReadWebhook(rawJson: string) {
  const payload = JSON.parse(rawJson) as { type: string; amountIdr: number };
  // Jika server mengirim amountIdr: "250000" atau null, compiler tetap diam dan UI memformat NaN!
  return payload.amountIdr.toFixed(0);
}
```

Akibatnya: aplikasi menyimpan data rusak ke state, error baru meledak jauh di komponen tampilan yang tidak terkait langsung, dan proses debug memakan waktu lama karena tipe statis berbohong tentang kondisi data asli.

Perbaikannya: tahan hasil `JSON.parse()` sebagai `unknown` dan persempit dengan type predicate ketat:

```typescript
// File: src/narrowing.ts (benar)
export function parseWebhookPayload(rawJson: string): WebhookEvent {
  assertNonEmptyString(rawJson, 'rawJson');
  const parsed: unknown = JSON.parse(rawJson);
  if (!isWebhookEvent(parsed)) {
    throw new TypeError('Payload webhook tidak memenuhi kontrak WebhookEvent.');
  }
  return parsed;
}
```

> [!WARNING]
> **Jebakan:** di JavaScript, ekspresi `typeof value === 'object'` bernilai `true` untuk `null` maupun array `[]`! Menulis guard sekadar `if (typeof payload === 'object')` tanpa `payload !== null && !Array.isArray(payload)` akan langsung melempar `TypeError: Cannot read properties of null` saat menerima respons `null`.

### 2. Memakai anotasi `: Record<string, ...>` pada konstanta token sehingga tipe kunci melebar

Ketika mendefinisikan peta konfigurasi kanal atau rute, anotasi langsung menghilangkan presisi kunci literal:

```typescript
// File: src/config-tokens.ts (salah)
// Pseudo-code, tidak untuk dijalankan
const BROKEN_CHANNELS: Record<string, { label: string }> = {
  qris: { label: 'QRIS Dinamis' },
};
// BROKEN_CHANNELS.typo_key TIDAK dianggap salah oleh autocomplete nama kunci,
// dan keyof typeof BROKEN_CHANNELS melebar menjadi string umum!
```

Akibatnya: refactor nama kunci `qris` menjadi `qris_v2` tidak terdeteksi di tempat lain yang memanggil key lama, serta nilai literal `'instant'` melebar menjadi `string` umum.

Perbaikannya: pasangkan `as const satisfies ...` agar validasi bentuk dan ketajaman tipe literal bertahan bersamaan:

```typescript
// File: src/config-tokens.ts (benar)
export const PAYMENT_CHANNELS = {
  qris: {
    label: 'QRIS Dinamis',
    feeBasisPoints: 70,
    maxSingleTxIdr: 10_000_000,
    settlementMode: 'instant',
  },
  va_bca: {
    label: 'Virtual Account BCA',
    feeBasisPoints: 40,
    maxSingleTxIdr: 50_000_000,
    settlementMode: 'instant',
  },
  bank_transfer: {
    label: 'Transfer Kliring H+1',
    feeBasisPoints: 25,
    maxSingleTxIdr: 250_000_000,
    settlementMode: 'batch',
  },
} as const satisfies Record<string, PaymentChannelConfig>;

export type PaymentChannelId = keyof typeof PAYMENT_CHANNELS;
```

## Di dunia nyata

- **Portal layanan finansial (FinCore):** Tim portal menerapkan `noUncheckedIndexedAccess: true` dan `exactOptionalPropertyTypes: true` di seluruh modul mutasi nasabah, berhasil menghilangkan insiden UI crash akibat daftar mutasi kosong atau field opsional audit trail yang bernilai `undefined` saat dikirim ke endpoint persetujuan.
- **Platform e-commerce publik (NusaMarket):** Konfigurasi kanal pembayaran dan tingkatan diskon dihitung melalui tabel konstan `as const satisfies`, memastikan penambahan metode pembayaran baru di satu tempat otomatis memicu error compile di seluruh komponen ringkasan checkout hingga setiap cabang `switch` diperbarui.
- **Konsol operasional penjadwalan (AntreRapi):** Boundary parsing respons webhook dan error jaringan selalu ditangani lewat tipe `unknown` dengan helper `isRecord` dan `instanceof Error`, membuat pesan toast ke kasir klinik selalu informatif dan bebas teks `[object Object]`.

## Latihan

Setiap latihan di bawah dilengkapi implementasi referensi dan automated test TypeScript 7.0 pada direktori `solusi/latihan-1` hingga `solusi/latihan-4`. Cobalah selesaikan secara mandiri sebelum membuka jawaban.

1. **[Dasar] Peta Rute Ketat Memakai `as const` + `satisfies` (`solusi/latihan-1`)**: buat konstanta `APP_ROUTES` untuk rute aplikasi (`/`, `/checkout`, `/admin/audit`) yang memvalidasi kontrak `RoutePolicy` tanpa melebarkan tipe kunci `AppRouteKey`, serta implementasikan `canVisitRoute(routeKey, currentRole)`.
   - *Kriteria selesai:* `tsc --noEmit` dan `node --test` pada `solusi/latihan-1` lulus serta membuktikan properti literal path tetap sempit.
2. **[Menengah] Parser Boundary `unknown` Formulir Pelanggan (`solusi/latihan-2`)**: tuliskan helper `isValidNik`, `isCustomerIntakeInput`, dan `parseCustomerIntake(raw: unknown)` tanpa memakai `any` maupun type assertion `as` untuk memvalidasi nama, email, NIK 16 digit, dan persetujuan `hasConsent: true`.
   - *Kriteria selesai:* test `solusi/latihan-2` menolak `null`, array, NIK kurang dari 16 digit, dan `hasConsent: false` dengan `TypeError`, sekaligus lolos `tsc --noEmit`.
3. **[Menengah] Akses Indeks Aman & Patch Opsional Ketat (`solusi/latihan-3`)**: implementasikan `getFirstSafe`, `pickByKey` (tahan kunci prototipe seperti `toString`), dan `buildFilterPatch(query?, category?)` yang lolos `noUncheckedIndexedAccess: true` serta `exactOptionalPropertyTypes: true`.
   - *Kriteria selesai:* `buildFilterPatch` tidak menyisipkan properti bernilai `undefined` dan lulus seluruh test serta typecheck di `solusi/latihan-3`.
4. **[Tantangan] Validator Webhook Multi-Channel dengan `instanceof` & `never` (`solusi/latihan-4`)**: buat class error `WebhookValidationError` (yang patuh `erasableSyntaxOnly: true`), assertion function `assertValidSignature`, dan handler `processChannelWebhook(signature, payload)` untuk union `'qris' | 'va' | 'card'` lengkap dengan `assertNever`.
   - *Kriteria selesai:* `tsc --noEmit` dan test di `solusi/latihan-4` membedakan error validasi domain lewat `instanceof` dari error sistem umum.

## Ringkasan

- Gunakan konfigurasi strict TypeScript 7.0 (`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true`, dan `"types"` eksplisit) sejak awal inisialisasi project.
- Pilih kombinasi `as const satisfies Contract` untuk objek konfigurasi statis agar bentuk data tervalidasi sekaligus mempertahankan tipe literal kunci dan nilai.
- Perlakukan seluruh input eksternal (`JSON.parse`, respons API, error di blok `catch`) sebagai tipe `unknown`, hindari `any` dan blind casting `as`, serta manfaatkan `never` sebagai jaring pengaman exhaustiveness checking.
- Persempit nilai `unknown` secara sistematis melalui `typeof`, operator `in`, `instanceof`, custom type predicate (`value is T`), dan assertion function (`asserts value is T`).
- Jalankan `tsc --noEmit` secara terpisah di pipeline CI karena runtime Node.js 26 maupun bundler Vite/Oxc hanya men-strip sintaks TypeScript tanpa memvalidasi kesalahan tipe.

## Referensi resmi

- [TypeScript Official Documentation · TypeScript 7 / Compiler Options Reference](https://www.typescriptlang.org/tsconfig/)
- [TypeScript Handbook · Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
- [TypeScript Release Notes · Satisfies Operator & Erasable Syntax](https://www.typescriptlang.org/docs/handbook/release-notes/overview.html)
- [Node.js Documentation · TypeScript Native Type Stripping](https://nodejs.org/api/typescript.html)

---

← [F09 · DOM API, Event Delegation, Storage & Web Workers](../F09-dom-api-event-delegation-storage-dan-web-workers/README.md) · [Fondasi](../README.md) · [Silabus](../../SILABUS.md) · [F11 · TypeScript 2: generics, utility/mapped types & discriminated union](../F11-typescript-2-generics-utility-mapped-types-dan-discriminated-union/README.md) →
