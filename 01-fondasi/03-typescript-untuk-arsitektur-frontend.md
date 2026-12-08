# Bab 03: TypeScript untuk Arsitektur Frontend

> **Bagian:** 01 — Fondasi Web, Bahasa & Tooling | **Level:** Pemula → Architect | **Prasyarat:** [Bab 02](./02-javascript-modern-mendalam.md) | **Estimasi Baca:** 45 menit

[Daftar Isi](../README.md) | [← Bab 02: JavaScript Modern Mendalam](./02-javascript-modern-mendalam.md) | [Bab Berikutnya: Tooling, Build System & DX →](./04-tooling-build-system-dan-dx.md)

---

## Mengapa TypeScript Bukan Sekadar "JavaScript dengan Anotasi Tipe"?

Bagi tim kecil atau proyek 1.000 baris, TypeScript terasa seperti pengaman autocomplete. Namun pada codebase React dan Angular berskala enterprise (100.000+ baris kode dengan 20+ engineer), TypeScript adalah **alat pemodelan domain** yang mencegah bug *runtime* (`Cannot read properties of undefined`), memaksa penangan error eksplisit, dan mengabadikan kontrak API langsung di level compiler. Di Angular modern, TypeScript bahkan menjadi tulang punggung *Typed Reactive Forms*, *Signal Inputs*, dan *Template Type Checking*.

---

## 0. Hierarki Tipe Dasar & Built-in Narrowing

Sebelum memodelkan domain kompleks, pahami hierarki tiga tipe spesial TypeScript dan penyempitan tipe (*narrowing*) bawaannya:
- **`any` vs `unknown` vs `never`**: `any` mematikan seluruh pengecekan tipe (terlarang di kode aplikasi); **`unknown`** adalah *top type* yang aman untuk data eksternal karena memaksa pemeriksaan tipe sebelum properti diakses; **`never`** adalah *bottom type* (nilai yang tidak mungkin terjadi — dipakai untuk *exhaustiveness checking*).
- **Built-in Type Narrowing**: TypeScript otomatis mempersempit union menggunakan `typeof x === "string"`, `x instanceof Error`, `Array.isArray(x)`, dan `"prop" in obj` (sejak TS 4.9+, operator `in` langsung mempersempit `unknown`/`object` tanpa casting manual).

---

## 1. Konfigurasi `tsconfig.json` Standar Production

Jangan mengandalkan konfigurasi default yang longgar. Konfigurasi di bawah adalah *baseline* arsitektur modern untuk proyek React maupun Angular:

```jsonc
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",

    // Paket Ketat (Strictness Baseline)
    "strict": true,                       // Sudah mengaktifkan strictNullChecks, noImplicitAny, useUnknownInCatchVariables
    "noUncheckedIndexedAccess": true,     // Akses array/record obj[key] bertipe T | undefined!
    "exactOptionalPropertyTypes": true,   // Membedakan { x?: string } dengan { x: undefined } (catatan: butuh "| undefined" eksplisit bila sering meneruskan props/opsi undefined)
    "noImplicitOverride": true,           // Wajib kata kunci `override` di subclass Angular/TS
    "noFallthroughCasesInSwitch": true,

    // Interop & Build
    "isolatedModules": true,              // Wajib untuk Vite/esbuild/SWC transpilation per file
    "verbatimModuleSyntax": true,         // Memaksa `import type` agar tidak ikut ter-bundle
    "skipLibCheck": true,

    // Spesifik React (Vite) vs Angular:
    "noEmit": true,                       // React Vite (esbuild transpiles, tsc hanya type-check); di Angular dikelola ngc
    "jsx": "react-jsx",                   // Khusus React; hapus di proyek Angular
    "experimentalDecorators": true        // Khusus Angular (@Component, @Injectable)
  },
  // Khusus proyek Angular untuk strict template checking:
  "angularCompilerOptions": {
    "strictTemplates": true,
    "strictInjectionParameters": true
  }
}
```

> **Sorotan Penting**: Flag `noUncheckedIndexedAccess` adalah penyelamat nomor satu di production. Tanpanya, `const item = items[0]; item.name` dianggap aman oleh TypeScript meski `items` kosong saat runtime, lalu meledak di browser pengguna!

---

## 2. Pemodelan State dengan Discriminated Unions & Type Narrowing

Banyak bug UI terjadi karena model state mengizinkan **kombinasi status yang mustahil** (*impossible states*), misalnya `isLoading: true` sekaligus `error: "Gagal"` dan `data: [...]`.

