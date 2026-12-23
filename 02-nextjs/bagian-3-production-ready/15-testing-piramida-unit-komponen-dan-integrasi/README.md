# Modul 15 · Testing Piramida: Unit, Komponen & Integrasi

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam  
> **Prasyarat:** Memahami Server Actions, Data Access Layer (`server-only`), dan Client islands pada Modul 04–14.

Modul ini membedah strategi pengujian otomatis berlapis untuk aplikasi Next.js 16.5 (App Router) dengan React 19.3, TypeScript 7.0 strict, Vitest 5, dan MSW 3. Anda akan mempelajari cara memilih lapisan test yang tepat untuk Data Access Layer, Server Actions, Client Components, dan async Server Components tanpa terjebak pada test suite yang lambat, rapuh, atau penuh mock palsu.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Menjelaskan** pembagian tanggung jawab pada piramida testing dan [Testing Trophy](../../../05-lampiran/glosarium.md#testing-trophy) untuk arsitektur Next.js App Router, termasuk alasan mengapa batas antara server runtime dan browser runtime mengubah cara kita memilih tool pengujian.
2. **Mengonfigurasi** Vitest 5 dengan alias modul `server-only` agar fungsi Data Access Layer ([DAL](../../../05-lampiran/glosarium.md#data-access-layer)) dan [Server Actions](../../../05-lampiran/glosarium.md#server-actions) dapat diuji dalam hitungan milidetik tanpa mematikan proteksi batas Server/Client saat `next build`.
3. **Membuat** unit test deterministik untuk logika bisnis berbasis integer Rupiah (`IDR`) dan validasi skema [Zod](../../../05-lampiran/glosarium.md#zod) 4 yang menjaga integritas kontrak input `FormData`.
4. **Menguji** [Client Component](../../../05-lampiran/glosarium.md#client-component) interaktif menggunakan React Testing Library dan [MSW](../../../05-lampiran/glosarium.md#msw) 3 (`msw/node` `setupServer`) untuk skenario HTTP sukses, error klien (`404`), maupun gangguan server (`500`) tanpa meng-stub `global.fetch` secara manual.
5. **Membedakan** pengujian async [Server Component](../../../05-lampiran/glosarium.md#server-component) terisolasi dengan teknik `await` JSX di Vitest dari skenario integrasi penuh yang membutuhkan [Playwright](../../../05-lampiran/glosarium.md#playwright) end-to-end (routing, `proxy.ts`, `cookies()`, `Suspense` streaming, dan CSP nonce).
6. **Men-debug** dan memigrasi pola pengujian legacy berbasis Pages Router (`pages/`, Jest, dan `next-router-mock`) menuju arsitektur test modern berbasis App Router, Vitest 5, dan mock `next/navigation` yang eksplisit.

---

## Konsep

### Masalah yang diselesaikan

Pada SPA klasik, hampir seluruh kode berjalan di satu runtime seragam: browser (atau simulasi `jsdom`/`Happy DOM` di Node.js). Di Next.js 16.5 dengan App Router dan React 19.3, satu fitur seperti penerapan voucher di NusaMarket melintasi tiga batas runtime sekaligus: logika server sensitif (`server-only`), mutasi jaringan via HTTP POST (`'use server'`), dan UI interaktif yang di-hydrate di browser (`'use client'`).

Tanpa strategi piramida testing yang disiplin, tim biasanya jatuh ke dua ekstrem yang sama-sama mahal. Pertama, **ice-cream cone anti-pattern**: seluruh cabang rumus diskon, panjang string, dan pesan error diuji lewat Playwright E2E. Feedback loop CI membengkak menjadi belasan menit, test rawan flaky akibat latensi atau timing render, dan debugging gagal berubah menjadi tebak-tebakan dari tangkapan layar.

Kedua, **mock-heavy unit test trap**: tim memaksakan simulasi routing, `headers()`, dan `fetch()` di `jsdom` dengan menumpuk `vi.mock()`. Suite terlihat cepat dan coverage tinggi, tetapi hanya menguji asumsi mock sendiri. Begitu skema API berubah dari `{ discountIdr }` menjadi `{ discount_idr }`, unit test tetap hijau sementara checkout QRIS di production langsung gagal.

Piramida testing Next.js App Router menyelesaikan dilema ini dengan satu prinsip: **uji setiap perilaku pada lapisan paling rendah yang masih menjaga keaslian kontraknya**. Logika murni dan validasi skema diuji di Vitest dalam milidetik; UI beserta protokol HTTP diuji dengan Testing Library dan MSW 3; orkestrasi runtime penuh (`proxy.ts`, streaming RSC, cookie sesi) diserahkan ke Playwright di Modul 16.

### Piramida testing vs Testing Trophy di Next.js 16 App Router

Piramida klasik menempatkan unit test sebagai fondasi, integration test di tengah, dan E2E di puncak. [Testing Trophy](../../../05-lampiran/glosarium.md#testing-trophy) menambahkan analisis statis di dasar dan memperbesar porsi integration test karena di UI, nilai kepercayaan terbesar lahir dari kolaborasi antar-komponen dan jaringan.

Di Next.js 16.5, kita menggabungkan keduanya. Lapisan **static analysis** (TypeScript 7.0 strict dan linter) menangkap salah tipe dan nullability sebelum test berjalan. Di atasnya, **unit test murni** di [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 memverifikasi aturan bisnis bercabang seperti integer Rupiah, normalisasi kode voucher, dan batas validasi Zod 4. Lapisan **component integration test** memadukan React Testing Library dengan [MSW](../../../05-lampiran/glosarium.md#msw) 3 (`msw/node`) agar aksi pengguna memicu `fetch()` sesungguhnya yang dicegat di lapisan jaringan Node.js. Di puncak, **E2E Playwright** (Modul 16) menguji alur lintas halaman: navigasi App Router nyata, `proxy.ts` dengan CSP nonce, streaming [RSC](../../../05-lampiran/glosarium.md#rsc) di balik `<Suspense>`, serta checkout QRIS sandbox ber-cookie `HttpOnly`.

```mermaid
flowchart BT
    Static["0. Static Analysis (TypeScript 7 strict): Kontrak tipe & batas impor"] --> Unit["1. Unit Test (Vitest 5): DAL server-only, Zod 4, Server Actions murni"]
    Unit --> Comp["2. Integration Component (Testing Library + MSW 3): Client Islands & async RSC terisolasi"]
    Comp --> E2E["3. E2E Browser (Playwright): Routing App Router, proxy.ts, cookies(), streaming RSC"]
```

| Lapisan Test | Tool | Runtime | Target di NusaMarket | Kecepatan |
| --- | --- | --- | --- | --- |
| Static Analysis | `tsc --noEmit` | Compiler | DTO, strict null, union status | Detik |
| Unit Test | Vitest 5 | Node / jsdom | Diskon IDR (`BR-01`, `BR-02`), Zod 4, Server Action | Milidetik |
| Integration | Testing Library + MSW 3 | jsdom + interceptor | `VoucherCheckerIsland`, HTTP `200`/`404`/`500`, async RSC | Puluhan ms |
| E2E Browser | Playwright | Browser nyata | Katalog SEO, checkout QRIS, cookie `HttpOnly`, redirect | Detik–menit |

Semakin disiplin kita memisahkan logika bisnis dari primitif Next.js (`cookies()`, `headers()`, `redirect()`), semakin banyak perilaku yang turun ke unit test murah. Jika aturan harga dicampur langsung dengan `cookies()`, kita terpaksa membayar biaya E2E hanya untuk membuktikan `85000 - 15000 = 70000`.

### Batas Server/Client dan mekanisme alias `server-only` di Vitest 5

Di Next.js App Router, `import 'server-only';` di baris teratas DAL (`src/server/voucher-dal.ts`) memerintahkan bundler menggagalkan build jika ada Client Component (`'use client'`) yang meng-import modul tersebut. Mekanismenya memakai **conditional exports** pada `package.json` milik `server-only`: saat Next.js mem-build graf Server Components, kondisi `"react-server"` mengarahkan impor ke modul kosong; saat di-import dari Client Component atau Node.js biasa tanpa kondisi tersebut, resolusi jatuh ke ekspor default yang melempar exception.

Vitest berjalan di Node.js tetapi bukan RSC runtime sehingga tidak mengaktifkan kondisi `"react-server"`. Akibatnya, meng-import `voucher-dal.ts` langsung di file test memicu crash. Solusi paling bersih adalah memetakan `'server-only'` ke file kosong `test/server-only-mock.ts` melalui `resolve.alias` di `vitest.config.ts`. Pendekatan ini aman karena alias hanya aktif di Vitest—proses `next build` tetap memaksa aturan batas Server/Client secara ketat.

```mermaid
flowchart LR
    DAL["src/server/voucher-dal.ts (import 'server-only')"] --> NextSrv["next build (react-server)"]
    DAL --> NextCli["next build (Client graf)"]
    DAL --> Vitest["vitest run (resolve.alias)"]
    NextSrv --> EmptyBuild["No-op: Build sukses"]
    NextCli --> ThrowBuild["Throw Error: Bocoran diblokir"]
    Vitest --> MockFile["test/server-only-mock.ts"]
```

Menghapus `import 'server-only';` demi mempermudah testing merusak pagar keamanan arsitektur. Sementara itu, memakai flag Node `--conditions=react-server` berisiko bentrok dengan ekspor DOM client React 19 di `jsdom`. Alias terisolasi di `vitest.config.ts` tetap menjadi pilihan paling stabil untuk suite campuran.

### Unit test murni Data Access Layer, Zod 4, dan Server Actions

Target unit test kita adalah **kebenaran aturan domain** dan **ketahanan batas validasi**. Di NusaMarket, aturan `BR-01` dan `BR-02` mewajibkan nominal Rupiah (`IDR`) berupa bilangan bulat positif (`integer`) agar bebas anomali floating-point IEEE 754.

Pemisahan tanggung jawabnya tegas:

- **DAL (`voucher-dal.ts`)** menjaga invariansi inti: memverifikasi `Number.isInteger(subtotalIdr) && subtotalIdr > 0` (fail-fast dengan `RangeError`), menormalisasi kode voucher (`trim().toUpperCase()`), dan membatasi total minimal `0` lewat `Math.max(0, subtotalIdr - discount)`.
- **Server Action (`voucher-actions.ts`)** menjadi adapter batas jaringan (`'use server'`): memvalidasi `FormData` mentah memakai [Zod](../../../05-lampiran/glosarium.md#zod) 4 (`safeParse`) dan mengembalikan hasil terstruktur `{ ok: false, error }` yang aman tanpa melempar stack trace ke klien.

Saat menguji kalkulasi Rupiah, tutup lima kelas partisi input: kasus valid (`85000` dengan `GAYO15` → `70000`), normalisasi huruf kecil/spasi (`' gayo15 '`), batas nol (`20000` dengan `SIKKA30` → `0`), kode tidak dikenal (potongan `0`), serta input tidak valid (float, nol, negatif, non-numerik, atau string > 20 karakter). Ingat pula batas cakupannya: memanggil `applyVoucherAction(fd)` di Vitest tidak menguji header CSRF Origin bawaan Next.js maupun cookie sesi; verifikasi aspek itu di Playwright.

### Component integration test dengan React Testing Library dan MSW 3

Pada [Client Component](../../../05-lampiran/glosarium.md#client-component) seperti `voucher-checker-island.tsx`, kita menguji perilaku dari sudut pandang pengguna. [Testing Library](../../../05-lampiran/glosarium.md#testing-library) mencari elemen lewat peran ARIA dan label (`getByLabelText(/kode voucher/i)`, `getByRole('button', { name: /cek voucher/i })`) sehingga sekaligus mengawal aksesibilitas, sementara `userEvent.setup()` menyimulasikan rangkaian event keyboard dan klik asli browser secara asinkron.

Untuk lapisan HTTP, [MSW](../../../05-lampiran/glosarium.md#msw) 3 (`msw/node` `setupServer`) jauh lebih andal dibanding `vi.spyOn(global, 'fetch')`. Stub manual melewati API `Request`/`Response` asli, rawan melewatkan bug `encodeURIComponent`, salah path URL, atau properti status HTTP. Sebaliknya, MSW 3 mencegat request pada adapter jaringan Node.js (`undici`/`http`) sehingga `fetch()` aplikasi berjalan persis seperti di production. Kita cukup mendefinisikan handler default `200`, lalu memakai `server.use(...)` untuk override skenario `404`/`500` selama `afterEach(() => server.resetHandlers())` aktif.

```mermaid
sequenceDiagram
    participant Test as Vitest + Testing Library
    participant UI as VoucherCheckerIsland
    participant Fetch as Web Fetch API
    participant MSW as MSW 3 setupServer

    Test->>UI: user.click("Cek Voucher")
    UI->>Fetch: fetch('/api/v1/vouchers/check?code=GAYO15')
    Fetch->>MSW: Intercept di jaringan Node.js
    MSW-->>Fetch: HttpResponse.json({ discountIdr: 15000 })
    Fetch-->>UI: Response ok=true
    UI-->>Test: Render "Potongan aktif: Rp 15.000"
```

Perhatikan konsistensi origin: di `jsdom` (seperti `kode/`), handler dapat memakai path relatif `/api/v1/vouchers/check`, sedangkan di environment `node` murni (seperti `solusi/latihan-2/`), `fetch()` dan handler MSW wajib memakai URL absolut (`https://nusamarket.test/api/v1/catalog`).

### Menguji async Server Component secara terisolasi vs batas ke Playwright

Di client runtime `jsdom` React 19, Anda tidak dapat memanggil `render(<EditorialCardRsc />)` secara langsung karena fungsi async mengembalikan `Promise`. Untuk async Server Component sederhana tanpa konteks request dinamis, gunakan pola dua langkah:

```ts
const jsx = await EditorialCardRsc({ slug: 'jejak-kopi-gayo' });
render(jsx);
```

Setelah di-`await`, `jsx` berupa React element tree biasa sehingga `render(jsx)` dapat memverifikasi markup dan teksnya di `jsdom`. Namun, jangan memaksakan pola ini untuk halaman penuh yang memanggil `cookies()`, `headers()`, `draftMode()`, batas `<Suspense>` streaming, `use()` API, `proxy.ts`, atau invalidasi `revalidateTag`/`updateTag`. Semua itu wajib diserahkan kepada Playwright E2E di Modul 16.

### Legacy Bridge Note

Migrasi test suite NusaMarket dari **Pages Router (`pages/`)** ke App Router + Vitest 5 menyentuh lima area utama:

1. **Jest + `next-router-mock`:** Di App Router, hook dipecah ke `next/navigation` dan mayoritas layar menjadi Server Components. Gunakan pola Strangler Fig: pisahkan logika navigasi ke helper yang menerima kontrak minimal (`AppRouterMock` dengan `push` dan `refresh`, seperti di `solusi/latihan-4/`) lalu suntikkan `vi.fn()`. Untuk Client Component pemanggil `useRouter()`, gunakan `vi.mock('next/navigation', ...)` lokal per file.
2. **`getInitialProps` & auth HOC:** Mock objek `ctx = { req, res, query }` bergaya Express tergantikan oleh unit test murni pada [Data Access Layer](../../../05-lampiran/glosarium.md#data-access-layer) (`server-only`).
3. **`middleware.ts` & CSP Nginx statis `unsafe-inline`:** Di Next.js 16, `proxy.ts` mengatur redirect optimistik dan header CSP nonce sebagai kode aplikasi. Uji helper pembuat header secara unit dan verifikasi CSP nonce di Playwright.
4. **`_error.tsx` lama:** Kini terpecah menjadi `error.tsx` (`'use client'`), `global-error.tsx`, dan `not-found.tsx`. Uji `error.tsx` sebagai Client Component biasa dengan prop `error` dan `reset={vi.fn()}`.
5. **Jest ke Vitest 5:** Native ESM, TypeScript 7, dan eksekusi worker paralel menghapus duplikasi konfigurasi `ts-jest`/`babel-jest`.

| Aspek | Legacy Pages Router | Modern App Router (Next.js 16 + Vitest 5) |
| --- | --- | --- |
| Test runner | Jest + `ts-jest` | Vitest 5 (native ESM, TS 7) |
| Mock router | `next-router-mock` global | `AppRouterMock` + `vi.fn()` atau mock lokal |
| Data & auth | Mock `req`/`res` di `getInitialProps` | Unit test DAL (`server-only`) |
| Stub HTTP | `spyOn(global, 'fetch')` / `nock` | MSW 3 (`setupServer`) |
| Error page | `_error.tsx` | Test `error.tsx` (`reset={vi.fn()}`) |
| Guard & CSP | `middleware.ts` + Nginx `unsafe-inline` | Helper `proxy.ts` + Playwright |

---

## Praktik

Pada bagian ini, kita menelusuri seluruh berkas nyata di folder `./kode/` untuk membangun piramida testing NusaMarket dari bawah ke atas: konfigurasi Vitest, unit test DAL dan Server Action, component integration test dengan MSW 3, hingga pengujian async Server Component terisolasi.

### Langkah 1 · Mengonfigurasi Vitest 5 dan alias `server-only`

Langkah pertama adalah memastikan Vitest 5 dapat menjalankan test komponen React 19 di lingkungan `jsdom` sekaligus meng-import modul bertanda `server-only` tanpa melempar exception. Di folder `kode/`, berkas `package.json` menggunakan `next@16.5.1`, `react@19.3.1`, `typescript@7.0.2`, `zod@4.6.7`, `vitest@5.1.2`, `msw@3.0.11`, `jsdom@31.3.0`, serta paket Testing Library (`@testing-library/dom`, `@testing-library/react`, `@testing-library/user-event`).

Buat file mock kosong di `kode/test/server-only-mock.ts`:

```ts
// File: test/server-only-mock.ts
export {};
```

Kemudian arahkan resolusi paket `'server-only'` ke file tersebut di `kode/vitest.config.ts` menggunakan `fileURLToPath(new URL(..., import.meta.url))` agar path tetap portabel lintas sistem operasi (Windows PowerShell, macOS, dan Linux CI):

```ts
// File: vitest.config.ts
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'server-only': fileURLToPath(new URL('./test/server-only-mock.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

Perhatikan bahwa `include: ['test/**/*.test.{ts,tsx}']` memisahkan lokasi berkas test secara rapi di luar `src/app/` sehingga Next.js tidak pernah kebingungan mengira file test sebagai segmen route, sekaligus tetap menjaga pemeriksaan `tsc --noEmit` mencakup folder `test/` sesuai `tsconfig.json`.

### Langkah 2 · Memisahkan Data Access Layer (`server-only`) untuk kalkulasi IDR

Berikutnya, kita memeriksa `kode/src/server/voucher-dal.ts`. Modul ini sengaja dirancang sekecil dan semurni mungkin: tidak membaca `cookies()`, tidak mengakses `window`, dan memfokuskan diri pada validasi invariansi integer Rupiah serta penerapan tabel voucher `VOUCHERS`:

```ts
// File: src/server/voucher-dal.ts
import 'server-only';

const VOUCHERS: Record<string, number> = {
  GAYO15: 15000,
  SIKKA30: 30000,
};

export function calculateDiscountedTotalIdr(subtotalIdr: number, voucherCode?: string): number {
  if (!Number.isInteger(subtotalIdr) || subtotalIdr <= 0) {
    throw new RangeError('Subtotal harus integer IDR positif (BR-02).');
  }
  const normalized = voucherCode?.trim().toUpperCase();
  const discount = normalized ? (VOUCHERS[normalized] ?? 0) : 0;
  return Math.max(0, subtotalIdr - discount);
}
```

Dua detail arsitektural patut digarisbawahi di sini. Pertama, `import 'server-only';` tetap dipertahankan sehingga batas keamanan compile-time Next.js aktif sepenuhnya saat `next build`. Kedua, pengecekan `Number.isInteger(subtotalIdr) || subtotalIdr <= 0` bertindak sebagai pertahanan berlapis (*defense in depth*) jika suatu saat fungsi ini dipanggil oleh Server Action lain atau Route Handler yang lupa memvalidasi angka dengan Zod.

### Langkah 3 · Membungkus DAL dalam Server Action dengan validasi Zod 4

Di `kode/src/app/actions/voucher-actions.ts`, kita menempatkan batas `'use server'` yang menerima `FormData` mentah dari form browser, melakukan koersi dan validasi via Zod 4 (`safeParse`), lalu mendelegasikan perhitungan harga kepada DAL:

```ts
// File: src/app/actions/voucher-actions.ts
'use server';

import { z } from 'zod';
import { calculateDiscountedTotalIdr } from '../../server/voucher-dal';

const VoucherInputSchema = z.object({
  subtotalIdr: z.coerce.number().int().positive(),
  voucherCode: z.string().max(20).optional(),
});

export async function applyVoucherAction(formData: FormData): Promise<{
  readonly ok: boolean;
  readonly finalTotalIdr?: number;
  readonly error?: string;
}> {
  const parsed = VoucherInputSchema.safeParse({
    subtotalIdr: formData.get('subtotalIdr'),
    voucherCode: formData.get('voucherCode') ?? undefined,
  });

  if (!parsed.success) {
    return { ok: false, error: 'Input voucher tidak valid.' };
  }

  return {
    ok: true,
    finalTotalIdr: calculateDiscountedTotalIdr(parsed.data.subtotalIdr, parsed.data.voucherCode),
  };
}
```

Perhatikan mengapa `formData.get('voucherCode') ?? undefined` penting: di Web API `FormData`, field yang tidak dikirim mengembalikan `null`, bukan `undefined`. Sementara itu, skema `z.string().max(20).optional()` menerima `undefined` dan menolak `null`. Normalisasi kecil ini mencegah error validasi palsu ketika pengguna mengirim form tanpa mengisi kode voucher.

### Langkah 4 · Menyiapkan async Server Component dan Client island

Untuk melengkapi piramida, halaman utama `kode/src/app/page.tsx` menggabungkan satu async Server Component (`EditorialCardRsc`) dan satu Client Component interaktif (`VoucherCheckerIsland`):

```tsx
// File: src/app/page.tsx
import { EditorialCardRsc } from '../components/editorial-card-rsc';
import { VoucherCheckerIsland } from '../components/voucher-checker-island';

export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Piramida Testing (M15)</h1>
      <EditorialCardRsc slug="jejak-kopi-gayo" />
      <VoucherCheckerIsland />
    </main>
  );
}
```

Komponen editorial asinkron berada di `kode/src/components/editorial-card-rsc.tsx`. Karena tidak memanggil `cookies()` atau `headers()`, ia adalah kandidat ideal untuk test async RSC terisolasi di Vitest:

```tsx
// File: src/components/editorial-card-rsc.tsx
export async function EditorialCardRsc({ slug }: { slug: string }) {
  const title = slug === 'jejak-kopi-gayo' ? 'Jejak Kopi Arabika Gayo' : 'Artikel Kurasi';
  return (
    <article data-testid="editorial-rsc-card">
      <h2>{title}</h2>
    </article>
  );
}
```

Sementara itu, komponen interaktif di `kode/src/components/voucher-checker-island.tsx` memiliki state input lokal dan menembak endpoint REST `/api/v1/vouchers/check` saat tombol ditekan:

```tsx
// File: src/components/voucher-checker-island.tsx
'use client';

import { useState } from 'react';

export function VoucherCheckerIsland() {
  const [code, setCode] = useState('GAYO15');
  const [result, setResult] = useState('');

  async function handleCheck() {
    const res = await fetch(`/api/v1/vouchers/check?code=${encodeURIComponent(code)}`);
    if (!res.ok) {
      setResult('Voucher tidak ditemukan.');
      return;
    }
    const body = (await res.json()) as { discountIdr: number };
    setResult(`Potongan aktif: Rp ${body.discountIdr.toLocaleString('id-ID')}`);
  }

  return (
    <section>
      <label htmlFor="voucher-input">Kode Voucher</label>
      <input id="voucher-input" value={code} onChange={(e) => setCode(e.target.value)} />
      <button type="button" onClick={handleCheck}>
        Cek Voucher
      </button>
      {result && <p data-testid="voucher-result">{result}</p>}
    </section>
  );
}
```

Sebagai catatan kualitas kode untuk pengembangan lanjutan Anda: pada kode nyata di atas pemformatan menggunakan `toLocaleString('id-ID')` secara ringkas, sedangkan pada fitur checkout production di NusaMarket sebaiknya gunakan helper terpusat berbasis `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amountIdr)` agar format mata uang Rupiah seragam lintas halaman dan server/client.

### Langkah 5 · Menulis test piramida terpadu dengan Vitest 5 dan MSW 3

Sekarang seluruh lapisan kita verifikasi di dalam `kode/test/testing-pyramid.test.tsx`. Perhatikan siklus hidup MSW 3 (`beforeAll(() => server.listen())`, `afterEach(() => { server.resetHandlers(); cleanup(); })`, dan `afterAll(() => server.close())`):

```tsx
// File: test/testing-pyramid.test.tsx
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { applyVoucherAction } from '../src/app/actions/voucher-actions';
import { EditorialCardRsc } from '../src/components/editorial-card-rsc';
import { VoucherCheckerIsland } from '../src/components/voucher-checker-island';

const server = setupServer(
  http.get('/api/v1/vouchers/check', ({ request }) => {
    const code = new URL(request.url).searchParams.get('code');
    if (code === 'GAYO15') {
      return HttpResponse.json({ discountIdr: 15000 });
    }
    return HttpResponse.json({ error: 'Not found' }, { status: 404 });
  }),
);

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

describe('Modul 15 Next.js — Piramida Testing: Unit, MSW 3 & Async RSC', () => {
  it('menguji Server Action & DAL murni di Vitest tanpa boot Next.js', async () => {
    const fd = new FormData();
    fd.set('subtotalIdr', '85000');
    fd.set('voucherCode', 'GAYO15');
    const res = await applyVoucherAction(fd);
    expect(res).toEqual({ ok: true, finalTotalIdr: 70000 });
  });

  it('menguji Client Component dengan MSW 3 setupServer untuk skenario 200 dan 404', async () => {
    const user = userEvent.setup();
    render(<VoucherCheckerIsland />);

    await user.click(screen.getByRole('button', { name: /cek voucher/i }));
    await waitFor(() => {
      expect(screen.getByTestId('voucher-result').textContent).toContain('15.000');
    });

    const input = screen.getByLabelText(/kode voucher/i);
    await user.clear(input);
    await user.type(input, 'TIDAKADA');
    await user.click(screen.getByRole('button', { name: /cek voucher/i }));
    await waitFor(() => {
      expect(screen.getByTestId('voucher-result').textContent).toContain('tidak ditemukan');
    });
  });

  it('menguji async Server Component terisolasi dengan await sebelum render', async () => {
    const jsx = await EditorialCardRsc({ slug: 'jejak-kopi-gayo' });
    render(jsx);
    expect(screen.getByTestId('editorial-rsc-card').textContent).toContain('Jejak Kopi Arabika Gayo');
  });
});
```

Perhatikan satu detail penting di `afterEach`: pemanggilan eksplisit `cleanup()` dari `@testing-library/react`. Di Vitest, jika opsi `globals: true` tidak diaktifkan pada `vitest.config.ts`, Testing Library tidak selalu menjalankan auto-cleanup setelah setiap test. Tanpa `cleanup()`, DOM dari test kedua akan masih menempel ketika test ketiga berjalan sehingga query seperti `getByRole('button')` berpotensi melempar error elemen duplikat.

### Menjalankan dan menguji

Masuk ke folder `kode/` dari root modul untuk memasang dependensi, menjalankan build produksi Next.js, pemeriksaan tipe TypeScript 7, serta suite Vitest 5:

```powershell
cd .\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` melakukan 7 lapis pemeriksaan otomatis: versi Node.js (>= 26) dan pnpm (>= 10), `next build` + `tsc --noEmit` + `vitest run` di `kode/`, validasi seluruh `solusi/latihan-1..4`, header `// File:` di setiap file sumber, kebersihan encoding (tanpa UTF-8 BOM/NUL), keberadaan `pnpm-lock.yaml`, dan keberadaan cakupan MSW 3 `setupServer` serta `EditorialCardRsc`. Keluaran yang diharapkan ketika seluruh pemeriksaan berhasil tampak kurang lebih seperti ini:

```text
=== Menguji Modul 15 Next.js · Testing Piramida: Unit, Komponen & Integrasi ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Piramida Testing Vitest, MSW 3 & Async RSC terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 15 Next.js).
```

---

## Konvensi & best practice production

Menulis test yang "hijau di laptop" jauh lebih mudah daripada menjaga test suite tetap cepat, jujur, dan deterministik ketika kode tumbuh menjadi puluhan fitur di NusaMarket. Terapkan konvensi berikut sejak hari pertama di repository produksi.

> [!IMPORTANT]
> **Di production:** Pastikan `server.resetHandlers()` selalu dijalankan pada `afterEach` dan `server.close()` pada `afterAll`, serta nyalakan `server.listen({ onUnhandledRequest: 'error' })` pada konfigurasi CI agar override handler `404`/`500` dari satu test tidak bocor ke test berikutnya dan tidak ada request tak terduga yang lolos ke internet nyata.

**1. Gunakan `onUnhandledRequest: 'error'` di CI.** Saat suite membesar, seorang developer bisa saja mengubah path API di komponen dari `/api/v1/vouchers/check` menjadi `/api/v2/vouchers/check` sementara handler MSW masih menargetkan `v1`. Tanpa opsi `onUnhandledRequest: 'error'`, MSW secara default hanya mengeluarkan peringatan atau meneruskan request ke jaringan luar, sehingga test bisa gagal dengan pesan yang menyesatkan atau bahkan tidak sengaja menyentuh server staging. Menjadikan request tak tertangani sebagai error keras membuat ketidaksesuaian kontrak API langsung ketahuan seketika.

**2. Pisahkan siklus hidup setup MSW dalam helper terpusat atau per domain.** Untuk suite skala menengah ke atas, definisikan default handler MSW berbasis kontrak API nyata (idealnya divalidasi dengan skema OpenAPI atau Zod yang sama dengan backend) agar struktur respons sukses di test selalu sinkron dengan backend NusaMarket. Hindari membuat respons mock minimalis yang hanya berisi 1 field saat backend sesungguhnya selalu mengirim 6 field wajib.

**3. Utamakan query aksesibilitas dan `userEvent` dibanding `data-testid`.** Gunakan `getByRole`, `getByLabelText`, dan `getByText` sebagai pilihan pertama. Cadangkan `data-testid` khusus untuk elemen non-interaktif yang tidak memiliki peran unik semantik (seperti wadah status hasil kalkulasi atau kartu konten generik). Dengan cara ini, test Anda tidak mudah pecah hanya karena refactor class CSS Tailwind 4, namun langsung memperingatkan Anda bila atribut aksesibilitas hilang.

**4. Jaga kebersihan data sensitif dan determinisme waktu (UU PDP & WIB).** Jangan pernah memakai NIK asli, nomor telepon sungguhan, atau token QRIS produksi di fixture test maupun snapshot CI; gunakan data sintetis dan domain cadangan `*.nusamarket.test` agar selaras dengan kepatuhan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp). Bila test melibatkan masa berlaku voucher atau hitung mundur pembayaran QRIS, gunakan [fake timers](../../../05-lampiran/glosarium.md#fake-timers) (`vi.useFakeTimers()` dan `vi.setSystemTime(...)`) lalu kembalikan dengan `vi.useRealTimers()` di `afterEach` agar hasil test identik baik dijalankan pagi di Jakarta (WIB) maupun tengah malam di runner CI UTC.

**5. Format nilai uang dengan `Intl.NumberFormat('id-ID', ...)` dan simpan sebagai integer.** Pada data fixture, assertion, maupun helper tampilan baru, gunakan integer Rupiah (`85000`, bukan `85000.00` atau `'Rp 85.000'` sebagai state kalkulasi). Saat memverifikasi teks yang diformat dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`, ingat bahwa spasi di antara `Rp` dan angka bisa berupa *non-breaking space* (`\u00a0`). Oleh karena itu, gunakan matcher fleksibel seperti `/Rp\s*15\.000/` atau `toContain('15.000')` daripada string literal kaku `'Rp 15.000'` yang rapuh antar-versi Node.js/ICU.

**6. Jadikan `next build` + `tsc --noEmit` sebagai pasangan wajib `vitest run` di CI.** Alias `server-only` di `vitest.config.ts` membuat unit test tidak lagi mendeteksi impor silang Server → Client. Karena itu, pipeline pull request wajib menjalankan ketiganya secara berurutan: TypeScript typecheck untuk keamanan tipe, `vitest run` untuk logika dan integrasi komponen, serta `next build` untuk memastikan batas `'use client'` dan `'server-only'` tetap utuh.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Jangan memanggil `render(<AsyncServerComponent />)` langsung di React Testing Library tanpa `await`, karena React 19 di `jsdom` akan menganggapnya async Client Component yang tidak sah. Panggil `await` pada fungsinya terlebih dahulu, atau serahkan halaman RSC penuh dengan `Suspense`/`cookies()` ke Playwright E2E (Modul 16).

### 1. Memanggil `render(<AsyncServerComponent />)` tanpa `await`

**Kode salah:**

```tsx
it('menampilkan judul artikel editorial', () => {
  render(<EditorialCardRsc slug="jejak-kopi-gayo" />);
  expect(screen.getByText('Jejak Kopi Arabika Gayo')).toBeDefined();
});
```

**Akibatnya:** Di lingkungan `jsdom` React 19, komponen async mengembalikan objek `Promise`, bukan elemen JSX sinkron. Test gagal dengan pesan bahwa async Client Component tidak didukung, atau menghentikan eksekusi sebelum konten artikel sempat di-render ke DOM.

**Kode benar:**

```tsx
it('menampilkan judul artikel editorial', async () => {
  const jsx = await EditorialCardRsc({ slug: 'jejak-kopi-gayo' });
  render(jsx);
  expect(screen.getByTestId('editorial-rsc-card').textContent).toContain('Jejak Kopi Arabika Gayo');
});
```

### 2. Meng-stub `global.fetch` secara manual alih-alih memakai MSW 3

**Kode salah:**

```tsx
it('menampilkan potongan voucher', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
    ok: true,
    json: async () => ({ discountIdr: 15000 }),
  } as Response);

  render(<VoucherCheckerIsland />);
  await userEvent.click(screen.getByRole('button', { name: /cek voucher/i }));
  expect(await screen.findByText(/15\.000/)).toBeDefined();
});
```

**Akibatnya:** Mock manual tidak memeriksa URL atau query parameter yang sebenarnya dikirim oleh `VoucherCheckerIsland`. Jika seseorang menghapus `encodeURIComponent(code)` atau salah menulis path `/api/v1/voucher/check` (kurang huruf `s`), test ini tetap lulus hijau. Lebih parah lagi, assertion cast `as Response` menyembunyikan metode standar Fetch yang mungkin dipakai di interceptor atau kode error handling.

**Kode benar:** Gunakan `setupServer(...)` dari `msw/node` dengan `http.get('/api/v1/vouchers/check', ...)` dan `HttpResponse.json(...)` seperti pada `kode/test/testing-pyramid.test.tsx`, sehingga URL, query string, status HTTP, dan parsing JSON ikut teruji melalui stack Fetch sesungguhnya.

### 3. Lupa memanggil `server.resetHandlers()` dan `cleanup()` di `afterEach`

**Kode salah:**

```tsx
beforeAll(() => server.listen());
afterAll(() => server.close());

it('menangani error 500', async () => {
  server.use(
    http.get('https://nusamarket.test/api/v1/catalog', () =>
      HttpResponse.json({ error: 'down' }, { status: 500 }),
    ),
  );
  await expect(fetchCatalogCount()).rejects.toThrow(/HTTP_500/);
});

it('menangani sukses 200', async () => {
  expect(await fetchCatalogCount()).toBe(12); // Gagal! Override 500 masih aktif
});
```

**Akibatnya:** Test menjadi **order-dependent**: lulus jika dijalankan sendirian dengan `it.only`, tetapi gagal secara acak ketika dijalankan bersama suite penuh karena override `500` dari test sebelumnya menimpa handler default `200`. Pada test komponen DOM, lupa memanggil `cleanup()` (saat `globals: false`) juga menyebabkan sisa DOM menumpuk dan memicu error `Found multiple elements`.

**Kode benar:**

```tsx
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());
```

### 4. Menghapus `import 'server-only'` agar unit test bisa berjalan

**Kode salah:**

```ts
// File: src/server/voucher-dal.ts
// import 'server-only'; // dihapus supaya Vitest tidak error

export function calculateDiscountedTotalIdr(subtotalIdr: number, voucherCode?: string): number {
  // ...
}
```

**Akibatnya:** Menghapus guard `'server-only'` demi menghindari konfigurasi alias di Vitest menghancurkan pagar keamanan arsitektur di aplikasi utama. Bila di kemudian hari sebuah Client Component secara tidak sengaja meng-import modul DAL yang sudah berkembang berisi kredensial atau query internal, `next build` tidak lagi menggagalkan kompilasi dan kode server tersebut berisiko ikut terbawa ke bundle browser.

**Kode benar:** Pertahankan `import 'server-only';` di seluruh modul DAL dan arahkan resolusi `'server-only'` ke file mock kosong `test/server-only-mock.ts` hanya di dalam `vitest.config.ts` lewat opsi `resolve.alias`.

---

## Di dunia nyata

Bayangkan tim rekayasa **NusaMarket** sedang bersiap meluncurkan kampanye promo akhir bulan di domain `shop.nusamarket.test`. Kampanye tersebut mencakup halaman artikel review kopi pilihan (SEO-critical, di-render sebagai Server Component), kartu kurasi editorial, widget cek kode voucher di sisi keranjang (`VoucherCheckerIsland`), serta proses checkout QRIS sandbox yang menerapkan aturan pembulatan dan batas diskon integer Rupiah (`BR-01`, `BR-02`).

Sebelum menerapkan piramida testing seperti pada modul ini, tim menghadapi situasi klasik saat traffic naik: setiap kali terjadi perubahan kecil pada logika diskon (misalnya menambahkan kode promo baru atau batas minimum belanja), developer harus menunggu sekitar 14 menit agar seluruh suite E2E browser selesai berjalan di CI. Lebih rumit lagi, ketika backend API voucher di staging mengalami latensi sebentar, beberapa test gagal palsu sehingga developer mulai mengabaikan status merah di pull request dan mengklik tombol *re-run*. Suatu malam, sebuah refactor ringan mengubah pengecekan `subtotalIdr` sehingga nilai desimal dari payload form sempat lolos tanpa ditolak, menimbulkan selisih tagihan Rp 1 pada simulasi rekonsiliasi QRIS sandbox.

Setelah menata ulang strategi pengujian menjadi tiga lapis yang tegas, pengalaman kerja tim berubah drastis:

1. **Perubahan aturan promo terverifikasi di bawah 2 detik.** Seluruh kombinasi kode voucher (`GAYO15`, `SIKKA30`, huruf kecil dengan spasi, nominal di bawah diskon, input desimal/negatif, dan string panjang di atas 20 karakter) kini diuji oleh unit test Vitest pada `voucher-dal.ts` dan `voucher-actions.ts`. Tim bahkan langsung menambahkan test regresi setiap kali menemukan edge case baru sebelum memperbaiki kodenya.
2. **Ketahanan UX terhadap gangguan API diuji sebelum rilis.** Widget cek voucher dan fetcher katalog (`catalog-fetcher.ts`) kini memiliki test integrasi MSW 3 yang menyimulasikan respons `200 OK`, `404 Not Found`, dan `500 Internal Server Error`. Produk Manager dapat yakin pengguna tetap melihat pesan ramah berbahasa Indonesia—bukan layar putih—saat endpoint voucher mengalami timeout atau error sementara.
3. **Playwright E2E dihemat hanya untuk alur bernilai bisnis tinggi.** Jumlah test browser dipangkas hingga tersisa alur kritis: membuka halaman katalog SEO, menekan artikel review, memasukkan barang ke keranjang, mencoba voucher di halaman nyata ber-cookie sesi, memvalidasi header CSP nonce dari `proxy.ts`, dan menuntaskan pembayaran QRIS sandbox. Waktu gate CI turun drastis dengan tingkat kepercayaan rilis yang justru jauh lebih tinggi.

Bagi engineer yang berpindah dari aplikasi legacy Pages Router, pendekatan ini juga mempermudah migrasi bertahap. Fitur lama tetap terlindungi tanpa perlu menulis ulang seluruh suite Jest sekaligus, sementara setiap fitur baru yang mendarat di App Router langsung membawa unit test DAL murni, integration test MSW 3, dan helper mock `next/navigation` yang bersih.

---

## Latihan

Seluruh latihan berikut memiliki referensi solusi lengkap dan test runner Vitest mandiri di folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan secara mandiri terlebih dahulu sebelum membandingkan dengan solusi.

1. **[Dasar] Latihan 1 — Unit Test Server Action & Zod 4 (`solusi/latihan-1/`):**  
   Buat fungsi `computeFinalIdr(input: unknown): number` berbasis Zod 4 di `src/voucher-calc.ts` yang memvalidasi `subtotalIdr` (integer positif) dan `discountIdr` (integer non-negatif) serta membatasi hasil minimal `0`. Tulis unit test di Vitest untuk memastikan input valid menghasilkan integer Rupiah yang benar dan input float (`85000.5`) ditolak dengan exception.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1/` lulus, mencakup pengujian nilai valid (`85000 - 15000 = 70000`), pengujian penolakan float, serta pengujian batas clamping tidak menghasilkan angka negatif.

2. **[Menengah] Latihan 2 — Handler MSW 3 Sukses & Error (`solusi/latihan-2/`):**  
   Implementasikan `fetchCatalogCount()` yang memanggil `https://nusamarket.test/api/v1/catalog` dan melempar error berformat `HTTP_<status>` ketika respons tidak `ok`. Konfigurasikan `setupServer` MSW 3 untuk respons default `200` (`{ count: 12 }`), lalu gunakan `server.use(...)` override dalam test untuk menguji respons `500`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2/` lulus, menggunakan `setupServer`, `beforeAll(() => server.listen())`, `afterEach(() => server.resetHandlers())`, dan `afterAll(() => server.close())` sehingga skenario `200` maupun `500` terverifikasi tanpa membocorkan handler.

3. **[Menengah] Latihan 3 — Test Async Server Component Terisolasi (`solusi/latihan-3/`):**  
   Bangun komponen async `AsyncPriceTag({ priceIdr })` yang memformat angka Rupiah secara asinkron dan me-render `<span data-testid="async-price">`. Uji komponen tersebut di React Testing Library dengan men-`await` hasil JSX-nya terlebih dahulu sebelum memanggil `render(jsx)`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3/` lulus, DOM dibersihkan via `cleanup()` di `afterEach`, dan assertion memastikan teks yang di-render memuat format ribuan Indonesia (`85.000`).

4. **[Tantangan] Latihan 4 — Adapter Migrasi Jest `next-router-mock` ke Vitest (`solusi/latihan-4/`):**  
   Rancang interface tipis `AppRouterMock` (`push` dan `refresh`) beserta fungsi `navigateToProduct(router, slug)` sebagai pengganti ketergantungan global pada `next-router-mock` dari era Pages Router. Tulis unit test menggunakan `vi.fn()` untuk memverifikasi navigasi menuju `/products/kopi-arabika-gayo`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4/` lulus, bebas dari impor `next/router` maupun `next-router-mock`, serta memverifikasi argumen panggilan `push` secara eksplisit melalui `toHaveBeenCalledWith`.

---

## Ringkasan

- **Pilih lapisan test sesuai batas runtime:** Static analysis (TypeScript 7.0 strict) dan unit test Vitest 5 menangani logika murni dan skema Zod 4; integration test (Testing Library + MSW 3) menguji UI interaktif dan protokol HTTP; Playwright E2E di Modul 16 menguji routing App Router, `proxy.ts`, cookie sesi, CSP nonce, dan streaming RSC.
- **Pertahankan `import 'server-only'` di DAL produksi:** Jangan hapus guard keamanan demi test; gunakan `resolve.alias` menuju file kosong `test/server-only-mock.ts` hanya di `vitest.config.ts`, lalu selalu pasangkan `vitest run` dengan `next build` di CI.
- **Pisahkan invariansi DAL dari adapter Server Action:** DAL menegakkan invariansi domain dengan fail-fast (`RangeError`), sedangkan Server Action memvalidasi `FormData` mentah via Zod 4 `safeParse` dan mengembalikan hasil terstruktur yang aman bagi pengguna.
- **Gunakan MSW 3, bukan stub `global.fetch` manual:** `setupServer` mencegat request pada level jaringan Node.js sehingga encoding query string, status HTTP, dan parsing JSON ikut teruji jujur melalui standar Web Fetch API.
- **Jaga isolasi antar-test tanpa kompromi:** Selalu jalankan `server.resetHandlers()` dan `cleanup()` di `afterEach`, serta `server.close()` di `afterAll` untuk mencegah handler override `404`/`500` atau node DOM bocor ke test lain.
- **Uji async RSC kecil dengan `await Component()` sebelum `render()`:** Pola ini cocok untuk async Server Component murni seperti `EditorialCardRsc`, namun segera pindahkan komponen yang memakai `cookies()`, `headers()`, atau `<Suspense>` streaming ke Playwright E2E.
- **Migrasikan pola legacy secara terarah:** Gantikan `next-router-mock` dan Jest dengan fungsi murni, interface router minimal (`vi.fn()`), atau `vi.mock('next/navigation')` lokal per file test.

---

## Referensi resmi

- [Next.js Docs — Testing Guide (Vitest & Playwright)](https://nextjs.org/docs/app/guides/testing)
- [Next.js Docs — Server and Client Components (`server-only`)](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [React Docs — Server Components & `'use server'`](https://react.dev/reference/rsc/server-components)
- [Vitest Documentation — Configuration & Mocking](https://vitest.dev/config/)
- [Mock Service Worker (MSW) — Node.js Integration (`setupServer`)](https://mswjs.io/docs/integrations/node)
- [Testing Library — React Intro & Guiding Principles](https://testing-library.com/docs/react-testing-library/intro/)
- [Playwright Documentation — Best Practices](https://playwright.dev/docs/best-practices)
- [OWASP Input Validation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)

---

## Checkpoint capstone

- [x] Test suite piramida lengkap mencakup unit test DAL/Action murni serta component integration test memakai Testing Library + MSW 3 pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).
- [ ] Seluruh modul DAL dan Server Action di capstone tetap mempertahankan `import 'server-only'` dengan alias test khusus di `vitest.config.ts` dan lolos `next build`.
- [ ] Konfigurasi `setupServer` MSW 3 di capstone menyertakan `onUnhandledRequest: 'error'` serta `server.resetHandlers()` dan `cleanup()` di `afterEach`.
- [ ] Komponen RSC kompleks yang bergantung pada `cookies()`, `proxy.ts`, atau `<Suspense>` streaming telah dicatat sebagai cakupan Playwright E2E di Modul 16.

---

← [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) →
