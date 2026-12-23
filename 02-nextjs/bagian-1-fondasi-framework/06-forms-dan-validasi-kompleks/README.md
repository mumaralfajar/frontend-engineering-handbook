# Modul 06 · Forms & Validasi Kompleks

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±5 jam
>
> **Prasyarat:** Memahami Client/Server boundary dan App Router pada [Modul 01–05](../05-routing-dan-navigasi/README.md).

Di modul ini kita membangun alur mutasi form produksi pada NusaMarket menggunakan Server Actions (`"use server"`), validasi ulang mutlak di server dengan Zod 4, perhitungan harga integer Rupiah yang otoritatif, serta hook React 19 `useActionState` untuk pending state, error per-field yang aksesibel, dan progressive enhancement. Pola ini penting karena setiap form transaksi di aplikasi web modern adalah permukaan serangan publik sekaligus titik penentu apakah pengalaman belanja pengguna terasa cepat, aman, dan tahan gangguan jaringan.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Membuat mutasi form aman berbasis [Server Actions](../../../05-lampiran/glosarium.md#server-actions) (`"use server"`) yang terhubung langsung ke elemen `<form>` di Next.js 16 App Router.
2. Memvalidasi ulang seluruh payload `FormData` di server menggunakan skema [Zod](../../../05-lampiran/glosarium.md#zod) 4 dengan `safeParse`, konversi tipe `z.coerce`, serta pemetaan `fieldErrors` yang terstruktur.
3. Menghitung ulang nilai finansial menggunakan integer Rupiah langsung dari sumber katalog server (`BR-01`, `BR-02`) dan memformat tampilannya dengan `Intl.NumberFormat('id-ID', ...)` tanpa mempercayai input harga dari client.
4. Mengonfigurasi React 19 `useActionState` untuk mengelola status pending, pencegahan double-submit, pesan error per-field yang aksesibel (`role="alert"` dan `role="status"`), serta progressive enhancement.
5. Menguji logika validasi Server Action dan interaksi form client secara terintegrasi menggunakan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 dan [Testing Library](../../../05-lampiran/glosarium.md#testing-library).
6. Memigrasikan alur submit form legacy berbasis `pages/api/` dan `fetch()` manual ke Server Actions secara bertahap melalui pola adapter.

## Konsep

### Masalah yang diselesaikan

Saat pengguna NusaMarket membuka detail produk "Kopi Arabika Gayo 250g" (Rp 85.000) di koneksi seluler yang lambat, form berbasis `onSubmit` + `event.preventDefault()` + `fetch('/api/cart')` menghadapi tiga masalah mendasar.

Pertama, **ketergantungan penuh pada JavaScript browser**: jika bundle belum selesai diunduh atau gagal dimuat, tombol "Tambah ke Keranjang" tidak merespons sama sekali. Kedua, **kelemahan keamanan**: atribut HTML (`min`, `max`, `required`) dan pengecekan di React hanyalah bantuan UX. Penyerang dapat memodifikasi nilai `clientPrice` lewat DevTools atau menembak endpoint langsung via `curl` dengan kuantitas `0` maupun `-5`. Ketiga, **boilerplate state asinkron**: setiap form memerlukan `isLoading`, `errorMessage`, `fieldErrors`, `try/catch/finally`, pencegahan klik ganda, dan pengumuman screen reader yang rawan tidak konsisten antar-halaman.

Server Actions bersama [Form Actions](../../../05-lampiran/glosarium.md#form-actions) React 19 dan Zod 4 menyelesaikan ketiganya sekaligus. Prop `action` pada `<form>` mengembalikan pengiriman HTML native sebagai jaring pengaman sebelum hydration, `useActionState` menyederhanakan status pending dan error terketik, sementara validasi skema dan kalkulasi harga dikunci di server.

### Model mental Server Actions sebagai endpoint POST publik

Fungsi bertanda `'use server'` bukanlah fungsi privat yang hanya bisa dipanggil UI kita. Saat `next build` dijalankan, Next.js 16 memindahkan fungsi tersebut ke bundle server dan mengganti referensinya di [Client Component](../../../05-lampiran/glosarium.md#client-component) dengan stub RPC berisi action reference ID. Setiap submit mengirim HTTP `POST` ke URL rute disertai payload ter-serialize.

Tiga konsekuensi arsitektural langsung berlaku:

1. **Standar keamanan setara API publik.** Perlakukan Server Action seperti [Route Handler](../../../05-lampiran/glosarium.md#route-handler): wajib validasi input, cek sesi dan otorisasi untuk mutasi terproteksi, dan jangan membocorkan kredensial atau error database mentah.
2. **Batas serialisasi React Flight.** Argumen dan nilai kembalian harus serializable (objek polos, string, number, boolean, array, `null`, `undefined`, `FormData`). Instance class kompleks atau objek `Error` tidak bisa dikirim mentah tanpa di-mapping.
3. **Khusus mutasi, bukan pembacaan data awal.** Untuk menampilkan katalog SEO-critical atau artikel review, [Server Component](../../../05-lampiran/glosarium.md#server-component) yang memanggil [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) tetap menjadi jalur utama agar dapat di-cache dengan baik.

```mermaid
flowchart LR
    A["CartActionForm (useActionState)"] -->|"POST FormData"| B["addToCartAction ('use server')"]
    B --> C{"Zod 4 safeParse"}
    C -->|"Gagal"| D["fieldErrors ke UI (role='alert')"]
    C -->|"Lolos"| E["Cek SERVER_CATALOG_PRICES"]
    E -->|"Tidak ada"| F["Error bisnis (produk tidak ditemukan)"]
    E -->|"Ada"| G["Hitung Subtotal Integer (BR-01/BR-02)"]
    G --> H["State success ke UI (role='status')"]
```

Segala sesuatu di sebelah kiri panah `POST FormData` berada di bawah kendali browser sehingga dianggap tidak tepercaya. Validasi struktur, verifikasi katalog, dan perhitungan subtotal baru berjalan setelah melewati gerbang `'use server'`.

### Validasi mutlak di server dengan Zod 4

Objek `FormData` menyimpan setiap nilai non-file sebagai `string`—bahkan untuk `<input type="number" />`. Jika field kosong atau dihilangkan dalam request manual, `formData.get('quantity')` bernilai `""` atau `null`. Pemeriksaan tipe TypeScript tidak melindungi batas runtime ini karena seluruh tipe hilang setelah kode di-compile.

Dengan [Zod](../../../05-lampiran/glosarium.md#zod) 4, kita mendeklarasikan kontrak data sekali:

- **Gunakan `z.coerce.number()` secara sadar.** Di JavaScript, `Number("")` dan `Number(null)` menghasilkan `0`. Pada skema keranjang kita, aturan `.min(1)` otomatis menolak `0`. Jika Anda memiliki field opsional yang mengizinkan `0`, tambahkan `z.preprocess` agar input kosong tidak diam-diam berubah menjadi nol.
- **Pilih `safeParse` dibanding `parse`.** `schema.parse()` melempar exception yang memicu `error.tsx` dan merusak pengalaman pengisian form. Sebaliknya, `safeParse()` mengembalikan `{ success: true, data }` atau `{ success: false, error }`, lalu `parsed.error.flatten().fieldErrors` memetakan pesan error langsung per field.

```typescript
import { z } from 'zod';

const CartPayloadSchema = z.object({
  productId: z.string().trim().min(1, 'Produk wajib dipilih.'),
  quantity: z.coerce
    .number()
    .int('Jumlah harus bilangan bulat.')
    .min(1, 'Minimal pembelian 1 unit.')
    .max(20, 'Maksimal pembelian 20 unit.'),
});

const rawQuantity = '';
const check = CartPayloadSchema.safeParse({
  productId: 'NM-101',
  quantity: rawQuantity,
});

// check.success === false karena Number('') menjadi 0 dan gagal di .min(1)
```

Terapkan prinsip fail-fast validation: lakukan lookup database (stok atau voucher) hanya **setelah** `safeParse` lolos agar request rusak tidak membebani layanan internal. Tulis pesan error yang spesifik dan menawarkan solusi jelas bagi pengguna.

### Integritas nilai finansial integer Rupiah (BR-01 dan BR-02)

Dua aturan bisnis NusaMarket tidak boleh ditawar: `BR-01` (sumber kebenaran harga selalu di server) dan `BR-02` (seluruh nominal uang diproses sebagai integer Rupiah tanpa floating-point).

Dari sisi `BR-01`, apabila Server Action menghitung `Number(formData.get('clientPrice')) * quantity`, pengguna dapat membeli produk Rp 85.000 seharga Rp 1 hanya dengan mengubah DOM. Dengan mengambil harga satuan dari tabel server (`SERVER_CATALOG_PRICES` atau database harga), field `clientPrice` apa pun dari browser diabaikan sepenuhnya.

Dari sisi `BR-02`, floating-point IEEE 754 rawan galat representasi seperti `0.1 + 0.2 === 0.30000000000000004`. Perhitungan diskon persentase atau pajak yang tidak dibulatkan sebagai integer dapat menimbulkan selisih Rp 1 yang menggagalkan rekonsiliasi QRIS sandbox. Simpan selalu integer murni (`subtotalIdr: 255000`) di kontrak data dan format ke Rupiah hanya pada lapisan presentasi dengan `Intl.NumberFormat('id-ID', ...)`:

```typescript
const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amountIdr: number): string {
  if (!Number.isInteger(amountIdr)) {
    throw new RangeError('Nominal Rupiah wajib berupa bilangan bulat.');
  }
  return idrFormatter.format(amountIdr);
}
```

Menyimpan integer mentah juga menjaga keandalan pengujian otomatis (`expect(res.subtotalIdr).toBe(255000)`) tanpa parsing string `"Rp 255.000"` yang sensitif terhadap karakter spasi tak terputus (`\u00a0`).

### React 19 `useActionState`, status pending, dan progressive enhancement

Berbeda dari pola [Controlled vs Uncontrolled component](../../../05-lampiran/glosarium.md#controlled-vs-uncontrolled) klasik yang menyimpan `value` dan `onChange` pada setiap input, form mutasi server dengan `defaultValue` dan `FormData` jauh lebih ringan karena tidak memicu re-render pada setiap ketikan.

Hook React 19 `useActionState` menyatukan siklus mutasi ke satu baris:

```tsx
const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);
```

- **`state`** menyimpan hasil terakhir dari Server Action (berawal dari `INITIAL_STATE`).
- **`formAction`** dipasang langsung ke `<form action={formAction}>` untuk menghadirkan progressive enhancement: tetap mengirim HTTP `POST` bila JavaScript belum siap, dan beralih ke transisi asinkron tanpa full reload setelah hydration.
- **`isPending`** otomatis bernilai `true` selama action berjalan; pasangkan ke `disabled={isPending}` untuk mencegah double-submit. Jika tombol dipisah ke komponen anak `<SubmitButton />`, gunakan `useFormStatus()` dari `react-dom` untuk membaca status `<form>` induk.

Untuk aksesibilitas ([ARIA](../../../05-lampiran/glosarium.md#aria) dan [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA), gunakan `role="alert"` pada pesan error per-field agar screen reader segera mengumumkannya, dan `role="status"` pada konfirmasi sukses agar dibacakan secara halus. Hubungkan selalu `<label htmlFor="...">` ke `id` kontrol ([Semantic HTML](../../../05-lampiran/glosarium.md#semantic-html)). Perlu dicatat pula bahwa React 19 otomatis me-reset input uncontrolled setelah action selesai; pada form alamat panjang, kembalikan nilai input sebelumnya di dalam `state` jika validasi gagal agar pengguna tidak mengetik ulang dari nol.

### Desain state aksi terstruktur dengan discriminated union

Pada `kode/src/app/actions.ts`, `CartActionState` memakai satu interface datar dengan `status: 'idle' | 'success' | 'error'` dan field opsional. Untuk form sederhana, struktur ini ringkas dan mudah dibaca. Saat fitur berkembang menjadi checkout QRIS sandbox dengan banyak field tambahan (`qrisReference`, `expiresAtIso`, kode error bisnis), pola [Discriminated union](../../../05-lampiran/glosarium.md#discriminated-union) mencegah impossible state (seperti `status: 'error'` yang masih membawa `subtotalIdr` lama).

```mermaid
stateDiagram-v2
    [*] --> Idle: Mount form
    Idle --> Pending: Submit formAction
    Pending --> Error: Validasi Zod gagal atau produk tidak ada
    Pending --> Success: Kalkulasi integer IDR selesai
    Error --> Pending: Pengguna perbaiki input lalu submit ulang
    Success --> Pending: Tambah produk lain
```

Perhatikan tanda tangan fungsi action untuk `useActionState`: parameter pertama selalu `_prevState` (state sebelumnya) dan parameter kedua adalah `formData`. Mengekspor tipe `CartActionState` memastikan Server Action dan Client Component berbagi satu kontrak tanpa duplikasi.

### Legacy Bridge Note

Pada codebase **Pages Router** (`pages/`), mutasi form biasanya memisahkan komponen halaman (dengan `getServerSideProps`, `getStaticProps`, atau `getInitialProps`) dari handler `pages/api/cart.ts`. Client memanggil `e.preventDefault()` lalu `fetch('/api/cart', { method: 'POST', body: JSON.stringify(...) })` sambil mengelola banyak `useState` loading dan error, terkadang ditemani `middleware.ts` lama untuk memeriksa header atau sesi.

| Aspek | Legacy Pages Router (`pages/api/` + `fetch`) | App Router Modern (Server Actions + `useActionState`) |
|---|---|---|
| Pengiriman data | Manual `fetch()` + serialisasi JSON | Prop `<form action={formAction}>` + `FormData` native |
| Progressive enhancement | Tidak tersedia jika JS gagal | Didukung bawaan oleh HTML POST |
| Pending & error state | Banyak `useState` dan `try/catch` manual | Satu tuple `[state, formAction, isPending]` |
| Validasi & keamanan | Manual di `pages/api/*.ts` | Zod 4 `safeParse` di `'use server'` |
| Integrasi middleware | `middleware.ts` (lama) | `proxy.ts` di Next.js 16 + cek sesi di Action/DAL |

Alih-alih menulis ulang semua endpoint lama sekaligus, terapkan pola [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig) memakai adapter tipis ([ACL](../../../05-lampiran/glosarium.md#acl)). Bungkus endpoint JSON legacy di balik Server Action yang mengonversi `FormData` ke objek JSON lalu mengembalikan `{ status, message }` agar UI dapat langsung menikmati `useActionState` sembari backend bermigrasi bertahap.

## Praktik

Pada bagian praktik ini, kita akan membangun dan memverifikasi proyek referensi NusaMarket yang sudah tersimpan lengkap di direktori `./kode/`. Setiap blok kode berkas di bawah ini disalin persis dari berkas nyata di repositori agar Anda dapat mencocokkannya baris demi baris sambil memahami alasan di balik tiap keputusan implementasi.

### Langkah 1 · Menyiapkan dependensi dan konfigurasi Next.js 16 + Vitest 5

Sebelum menulis Server Action dan komponen form, pastikan kita memahami toolchain yang menopang proyek ini. Pada `kode/package.json`, kita memasang Next.js `16.5.1`, React `19.3.1`, Zod `4.6.7`, serta devDependencies pengujian berupa TypeScript `7.0.2`, Vitest `5.1.2`, `@testing-library/react`, `@testing-library/user-event`, dan `jsdom`.

```json
// File: package.json
{
  "name": "nusamarket-m06-server-actions-forms",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "next": "16.5.1",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "zod": "4.6.7"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.15",
    "@types/node": "22.15.3",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.3.0",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

Konfigurasi Next.js pada `kode/next.config.ts` mengaktifkan `reactStrictMode: true` agar React membantu mendeteksi efek samping yang tidak murni sejak development. Sementara itu, `kode/vitest.config.ts` mengonfigurasi lingkungan `jsdom` dan plugin `@vitejs/plugin-react` sehingga komponen Client yang memakai `useActionState` dapat di-render dan diuji secara realistis tanpa harus menyalakan browser penuh.

```typescript
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

```typescript
// File: vitest.config.ts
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

Perhatikan pula pemisahan skrip `typecheck` (`tsc --noEmit`) dan `build` (`next build`). Dengan menjalankan keduanya di skrip verifikasi `uji.ps1`, kesalahan kontrak tipe antara Server Action dan Client Component langsung tertangkap sebelum kode menyentuh production.

### Langkah 2 · Membuat Server Action `addToCartAction` dengan Zod 4

Inti keamanan dan validasi modul ini berada di `kode/src/app/actions.ts`. Baris `'use server';` di bagian paling atas file menandai seluruh fungsi yang diekspor dari file ini sebagai Server Actions. Kita menyimpan katalog harga referensi dalam objek `SERVER_CATALOG_PRICES` yang bertipe `Readonly<Record<string, number>>` untuk menegaskan bahwa data harga di sisi server tidak boleh dimutasi secara tidak sengaja dan harus diperlakukan sebagai sumber kebenaran tunggal (`BR-01`).

```typescript
// File: src/app/actions.ts
'use server';

import { z } from 'zod';

const SERVER_CATALOG_PRICES: Readonly<Record<string, number>> = {
  'NM-101': 85000,
  'NM-102': 420000,
};

const AddCartSchema = z.object({
  productId: z.string().min(1, 'Produk wajib dipilih.'),
  quantity: z.coerce
    .number()
    .int('Jumlah harus bilangan bulat.')
    .min(1, 'Minimal pembelian 1 unit.')
    .max(20, 'Maksimal pembelian 20 unit.'),
});

export interface CartActionState {
  readonly status: 'idle' | 'success' | 'error';
  readonly message: string;
  readonly fieldErrors?: {
    readonly productId?: readonly string[] | undefined;
    readonly quantity?: readonly string[] | undefined;
  };
  readonly subtotalIdr?: number;
}

export async function addToCartAction(
  _prevState: CartActionState,
  formData: FormData,
): Promise<CartActionState> {
  const parsed = AddCartSchema.safeParse({
    productId: formData.get('productId'),
    quantity: formData.get('quantity'),
  });

  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      status: 'error',
      message: 'Periksa kembali input keranjang Anda.',
      fieldErrors: {
        productId: flattened.productId,
        quantity: flattened.quantity,
      },
    };
  }

  const unitPrice = SERVER_CATALOG_PRICES[parsed.data.productId];
  if (unitPrice === undefined) {
    return {
      status: 'error',
      message: 'Produk tidak ditemukan di katalog server.',
    };
  }

  const subtotalIdr = unitPrice * parsed.data.quantity;
  return {
    status: 'success',
    message: `Berhasil menambahkan ${parsed.data.quantity}x ${parsed.data.productId} (Rp ${subtotalIdr.toLocaleString('id-ID')}).`,
    subtotalIdr,
  };
}
```

Mari kita cermati tiga detail penting di file ini. Pertama, `AddCartSchema` hanya mengekstrak `productId` dan `quantity` dari `formData`. Meski penyerang menambahkan `clientPrice=1` atau `discount=999999`, nilai tersebut tidak pernah masuk ke `parsed.data`. Kedua, setelah validasi skema lolos, kita memeriksa apakah `unitPrice` benar-benar ada di katalog server. Jika seseorang mengirim `productId: 'NM-PALSU'`, Server Action mengembalikan pesan error bisnis yang ramah dan tidak melempar exception `TypeError` atau menghasilkan `NaN`. Ketiga, `subtotalIdr` dihitung memakai perkalian dua integer (`unitPrice * parsed.data.quantity`), sehingga mematuhi `BR-02` sekaligus mengembalikan angka mentah yang bersih bagi pemanggil. Sebagai catatan tambahan untuk pengembangan lanjutan, ketika Anda menulis pesan terformat di berbagai komponen production, lebih baik gunakan instance bersama `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar pemformatan mata uang konsisten di seluruh platform.

### Langkah 3 · Membangun `CartActionForm` dengan React 19 `useActionState`

Setelah kontrak Server Action siap, kita membangun [Client Component](../../../05-lampiran/glosarium.md#client-component) tipis di `kode/src/components/cart-action-form.tsx` yang ditandai `'use client';`. Perhatikan bahwa komponen ini tidak mengimpor `zod` maupun `SERVER_CATALOG_PRICES`; keduanya tetap berada sepenuhnya di sisi server sehingga ukuran bundle JavaScript yang dikirim ke browser tetap kecil dan harga katalog tidak terduplikasi di client.

```tsx
// File: src/components/cart-action-form.tsx
'use client';

import { useActionState } from 'react';
import { addToCartAction, type CartActionState } from '../app/actions';

const INITIAL_STATE: CartActionState = {
  status: 'idle',
  message: '',
};

export function CartActionForm({
  action = addToCartAction,
}: {
  action?: (prev: CartActionState, formData: FormData) => Promise<CartActionState>;
}) {
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

  return (
    <form action={formAction} aria-label="Form tambah ke keranjang">
      <div>
        <label htmlFor="productId">Produk:</label>
        <select id="productId" name="productId" defaultValue="NM-101">
          <option value="NM-101">Kopi Arabika Gayo 250g (Rp 85.000)</option>
          <option value="NM-102">Tenun Ikat Sikka (Rp 420.000)</option>
        </select>
      </div>

      <div>
        <label htmlFor="quantity">Jumlah:</label>
        <input id="quantity" name="quantity" type="number" defaultValue={1} />
        {state.fieldErrors?.quantity?.[0] ? (
          <p role="alert" data-testid="qty-error">
            {state.fieldErrors.quantity[0]}
          </p>
        ) : null}
      </div>

      <button type="submit" disabled={isPending}>
        {isPending ? 'Menambahkan...' : 'Tambah ke Keranjang'}
      </button>

      {state.message ? (
        <p role="status" data-testid="action-status">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
```

Perhatikan pola dependency injection ringan lewat prop opsional `action = addToCartAction`. Desain ini menjaga `CartActionForm` siap pakai tanpa prop tambahan di halaman produksi sekaligus mudah diuji dengan aksi tiruan (misalnya untuk mensimulasikan latensi jaringan dan state `isPending`). Penggunaan `defaultValue` menjaga form tetap uncontrolled hingga pengguna menekan submit.

### Langkah 4 · Merangkai layout dan halaman utama sebagai Server Component

Pada App Router, `layout.tsx` dan `page.tsx` adalah Server Components secara default. Di sini kita menjaga batas `'use client'` tetap sekecil mungkin (prinsip leaf client island): hanya `CartActionForm` yang di-hydrate di browser, sementara shell halaman, `<main>`, dan heading `<h1>` di-render murni di server tanpa menambah ukuran JavaScript client.

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'NusaMarket — Server Actions, useActionState & Zod 4',
  description: 'Validasi server mutlak dan progressive enhancement',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
```

```tsx
// File: src/app/page.tsx
import { CartActionForm } from '../components/cart-action-form';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Keranjang Server Actions</h1>
      <CartActionForm />
    </main>
  );
}
```

Metadata bahasa (`<html lang="id">`) membantu screen reader melafalkan label berbahasa Indonesia ("Kopi Arabika Gayo", "Jumlah", "Minimal pembelian 1 unit.") menggunakan profil suara yang tepat.

### Langkah 5 · Menulis integration test untuk Server Action dan UI form

Pengujian modul ini menggabungkan dua sudut pandang yang saling melengkapi: pengujian langsung pada fungsi `addToCartAction` untuk memastikan aturan keamanan `BR-01`/`BR-02` berjalan bahkan tanpa UI (seperti simulasi request `curl`), serta pengujian interaksi pengguna memakai `userEvent` pada `CartActionForm` untuk memastikan error Zod muncul di UI melalui `role="alert"`.

```tsx
// File: test/server-actions.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { addToCartAction } from '../src/app/actions';
import { CartActionForm } from '../src/components/cart-action-form';

afterEach(() => {
  cleanup();
});

describe('Modul 06 Next.js — Server Actions, Zod 4 & useActionState', () => {
  it('menghitung subtotal integer IDR di server (BR-01/BR-02) dan mengabaikan harga client', async () => {
    const fd = new FormData();
    fd.set('productId', 'NM-101');
    fd.set('quantity', '3');
    fd.set('clientPrice', '1');

    const res = await addToCartAction({ status: 'idle', message: '' }, fd);
    expect(res.status).toBe('success');
    expect(res.subtotalIdr).toBe(255000);
  });

  it('menolak quantity tidak valid via Zod 4 dan menampilkan error di form useActionState', async () => {
    const user = userEvent.setup();
    render(<CartActionForm />);

    const qtyInput = screen.getByLabelText(/jumlah/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '0');
    await user.click(screen.getByRole('button', { name: /tambah ke keranjang/i }));

    await waitFor(() => {
      expect(screen.getByTestId('qty-error').textContent).toContain('Minimal pembelian 1 unit');
    });
  });
});
```

Uji pertama secara eksplisit menyelipkan `fd.set('clientPrice', '1')` lalu membuktikan bahwa nilai `res.subtotalIdr` tetap `255000` (`3 * 85000`), bukan `3`. Uji kedua meniru alur pengguna mengetik `0` lalu menekan submit, membuktikan bahwa meskipun tidak ada atribut HTML `min="1"`, validasi Zod di dalam `addToCartAction` tetap menangkap kesalahan dan mengalirkan pesan `"Minimal pembelian 1 unit"` kembali ke elemen `qty-error` melalui `useActionState`.

### Menjalankan dan menguji

Masuk ke folder `kode/` dari PowerShell lalu jalankan instalasi, pengujian unit/komponen, serta skrip verifikasi menyeluruh `uji.ps1` yang turut memeriksa build Next.js, typecheck TypeScript 7, keempat solusi latihan, header `File:`, serta kebersihan encoding UTF-8.

```powershell
Set-Location .\02-nextjs\bagian-1-fondasi-framework\06-forms-dan-validasi-kompleks\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `uji.ps1` yang diharapkan:

```text
=== Menguji Modul 06 Next.js · Forms & Validasi Kompleks ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Server Actions, validasi Zod 4 & useActionState terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 06 Next.js).
```

Bila seluruh tujuh langkah mencetak `LULUS`, artinya proyek referensi dan keempat solusi latihan telah siap dipakai sebagai fondasi menuju milestone capstone berikutnya.

## Konvensi & best practice production

Pada lingkungan production e-commerce dan platform editorial seperti NusaMarket, keberhasilan sebuah fitur form tidak hanya diukur dari apakah tombol submit bekerja pada kondisi ideal, tetapi dari ketahanannya menghadapi penyalahgunaan, gangguan jaringan, serta kebutuhan aksesibilitas dan audit.

- **Perlakukan setiap Server Action sebagai batas keamanan defense-in-depth.** Next.js secara bawaan sudah menyertakan perlindungan origin terhadap serangan [CSRF](../../../05-lampiran/glosarium.md#csrf) dengan membandingkan header `Origin` dan `Host` pada setiap request Action. Namun, hal tersebut tidak menggantikan kewajiban Anda memvalidasi ulang sesi autentikasi (dari cookie `HttpOnly` bertanda [SameSite](../../../05-lampiran/glosarium.md#samesite-cookie)), otorisasi kepemilikan data (apakah pengguna memang pemilik keranjang atau ulasan yang akan diubah), serta validasi skema Zod di dalam baris awal fungsi `'use server'`. Jangan mengasumsikan pengecekan di `proxy.ts` atau layout induk otomatis melindungi Server Action yang dipanggil langsung via `POST`.
- **Gunakan [Idempotency key](../../../05-lampiran/glosarium.md#idempotency-key) untuk mutasi finansial dan checkout.** Menekan tombol "Tambah ke Keranjang" dua kali mungkin hanya mengubah kuantitas, tetapi mengirim ulang mutasi pembuatan pesanan atau QRIS sandbox akibat jaringan timeout dapat menciptakan dua tagihan berbeda. Sertakan token unik (misalnya UUID yang dibuat saat form dibuka atau saat inisiasi checkout) pada input tersembunyi sehingga server atau layanan pembayaran dapat mengenali retry jaringan dan mengembalikan hasil pesanan pertama alih-alih membuat transaksi duplikat.
- **Standarisasi pemformatan uang dan zona waktu di batas presentasi.** Seluruh kalkulasi harga, diskon, dan pajak disimpan serta dikirim dalam integer Rupiah (`BR-02`), sedangkan tampilan pengguna selalu memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`. Hal yang sama berlaku untuk timestamp transaksi atau batas waktu pembayaran QRIS: kirim UTC ISO-8601 dari server dan format ke `WIB`/`WITA`/`WIT` hanya ketika di-render.
- **Pisahkan logika bisnis ke Data Access Layer dan terapkan invalidasi cache terarah.** Hindari menaruh query database atau pemanggilan API payment gateway mentah secara langsung di dalam fungsi action yang panjang. Tempatkan orkestrasi tersebut pada modul berlapis `'server-only'` sehingga Server Action tetap tipis dan mudah dibaca (validasi Zod → cek otorisasi → panggil DAL → panggil `revalidateTag` / `revalidatePath` seperlunya → kembalikan state ringkas).
- **Lindungi data pribadi (PII) dan batasi ukuran payload.** Mengikuti prinsip [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), jangan mencatat isi mentah `FormData` yang berisi nomor telepon, alamat rumah, email pelanggan, atau NIK ke dalam log aplikasi atau layanan pemantauan error. Terapkan batas panjang maksimum (`.max(...)`) di setiap skema string Zod agar penyerang tidak dapat membombardir server dengan payload teks jutaan karakter yang membebani memori saat parsing.
- **Hubungkan atribut aksesibilitas secara lengkap pada form kompleks.** Pada form dengan banyak kolom, tambahkan `aria-invalid={Boolean(error)}` pada kontrol yang gagal validasi dan `aria-describedby` yang menunjuk ke `id` paragraf pesan error. Bila form terdiri atas beberapa bagian panjang, tampilkan pula ringkasan error yang dapat menerima fokus di bagian atas form agar pengguna keyboard tidak harus menelusuri seluruh halaman secara manual untuk mencari kolom mana yang bermasalah.
- **Hindari membocorkan pesan error mentah dari infrastruktur.** Jika pemanggilan layanan backend atau database gagal, tangkap error tersebut di dalam blok `try/catch` server, catat detail teknisnya beserta correlation ID di structured logger sisi server, lalu kembalikan pesan generik yang ramah pengguna seperti `"Terjadi kendala saat menyimpan keranjang. Silakan coba beberapa saat lagi."` (selaras semangat [Problem Details (RFC 9457)](../../../05-lampiran/glosarium.md#problem-details)).

> [!IMPORTANT]
> **Di production:** Setiap Server Action diekspos sebagai HTTP POST endpoint publik. Selalu validasi ulang sesi, otorisasi, skema Zod, serta hitung ulang harga dan diskon dari sumber data otoritatif di server (`BR-01`)—jangan pernah percaya field harga, total, atau role pengguna yang dikirim dari form client.

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan nyata yang paling sering ditemui ketika tim beralih dari form berbasis `fetch` ke Server Actions di Next.js App Router, lengkap dengan akibat dan perbaikannya.

### 1. Validasi hanya di browser dan mempercayai harga dari form client

Banyak developer menambahkan atribut `min`, `max`, dan `required` pada `<input>`, lalu menulis `<input type="hidden" name="price" value={85000} />` agar Server Action tidak perlu mencari harga lagi.

**Kode salah:**

```tsx
// File: src/app/actions.ts
'use server';

export async function addToCartUnsafe(_prev: unknown, formData: FormData) {
  const quantity = Number(formData.get('quantity'));
  const unitPrice = Number(formData.get('price'));
  return { subtotalIdr: unitPrice * quantity };
}
```

**Akibatnya:** Penyerang dapat memodifikasi nilai `price` menjadi `1` atau mengirim `quantity=-5` lewat DevTools maupun `curl`, menghasilkan subtotal negatif atau transaksi bernilai satu Rupiah tanpa ada satu pun penghalang di server.

**Kode benar:** Validasi ulang seluruh field dengan Zod 4 `safeParse`, abaikan field harga dari client, dan ambil harga satuan langsung dari tabel harga server (`SERVER_CATALOG_PRICES` atau database).

```typescript
// File: src/app/actions.ts
'use server';

import { z } from 'zod';

const SERVER_CATALOG_PRICES: Readonly<Record<string, number>> = {
  'NM-101': 85000,
};

const Schema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(20),
});

export async function addToCartSafe(_prev: unknown, formData: FormData) {
  const parsed = Schema.safeParse({
    productId: formData.get('productId'),
    quantity: formData.get('quantity'),
  });
  if (!parsed.success) {
    return { status: 'error' as const, fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const unitPrice = SERVER_CATALOG_PRICES[parsed.data.productId];
  if (unitPrice === undefined) {
    return { status: 'error' as const, message: 'Produk tidak ditemukan.' };
  }
  return { status: 'success' as const, subtotalIdr: unitPrice * parsed.data.quantity };
}
```

> [!WARNING]
> **Jebakan:** Menggunakan validasi HTML atau pengecekan client saja tanpa `safeParse` di dalam fungsi `'use server'` membuat penyerang dapat mengirim `quantity=0`, `quantity=-5`, atau `quantity=1.5` langsung via `curl`. Jangan pula tertipu oleh `<input type="hidden">`—pengguna selalu memiliki kendali penuh atas setiap byte request yang dikirim browsernya.

### 2. Menggunakan `schema.parse()` alih-alih `safeParse()` di dalam Server Action

Developer yang terbiasa menulis validator backend sering memanggil `.parse()` langsung pada payload `FormData` dan berharap error otomatis tampil di bawah kolom input.

**Kode salah:**

```typescript
// File: src/app/actions.ts
'use server';

import { z } from 'zod';

const NewsletterSchema = z.object({
  email: z.string().email('Email tidak valid.'),
});

export async function subscribeAction(_prev: unknown, formData: FormData) {
  const data = NewsletterSchema.parse({ email: formData.get('email') });
  return { ok: true, email: data.email };
}
```

**Akibatnya:** Ketika pengguna salah mengetik alamat email, `ZodError` dilempar keluar melewati batas React Server Actions sehingga memicu error boundary `error.tsx` terdekat atau menghasilkan respons error 500 yang merusak pengalaman mengisi form.

**Kode benar:** Selalu gunakan `safeParse()` agar kegagalan validasi berubah menjadi nilai data terstruktur yang bisa langsung di-render oleh `useActionState` sebagai umpan balik per-field.

```typescript
// File: src/app/actions.ts
'use server';

import { z } from 'zod';

const NewsletterSchema = z.object({
  email: z.string().email('Email tidak valid.'),
});

export async function subscribeAction(_prev: unknown, formData: FormData) {
  const parsed = NewsletterSchema.safeParse({ email: formData.get('email') });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.flatten().fieldErrors.email?.[0] ?? 'Email tidak valid.' };
  }
  return { ok: true, email: parsed.data.email };
}
```

### 3. Mengabaikan konversi string kosong dan aritmetika floating-point Rupiah

Pada form diskon atau kuantitas opsional, developer sering mengasumsikan nilai kosong pada `FormData` otomatis berubah menjadi `undefined` oleh Zod, lalu langsung menghitung persentase harga memakai bilangan desimal biasa.

**Kode salah:**

```typescript
const qty = Number(formData.get('quantity') ?? '1');
const unitPrice = 85000;
const discountRate = 0.1;
const total = unitPrice * qty * (1 - discountRate); // rawan drift floating-point
```

**Akibatnya:** Nilai string kosong `""` tidak memicu nullish coalescing `??` sehingga `qty` berubah menjadi `0`. Di saat bersamaan, operasi perkalian floating-point pada beberapa kombinasi nominal dan diskon dapat memunculkan angka seperti `229499.99999999997` yang merusak validasi gateway pembayaran dan tampilan tagihan.

**Kode benar:** Gunakan `z.coerce.number().int()` dengan batas `.min(1)` (atau `z.preprocess` untuk memetakan string kosong ke `undefined`), lalu lakukan seluruh operasi uang dalam integer Rupiah dengan pembulatan eksplisit.

```typescript
const unitPriceIdr = 85000;
const qty = 3;
const discountPercent = 10; // integer 0..100
const subtotalIdr = unitPriceIdr * qty;
const discountIdr = Math.floor((subtotalIdr * discountPercent) / 100);
const totalIdr = subtotalIdr - discountIdr; // 229500 integer pasti
```

### 4. Mematikan progressive enhancement dan mengabaikan `role="alert"` serta status pending

Saat baru bermigrasi dari Pages Router, sebagian developer tetap memasang `onSubmit={(e) => { e.preventDefault(); ... }}` sambil memanggil Server Action di dalam handler manual, tanpa menonaktifkan tombol submit selama request berlangsung.

**Kode salah:**

```tsx
'use client';

import { useState } from 'react';
import { addToCartAction } from '../app/actions';

export function LegacyStyleForm() {
  const [message, setMessage] = useState('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await addToCartAction({ status: 'idle', message: '' }, new FormData(e.currentTarget));
    setMessage(res.message);
  }

  return (
    <form onSubmit={handleSubmit}>
      <input name="quantity" defaultValue={1} />
      <button type="submit">Tambah</button>
      {message ? <p>{message}</p> : null}
    </form>
  );
}
```

**Akibatnya:** Form tidak dapat bekerja sebelum hydration selesai, pengguna dapat mengklik tombol berkali-kali saat koneksi lambat (memicu double-submit), dan pengguna screen reader tidak pernah mendapat pemberitahuan bahwa terjadi kesalahan validasi atau bahwa produk telah berhasil ditambahkan.

**Kode benar:** Pasang `formAction` dari `useActionState` langsung pada prop `action`, nonaktifkan tombol ketika `isPending` bernilai `true`, dan gunakan `role="alert"` untuk pesan error serta `role="status"` untuk pesan keberhasilan seperti pada `kode/src/components/cart-action-form.tsx`.

## Di dunia nyata

Pada platform e-commerce dan media editorial seperti NusaMarket (`www.nusamarket.test` dan `editorial.nusamarket.test`), form mutasi bukan hanya sekadar kotak login. Setidaknya ada tiga alur produksi yang sangat diuntungkan oleh pola Server Actions + Zod 4 + `useActionState` yang kita bangun di modul ini.

Alur pertama adalah **penambahan item ke keranjang dari halaman katalog SEO-critical dan artikel review**. Halaman artikel seperti ulasan "Perbandingan Kopi Arabika Gayo vs Toraja" di-render di server agar ringan dan cepat terindeks mesin pencari. Di tengah atau bawah artikel, disematkan Client island kecil `CartActionForm` agar pembaca dapat langsung membeli produk yang sedang diulas tanpa berpindah halaman dan tanpa mengunduh library validasi berat ke browser. Karena seluruh logika Zod dan pengecekan harga berada di server, ukuran JavaScript halaman artikel tetap ramping sehingga metrik LCP dan INP terjaga bahkan pada ponsel kelas menengah.

Alur kedua adalah **validasi keranjang dan inisiasi checkout QRIS sandbox**. Ketika pengguna menekan tombol checkout di `checkout.nusamarket.test`, harga satuan bisa saja berubah beberapa menit setelah produk dimasukkan ke keranjang karena flash sale berakhir atau stok habis. Dengan memusatkan perhitungan `BR-01` dan `BR-02` di server, Server Action checkout membaca ulang seluruh SKU dari database harga aktif, memastikan kuantitas adalah integer sah, menerapkan potongan voucher yang diverifikasi server, menerbitkan `qrisReference` dengan idempotency key, lalu memberi tahu UI apabila terjadi penyesuaian harga sebelum pelanggan memindai kode QR.

Alur ketiga adalah **integrasi bertahap dengan layanan backend lama**. Tim e-commerce di industri jarang mendapat waktu berbulan-bulan untuk membekukan fitur sambil menulis ulang seluruh endpoint REST `pages/api/` atau layanan microservice internal. Dengan pola adapter seperti di Latihan 4, tim frontend tetap dapat merapikan komponen UI ke standar React 19 `useActionState`, menerapkan label aksesibel, dan menampilkan pesan error terstruktur yang konsisten (`promo@nusamarket.test` untuk uji newsletter, `NM-101` untuk uji SKU katalog) sementara migrasi layanan inti di belakang layar berlangsung tenang tanpa mengganggu trafik pelanggan.

## Latihan

Seluruh latihan di bawah ini memiliki proyek mandiri lengkap beserta berkas pengujian Vitest di dalam subfolder `./solusi/`. Kerjakan terlebih dahulu dengan merancang implementasi dan test Anda sendiri sebelum membuka folder solusi sebagai pembanding.

1. **[Dasar] Validasi Server Action dengan Zod 4** — Buat fungsi `validateCartFormData(formData: FormData)` menggunakan `z.coerce.number().int().min(1).max(10)` dan `safeParse` untuk memvalidasi field `productId` (panjang minimal 2 karakter) serta `quantity`. Perhatikan bagaimana input `FormData` yang selalu berupa string dapat dikonversi dan ditolak dengan rapi bila berada di luar rentang yang diizinkan. Referensi solusi dan test: [solusi/latihan-1/README.md](solusi/latihan-1/README.md).
   - *Kriteria selesai:* Input sah seperti `productId: 'NM-101'` dan `quantity: '2'` mengembalikan `{ success: true }`, sementara `quantity` di luar rentang `1..10` (misalnya `'99'`, `'0'`, atau bilangan desimal `'1.5'`) ditolak dengan `{ success: false }`, serta `pnpm test` di `solusi/latihan-1/` lulus.

2. **[Dasar] Perhitungan Harga Otoritatif di Server (`BR-01`/`BR-02`)** — Buat fungsi `computeAuthoritativeSubtotal(productId: string, quantity: number): number` yang mencari harga satuan langsung dari tabel harga server (`PRICE_BOOK`), menolak `productId` yang tidak dikenal dengan `Error`, dan menolak `quantity` bukan integer atau kurang dari `1` dengan `RangeError`. Referensi solusi dan test: [solusi/latihan-2/README.md](solusi/latihan-2/README.md).
   - *Kriteria selesai:* Pemanggilan `computeAuthoritativeSubtotal('NM-101', 2)` mengembalikan integer `170000`, bilangan pecahan seperti `1.5` atau angka kurang dari `1` melempar `RangeError`, dan SKU tidak dikenal melempar `Error`, serta `pnpm test` di `solusi/latihan-2/` lulus.

3. **[Menengah] Form `useActionState` & Umpan Balik Error** — Bangun Client Component `NewsletterForm` yang menerima prop `submitAction`, menggunakan `useActionState` untuk menonaktifkan tombol submit saat `isPending` bernilai `true` dengan label `'Mengirim...'`, menampilkan pesan error validasi di dalam elemen `role="alert"`, dan menampilkan konfirmasi sukses di dalam elemen `role="status"`. Gunakan data uji fiktif seperti `pembaca@nusamarket.test`. Referensi solusi dan test: [solusi/latihan-3/README.md](solusi/latihan-3/README.md).
   - *Kriteria selesai:* Saat form dikirim dengan email kosong atau tidak valid, pesan error dari `submitAction` tampil di elemen `role="alert"`; saat dikirim dengan email mengandung `@`, pesan sukses tampil di elemen `role="status"`, tombol submit memiliki label terkait state pending, serta `pnpm test` di `solusi/latihan-3/` lulus.

4. **[Tantangan] Migrasi `pages/api/` + `fetch` ke Server Actions** — Buat adapter transisi `submitViaServerActionAdapter(formData, legacyJsonEndpoint)` yang mengonversi seluruh entri `FormData` menjadi objek JSON `Record<string, string>`, memanggil fungsi endpoint legacy, lalu memetakan hasilnya ke kontrak `{ status: 'success' | 'error'; message: string }` yang siap dikonsumsi langsung oleh `useActionState`. Referensi solusi dan test: [solusi/latihan-4/README.md](solusi/latihan-4/README.md).
   - *Kriteria selesai:* Seluruh pasangan key-value `FormData` terkonversi bersih ke objek payload JSON, respons `{ ok: true, message }` terpetakan ke `{ status: 'success', message }`, respons `{ ok: false, message }` terpetakan ke `{ status: 'error', message }`, serta `pnpm test` di `solusi/latihan-4/` lulus.

## Ringkasan

- Server Actions (`'use server'`) diekspos sebagai endpoint HTTP `POST` publik; perlakukan setiap action dengan standar keamanan API penuh berupa validasi input, pemeriksaan sesi, dan otorisasi.
- Validasi Zod 4 dengan `safeParse` di server menjadi garis pertahanan mutlak untuk payload `FormData`, sedangkan `flatten().fieldErrors` mempermudah penyajian pesan error spesifik di bawah tiap kolom form.
- Terapkan `BR-01` dan `BR-02` tanpa kompromi: abaikan harga dari browser, hitung ulang subtotal menggunakan integer Rupiah dari katalog server, dan format tampilannya dengan `Intl.NumberFormat('id-ID', ...)` hanya di lapisan presentasi.
- React 19 `useActionState` menyederhanakan alur mutasi dengan menyediakan `[state, formAction, isPending]` sekaligus mempertahankan progressive enhancement pada `<form action={formAction}>`.
- Gunakan elemen semantik `<label htmlFor="...">`, `role="alert"` untuk error validasi, dan `role="status"` untuk pemberitahuan sukses agar pengalaman form memenuhi standar aksesibilitas WCAG 2.2 AA.
- Selama masa migrasi dari Pages Router (`pages/api/` + `fetch()` manual), gunakan pola adapter `FormData` menuju endpoint legacy sehingga UI dapat beralih lebih dulu tanpa menunggu rewrite backend total.
- Uji baik kontrak keamanan Server Action (termasuk percobaan manipulasi `clientPrice`) maupun alur interaksi komponen form memakai Vitest 5 dan Testing Library.

## Referensi resmi

- [Next.js Docs — Server Actions and Mutations](https://nextjs.org/docs/app/getting-started/updating-data)
- [React Docs — `useActionState`](https://react.dev/reference/react/useActionState)
- [React Docs — `useFormStatus`](https://react.dev/reference/react-dom/hooks/useFormStatus)
- [Zod Documentation — Schema Validation](https://zod.dev/)
- [MDN Web Docs — Using `FormData` Objects](https://developer.mozilla.org/en-US/docs/Web/API/FormData/Using_FormData_Objects)
- [MDN Web Docs — ARIA `alert` role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Roles/alert_role)
- [Vitest Documentation](https://vitest.dev/guide/)

## Checkpoint capstone

- [x] Server Action tambah ke keranjang dengan validasi Zod 4 dan perhitungan harga server (`BR-01`, `BR-02`) aktif pada [Capstone NusaMarket Milestone M1](../../capstone-nusamarket/README.md).
- [ ] Form checkout dan newsletter memakai `useActionState` dengan umpan balik `role="alert"` / `role="status"`, status pending, serta pemformatan Rupiah konsisten melalui `Intl.NumberFormat('id-ID', ...)`.
- [ ] Pengujian Vitest memverifikasi penolakan manipulasi `clientPrice` dan kuantitas di luar rentang pada seluruh Server Action mutasi transaksi.

---

← [Modul 05 · Routing & Navigasi](../05-routing-dan-navigasi/README.md) · [Modul 07 · Asynchronous UI & Concurrent Patterns](../07-asynchronous-ui-dan-concurrent-patterns/README.md) →