Solusi arsitekturalnya adalah **Discriminated Union** (*tagged union*): satu properti literal pembeda (`status` atau `kind`) yang memaksa TypeScript melakukan *exhaustive checking*.

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> loading: fetchData()
    loading --> success: HTTP 200 (data tersedia)
    loading --> error: HTTP 4xx/5xx (message tersedia)
    error --> loading: retry()
    success --> loading: refetch()
```

```typescript
// Model State Mesin yang Ketat — Impossible States Mustahil Terjadi
export type AsyncState<TData, TError = string> =
  | { status: "idle" }
  | { status: "loading"; previousData?: TData | undefined }
  | { status: "success"; data: TData; updatedAt: number }
  | { status: "error"; error: TError };

function assertNever(value: never): never {
  throw new Error(`Unhandled discriminated union member: ${JSON.stringify(value)}`);
}

export function renderStatusLabel(state: AsyncState<{ total: number }>): string {
  switch (state.status) {
    case "idle":
      return "Siap memuat data";
    case "loading":
      return state.previousData
        ? `Memperbarui (${state.previousData.total} item)...`
        : "Memuat...";
    case "success":
      // TypeScript otomatis mempersempit (narrowing): `state.data` pasti ada!
      return `Berhasil: ${state.data.total} item`;
    case "error":
      return `Gagal: ${state.error}`;
    default:
      // Jika nanti ada status baru (mis. "cancelled") dan lupa ditangani, compile error!
      return assertNever(state);
  }
}
```

### Custom Type Guards (`is` dan `asserts`)

Saat menerima data eksternal (`unknown`) dari `fetch`, `localStorage`, atau event `postMessage`, gunakan **Type Predicate** (`value is Type`), **Assertion Function** (`asserts value is Type`), atau validasi schema (Zod/Valibot) — jangan pernah melakukan *blind type casting* (`as User`).

```typescript
interface ApiErrorPayload {
  code: string;
  message: string;
}

// 1. Type Predicate (mengembalikan boolean untuk cabang if/else)
export function isApiErrorPayload(err: unknown): err is ApiErrorPayload {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    "message" in err &&
    typeof err.code === "string" &&
    typeof err.message === "string"
  );
}

// 2. Assertion Function (melempar Error bila gagal; sisa scope otomatis narrowed!)
export function assertApiErrorPayload(err: unknown): asserts err is ApiErrorPayload {
  if (!isApiErrorPayload(err)) {
    throw new Error("Struktur error API tidak valid");
  }
}
```

---

## 3. Generics, Utility Types, Mapped & Template Literal Types

### Generics dengan Constraints (`extends`)

Generics menjaga *reusability* komponen tabel, API client, dan store tanpa kehilangan *type safety*.

```typescript
export interface Identifiable {
  id: string;
}

export function indexById<T extends Identifiable>(items: readonly T[]): Record<string, T> {
  const map: Record<string, T> = {};
  for (const item of items) {
    map[item.id] = item;
  }
  return map;
}
```

### Kumpulan Utility & Type-Level Programming Esensial

| Fitur TypeScript | Contoh Penggunaan Production | Manfaat Arsitektur |
| :--- | :--- | :--- |
| **`Pick<T, K>` / `Omit<T, K>`** | `type CreateUserDto = Omit<User, "id" \| "createdAt">` | Mencegah duplikasi definisi interface antara model domain dan payload form create/edit. |
| **`Partial<T>` / `Required<T>`** | `type UserFilter = Partial<Pick<User, "role" \| "status">>` | Membangun parameter filter atau patch payload yang selalu sinkron dengan model asli. |
| **`Record<K, V>`** | `const ROLE_LABELS: Record<UserRole, string>` | Memaksa seluruh enum/union key terisi tanpa ada role yang terlewat di UI. |
| **`ReturnType<F>` & `Awaited<T>`** | `type UserResponse = Awaited<ReturnType<typeof fetchUser>>` | Mengambil tipe kembalian fungsi async tanpa menulis ulang interface secara manual. |
| **`satisfies` + `as const`** | `const routes = { home: "/" } as const satisfies Record<string, string>` | `satisfies` memvalidasi kontrak bentuk objek, sementara `as const` mengunci tipe literal `"/"` dan `readonly` (tanpa `as const`, value tetap melebar jadi `string` mengikuti index signature `Record`). |
| **Template Literal Types** | `type EventName = \`on\${Capitalize<"click" \| "hover">}\`` | Menghasilkan kontrak nama event, route path, atau design token CSS secara otomatis. |
| **Mapped Types** | `type Nullable<T> = { [K in keyof T]: T[K] \| null }` | Mengubah bentuk seluruh properti form model atau DTO secara sistematis. |
| **Conditional Types + `infer`** | `type UnwrapArray<T> = T extends readonly (infer U)[] ? U : T` | Mengekstrak tipe elemen array, argumen fungsi, atau payload Promise secara generik. |

