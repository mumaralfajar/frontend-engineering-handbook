# Modul 16 · End-to-End Testing, Visual Regression & CI Gates

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
> **Prasyarat:** Memahami piramida test Next.js (Vitest + MSW 3) dan `proxy.ts` pada Modul 13–15.

Modul ini memandu Anda membangun lapisan verifikasi terakhir sebelum kode NusaMarket masuk ke branch utama: pengujian end-to-end dengan [Playwright](../../../05-lampiran/glosarium.md#playwright) terhadap build production sesungguhnya (`next build && next start`), strategi visual regression yang deterministik di CI, serta gerbang kualitas otomatis (CI gates) untuk anggaran ukuran JavaScript client, kebersihan console browser, status HTTP SSR, dan header keamanan. Dengan pendekatan ini, risiko bug yang hanya muncul pada kode terkompilasi—seperti hydration mismatch, soft-404 yang merusak SEO, atau pembengkakan bundle Client Component—dapat dicegah secara mekanis sebelum deployment berlangsung.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi `webServer` [Playwright](../../../05-lampiran/glosarium.md#playwright) agar selalu menjalankan build production Next.js (`next build && next start`) secara deterministik di environment CI sekaligus menjaga kenyamanan iterasi lokal.
2. Menulis skenario E2E yang memverifikasi kontrak runtime nyata di browser, mencakup status HTTP [SSR](../../../05-lampiran/glosarium.md#ssr) `200`/`404`, header yang disuntikkan oleh [`proxy.ts`](../../../05-lampiran/glosarium.md#proxy-nextjs), serta nihil galat console maupun [hydration mismatch](../../../05-lampiran/glosarium.md#hydration-mismatch).
3. Merancang strategi visual regression testing dan [web-first assertions](../../../05-lampiran/glosarium.md#web-first-assertions) yang tahan terhadap flakiness akibat animasi, perbedaan font lintas sistem operasi, dan data dinamis seperti hitung mundur atau kode QRIS sandbox.
4. Membangun dan mengoperasikan CI gates untuk [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) Client JS, pemeriksaan tipe TypeScript pada berkas E2E, dan evaluator ambang batas [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals).
5. Membedakan tanggung jawab antara unit test (Vitest), integration test komponen (Testing Library + MSW 3), E2E smoke suite, dan pemeriksaan performa otomatis dalam satu pipeline CI yang cepat dan efisien.
6. Memigrasi checklist QA manual dan pengujian legacy berbasis Pages Router menjadi rangkaian asersi otomatis Playwright yang terukur pada setiap pull request.

## Konsep

### Masalah yang diselesaikan

Pada modul sebelumnya, kita sudah membangun [Testing Trophy](../../../05-lampiran/glosarium.md#testing-trophy) dengan [Vitest](../../../05-lampiran/glosarium.md#vitest) dan [MSW](../../../05-lampiran/glosarium.md#msw) 3. Kombinasi itu sangat cepat untuk menguji logika murni, skema validasi, komponen Client terisolasi, serta alur data berbasis network interceptor. Namun, DOM tiruan di Node.js tidak mampu menutup celah bug yang baru muncul ketika compiler TypeScript, bundler production, [RSC](../../../05-lampiran/glosarium.md#rsc), `proxy.ts`, server HTTP Next.js, dan browser sesungguhnya berjalan bersamaan:

- **Selisih perilaku development dan production:** `next dev` melakukan kompilasi on-demand, menonaktifkan sebagian optimasi minifikasi, dan memperlakukan caching berbeda dari `next build && next start`. Rute dapat tampak normal di lokal tetapi gagal saat di-prerender atau kehilangan header [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) di production.
- **Soft-404 yang merusak SEO:** DOM tiruan tidak melihat status HTTP awal. Pada katalog NusaMarket, respons `200 OK` untuk URL produk tak dikenal membuat mesin pencari mengindeks halaman error.
- **Kegagalan [hydration](../../../05-lampiran/glosarium.md#hydration) diam-diam:** perbedaan kecil antara HTML server dan render pertama client memicu peringatan hydration di console lalu memaksa React me-render ulang dari client. Tampilan sekilas wajar, tetapi [INP](../../../05-lampiran/glosarium.md#inp) memburuk dan state awal hilang.
- **Pembengkakan Client JS tanpa sadar:** satu impor salah dari modul `"use client"` atau barrel file bisa menarik ratusan kilobyte ke browser. Test fungsional tetap lulus, tetapi [LCP](../../../05-lampiran/glosarium.md#lcp) di perangkat mobile turun tajam.
- **Regresi visual dan tata letak:** pergeseran [CLS](../../../05-lampiran/glosarium.md#cls), tombol checkout tertutup banner, atau kontras artikel yang rusak tidak selalu tertangkap asersi teks.

Modul ini menutup kelima celah tersebut dengan Playwright melawan server production lokal, visual regression yang deterministik, dan CI gates otomatis sebelum merge.

### Mengapa Playwright harus melawan `next build && next start`

Menjalankan `webServer.command` dengan `pnpm dev` terlihat hemat waktu, tetapi justru memicu flakiness tinggi dan rasa aman palsu. Ketika `fullyParallel: true` membuka banyak rute sekaligus terhadap `next dev`, kompilasi on-demand di runner CI menimbulkan timeout acak. Lebih jauh, `next dev` tidak merepresentasikan jalur eksekusi production:

1. **Prerendering & static optimization:** pada `next build`, Next.js menguji batas `<Suspense>` dan kelayakan halaman statis. Bug `cookies()` atau `searchParams` baru terlihat jelas saat build.
2. **Minifikasi, [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking), dan [code splitting](../../../05-lampiran/glosarium.md#code-splitting):** artefak `.next/static/chunks/` membentuk perilaku bundling sebenarnya.
3. **Eksekusi `proxy.ts` dan header keamanan:** header seperti `x-nusamarket-proxy`, [CSP](../../../05-lampiran/glosarium.md#csp) nonce dinamis, dan redirect optimistik diuji dari server terkompilasi `next start`.
4. **Pengukuran performa yang sahih:** angka ukuran bundle dan Core Web Vitals tidak relevan bila diukur dari runtime debug development.

Diagram berikut menunjukkan alur CI *fail fast* NusaMarket dari pemeriksaan termurah hingga termahal:

```mermaid
flowchart LR
    CI["CI Runner (Pull Request)"] -->|"1. pnpm run typecheck"| TC["Cek Tipe TS (src, test, e2e)"]
    TC -->|"2. pnpm test"| Unit["Vitest Unit & DAL Tests"]
    Unit -->|"3. pnpm run build"| Build[".next Production Build"]
    Build -->|"4. pnpm run budget"| Budget["Check Client JS Budget (KB)"]
    Budget -->|"5. pnpm run start"| Server["next start (127.0.0.1:3000)"]
    Server -->|"6. playwright test"| E2E["E2E Spec: 200/404, proxy.ts, 0 console error"]
    E2E -->|"Lulus semua gate"| Merge["Siap Merge & Deploy"]
```

Dalam `playwright.config.ts`, variabel `const isCi = Boolean(process.env['CI']);` memisahkan mode lokal dan CI:

- `reuseExistingServer: !isCi` mempercepat iterasi lokal dengan memakai server aktif, namun di CI selalu membuat build bersih bebas residu job sebelumnya.
- `forbidOnly: isCi` menggagalkan pipeline bila ada `test.only(...)` yang tertinggal.
- `retries: isCi ? 2 : 0` dan `trace: 'on-first-retry'` memberi toleransi terbatas pada gangguan transien CI sekaligus merekam jejak DOM/jaringan hanya saat terjadi retry.
- Binding loopback `127.0.0.1` mencegah konflik resolusi IPv6 `localhost` dan menjaga port test tidak terekspos ke jaringan luar.

### Audit HTTP status SSR, header `proxy.ts`, dan hydration error

Objek `response` dari `await page.goto('/')` membawa kontrak HTTP awal dari server Next.js. Inilah tiga pemeriksaan wajib yang tidak terjangkau `jsdom`:

1. **Status `200` dan hard-`404`:** pada [App Router](../../../05-lampiran/glosarium.md#app-router), rute tak dikenal atau panggilan `notFound()` menampilkan `src/app/not-found.tsx`. Perhatikan jebakan streaming: bila `<Suspense>` sudah mengirim header `200 OK` sebelum `notFound()` terpanggil, kode HTTP tidak bisa diubah menjadi `404` lagi (soft-404). Karena itu spec E2E wajib menguji `expect(response?.status()).toBe(404)` pada `/products/tidak-ada`.
2. **Header `proxy.ts`:** sejak Next.js 16, `src/proxy.ts` menggantikan `middleware.ts` untuk redirect optimistik, rewrite, dan injeksi header seperti `x-nusamarket-proxy`, CSP nonce, atau korelasi trace. Menguji `response?.headers()['x-nusamarket-proxy']` membuktikan matcher `proxy.ts` benar-benar aktif di hasil compile.
3. **Nol console error & hydration mismatch:** Playwright tidak menggagalkan test saat browser mencetak `console.error` atau melempar uncaught exception (`pageerror`). Listener wajib dipasang *sebelum* `page.goto()` dipanggil:

```ts
// Pola pengumpulan error runtime di Playwright
const errors: string[] = [];
page.on('pageerror', (err) => errors.push(err.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
```

Kanal `pageerror` menangkap uncaught exception, sedangkan `console` menangkap hydration mismatch, gagal memuat aset, dan pelanggaran CSP. Di aplikasi Indonesia, penyebab hydration mismatch paling umum adalah formatting tanggal WIB/WITA/WIT atau `Intl.NumberFormat('id-ID', ...)` tanpa zona waktu eksplisit antara server Linux (UTC) dan browser (`Asia/Jakarta`).

> [!NOTE]
> Untuk mutasi berbasis Server Actions, verifikasi juga bahwa error validasi server menghasilkan state terstruktur tanpa memicu HTTP `500` atau error console.

### Visual regression testing dan snapshot deterministik di CI

Asersi fungsional tidak menangkap tombol pembayaran yang terpotong atau kartu katalog yang bertumpuk. `await expect(page).toHaveScreenshot(...)` membandingkan gambar aktual terhadap golden baseline piksel demi piksel. Agar tidak rapuh di CI, kendalikan empat sumber non-determinisme:

1. **Font & anti-aliasing lintas OS:** DirectWrite (Windows), Core Text (macOS), dan FreeType (Linux) menghasilkan tepi huruf berbeda. Buat dan bandingkan snapshot dari satu image container Docker Playwright Linux yang versinya dikunci.
2. **Animasi aktif:** pasang `animations: 'disabled'` saat snapshot dan hormati `prefers-reduced-motion`.
3. **Data dinamis & countdown:** pakai fixture statis atau `mask` pada elemen volatil seperti hitung mundur kedaluwarsa QRIS sandbox.
4. **Web font & media:** pastikan font dan gambar di atas lipatan layar selesai dimuat sebelum screenshot diambil.

```ts
// Contoh visual regression deterministik di Playwright
await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
await expect(page).toHaveScreenshot('detail-produk-desktop.png', {
  fullPage: true,
  animations: 'disabled',
  maxDiffPixelRatio: 0.01,
  mask: [page.locator('[data-testid="promo-countdown"]')],
});
```

Jaga `maxDiffPixelRatio` tetap ketat (sekitar `0.01`). Bila perubahan desain memang disengaja, perbarui baseline lewat `pnpm exec playwright test --update-snapshots` di container referensi lalu tinjau diff visualnya saat code review.

### CI gates untuk bundle budget Client JS dan Core Web Vitals

**Client JS budget (`scripts/check-client-budget.mjs`):** skrip memindai seluruh `.js` di `.next/static/chunks/`, menghitung total kilobyte di disk, lalu menggagalkan pipeline bila melebihi `BUDGET_KB`. Bedakan metrik ini (penjaga lonjakan kasar tanpa dependensi) dari First Load JS terkompresi gzip/[Brotli](../../../05-lampiran/glosarium.md#brotli) per rute (target umum `<= 170–220 KB` untuk halaman katalog SEO-critical).

**Evaluator gabungan (`src/lib/ci-gates.ts`):** memisahkan logika kelulusan (`status`, `consoleErrors`, `clientJsKb`, `maxBudgetKb`) ke dalam pure function memudahkan unit test boundary condition dan pelaporan PR yang terstruktur. Di pipeline matang, gerbang ini dipadukan dengan Lighthouse CI serta pemantauan [RUM](../../../05-lampiran/glosarium.md#rum) untuk menjaga target [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) ([LCP](../../../05-lampiran/glosarium.md#lcp) `<= 2500 ms`, [INP](../../../05-lampiran/glosarium.md#inp) `<= 200 ms`, [CLS](../../../05-lampiran/glosarium.md#cls) `<= 0.1`, dan [TTFB](../../../05-lampiran/glosarium.md#ttfb) sehat).

**Typecheck berkas pengujian:** memasukkan `playwright.config.ts`, `test/**/*.ts`, dan `e2e/**/*.ts` ke `include` di `tsconfig.json` memastikan perubahan kontrak aplikasi langsung mematahkan `tsc --noEmit` sebelum suite E2E berjalan.

### Arsitektur test deterministik: POM, web-first assertions, dan isolasi state

Agar suite tetap terawat seiring pertumbuhan rute NusaMarket, terapkan [Page Object Model (POM)](../../../05-lampiran/glosarium.md#page-object-model) untuk memisahkan alur bisnis dari detail DOM:

- Gunakan locator aksesibel (`getByRole`, `getByLabel`) alih-alih class CSS internal.
- Gunakan [web-first assertions](../../../05-lampiran/glosarium.md#web-first-assertions) (`toBeVisible`, `toContainText`) daripada `waitForTimeout()`.
- Isolasi data dan cookie per browser context sehingga aman dijalankan paralel.
- Untuk checkout QRIS sandbox, uji pencegahan double-submit (idempotency key) dan pastikan harga integer Rupiah diformat via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.

### Legacy Bridge Note

Aplikasi legacy berbasis Pages Router (`pages/`) umumnya menggabungkan `pages/_error.tsx` dan `getInitialProps` auth HOC (mematikan static optimization dan rawan soft-404), memasang `middleware.ts` lama atau CSP statis `'unsafe-inline'` di Nginx, serta mengandalkan checklist QA manual tanpa audit console. Dengan pola [Strangler Fig](../../../05-lampiran/glosarium.md#strangler-fig), transisi dilakukan bertahap tanpa menghentikan rilis:

| Legacy (Pages Router) | Risiko utama | Next.js 16 App Router | Gate otomatis CI |
|---|---|---|---|
| `pages/_error.tsx` + `getInitialProps` | Soft-404 & SSR waterfall | `not-found.tsx`, `error.tsx`, DAL | Asersi HTTP `200`/`404` di Playwright |
| `middleware.ts` / Nginx CSP `'unsafe-inline'` | Kebijakan longgar, sulit diuji | `src/proxy.ts` + CSP nonce | Audit header & console nol pelanggaran CSP |
| Checklist QA manual | Hydration error lolos | Listener `pageerror` & `console` | `expect(errors).toEqual([])` |
| Cek ukuran bundle manual | Drift Client JS diam-diam | `scripts/check-client-budget.mjs` | Build gagal bila melewati `BUDGET_KB` |

## Praktik

Pada bagian ini kita menelusuri seluruh berkas nyata di folder [`kode/`](kode/README.md) langkah demi langkah. Setiap blok kode berkas di bawah merupakan salinan verbatim dari implementasi referensi Modul 16 sehingga Anda dapat membandingkannya langsung dengan workspace Anda.

### Langkah 1 · Konfigurasi proyek, TypeScript, dan `playwright.config.ts` production

Langkah pertama adalah menyiapkan kontrak tooling agar `next build`, skrip budget, pemeriksaan tipe, Vitest, dan Playwright terorkestrasi dengan rapi. Perhatikan berkas `package.json` berikut yang memisahkan perintah build, budget, unit test, dan E2E test:

```json
{
  "name": "nusamarket-m16-e2e-playwright-ci",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "budget": "node scripts/check-client-budget.mjs",
    "test": "vitest run",
    "test:e2e": "playwright test"
  },
  "dependencies": {
    "next": "16.5.1",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@playwright/test": "1.66.0",
    "@types/node": "22.15.3",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "typescript": "7.0.2",
    "vitest": "5.1.2"
  }
}
```

Pastikan pula `next.config.ts` mengaktifkan `reactStrictMode: true` agar potensi efek samping ganda atau ketidakkonsistenan render React lebih mudah terdeteksi selama pengembangan:

```ts
// File: next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
```

Selanjutnya, periksa cakupan `include` pada `tsconfig.json`. Konfigurasi ini memastikan `playwright.config.ts`, seluruh berkas `test/`, dan seluruh spesifikasi `e2e/` ikut diperiksa secara ketat oleh TypeScript 7 (`strict: true`):

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "lib": [
      "DOM",
      "DOM.Iterable",
      "ES2023"
    ],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ]
  },
  "include": [
    "next-env.d.ts",
    "playwright.config.ts",
    "src/**/*.ts",
    "src/**/*.tsx",
    "test/**/*.ts",
    "test/**/*.tsx",
    "e2e/**/*.ts",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts"
  ],
  "exclude": [
    "node_modules"
  ]
}
```

Kini kita melihat inti konfigurasi runner E2E di `playwright.config.ts`. Properti `webServer.command` secara eksplisit memanggil `pnpm run build && pnpm run start -- --hostname 127.0.0.1 --port 3000`, sementara `reuseExistingServer: !isCi` menjamin kebersihan environment CI:

```ts
// File: playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

const isCi = Boolean(process.env['CI']);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm run build && pnpm run start -- --hostname 127.0.0.1 --port 3000',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: !isCi,
  },
});
```

Mengapa `projects` hanya mengonfigurasi `chromium` pada contoh dasar ini? Di pipeline CI yang berjalan pada setiap pull request, menjalankan Chromium terlebih dahulu menjaga durasi umpan balik tetap singkat. Untuk rilis produksi atau jadwal nightly, Anda dapat menambahkan profil `firefox`, `webkit`, dan viewport mobile seperti `devices['Pixel 7']` tanpa mengubah isi spesifikasi test.

### Langkah 2 · Implementasi `proxy.ts`, layout, beranda, dan `not-found.tsx`

Untuk memverifikasi bahwa `proxy.ts` benar-benar mengeksekusi logika pada build terkompilasi, kita membuat fungsi `proxy` yang menyuntikkan header respons `x-nusamarket-proxy: active`:

```ts
// File: src/proxy.ts
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(_request: NextRequest) {
  const res = NextResponse.next();
  res.headers.set('x-nusamarket-proxy', 'active');
  return res;
}
```

Selanjutnya, perhatikan struktur minimal App Router yang menjadi target pengujian Playwright. `src/app/layout.tsx` menetapkan atribut bahasa `lang="id"` dan metadata halaman, `src/app/page.tsx` me-render Server Component utama NusaMarket, dan `src/app/not-found.tsx` menyajikan respons HTTP `404` yang rapi saat rute tidak ditemukan:

```tsx
// File: src/app/layout.tsx
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Modul 16 Next.js — E2E Playwright & CI Gates',
  description: 'Verifikasi production next build && next start dan budget Client JS',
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
export default function HomePage() {
  return (
    <main>
      <h1>NusaMarket · Production E2E & CI Gates (M16)</h1>
      <p>Siap diverifikasi oleh Playwright melawan next build && next start.</p>
    </main>
  );
}
```

```tsx
// File: src/app/not-found.tsx
export default function NotFoundPage() {
  return (
    <main>
      <h1>404 — Halaman Tidak Ditemukan</h1>
      <p>Rute yang Anda cari tidak tersedia di NusaMarket.</p>
    </main>
  );
}
```

Ketiga file di atas seluruhnya adalah Server Component (tanpa direktif `"use client"`). Dengan demikian, tidak ada logika interaktif maupun library tambahan yang dikirim ke browser hanya untuk me-render halaman statis maupun halaman 404.

### Langkah 3 · Menulis spesifikasi E2E production di `e2e/nusamarket-production.spec.ts`

Berkas spesifikasi E2E berikut memverifikasi dua skenario inti yang tidak dapat dijangkau oleh unit test Node.js: kontrak beranda (`HTTP 200`, header `proxy.ts`, heading `NusaMarket`, dan nol console/hydration error) serta kontrak rute yang tidak tersedia (`HTTP 404` beserta heading `404`):

```ts
// File: e2e/nusamarket-production.spec.ts
import { expect, test } from '@playwright/test';

test.describe('NusaMarket Production Build E2E', () => {
  test('mengembalikan HTTP 200, header proxy.ts, dan nol console/hydration error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    expect(response?.headers()['x-nusamarket-proxy']).toBe('active');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('NusaMarket');
    expect(errors).toEqual([]);
  });

  test('mengembalikan status HTTP 404 pada rute yang tidak tersedia', async ({ page }) => {
    const response = await page.goto('/products/tidak-ada');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('404');
  });
});
```

Perhatikan beberapa detail penting dalam implementasi ini:

- Listener `page.on('pageerror', ...)` dan `page.on('console', ...)` didaftarkan sebelum `await page.goto('/')` sehingga error awal yang terjadi saat script bundle pertama kali di-parse atau di-hydrate langsung tertangkap.
- `response?.headers()['x-nusamarket-proxy']` memakai huruf kecil karena header HTTP di Playwright dinormalisasi ke lowercase.
- `await expect(page.getByRole('heading', { level: 1 })).toContainText('NusaMarket')` memanfaatkan web-first assertion yang otomatis menunggu elemen tersedia dan sekaligus memverifikasi semantik heading `<h1>` untuk aksesibilitas dan SEO.
- Asersi `expect(errors).toEqual([])` dijalankan setelah heading halaman terkonfirmasi selesai di-render, sehingga pesan hydration mismatch yang muncul di tahap akhir hydration ikut masuk dalam evaluasi.

### Langkah 4 · Membangun skrip budget Client JS dan evaluator gate

Setelah build production selesai, `scripts/check-client-budget.mjs` memindai seluruh berkas JavaScript di dalam `.next/static/chunks`, menghitung ukuran total dalam kilobyte (pembulatan satu desimal), dan membandingkannya dengan batas `BUDGET_KB`:

```js
// File: scripts/check-client-budget.mjs
import fs from 'node:fs';
import path from 'node:path';

const chunksDir = path.resolve(process.cwd(), '.next', 'static', 'chunks');
if (!fs.existsSync(chunksDir)) {
  console.error('Folder .next/static/chunks belum ada. Jalankan pnpm run build lebih dulu.');
  process.exit(1);
}

let totalBytes = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.js')) totalBytes += fs.statSync(full).size;
  }
}
walk(chunksDir);

const totalKb = Math.round((totalBytes / 1024) * 10) / 10;
const maxKb = Number(process.env['BUDGET_KB'] ?? 1024);
console.log(`Client JS chunks total: ${totalKb} KB (budget: ${maxKb} KB)`);
if (totalKb > maxKb) {
  console.error(`Melebihi budget Client JS: ${totalKb} KB > ${maxKb} KB`);
  process.exit(1);
}
```

Jika Anda ingin menguji skrip ini secara agresif di CI, cukup lewatkan environment variable `BUDGET_KB=500` saat memanggil `pnpm run budget`. Skrip akan langsung keluar dengan exit code `1` bila total chunk melampaui angka tersebut.

Untuk merangkum seluruh sinyal kesehatan rute menjadi satu keputusan biner yang bisa dipakai ulang oleh skrip pelaporan CI maupun integrasi PR comment, `src/lib/ci-gates.ts` mendefinisikan interface `RouteGateReport` dan pure function `evaluateProductionGate`:

```ts
// File: src/lib/ci-gates.ts
export interface RouteGateReport {
  readonly status: number;
  readonly consoleErrors: readonly string[];
  readonly clientJsKb: number;
  readonly maxBudgetKb: number;
}

export function evaluateProductionGate(report: RouteGateReport): {
  readonly passed: boolean;
  readonly reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (report.status >= 400) {
    reasons.push(`Status HTTP tidak sehat: ${report.status}`);
  }
  if (report.consoleErrors.length > 0) {
    reasons.push(`Terdapat ${report.consoleErrors.length} console/hydration error.`);
  }
  if (report.clientJsKb > report.maxBudgetKb) {
    reasons.push(`Client JS ${report.clientJsKb} KB melebihi budget ${report.maxBudgetKb} KB.`);
  }
  return { passed: reasons.length === 0, reasons };
}
```

Desain yang mengumpulkan seluruh alasan kegagalan ke dalam array `reasons`—alih-alih langsung berhenti pada `if` pertama—sangat membantu developer. Dalam satu kali putaran CI, mereka langsung mengetahui apakah kegagalan disebabkan oleh status HTTP, hydration error, lonjakan bundle, atau gabungan ketiganya.

### Langkah 5 · Menguji logika gate dan `proxy.ts` secara cepat dengan Vitest

Tidak semua verifikasi harus menunggu browser Chromium menyala. Aturan evaluasi gate dan perilaku header `proxy.ts` dapat diuji dalam hitungan milidetik menggunakan Vitest dengan konfigurasi environment `node`:

```ts
// File: vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.{ts,tsx}'],
  },
});
```

```ts
// File: test/ci-gates.test.ts
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { evaluateProductionGate } from '../src/lib/ci-gates';
import { proxy } from '../src/proxy';

describe('Modul 16 Next.js — E2E Production & CI Gates', () => {
  it('menyuntikkan header x-nusamarket-proxy pada proxy.ts', () => {
    const res = proxy(new NextRequest('https://nusamarket.test/'));
    expect(res.headers.get('x-nusamarket-proxy')).toBe('active');
  });

  it('menolak rilis saat terdapat console error atau ukuran Client JS melampaui budget', () => {
    expect(
      evaluateProductionGate({
        status: 200,
        consoleErrors: [],
        clientJsKb: 180,
        maxBudgetKb: 250,
      }).passed,
    ).toBe(true);

    const failed = evaluateProductionGate({
      status: 200,
      consoleErrors: ['Hydration failed'],
      clientJsKb: 310,
      maxBudgetKb: 250,
    });
    expect(failed.passed).toBe(false);
    expect(failed.reasons.length).toBe(2);
  });
});
```

Perhatikan bagaimana modul ini mempraktikkan *defense in depth*: `test/ci-gates.test.ts` menguji `proxy.ts` secara instan di level unit, lalu `e2e/nusamarket-production.spec.ts` menguji ulang keberadaan header `x-nusamarket-proxy` di server `next start` yang sesungguhnya. Dengan cara itu, error sintaks atau regresi logika tertangkap dalam kurang dari satu detik, sementara error integrasi runtime tetap tertangkap oleh Playwright.

### Menjalankan dan menguji

Jalankan rangkaian perintah berikut di PowerShell dari dalam folder `kode/` untuk memverifikasi instalasi, build production, budget Client JS, pemeriksaan tipe, dan unit test:

```powershell
Set-Location .\kode
pnpm install --frozen-lockfile
pnpm run build
pnpm run budget
pnpm run typecheck
pnpm test
```

Jika browser Playwright sudah terpasang (`pnpm exec playwright install chromium`), Anda dapat menjalankan suite E2E melawan build production:

```powershell
pnpm run test:e2e
```

Untuk menjalankan verifikasi menyeluruh modul—mencakup `kode/`, seluruh `solusi/latihan-1..4`, pemeriksaan header `File:`, bebas UTF-8 BOM/byte NUL, kelengkapan `pnpm-lock.yaml`, serta audit konfigurasi Playwright—kembali ke folder modul lalu jalankan `uji.ps1`:

```powershell
Set-Location ..
pwsh -NoProfile -File .\kode\uji.ps1
```

Keluaran yang diharapkan untuk `pnpm run budget`, `pnpm test`, dan `uji.ps1` adalah:

```text
Client JS chunks total: 558 KB (budget: 1024 KB)

 RUN  v5.1.2 .../kode

 ✓ test/ci-gates.test.ts (2 tests) 8ms

 Test Files  1 passed (1)
      Tests  2 passed (2)

=== Menguji Modul 16 Next.js · End-to-End Testing & CI Gates ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (next build, budget, tsc --noEmit & vitest run)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Playwright Production webServer & CI Gates terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 16 Next.js).
```

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Sertakan `pnpm run typecheck` terhadap berkas `e2e/*.spec.ts` dan `playwright.config.ts` (lihat properti `include` di `kode/tsconfig.json`) agar perubahan kontrak halaman, helper, atau tipe fixture langsung terdeteksi sebagai galat tipe sebelum suite E2E dijalankan di CI. Pastikan juga seluruh job CI berjalan melawan `next build && next start` dengan `CI=true` sehingga `forbidOnly` aktif dan `reuseExistingServer` mati.

Selain kewajiban utama di atas, terapkan konvensi operasional berikut pada repository production Anda:

1. **Stratifikasi pipeline CI agar cepat dan relevan:** pisahkan *PR gate* (cepat: `typecheck`, lint, Vitest, `next build`, budget Client JS, dan E2E smoke pada alur kritis seperti katalog, 404, auth, dan checkout QRIS sandbox) dari *full matrix / nightly suite* (Chromium + Firefox + WebKit, viewport mobile lengkap, dan Lighthouse CI penuh). Strategi ini mencegah antrean CI menumpuk tanpa mengorbankan cakupan lintas browser.
2. **Pisahkan budget per kategori halaman dan pantau trennya:** nilai `BUDGET_KB` global seperti `check-client-budget.mjs` sangat bagus sebagai rem darurat, tetapi tim production sebaiknya juga mencatat tren ukuran gzip/Brotli untuk rute SEO-critical (beranda, kategori, detail produk, artikel editorial) agar tidak terjadi efek katak rebus—penambahan 15 KB per minggu yang tampak kecil sampai tiba-tiba budget habis.
3. **Jalankan visual regression di container OS terpin:** jangan membandingkan golden screenshot yang dihasilkan di macOS dengan runner Linux CI. Gunakan image Docker Playwright resmi yang versinya dikunci sama dengan versi `@playwright/test` di `package.json`, dan aktifkan `animations: 'disabled'` serta `mask` pada area volatil.
4. **Terapkan zero-error console dengan allowlist eksplisit dan teraudit:** jika ada pesan console pihak ketiga yang benar-benar tidak dapat dikendalikan (misalnya script sandbox mitra pembayaran), jangan mematikan listener `console`. Buat daftar allowlist regex sangat spesifik lengkap dengan komentar alasan bisnis dan tanggal kedaluwarsa audit.
5. **Lindungi artefak trace dan screenshot CI sesuai UU PDP:** `trace.zip` dan screenshot Playwright merekam header, cookie, request body, serta tampilan layar. Saat menguji akun uji, selalu gunakan kredensial dan data fiktif (domain `*.test`, nomor telepon dummy, NIK dummy) dan atur retensi artefak CI singkat (misalnya 7 hari) agar tidak terjadi kebocoran data sensitif.
6. **Atasi flakiness di akar masalah, bukan menaikkan `retries`:** `retries: 2` di CI hanyalah sabuk pengaman terhadap gangguan infrastruktur sesaat. Jika satu test sering lulus pada percobaan kedua, tandai untuk investigasi—hampir pasti ada race condition animasi, request backend tidak terisolasi, atau missing web-first assertion.
7. **Pelihara paritas antara unit test dan E2E:** jangan mengulang puluhan kombinasi validasi form di Playwright jika sudah tercakup tuntas oleh Vitest dan MSW 3. Biarkan Playwright fokus menguji integrasi lintas lapisan: SSR, `proxy.ts`, hydration, navigasi penuh, dan pembayaran sandbox.

## Kesalahan umum (anti-pattern)

### 1. Menjalankan Playwright melawan `next dev` dan membiarkan server lama dipakai ulang di CI

Banyak tim memasang perintah server pengembangan di konfigurasi Playwright karena merasa `next build` memakan waktu terlalu lama.

```ts
// Salah: menguji mode dev dan selalu memakai ulang server lama
export default defineConfig({
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
  },
});
```

**Akibatnya:** test sering timeout secara acak akibat kompilasi on-demand, bug prerendering dan static optimization tidak terdeteksi hingga rilis production, dan di CI server yang kebetulan tertinggal dari job sebelumnya dapat menyebabkan test berjalan terhadap kode usang.

```ts
// Benar: selalu build & start production, isolasi server di CI
const isCi = Boolean(process.env['CI']);

export default defineConfig({
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  webServer: {
    command: 'pnpm run build && pnpm run start -- --hostname 127.0.0.1 --port 3000',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: !isCi,
  },
});
```

### 2. Mengabaikan console error dan hydration mismatch selama navigasi SSR

Spec berikut terlihat rapi dan lulus di CI, tetapi sama sekali tidak mendengarkan kanal error browser.

```ts
// Salah: hanya memeriksa heading visual tanpa audit console/pageerror
test('beranda tampil', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('NusaMarket');
});
```

> [!WARNING]
> **Jebakan:** Mengabaikan console error saat E2E dapat meloloskan hydration mismatch ke production karena browser tetap me-render fallback client meski React mencetak error di console.

**Akibatnya:** halaman kehilangan manfaat SSR penuh, biaya CPU perangkat mobile melonjak, interaksi pertama pengguna menjadi lambat, dan bug perbedaan timezone atau formatting `Intl.NumberFormat('id-ID', ...)` antara server dan browser lolos ke pengguna nyata.

```ts
// Benar: pasang listener pageerror & console sebelum goto()
test('beranda sehat tanpa console/hydration error', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('NusaMarket');
  expect(errors).toEqual([]);
});
```

### 3. Memakai `waitForTimeout()` dan selector CSS rapuh alih-alih web-first assertions

Pola yang terbawa dari era tooling lama adalah menunggu secara manual dengan jeda waktu tetap lalu mencari elemen lewat class CSS internal.

```ts
// Salah: jeda manual tidak deterministik & selector terikat gaya CSS
await page.goto('/products');
await page.waitForTimeout(3000);
const title = await page.locator('.card-title.text-lg.font-bold').textContent();
expect(title).toContain('Tenun Ikat');
```

**Akibatnya:** di mesin cepat test membuang 3 detik percuma setiap iterasi; di runner CI yang sedang sibuk, 3 detik mungkin belum cukup sehingga test gagal acak. Saat desainer mengganti ukuran font menjadi `text-xl`, test ikut rusak meski perilaku fungsional tidak berubah.

```ts
// Benar: locator semantik berbasis peran ARIA + auto-waiting web-first assertion
await page.goto('/products');
await expect(
  page.getByRole('heading', { name: /Tenun Ikat/i }),
).toBeVisible();
```

### 4. Visual regression tanpa mengendalikan animasi, data dinamis, dan batas toleransi

Pengembang sering menulis snapshot mentah pada halaman penuh e-commerce yang memuat carousel promo, timer flash sale, dan tanggal dinamis.

```ts
// Salah: membiarkan animasi dan elemen dinamis merusak perbandingan piksel
await page.goto('/checkout');
await expect(page).toHaveScreenshot('checkout.png', {
  maxDiffPixelRatio: 0.2, // toleransi terlalu longgar untuk menyembunyikan diff
});
```

**Akibatnya:** jika toleransi ketat, setiap commit gagal akibat hitung mundur QRIS berubah 1 detik sehingga tim cepat bosan dan menonaktifkan test. Sebaliknya, menaikkan `maxDiffPixelRatio` ke `0.2` membuat regresi nyata—seperti hilangnya label total Rupiah atau tombol bayar yang terpotong—tetap dinyatakan lulus.

```ts
// Benar: matikan animasi, mask elemen volatil, dan jaga toleransi tetap ketat
await page.goto('/checkout');
await expect(page).toHaveScreenshot('checkout.png', {
  animations: 'disabled',
  maxDiffPixelRatio: 0.01,
  mask: [page.getByTestId('qris-expiry-countdown')],
});
```

## Di dunia nyata

Bayangkan tim engineering PT Nusa Niaga Digital bersiap merilis pembaruan besar menjelang promo akhir bulan pada platform NusaMarket (`*.nusamarket.test`). Ada tiga perubahan paralel yang digabung pada minggu yang sama: perombakan kartu ulasan editorial, penambahan timer flash-sale pada halaman detail produk, dan migrasi sebagian halaman kategori dari struktur rute lama ke App Router.

Tanpa E2E terhadap production build dan CI gates, ketiga perubahan ini sangat mudah melahirkan regresi yang lolos dari Vitest maupun tinjauan kode manual:

1. **Pembengkakan bundle Client JS diam-diam:** seorang engineer menambahkan utilitas pemrosesan tanggal pada komponen badge diskon di halaman katalog. Karena modul utilitas tersebut berada satu barrel file dengan komponen modal berbasis library eksternal, seluruh halaman katalog tiba-tiba memuat ratusan kilobyte JavaScript tambahan. Saat PR dibuka, `pnpm run budget` langsung memblokir merge dengan pesan `Melebihi budget Client JS`, sehingga tim segera memecah impor tersebut dan mempertahankan Server Component tetap murni.
2. **Hydration mismatch pada harga Rupiah dan batas waktu promo:** produk flash-sale menampilkan harga integer Rupiah yang diformat memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`—misalnya `Rp 249.000`—beserta tanggal berakhir promo. Ketika developer memanggil `new Date().toLocaleDateString('id-ID')` langsung di dalam komponen tanpa menetapkan zona waktu eksplisit `'Asia/Jakarta'`, server container (UTC) menghasilkan tanggal berbeda dibanding browser lokal (`UTC+7`) di sekitar tengah malam. Suite Playwright yang mendengarkan `console` error segera menangkap `Hydration failed` pada runner CI dan memaksa tim mengunci `timeZone: 'Asia/Jakarta'` serta menyerahkan hitung mundur ke Client island yang di-mount aman.
3. **Soft-404 dan kehilangan header `proxy.ts` pada produk yang diarsipkan:** produk musiman yang sudah ditarik dari katalog diarahkan ke URL seperti `/products/tenun-edisi-lama`. Setelah refactor layout dengan `<Suspense>`, halaman tersebut sempat mengembalikan HTTP `200 OK` dengan teks "Produk tidak ditemukan", alih-alih status `404` sesungguhnya. Di saat bersamaan, perubahan konfigurasi matcher pada `proxy.ts` sempat melewati rute detail produk tertentu sehingga header keamanan tidak terpasang. Asersi `response?.status()` dan `response?.headers()` pada `e2e/nusamarket-production.spec.ts` menangkap keduanya sebelum kode sempat menyentuh lingkungan staging maupun production.

Dari skenario di atas, Anda bisa melihat bahwa CI gates bukan sekadar formalitas birokrasi. Bagi bisnis consumer e-commerce yang mengandalkan trafik organik SEO, konversi checkout QRIS sandbox yang mulus, dan performa mobile pada jaringan seluler tidak stabil, gerbang otomatis ini menghemat waktu debugging pasca-insiden sekaligus menjaga kecepatan rilis tetap tinggi dengan rasa percaya diri.

## Latihan

Seluruh latihan berikut berpasangan dengan folder solusi mandiri di `solusi/latihan-1/` hingga `solusi/latihan-4/`. Kerjakan masing-masing fungsi terlebih dahulu secara mandiri, lalu verifikasi dengan `pnpm run typecheck` dan `pnpm test` di dalam folder latihan terkait.

1. **[Dasar] Latihan 1 · Konfigurasi Playwright `webServer` Production** ([`solusi/latihan-1/`](solusi/latihan-1/README.md))  
   Implementasikan fungsi `buildProductionWebServerConfig(isCi: boolean, port = 3000)` pada `src/playwright-webserver.ts` yang mengembalikan objek konfigurasi `webServer` Playwright berisi perintah `pnpm run build && pnpm run start -- --hostname 127.0.0.1 --port ${port}`, URL `http://127.0.0.1:${port}`, serta `reuseExistingServer: !isCi`. Uji dengan `test/playwright-webserver.test.ts` agar memastikan perilaku CI dan lokal berbeda dengan tepat.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-1` lulus dengan `reuseExistingServer` bernilai `false` saat `isCi` adalah `true` serta `command` memuat `pnpm run build` dan `pnpm run start`.

2. **[Menengah] Latihan 2 · Gerbang Console & Hydration Error** ([`solusi/latihan-2/`](solusi/latihan-2/README.md))  
   Implementasikan fungsi `findHydrationOrConsoleFailures(logs: readonly string[]): readonly string[]` pada `src/console-gate.ts` untuk menyaring pesan log browser yang mengandung indikasi `hydration`, `error`, atau `uncaught` (case-insensitive) sekaligus membiarkan log informasional biasa lolos. Lengkapi verifikasi pada `test/console-gate.test.ts`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-2` lulus; input `['info: ready', 'Hydration failed because...']` mengembalikan tepat `['Hydration failed because...']`.

3. **[Menengah] Latihan 3 · Pemeriksa Budget First Load Client JS** ([`solusi/latihan-3/`](solusi/latihan-3/README.md))  
   Implementasikan fungsi `checkFirstLoadBudget(chunkSizesBytes: readonly number[], maxKb: number): boolean` pada `src/bundle-budget.ts` yang menjumlahkan ukuran seluruh chunk dalam satuan byte, mengonversinya ke kilobyte (`sum / 1024`), lalu mengembalikan `true` jika ukuran total masih kurang dari atau sama dengan `maxKb` dan `false` jika melebihi batas.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3` lulus; total `140 KB` terhadap budget `200 KB` mengembalikan `true`, sedangkan total `230 KB` terhadap budget `200 KB` mengembalikan `false`.

4. **[Tantangan] Latihan 4 · Konverter Checklist QA Manual ke Asersi Playwright** ([`solusi/latihan-4/`](solusi/latihan-4/README.md))  
   Implementasikan fungsi `mapManualCheckToAssertion(check: 'status-404' | 'no-console-error' | 'proxy-header'): string` pada `src/qa-to-e2e.ts` menggunakan `switch` exhaustif yang memetakan masing-masing item checklist QA manual menjadi ekspresi asersi Playwright yang presisi (`expect(response?.status()).toBe(404)`, `expect(consoleErrors).toEqual([])`, dan `expect(response?.headers()['x-nusamarket-proxy']).toBe('active')`).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4` lulus dengan ketiga cabang union type tertangani tanpa `any` serta seluruh string asersi terverifikasi.

## Ringkasan

- Menjalankan Playwright melawan `next build && next start` menutup celah besar antara unit test Node.js dan perilaku production: prerendering statis, minifikasi, eksekusi `proxy.ts`, header keamanan, serta status HTTP SSR.
- Konfigurasi `playwright.config.ts` wajib membedakan mode CI dan lokal melalui `reuseExistingServer: !isCi`, `forbidOnly: isCi`, `retries: isCi ? 2 : 0`, dan `trace: 'on-first-retry'` dengan binding loopback `127.0.0.1`.
- Listener `page.on('pageerror', ...)` dan `page.on('console', ...)` harus dipasang sebelum `page.goto()` agar hydration mismatch dan runtime error yang tertutupi fallback UI tetap menggagalkan pipeline.
- Pengujian `response?.status()` memastikan rute yang tidak dikenal benar-benar mengembalikan HTTP `404` (bukan soft-404 `200 OK`) dan `response?.headers()` memastikan header `proxy.ts` aktif di build terkompilasi.
- Visual regression testing hanya dapat diandalkan jika dijalankan pada environment container OS terpin dengan `animations: 'disabled'`, `mask` pada elemen volatil, serta toleransi `maxDiffPixelRatio` yang ketat.
- CI gates menggabungkan `tsc --noEmit` (mencakup `e2e/*.spec.ts` dan `playwright.config.ts`), unit test Vitest, skrip anggaran Client JS (`scripts/check-client-budget.mjs`), serta evaluator murni `evaluateProductionGate` dalam urutan *fail fast*.
- Migrasi dari Pages Router legacy (`_error.tsx`, `getInitialProps`, `middleware.ts`, CSP statis Nginx, dan QA manual) paling aman dilakukan secara bertahap dengan jaring pengaman Playwright di rute paling kritis terlebih dahulu.

## Referensi resmi

- [Playwright Documentation — Web Server & CI](https://playwright.dev/docs/test-webserver)
- [Playwright Documentation — Visual Comparisons](https://playwright.dev/docs/test-snapshots)
- [Next.js Docs — Testing with Playwright](https://nextjs.org/docs/app/guides/testing/playwright)
- [Next.js Docs — `proxy.ts` File Convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [web.dev — Core Web Vitals](https://web.dev/articles/vitals)
- [Vitest Documentation — Configuration & CLI](https://vitest.dev/config/)

## Checkpoint capstone

- [x] Suite Playwright E2E melawan build production (`next build && next start`) lengkap beserta pemeriksaan status HTTP, `proxy.ts`, dan console bebas hydration error disiapkan pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).
- [ ] Jalankan `pnpm run budget` dengan ambang `BUDGET_KB` yang lebih ketat (misalnya `600`) pada proyek Anda untuk mengevaluasi seberapa ramping chunk Client JS setelah perubahan fitur.
- [ ] Tambahkan minimal satu visual snapshot deterministik (`animations: 'disabled'` + `mask` pada data dinamis) untuk halaman katalog produk atau ringkasan checkout QRIS sandbox (`BR-02`, `BR-03`).

---

← [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [17 · Error handling, observability & monitoring web](../17-error-handling-observability-dan-monitoring-web/README.md) →
