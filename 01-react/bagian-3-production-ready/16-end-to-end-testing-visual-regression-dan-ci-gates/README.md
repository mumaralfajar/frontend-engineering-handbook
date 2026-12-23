# Modul 16 · End-to-end testing, visual regression & CI gates

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md), [Playwright](../../../05-lampiran/glosarium.md#playwright), [Page Object Model](../../../05-lampiran/glosarium.md#page-object-model), [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget), Node.js `>= 26`, dan pnpm `>= 10`

Unit test dan simulasi DOM ringan seperti happy-dom atau jsdom tidak menjalankan CSS layout engine nyata, pemuatan web font browser, manajemen fokus keyboard aktual, maupun hasil bundling production yang sudah mengalami minifikasi dan code splitting. Di titik inilah [Playwright](../../../05-lampiran/glosarium.md#playwright) menutup celah paling atas piramida pengujian: memastikan alur operasional kritis **AntreRapi Console** berjalan utuh di Chromium nyata terhadap build production (`vite preview`), menjaga regresi tampilan lewat visual snapshot comparison, mengaudit kepatuhan [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA memakai `@axe-core/playwright`, serta mengunci ukuran aset JavaScript dan CSS di CI melalui [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget).

Modul ini membedah arsitektur **Playwright 1.66** ([Page Object Model](../../../05-lampiran/glosarium.md#page-object-model), `storageState` berbasis sesi aman [HttpOnly cookie](../../../05-lampiran/glosarium.md#httponly-cookie) dari [BFF](../../../05-lampiran/glosarium.md#bff), dan [web-first assertions](../../../05-lampiran/glosarium.md#web-first-assertions) bebas `waitForTimeout`), mocking jaringan deterministik (`route.fulfill` dan HAR), stabilisasi visual regression snapshot, kebijakan automated accessibility gate `@axe-core/playwright`, serta skrip fail-fast budget ukuran bundle `gzip` di pipeline CI.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengonfigurasi **Playwright 1.66** (`playwright.config.ts`) melawan hasil build production `vite preview` lengkap dengan eksekusi paralel, penguncian `forbidOnly`, retry terkendali di CI, dan perekaman `trace: 'on-first-retry'`.
2. Merancang abstraksi **Page Object Model (POM)** berbasis locator aksesibel (`getByRole`, `getByLabel`) serta menerapkan **web-first assertions** (`await expect(locator).toBeVisible()`, `toHaveText()`) tanpa `waitForTimeout`.
3. Mengonstruksi `storageState` autentikasi ulang untuk skenario multi-tenant (`OWNER`, `ADMIN`, `STAFF`) dengan memisahkan cookie sesi `HttpOnly` dari preferensi UI non-rahasia di `localStorage`.
4. Mengintersep request jaringan memakai `page.route` dan `route.fulfill` (serta memahami opsi HAR) agar pengujian E2E deterministik, termasuk simulasi error `409 Conflict`, lalu memverifikasi visual snapshot dan audit `@axe-core/playwright`.
5. Membangun **CI bundle budget gate** (`scripts/check-bundle-budget.mjs`) yang mengukur ukuran kompresi `gzip` setiap chunk JS dan total CSS pada `dist/assets/` serta menggagalkan pull request apabila ambang batas terlampaui.
6. Men-debug kegagalan E2E yang flaky, drift piksel snapshot, maupun pelanggaran kontras warna WCAG di CI dengan memanfaatkan trace viewer, diff visual, dan pemisahan gate fail-fast.

---

## Konsep

```mermaid
flowchart LR
    A["Build Production (vite build)"] --> B["Bundle Budget Gate (gzip CI)"]
    B --> C["vite preview (127.0.0.1:4173)"]
    C --> D["Playwright Worker (POM + route.fulfill)"]
    D --> E["Visual Snapshot & AxeBuilder WCAG Gate"]
    E --> F["Deploy Ready / Artifact Trace"]
```

Diagram di atas menerapkan prinsip **fail-fast pipeline**: gate murah (typecheck, unit test, build production, bundle budget) berjalan sebelum proses browser Chromium dinyalakan, sehingga PR yang melampaui anggaran ukuran aset langsung ditolak dalam hitungan detik.

### Masalah yang diselesaikan

Suite di atas `happy-dom` atau `jsdom` (Modul 15) cepat, tetapi hanya mengemulasi sebagian spesifikasi DOM di Node.js. Tiga kelas bug production tidak mungkin tertangkap di sana:

1. **Bug layout dan CSS nyata:** Simulasi DOM tidak menghitung box model, Grid/Flexbox wrapping, overflow clipping, maupun stacking context `z-index`. Tombol `Check-in AR-101` bisa lulus `userEvent.click()` di unit test meski di layar tablet kasir sesungguhnya tertutup banner sticky.
2. **Bug aksesibilitas visual:** Rasio kontras warna WCAG bergantung pada cascade CSS akhir, opacity, latar belakang turunan, dan state `:focus-visible`. Simulasi DOM tidak bisa memastikan apakah teks `.success-banner` memenuhi kontras minimal 4.5:1.
3. **Bug bundling dan runtime:** `vite dev` menyajikan modul ES tanpa minifikasi, sedangkan production berjalan dari hasil bundling di `dist/assets/`. Kesalahan urutan CSS antar-chunk atau resolusi dynamic import hanya muncul saat artifact production di-load browser nyata.

Di sisi lain, suite end-to-end (E2E) tradisional sering ditinggalkan karena selector CSS/XPath rapuh, jeda statis `sleep(3000)` yang lambat sekaligus flaky saat CPU CI padat, dan ketergantungan pada server backend staging bersama yang datanya terus berubah. Tanpa gate otomatis untuk ukuran bundle dan aksesibilitas, penambahan satu library besar bisa menggandakan beban muat awal secara diam-diam.

### 1. Menguji build production dan arsitektur isolasi Playwright 1.66

Server `vite dev` melayani HMR dan transformasi per-request tanpa bundling penuh, sedangkan `vite preview` melayani output `dist/` hasil build production Vite 8 (minifikasi, tree-shaking, code splitting). Menjalankan E2E terhadap `vite preview` memastikan yang kita uji adalah artifact yang benar-benar akan di-deploy.

Playwright memisahkan runtime menjadi **`Browser` → `BrowserContext` → `Page`**. Satu proses Chromium cukup dinyalakan sekali, lalu setiap test memperoleh `BrowserContext` baru yang ringan dan terisolasi penuh (cookie jar, `localStorage`, `sessionStorage`, dan cache terpisah). Dengan `fullyParallel: true`, spec berjalan paralel lintas worker OS. Tiga opsi penting di CI:

- **`forbidOnly: isCi`:** Menolak PR yang tidak sengaja menyisakan `test.only(...)`.
- **`retries: isCi ? 2 : 0`:** Kegagalan lokal langsung terlihat, sementara retry terbatas di CI memisahkan error infrastruktur sesaat dari regresi deterministik.
- **`trace: 'on-first-retry'`:** Test yang langsung lulus tetap cepat dan hemat ruang, sedangkan test yang gagal dan diulang otomatis menghasilkan `trace.zip` (snapshot DOM per aksi, network waterfall, console log, dan error stack).

### 2. Page Object Model (POM) dan hierarki locator aksesibel

**Page Object Model (POM)** memisahkan *niat bisnis test* dari *detail interaksi DOM*. Jika tombol `Check-in AR-101` berpindah dari `<li>` ke baris tabel, kita cukup menyunting satu metode di `BookingConsolePage` alih-alih puluhan file spec.

Prioritaskan locator berbasis kontrak pengguna dan [ARIA](../../../05-lampiran/glosarium.md#aria): `getByRole('button', { name: 'Check-in AR-101' })`, `getByLabel(...)`, dan `getByRole('heading', { name: /AntreRapi Console/ })`. Cara ini sekaligus menguji apakah elemen dikenali screen reader. Gunakan `data-testid` hanya sebagai kontrak cadangan untuk data dinamis yang sulit dibedakan lewat role, seperti badge status `data-testid="e2e-status-AR-101"`.

Jaga POM tetap ramping dan terpisah per fitur (`BookingConsolePage`, `ScheduleCalendarPage`, `AuthLoginPage`). Biarkan POM menangani navigasi, aksi domain, dan sinkronisasi transisi halaman dasar, sementara assertion akhir skenario tetap terbaca di file `.spec.ts`.

### 3. Web-first assertions dan eliminasi `waitForTimeout`

Sebelum `.click()`, Playwright otomatis menjalankan *actionability checks*: elemen terpasang di DOM, terlihat, posisinya stabil, enabled, dan menerima pointer event. Prinsip polling reaktif yang sama berlaku pada **web-first assertions**:

```typescript
// Salah: membaca nilai sekali (rawan race condition)
const text = await page.getByTestId('e2e-status-AR-101').textContent();
expect(text).toBe('CHECKIN');

// Benar: polling reaktif hingga kondisi terpenuhi atau timeout
await expect(page.getByTestId('e2e-status-AR-101')).toHaveText('CHECKIN');
```

Hindari `await page.waitForTimeout(3000)`: saat aksi selesai dalam 80 ms ia membuang 2.920 ms, dan saat CI lambat (3.200 ms) test tetap gagal. Selalu tunggu sinyal yang dapat diamati pengguna—status berubah, spinner hilang, atau tombol kembali aktif.

### 4. Autentikasi ulang dengan `storageState` dan keamanan multi-tenant

Pada **AntreRapi Console**, hampir semua halaman berada di balik autentikasi tenant (`salon-melati.antrerapi.test`, `klinik-sehat.antrerapi.test`) dengan role `OWNER`, `ADMIN`, atau `STAFF`. Mengulang alur login UI pada puluhan spec akan membuang waktu CI.

Playwright **`storageState`** menyimpan snapshot sesi dalam dua bagian: `cookies` (cookie beserta flag `httpOnly`, `secure`, `sameSite`) dan `origins` (`localStorage` per origin). Pada arsitektur BFF produksi, sesi disimpan di cookie `HttpOnly` agar tak terbaca JavaScript (`document.cookie`), sedangkan `localStorage` hanya memuat preferensi UI non-rahasia (`{ tenantSlug, role }`). Jangan pernah menaruh JWT mentah, refresh token, atau rahasia tenant di `localStorage` maupun URL.

Di pipeline penuh, pisahkan satu *setup project* yang login sekali menggunakan akun uji sintetis non-production, simpan hasilnya ke `.auth/<role>.json` (wajib masuk `.gitignore`), lalu gunakan ulang lewat `use: { storageState }` agar skenario RBAC berjalan paralel tanpa saling menimpa sesi.

### 5. Network mocking deterministik: `page.route`, `route.fulfill`, dan HAR

Bergantung pada server staging bersama untuk setiap PR frontend membuat suite rentan error pihak lain dan menyulitkan reproduksi kasus tepi seperti `409 Conflict`. Playwright menyediakan `page.route(urlPattern, handler)` langsung di lapisan protokol browser:

```mermaid
sequenceDiagram
    participant App as React App (Chromium)
    participant Router as Playwright page.route
    participant API as Real Backend (Tidak Dipanggil)

    App->>Router: fetch('/v1/bookings')
    Router-->>App: route.fulfill(200 JSON items)
    Note over App,API: Request tidak keluar ke internet atau staging
    App->>App: Render AR-101 & AR-102 + update UI
```

Dengan **`route.fulfill()`**, kita mengendalikan status HTTP, header, dan payload JSON langsung di spec—ideal untuk menguji jalur normal (`200`), konflik check-in ganda (`409 Conflict`), maupun error server (`500`/`503`/`route.abort()`). Untuk payload besar yang sudah direkam dari staging, gunakan `page.routeFromHAR(...)`.

| Strategi jaringan E2E | Determinisme | Kecepatan | Kedekatan kontrak | Risiko drift |
|---|---|---|---|---|
| `page.route` + `route.fulfill` | Sangat tinggi | Sangat cepat | Sedang | Sedang |
| `page.routeFromHAR` | Tinggi | Cepat | Tinggi saat direkam | Tinggi jika jarang diperbarui |
| Full staging backend | Rendah–sedang | Lambat | Sangat tinggi | Rendah |

Kombinasikan keduanya: PR gate memakai mock deterministik agar cepat dan stabil, sementara *smoke test* terjadwal pasca-deploy staging memverifikasi kontrak API nyata. Ingat bahwa di Playwright, handler `page.route` yang **didaftarkan paling akhir** dievaluasi lebih dulu.

### 6. Visual regression testing dan determinisme rendering piksel

`await expect(page).toHaveScreenshot('booking-console.png')` menangkap gambar halaman nyata dan membandingkannya piksel demi piksel terhadap baseline PNG (dibuat/diperbarui dengan `--update-snapshots`). Saat terjadi perbedaan, Playwright menghasilkan gambar `expected`, `actual`, dan `diff`.

Sumber false positive utama adalah perbedaan antialiasing font lintas OS (Windows ClearType, macOS Core Text, Linux FreeType), GPU rendering, animasi CSS, serta data dinamis. Kendalikan dengan empat langkah:

- Jalankan perbandingan snapshot di container Docker Linux Playwright dengan versi tetap.
- Stabilkan halaman: `animations: 'disabled'`, `mask` area dinamis (jam/ID acak), atau bekukan waktu lewat `page.clock`.
- Pertahankan toleransi piksel ketat (`0`–`0.01`); toleransi longgar menyembunyikan bug UI nyata.
- Gunakan `locator.screenshot()` untuk komponen kritis bila halaman sangat panjang.

### 7. Automated accessibility gate dengan `@axe-core/playwright`

`new AxeBuilder({ page }).analyze()` menyuntikkan mesin axe-core ke Chromium yang sudah me-render halaman utuh sehingga mampu mengecek kontras warna aktual, accessible name tombol/input, hierarki heading, serta validitas atribut ARIA terhadap standar [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA.

Untuk gate CI yang pragmatis, gunakan pola *fail-closed*: blokir pelanggaran **`critical`**, **`serious`**, serta temuan tanpa `impact` (`!v.impact`), sambil melacak `moderate` dan `minor` sebagai utang teknis. Pada modul baru seperti ini, targetnya `expect(axeResult.violations).toEqual([])`. Tetap ingat bahwa alat otomatis hanya menangkap sekitar 30–57% masalah WCAG; urutan fokus keyboard, kejelasan pengumuman `aria-live`, dan ergonomi navigasi tetap memerlukan verifikasi keyboard dan audit manual berkala.

### 8. CI bundle budget gate dan dampaknya ke metrik LCP

Aset JavaScript terkompresi (`gzip`/Brotli) tetap harus di-decompress, di-parse, dan dieksekusi di main thread. Di ponsel Android kelas menengah, tambahan 150 KB JS `gzip` bisa memperburuk **[LCP](../../../05-lampiran/glosarium.md#lcp)** dan INP secara nyata. Karena itu `scripts/check-bundle-budget.mjs` memeriksa `gzipSync` langsung dari `dist/assets/` dengan batas berlapis: `95 KB` per chunk JS, `120 KB` total JS, dan `25 KB` total CSS. Jika ada pelanggaran, skrip keluar dengan kode `1` dan membatalkan PR sebelum job E2E yang mahal dijalankan. Untuk monorepo multi-app besar, pola serupa bisa ditingkatkan memakai `size-limit`.

### Legacy Bridge Note

Codebase lama kerap memakai **Selenium** atau **Cypress** generasi awal dengan jeda statis, selector rapuh, dan **token JWT di `localStorage`**:

```typescript
// Pseudo-code, tidak untuk dijalankan
await driver.sleep(3000);
await driver.executeScript("localStorage.setItem('auth_token', 'eyJhbGciOi...')");
await driver.findElement(By.css('.panel > ul > li:nth-child(1) > .btn-submit')).click();
```

Pola ini lambat, flaky, dan memperbesar risiko pencurian token via XSS (terlebih bila berdekatan dengan `dangerouslySetInnerHTML` tanpa sanitasi). Berikut perbandingannya dengan **Playwright 1.66**:

| Aspek | Legacy (Selenium / Cypress awal) | Modern (Playwright 1.66) |
|---|---|---|
| Strategi menunggu | `Thread.sleep` / `cy.wait(ms)` statis | Auto-waiting & web-first assertions |
| Isolasi test | Berbagi sesi atau mahal di-restart | `BrowserContext` terisolasi per test |
| Autentikasi ulang | Token JWT mentah di `localStorage` | `storageState` (`HttpOnly` cookie BFF + pref UI) |
| Network mocking | Bergantung staging bersama | `page.route` / `route.fulfill` & HAR |
| Diagnostik gagal | Screenshot statis | Trace Viewer interaktif |

Migrasikan secara bertahap: hentikan penambahan spec baru di tool lama, pindahkan alur paling kritis ke Playwright bersama bundle budget gate, lalu hapus ketergantungan token `localStorage` saat backend beralih ke sesi BFF `HttpOnly`.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m16-e2e-ci-gates`) berisi aplikasi React 19.3 + Vite 8 + TypeScript 7.0 strict, konfigurasi **Playwright 1.66**, Page Object Model, spec E2E lengkap dengan `route.fulfill` + visual snapshot + `@axe-core/playwright`, skrip bundle budget `gzip`, serta unit test Vitest 5 untuk memverifikasi fungsi domain CI gates.

### Langkah 1 · Memahami dependensi dan script pipeline (`package.json`)

Buka `kode/package.json` untuk melihat bagaimana seluruh tahap pengujian dirangkai dalam script npm/pnpm: `build`, `preview`, `typecheck`, `test`, `budget`, dan `test:e2e`. Perhatikan penggunaan flag `--strictPort` pada `vite preview` agar Playwright tidak terhubung secara keliru ke aplikasi lain yang kebetulan sudah menempati port `4173`.

```json
{
  "name": "antrerapi-m16-e2e-ci-gates",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1 --port 4173 --strictPort",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "budget": "node scripts/check-bundle-budget.mjs",
    "test:e2e": "playwright test"
  },
  "dependencies": {
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@axe-core/playwright": "4.14.1",
    "@playwright/test": "1.66.0",
    "@testing-library/dom": "10.4.2",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.15",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@vitejs/plugin-react": "6.3.1",
    "happy-dom": "21.0.4",
    "typescript": "7.0.2",
    "vite": "8.4.2",
    "vitest": "5.1.2"
  }
}
```

Pastikan pula konfigurasi `tsconfig.json` mencakup folder `e2e` dan `playwright.config.ts` agar kode pengujian ikut diperiksa oleh `tsc --noEmit` dalam mode strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`).

### Langkah 2 · Mengonfigurasi Playwright melawan build production (`playwright.config.ts`)

Perhatikan bahwa `webServer.command` di bawah ini secara eksplisit menjalankan `pnpm run build && pnpm run preview`. Dengan demikian, setiap kali suite E2E berjalan di CI, Playwright otomatis memastikan aset production di `dist/` tersedia dan di-serve di `http://127.0.0.1:4173`, sambil melarang `reuseExistingServer` di CI agar tidak tercemar proses lokal yang tertinggal.

```typescript
// File: playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

const isCi = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.['CI'],
);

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
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm run build && pnpm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !isCi,
  },
});
```

Penggunaan `(globalThis as ...).process?.env?.['CI']` menjaga file konfigurasi tetap lolos pemeriksaan TypeScript strict tanpa mewajibkan `@types/node` hanya demi membaca satu variabel lingkungan.

### Langkah 3 · Meninjau komponen target dan kontrak aksesibilitas (`src/app.tsx`)

Komponen `App` di `kode/src/app.tsx` sengaja dirancang agar memiliki kontrak interaksi yang bersih untuk POM: heading utama `<h1>`, region `<section aria-labelledby="e2e-board-heading">`, tombol berlabel eksplisit `Check-in AR-101` yang otomatis `disabled` setelah status berubah menjadi `CHECKIN`, `data-testid` terukur untuk badge status, serta live region `role="status"` yang mengumumkan hasil check-in ke screen reader. Perhatikan juga penggunaan `AbortController` saat melakukan `fetch('/v1/bookings')` agar request dibatalkan rapi saat komponen di-unmount.

```tsx
// File: src/app.tsx
import { useEffect, useState } from 'react';

interface BookingRow {
  id: string;
  customerName: string;
  status: 'MENUNGGU' | 'CHECKIN';
}

const INITIAL_ROWS: readonly BookingRow[] = [
  { id: 'AR-101', customerName: 'Ayu Lestari', status: 'MENUNGGU' },
  { id: 'AR-102', customerName: 'Budi Santoso', status: 'MENUNGGU' },
];

export function App() {
  const [rows, setRows] = useState<readonly BookingRow[]>(INITIAL_ROWS);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/v1/bookings', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const payload = (await res.json()) as { items?: BookingRow[] };
        if (Array.isArray(payload.items) && payload.items.length > 0) {
          setRows(payload.items);
        }
      })
      .catch(() => {
        // Fallback ke INITIAL_ROWS saat mode offline atau unit test komponen murni.
      });
    return () => controller.abort();
  }, []);

  function handleCheckin(id: string) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, status: 'CHECKIN' } : row)),
    );
    setAnnouncement(`Pelanggan ${id} berhasil check-in.`);
  }

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 16 E2E &amp; CI Gates</h1>
      </header>
      <main>
        <section className="panel" aria-labelledby="e2e-board-heading">
          <h2 id="e2e-board-heading">Antrean Outlet</h2>
          <ul>
            {rows.map((row) => (
              <li key={row.id}>
                <strong>{row.id}</strong> — {row.customerName} ·{' '}
                <span data-testid={`e2e-status-${row.id}`}>{row.status}</span>{' '}
                <button
                  type="button"
                  disabled={row.status === 'CHECKIN'}
                  onClick={() => handleCheckin(row.id)}
                >
                  Check-in {row.id}
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className={announcement ? 'success-banner' : undefined}>
            {announcement}
          </p>
        </section>
      </main>
    </div>
  );
}
```

Styling pendukung pada `src/styles.css` menerapkan kontras warna tinggi (`#0f172a` di atas `#f8fafc` dan `#14532d` di atas `#f0fdf4` untuk `.success-banner`) serta outline fokus `:focus-visible` tegas agar lulus audit aksesibilitas `@axe-core/playwright`.

### Langkah 4 · Membangun logika domain CI gates (`src/domain/ci-gates.ts`)

Seluruh kebijakan gate CI diisolasi sebagai fungsi murni (pure functions) di `src/domain/ci-gates.ts` supaya mudah diuji sangat cepat lewat Vitest tanpa harus menyalakan browser. Tiga fungsi utamanya mencakup evaluasi batas bundle `gzip`, pembangun `storageState` aman berbasis cookie `HttpOnly`, serta penyaring pelanggaran Axe yang memblokir dampak `critical`, `serious`, atau kosong (fail-closed).

```typescript
// File: src/domain/ci-gates.ts
export interface AssetSizeEntry {
  file: string;
  gzipBytes: number;
}

export interface BudgetEvaluation {
  passed: boolean;
  maxGzipBytes: number;
  oversizedAssets: readonly AssetSizeEntry[];
}

export function evaluateBundleBudget(
  assets: readonly AssetSizeEntry[],
  maxGzipBytes = 95 * 1024,
): BudgetEvaluation {
  const oversizedAssets = assets.filter((asset) => asset.gzipBytes > maxGzipBytes);
  return {
    passed: oversizedAssets.length === 0,
    maxGzipBytes,
    oversizedAssets,
  };
}

export function buildPlaywrightStorageState({
  origin,
  tenantSlug,
  role,
}: {
  origin: string;
  tenantSlug: string;
  role: 'OWNER' | 'ADMIN' | 'STAFF';
}) {
  const parsedOrigin = new URL(origin);
  return {
    cookies: [
      {
        name: 'antrerapi_bff_session',
        value: 'e2e-session-placeholder',
        domain: parsedOrigin.hostname,
        path: '/',
        httpOnly: true,
        secure: parsedOrigin.protocol === 'https:',
        sameSite: 'Lax' as const,
      },
    ],
    origins: [
      {
        origin: parsedOrigin.origin,
        localStorage: [
          {
            name: 'antrerapi-e2e-prefs',
            value: JSON.stringify({ tenantSlug, role }),
          },
        ],
      },
    ],
  };
}

export interface AxeViolationSummary {
  id: string;
  impact?: 'minor' | 'moderate' | 'serious' | 'critical' | null;
}

export function evaluateA11yGate(violations: readonly AxeViolationSummary[]): {
  passed: boolean;
  blockingIds: readonly string[];
} {
  const blockingIds = violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious' || !v.impact)
    .map((v) => v.id);
  return {
    passed: blockingIds.length === 0,
    blockingIds,
  };
}
```

Perhatikan detail `secure: parsedOrigin.protocol === 'https:'` dan `httpOnly: true`: ketika dijalankan lokal pada `http://127.0.0.1:4173`, browser tetap mau mengirim cookie uji, sedangkan saat diarahkan ke origin HTTPS seperti staging `https://salon-melati.antrerapi.test`, flag `Secure` otomatis aktif.

### Langkah 5 · Merancang Page Object Model (`e2e/pages/booking-console.page.ts`)

Class `BookingConsolePage` merangkum dua alur utama pengguna: membuka halaman konsol dan memastikan heading terlihat, lalu menekan tombol check-in booking tertentu sambil menunggu pengumuman `role="status"` memuat ID booking tersebut.

```typescript
// File: e2e/pages/booking-console.page.ts
import { expect, type Page } from '@playwright/test';

export class BookingConsolePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/');
    await expect(this.page.getByRole('heading', { name: /AntreRapi Console/ })).toBeVisible();
  }

  async checkin(bookingId: string) {
    await this.page.getByRole('button', { name: `Check-in ${bookingId}` }).click();
    await expect(this.page.getByRole('status')).toContainText(bookingId);
  }
}
```

### Langkah 6 · Menulis spec E2E, route mock, visual snapshot, dan audit Axe (`e2e/booking-console.spec.ts`)

Spec berikut menyatukan seluruh konsep modul: mengintersep `**/v1/bookings` sebelum `goto()` dipanggil (urutan ini wajib agar request awal saat mount tidak lolos sebelum handler terpasang), menjalankan aksi melalui POM, memverifikasi teks status menggunakan web-first assertion, membandingkan screenshot halaman penuh, dan menutup dengan gate `@axe-core/playwright`.

```typescript
// File: e2e/booking-console.spec.ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { BookingConsolePage } from './pages/booking-console.page.ts';

test('check-in E2E dengan network route mock, visual snapshot, dan gate WCAG axe-core', async ({
  page,
}) => {
  await page.route('**/v1/bookings', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          { id: 'AR-101', customerName: 'Ayu Lestari', status: 'MENUNGGU' },
          { id: 'AR-102', customerName: 'Budi Santoso', status: 'MENUNGGU' },
        ],
      }),
    }),
  );

  const consolePage = new BookingConsolePage(page);
  await consolePage.goto();
  await consolePage.checkin('AR-101');

  await expect(page.getByTestId('e2e-status-AR-101')).toHaveText('CHECKIN');
  await expect(page).toHaveScreenshot('booking-console.png');

  const axeResult = await new AxeBuilder({ page }).analyze();
  expect(axeResult.violations).toEqual([]);
});
```

### Langkah 7 · Mengunci ukuran asset dengan skrip CI bundle budget (`scripts/check-bundle-budget.mjs`)

Skrip Node murni tanpa dependency eksternal ini membaca `dist/assets/`, menghitung ukuran `gzip` memakai modul bawaan `node:zlib`, mencetak laporan ukuran setiap chunk JS, total JS, dan total CSS, lalu keluar dengan status `1` jika ada ambang batas yang dilampaui.

```javascript
// File: scripts/check-bundle-budget.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const MAX_CHUNK_JS_GZIP_BYTES = 95 * 1024;
const MAX_TOTAL_JS_GZIP_BYTES = 120 * 1024;
const MAX_TOTAL_CSS_GZIP_BYTES = 25 * 1024;

const assetsDir = join(process.cwd(), 'dist', 'assets');
const assetFiles = readdirSync(assetsDir);
const jsFiles = assetFiles.filter((file) => file.endsWith('.js'));
const cssFiles = assetFiles.filter((file) => file.endsWith('.css'));

if (jsFiles.length === 0) {
  throw new Error('Tidak ditemukan berkas JS hasil build di dist/assets.');
}

let hasViolation = false;
let totalJsGzip = 0;
let totalCssGzip = 0;

for (const file of jsFiles) {
  const gzipBytes = gzipSync(readFileSync(join(assetsDir, file))).length;
  totalJsGzip += gzipBytes;
  console.log(
    `Bundle JS ${file}: ${(gzipBytes / 1024).toFixed(2)} KB gzip (batas ${(MAX_CHUNK_JS_GZIP_BYTES / 1024).toFixed(0)} KB)`,
  );
  if (gzipBytes > MAX_CHUNK_JS_GZIP_BYTES) {
    hasViolation = true;
  }
}

for (const file of cssFiles) {
  const gzipBytes = gzipSync(readFileSync(join(assetsDir, file))).length;
  totalCssGzip += gzipBytes;
}

console.log(
  `Total JS: ${(totalJsGzip / 1024).toFixed(2)} KB gzip (batas ${(MAX_TOTAL_JS_GZIP_BYTES / 1024).toFixed(0)} KB) | Total CSS: ${(totalCssGzip / 1024).toFixed(2)} KB gzip (batas ${(MAX_TOTAL_CSS_GZIP_BYTES / 1024).toFixed(0)} KB)`,
);

if (totalJsGzip > MAX_TOTAL_JS_GZIP_BYTES || totalCssGzip > MAX_TOTAL_CSS_GZIP_BYTES) {
  hasViolation = true;
}

if (hasViolation) {
  console.error('Gagal: ukuran bundle melampaui anggaran CI.');
  process.exit(1);
}
console.log('LULUS: seluruh bundle JS & CSS memenuhi anggaran ukuran CI.');
```

### Langkah 8 · Memverifikasi logika gate dan UI dengan Vitest (`test/ci-gates.test.tsx`)

Sebelum masuk ke eksekusi browser penuh, test di `test/ci-gates.test.tsx` memastikan ketiga fungsi domain CI gate dan alur klik tombol check-in yang menjadi target POM sudah berperilaku benar.

```tsx
// File: test/ci-gates.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import {
  buildPlaywrightStorageState,
  evaluateA11yGate,
  evaluateBundleBudget,
} from '../src/domain/ci-gates.ts';

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ items: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('Modul 16 · E2E Gates, StorageState & Bundle Budget', () => {
  it('mengevaluasi anggaran ukuran bundle gzip CI', () => {
    expect(
      evaluateBundleBudget([{ file: 'index.js', gzipBytes: 68 * 1024 }], 95 * 1024).passed,
    ).toBe(true);

    const over = evaluateBundleBudget([{ file: 'heavy.js', gzipBytes: 140 * 1024 }], 95 * 1024);
    expect(over.passed).toBe(false);
    expect(over.oversizedAssets[0]?.file).toBe('heavy.js');
  });

  it('membangun Playwright storageState dan memblokir pelanggaran a11y critical/serious', () => {
    const state = buildPlaywrightStorageState({
      origin: 'http://127.0.0.1:4173',
      tenantSlug: 'salon-melati.antrerapi.test',
      role: 'OWNER',
    });
    expect(state.cookies[0]?.name).toBe('antrerapi_bff_session');
    expect(state.cookies[0]?.httpOnly).toBe(true);
    expect(state.origins[0]?.localStorage[0]?.name).toBe('antrerapi-e2e-prefs');

    const gate = evaluateA11yGate([
      { id: 'color-contrast', impact: 'serious' },
      { id: 'region', impact: 'moderate' },
    ]);
    expect(gate.passed).toBe(false);
    expect(gate.blockingIds).toEqual(['color-contrast']);
  });

  it('menjalankan alur check-in UI yang ditargetkan oleh Page Object Model E2E', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));
    expect(screen.getByTestId('e2e-status-AR-101').textContent).toBe('CHECKIN');
    expect(screen.getByRole('status').textContent).toContain('AR-101 berhasil check-in');
  });
});
```

### Menjalankan dan menguji

Jalankan rangkaian pemeriksaan modul melalui PowerShell dari direktori `kode/`:

```powershell
cd 01-react/bagian-3-production-ready/16-end-to-end-testing-visual-regression-dan-ci-gates/kode
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm run budget
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Untuk menjalankan suite E2E browser Chromium penuh secara lokal (memerlukan unduhan binary Chromium sekali dan pembuatan baseline visual pada run pertama):

```powershell
pnpm exec playwright install chromium
pnpm exec playwright test --update-snapshots
pnpm run test:e2e
```

Keluaran yang diharapkan dari `pnpm run budget`:

```text
Bundle JS index-Dqg7OSOu.js: 66.73 KB gzip (batas 95 KB)
Total JS: 66.73 KB gzip (batas 120 KB) | Total CSS: 0.36 KB gzip (batas 25 KB)
LULUS: seluruh bundle JS & CSS memenuhi anggaran ukuran CI.
```

Keluaran yang diharapkan dari `pnpm test`:

```text
 ✓ test/ci-gates.test.tsx (3 tests) 101ms

 Test Files  1 passed (1)
      Tests  3 passed (3)
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1`:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 16 React).
```

(Catatan: hash nama file chunk JS seperti `index-Dqg7OSOu.js` dan durasi eksekusi Vitest dapat sedikit berubah bergantung pada versi lingkungan serta beban mesin Anda.)

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jalankan Playwright selalu melawan hasil production build (`vite preview`), aktifkan `trace: 'on-first-retry'` agar kegagalan flaky di CI dapat diinspeksi ulang lewat trace viewer, kunci perbandingan visual snapshot pada container OS yang seragam, dan wajibkan bundle budget gate sebagai *required status check* pada setiap pull request.

Terapkan konvensi operasional berikut agar CI gates tetap cepat, dipercaya oleh seluruh tim, dan tidak menjadi sumber kebisingan:

| Lapisan gate | Perkakas utama | Waktu ideal di CI | Syarat memblokir PR |
|---|---|---|---|
| Static & type check | `tsc --noEmit` (TS 7 strict) | `< 15 detik` | Ada satu error tipe atau indeks tak aman |
| Unit & komponen | Vitest 5 + Testing Library + MSW | `< 30 detik` | Gagal assertion logika atau kontrak API mock |
| Build & bundle budget | `vite build` + `check-bundle-budget.mjs` | `< 20 detik` | Chunk JS `> 95 KB`, total JS `> 120 KB`, CSS `> 25 KB` gzip |
| E2E fungsional | Playwright 1.66 (POM + `route.fulfill`) | `1–4 menit` (sharded) | Alur kritis check-in/booking gagal |
| Visual regression | `toHaveScreenshot` (Docker Linux) | Termasuk job E2E | Diff piksel melampaui batas toleransi ketat |
| Aksesibilitas WCAG | `@axe-core/playwright` | Termasuk job E2E | Ada pelanggaran `critical`, `serious`, atau tanpa impact |

- **Larang `page.waitForTimeout(...)` dan `test.only` di code review:** Tegakkan melalui aturan ESLint/Biome dan `forbidOnly: isCi` sehingga tidak ada celah disiplin manusia.
- **Ambil dan review visual snapshot dari OS/container konsisten:** Gunakan image Docker Playwright resmi yang dipin ke versi spesifik. Setiap perubahan baseline `.png` pada PR wajib menjelaskan alasan perubahan visualnya, bukan disetujui begitu saja untuk menghijaukan CI.
- **Kelola retensi dan privasi artefak trace:** Unggah folder `playwright-report/` dan `test-results/` hanya ketika job gagal (`if: failure()`) dengan masa retensi singkat (misalnya 7–14 hari). Gunakan data pelanggan fiktif domain `*.antrerapi.test` dan harga integer Rupiah yang diformat dengan `Intl.NumberFormat('id-ID', ...)` agar trace diagnostik yang dapat diunduh tim tidak pernah memuat PII pelanggan asli.
- **Jaga `storageState` tetap aman dan tidak ter-commit:** Masukkan `.auth/` ke `.gitignore`, buat akun sintetis khusus lingkungan CI dengan hak akses minimum, dan jangan pernah menyimpan bearer token mentah di `localStorage`.
- **Tangani flakiness dengan karantina, bukan retry tak terbatas:** Menaikkan `retries` ke angka tinggi hanya menyembunyikan masalah dan memperpanjang antrean CI. Lacak metrik *flake rate* (target `< 1%`); jika satu spec sering lolos hanya di percobaan kedua, segera buka `trace.zip` dan perbaiki akar race condition-nya.
- **Tambahkan sharding saat suite membesar:** Bila jumlah spec melewati puluhan file, gunakan fitur `--shard=1/4` hingga `--shard=4/4` pada matriks runner GitHub Actions agar umpan balik PR tetap selesai dalam hitungan menit.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengandalkan `await page.waitForTimeout(3000)` atau menaikkan batas toleransi visual snapshot (`maxDiffPixelRatio`) hingga longgar memberikan rasa aman palsu. Test tetap gagal ketika beban CPU CI melonjak, namun di sisi lain bisa meloloskan regresi UI dan bug race condition nyata ke production.

### 1. Memakai `waitForTimeout` alih-alih web-first assertion

```typescript
// Pseudo-code, tidak untuk dijalankan
await page.click('button');
await page.waitForTimeout(3000);
```

**Akibatnya:** Suite E2E membengkak menjadi lambat meski aksi sebenarnya selesai dalam 100 ms, dan tetap gagal secara acak (flaky) ketika runner CI sedang padat CPU atau jaringan melambat. **Perbaikannya:**

```typescript
// Kode benar: web-first assertion menunggu secara reaktif sampai kondisi tercapai
await page.getByRole('button', { name: 'Check-in AR-101' }).click();
await expect(page.getByTestId('e2e-status-AR-101')).toHaveText('CHECKIN');
```

### 2. Menggunakan selector XPath atau CSS berantai yang rapuh

```typescript
// Pseudo-code, tidak untuk dijalankan
await page.locator('div.panel > ul > li:nth-child(1) > button').click();
```

**Akibatnya:** Menambahkan satu elemen pembungkus `<div>` atau mengubah urutan daftar antrean langsung mematahkan seluruh skenario E2E meski fitur tetap bekerja sempurna bagi pengguna. Selain itu, selector ini sama sekali tidak memverifikasi apakah tombol dapat diakses screen reader. **Perbaikannya:**

```typescript
// Kode benar: locator berbasis role dan accessible name
await page.getByRole('button', { name: 'Check-in AR-101' }).click();
```

### 3. Mendaftarkan `page.route` setelah `page.goto()` atau melupakan `await`

```typescript
// Pseudo-code, tidak untuk dijalankan
await page.goto('/');
await page.route('**/v1/bookings', (route) =>
  route.fulfill({ status: 200, body: JSON.stringify({ items: [] }) }),
);
expect(page.getByTestId('e2e-status-AR-101')).toHaveText('CHECKIN');
```

**Akibatnya:** Request awal `fetch('/v1/bookings')` yang dipicu `useEffect` saat mount sudah terlanjur dikirim ke server sebelum handler mock terpasang, sehingga test menjadi tidak deterministik. Melupakan `await` pada web-first assertion juga menyebabkan test selesai sebelum pemeriksaan DOM rampung (false pass atau unhandled rejection). **Perbaikannya:**

```typescript
// Kode benar: daftarkan route mock sebelum navigasi dan selalu await assertion
await page.route('**/v1/bookings', (route) =>
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      items: [{ id: 'AR-101', customerName: 'Ayu Lestari', status: 'MENUNGGU' }],
    }),
  }),
);
await page.goto('/');
await expect(page.getByTestId('e2e-status-AR-101')).toHaveText('CHECKIN');
```

### 4. Menyimpan JWT mentah atau secret di `localStorage` dan meng-commit file `storageState`

```typescript
// Pseudo-code, tidak untuk dijalankan
const badState = {
  cookies: [],
  origins: [
    {
      origin: 'https://salon-melati.antrerapi.test',
      localStorage: [{ name: 'access_token', value: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' }],
    },
  ],
};
```

**Akibatnya:** Jika file `storageState` semacam ini ter-commit ke repositori, kredensial sesi bocor ke seluruh kontributor. Lebih buruk lagi, aplikasi production yang menerima token dari `localStorage` menjadi sasaran empuk pencurian sesi lewat serangan XSS. **Perbaikannya:**

```typescript
// Kode benar: cookie sesi HttpOnly terpisah dari preferensi UI non-rahasia
const state = {
  cookies: [
    {
      name: 'antrerapi_bff_session',
      value: 'e2e-session-placeholder',
      domain: 'salon-melati.antrerapi.test',
      path: '/',
      httpOnly: true,
      secure: true,
      sameSite: 'Lax' as const,
    },
  ],
  origins: [
    {
      origin: 'https://salon-melati.antrerapi.test',
      localStorage: [
        {
          name: 'antrerapi-e2e-prefs',
          value: JSON.stringify({ tenantSlug: 'salon-melati.antrerapi.test', role: 'OWNER' }),
        },
      ],
    },
  ],
};
```

---

## Di dunia nyata

Bayangkan Jumat sore menjelang akhir pekan di operasional **AntreRapi Console**, ketika ratusan tenant fiktif seperti `salon-melati.antrerapi.test` dan `klinik-sehat.antrerapi.test` bersiap menerima lonjakan reservasi dan pembayaran uang muka (DP). Di ruang kerja engineering, seorang engineer membuka pull request cepat untuk menampilkan lencana estimasi durasi layanan, menata ulang warna banner status check-in, dan memformat ringkasan DP integer Rupiah dengan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` (misalnya `150000` menjadi `Rp 150.000`).

Tanpa CI gates yang rapi, tiga regresi senyap bisa saja lolos dalam satu merge tersebut:

1. **Lonjakan ukuran bundle:** Demi memformat satu angka selisih waktu, engineer tersebut mengimpor library utilitas tanggal lengkap secara namespace tanpa tree-shaking. **Bundle budget gate** (`scripts/check-bundle-budget.mjs`) langsung membatalkan pipeline dalam hitungan detik karena ukuran chunk JS melompat dari `66.73 KB` menjadi `148.20 KB` gzip—jauh di atas batas `95 KB`. Jika lolos, halaman antrean di tablet kasir berjaringan 4G lemah akan terlambat me-render tombol check-in utama.
2. **Penurunan kontras warna & pergeseran layout:** Perubahan kecil di `src/styles.css` menurunkan rasio kontras teks banner sukses di bawah ambang WCAG 2.2 AA dan mendorong tombol `Check-in AR-102` sedikit keluar viewport sempit. Meskipun seluruh unit test Vitest tetap hijau karena `happy-dom` tidak membaca piksel, kombinasi **`toHaveScreenshot`** di container Docker Linux dan **`@axe-core/playwright`** langsung menandai pelanggaran `color-contrast` berdampak `serious` serta menampilkan diff gambar merah terang pada tombol yang bergeser.
3. **Skenario konflik konkuren (`409 Conflict`):** Di meja depan klinik, dua resepsionis bisa menekan check-in untuk slot yang sama dalam hitungan detik. Karena suite Playwright memakai `page.route` deterministik (dan diuji terhadap registry mock respons `200`/`409` seperti pada Latihan 3), tim dapat memastikan banner pemulihan konflik selalu muncul tanpa harus menunggu kebetulan terjadi benturan di server staging.

Dengan gerbang otomatis tersebut, setiap engineer di tim bisa merilis perbaikan UI berkali-kali dalam sehari dengan tenang. Peninjauan manusia terfokus pada logika bisnis, kejelasan UX, dan arsitektur, sementara pemeriksaan objektif ukuran bundle, rendering visual, alur check-in browser nyata, serta aksesibilitas dasar dijaga konsisten oleh mesin di setiap pull request.

---

## Latihan

Seluruh latihan mandiri tersedia di subfolder [`solusi/latihan-1`](solusi/latihan-1/README.md) sampai [`solusi/latihan-4`](solusi/latihan-4/README.md). Kerjakan secara berurutan dan verifikasi masing-masing dengan menjalankan `pnpm run typecheck` dan `pnpm test` di dalam direktori latihan terkait:

1. **[Dasar]** Implementasikan fungsi `checkBundleBudget(chunks, maxGzipBytes)` di `src/bundle-budget.ts` untuk mendeteksi daftar chunk JS/CSS terkompresi `gzip` yang melampaui anggaran byte CI ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* Mengembalikan `{ passed: true, violations: [] }` saat seluruh chunk berada di bawah atau sama dengan `maxGzipBytes`, dan mengembalikan `passed: false` disertai daftar nama berkas yang melanggar batas (`vendor.js` pada skenario `120_000` terhadap batas `95_000`).
2. **[Menengah]** Bangun fungsi `buildAuthStorageState({ origin, tenantSlug, role })` di `src/storage-state.ts` yang menghasilkan struktur JSON `storageState` Playwright valid dan menolak origin tanpa skema protokol ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Origin tidak valid (misalnya `'localhost'` tanpa `http://` atau `https://`) ditolak dengan melempar error (`toThrow()`), `cookies` tidak menyimpan rahasia mentah, dan `origins[0].localStorage[0].value` memuat gabungan konteks tenant serta role (`'salon-melati:STAFF'`).
3. **[Menengah]** Implementasikan `createRouteMockRegistry(routes)` di `src/route-mock.ts` untuk memetakan pola URL API ke respons deterministik `200` maupun `409 Conflict` bagi handler `page.route()` ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Pemanggilan `resolve('https://api.antrerapi.test/v1/bookings/AR-102/checkin')` mengembalikan status `409`, `/v1/bookings` mengembalikan status `200`, dan URL tak dikenal mengembalikan `null`.
4. **[Tantangan]** Buat fungsi `summarizeAxeGate(violations)` di `src/axe-gate.ts` yang menyaring temuan audit `@axe-core/playwright` agar hanya pelanggaran `critical` dan `serious` yang memblokir pipeline CI ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Daftar pelanggaran kosong `[]` menghasilkan `passed: true`, sedangkan pelanggaran `critical` (seperti `'label'`) bersama pelanggaran `moderate` (`'region'`) menghasilkan `passed: false` dan `blockingRuleIds` berisi `['label']` saja.

---

## Ringkasan

- Unit test dan `happy-dom` tidak menjalankan CSS layout engine, font loading, atau bundle hasil minifikasi; jalankan **Playwright 1.66** melawan build production (`vite preview`) untuk menutup celah teratas piramida pengujian.
- Bungkus locator aksesibel (`getByRole`, `getByLabel`) dan aksi halaman di dalam **Page Object Model (POM)** agar spec bisnis tetap ringkas dan tahan perubahan markup.
- Selalu gunakan **web-first assertions** (`await expect(locator).toHaveText(...)`, `toBeVisible()`) dan larang `page.waitForTimeout(...)` untuk menghilangkan suite yang lambat sekaligus flaky.
- Percepat skenario terautentikasi dengan **`storageState`** yang memisahkan cookie sesi `HttpOnly` BFF dari preferensi UI non-rahasia di `localStorage`; jangan pernah menyimpan token JWT mentah di `localStorage` atau meng-commit folder `.auth/`.
- Gunakan **`page.route` / `route.fulfill`** (atau `routeFromHAR`) untuk membuat E2E deterministik terhadap alur normal maupun error tepi seperti `409 Conflict`.
- Pasangkan **visual snapshot comparison** (`toHaveScreenshot` di container Linux konsisten) dengan **`@axe-core/playwright`** sebagai gate kualitas tampilan dan aksesibilitas [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA (`critical` dan `serious` wajib memblokir CI).
- Tegakkan **CI bundle budget gate** (`scripts/check-bundle-budget.mjs`) di awal pipeline (*fail-fast*) guna menjaga ukuran chunk JS (`95 KB`), total JS (`120 KB`), dan total CSS (`25 KB`) `gzip` demi performa [LCP](../../../05-lampiran/glosarium.md#lcp) pengguna mobile.

---

## Referensi resmi

- [Playwright · Page Object Models](https://playwright.dev/docs/pom)
- [Playwright · Best Practices & Web-First Assertions](https://playwright.dev/docs/best-practices)
- [Playwright · Authentication & `storageState`](https://playwright.dev/docs/auth)
- [Playwright · Mock APIs & Network Interception](https://playwright.dev/docs/mock)
- [Playwright · Visual Comparisons](https://playwright.dev/docs/test-snapshots)
- [Playwright · Accessibility Testing (`@axe-core/playwright`)](https://playwright.dev/docs/accessibility-testing)
- [Playwright · Trace Viewer](https://playwright.dev/docs/trace-viewer)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Alur kritis papan antrean, booking baru, dan jadwal live teruji E2E dengan Playwright POM + route mock deterministik.
- [ ] Gate `@axe-core/playwright` serta anggaran ukuran bundle produksi lulus di CI GitHub Actions.

---

← [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [17 · Error handling, observability & monitoring web](../17-error-handling-observability-dan-monitoring-web/README.md) →