---

## 4. Branded (Nominal) Types untuk Domain Kritis

Secara bawaan, TypeScript menggunakan **Structural Typing**: jika `UserId` dan `OrderId` sama-sama bertipe `string`, TypeScript mengizinkan kamu mengirim `orderId` ke fungsi `fetchUser(userId)` tanpa error! Pada aplikasi *fintech* atau *e-commerce*, tertukarnya `userId` dengan `orderId` atau `IDR` dengan `USD` adalah bug fatal.

Solusinya adalah **Branded Types** (*zero runtime overhead*):

```typescript
// Wajib di-export jika library/monorepo mengaktifkan `"declaration": true` (mencegah error TS4023)
export declare const brandSymbol: unique symbol;
export type Brand<T, TBrand extends string> = T & { readonly [brandSymbol]: TBrand };

export type UserId = Brand<string, "UserId">;
export type OrderId = Brand<string, "OrderId">;
export type MoneyIDR = Brand<number, "MoneyIDR">;

// Smart constructor: memvalidasi invarian domain sebelum memberi brand
export const toUserId = (raw: string): UserId => {
  if (!raw.trim()) throw new Error("UserId tidak boleh kosong");
  return raw as UserId;
};
export const toOrderId = (raw: string): OrderId => {
  if (!raw.trim()) throw new Error("OrderId tidak boleh kosong");
  return raw as OrderId;
};

function getOrderForUser(userId: UserId, orderId: OrderId) {
  return `${userId}:${orderId}`;
}

const uid = toUserId("usr_10");
const oid = toOrderId("ord_99");

getOrderForUser(uid, oid); // Valid
// getOrderForUser(oid, uid); // COMPILE ERROR: OrderId tidak kompatibel dengan UserId!
```

---

## 5. Decorators: Konteks TC39 vs Angular

- **React** nyaris tidak memakai decorators; seluruh komposisi dilakukan lewat fungsi, JSX, dan Hooks.
- **Angular** sangat bergantung pada decorators (`@Component`, `@Injectable`, `@Directive`, `@Pipe`). Secara historis Angular memakai `experimentalDecorators` TypeScript (compiler **Ivy** modern tidak lagi membutuhkan `emitDecoratorMetadata` untuk AOT), dan seiring evolusi menuju standar **TC39 Stage 3 Decorators** serta API berbasis fungsi (`inject()`, `input()`, `output()`, `viewChild()`), ketergantungan pada *property/parameter decorators* terus berkurang drastis. Pastikan opsi `"experimentalDecorators": true` tetap mengikuti standar konfigurasi Angular CLI proyek kamu.

---

## 6. Perbandingan Typing Idioms: React 19+ vs Angular v19+

| Konsep UI | React 19+ TypeScript Idiom | Angular v19+ TypeScript Idiom |
| :--- | :--- | :--- |
| **Input / Props Komponen** | `interface CardProps { title: string; ref?: React.Ref<HTMLDivElement> }` (React 19 tidak butuh `forwardRef`!) | `readonly title = input.required<string>();` / `readonly subtitle = input<string>("Default");` |
| **Output / Event Callback** | `onSelect: (id: OrderId) => void` | `readonly selected = output<OrderId>();` |
| **Event Handler DOM** | `React.ChangeEvent<HTMLInputElement>` atau `React.SubmitEvent<HTMLFormElement>` *(tersedia sejak `@types/react@19.2.10+`; gunakan `React.FormEvent<HTMLFormElement>` di versi lebih lama)* | `(input)="onSearch($event)"` dengan `$event` bertipe `Event` + helper narrowing di TS |
| **Generic Component** | `function DataTable<T extends Identifiable>(props: TableProps<T>)` | `@Component(...) export class DataTableComponent<T extends Identifiable> { items = input.required<T[]>(); }` |
| **Two-Way State / Model** | `value: string; onValueChange: (v: string) => void` | `readonly value = model.required<string>();` (`ModelSignal<string>`) |
| **Dependency Injection Key** | `createContext<AuthContextValue \| null>(null)` | `new InjectionToken<ApiConfig>("API_CONFIG")` |
| **Forms Type-Safety** | `z.infer<typeof orderSchema>` (React Hook Form + Zod) | `FormGroup<{ email: FormControl<string>; age: FormControl<number> }>` (`NonNullableFormBuilder`) |

---

## 7. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Penggunaan `any`, Type Assertion Buta (`as`), dan Flag Status Terpisah

```typescript
// BAD: Menggunakan any, boolean flags ambigu, dan blind assertion
interface BadProfileState {
  loading: boolean;
  error: any;
  user: any;
}

async function fetchProfileBad(): Promise<BadProfileState> {
  const res = await fetch("/api/me");
  const data = (await res.json()) as { name: string }; // Berbahaya jika server mengirim HTML 502!
  return { loading: false, error: null, user: data };
}

// GOOD: Discriminated union + unknown error narrowing + validasi runtime
interface UserProfile {
  id: UserId;
  name: string;
}

function parseUserProfile(raw: unknown): UserProfile {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !("id" in raw) ||
    !("name" in raw) ||
    typeof raw.id !== "string" ||
    typeof raw.name !== "string"
  ) {
    throw new Error("Payload profil tidak sesuai kontrak");
  }
  return { id: toUserId(raw.id), name: raw.name };
}

async function fetchProfileGood(): Promise<AsyncState<UserProfile>> {
  try {
    const res = await fetch("/api/me");
    if (!res.ok) {
      return { status: "error", error: `HTTP ${res.status}` };
    }
    const raw: unknown = await res.json();
    return { status: "success", data: parseUserProfile(raw), updatedAt: Date.now() };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown network error";
    return { status: "error", error: message };
  }
}
```

### Kasus 2: `enum` Klasik vs `as const` Union

```typescript
// BAD: TypeScript numeric/string enum menghasilkan kode runtime tambahan dan isu tree-shaking
enum OrderStatusBad {
  Pending = "PENDING",
  Paid = "PAID",
}

// GOOD: Zero-overhead `as const` object + derived union type (ramah tree-shaking & ESM)
export const ORDER_STATUS = {
  Pending: "PENDING",
  Paid: "PAID",
  Cancelled: "CANCELLED",
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];
```

---

## 8. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: `type` vs `interface`, Runtime Validation & Strictness

| Keputusan Teknis | Opsi A | Opsi B | Rekomendasi & Konsekuensi |
| :--- | :--- | :--- | :--- |
| **`interface` vs `type`** | `interface` | `type` | Gunakan **`interface`** untuk kontrak objek publik/props komponen yang dapat di-extend; gunakan **`type`** untuk Union (`A \| B`), Intersection, Mapped Types, dan Tuple. Konsisten di satu codebase lebih penting daripada perdebatan sintaks. |
| **Validasi Kontrak API** | Compile-time TypeScript saja | **TS + Schema Validator (Zod/Valibot)** | **Wajib tambah validasi runtime** pada boundary eksternal (API publik, form input, `localStorage`, query params) karena TypeScript hilang saat kode dikompilasi ke JS. Untuk endpoint internal bervolume tinggi dengan OpenAPI codegen ketat, validasi penuh di tiap item tabel besar bisa dibatasi hanya di form & endpoint kritis demi performa CPU. |
| **`enum` vs `as const` Union** | TypeScript `enum` | `const OBJ = {...} as const` | **Utamakan `as const` union** karena menghasilkan JavaScript paling ringkas, terhindar dari batasan `const enum` pada *isolatedModules* maupun penolakan `enum` di `--erasableSyntaxOnly` (Node native type stripping), dan mudah di-iterasi untuk dropdown UI. |

---

## 9. Cek Pemahaman & Mini-Challenge

1. **Structural Typing Trap**: Mengapa tanpa *Branded Types*, TypeScript tidak protes saat fungsi `transferMoney(from: AccountId, to: BankCode)` dipanggil terbalik menjadi `transferMoney(bankCode, accountId)`?
2. **Compiler Flag**: Apa perbedaan nyata antara `{ age?: number }` dengan dan tanpa flag `exactOptionalPropertyTypes: true` ketika kamu mengirim `{ age: undefined }` ke komponen React atau patch DTO Angular?
3. **Mini-Challenge**: Modelkan tipe `PaymentMethod` menggunakan *Discriminated Union* untuk tiga metode: `bank_transfer` (butuh `bankCode` dan `virtualAccount`), `ewallet` (butuh `provider: "gopay" | "ovo" | "dana"` dan `phone`), dan `credit_card` (butuh `last4Digits` dan `expMonth`). Lalu buat fungsi `formatPaymentSummary(pm: PaymentMethod): string` lengkap dengan `assertNever` di cabang `default`.

---

[Daftar Isi](../README.md) | [← Bab 02: JavaScript Modern Mendalam](./02-javascript-modern-mendalam.md) | [Bab Berikutnya: Tooling, Build System & DX →](./04-tooling-build-system-dan-dx.md)
