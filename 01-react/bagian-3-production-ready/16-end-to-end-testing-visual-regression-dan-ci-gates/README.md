# Modul 16 · End-to-end testing, visual regression & CI gates

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±5 jam
>
> **Prasyarat:** [Modul 15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md), [Playwright](../../../05-lampiran/glosarium.md#playwright), [Page Object Model](../../../05-lampiran/glosarium.md#page-object-model), [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget), Node.js `>= 26`, dan pnpm `>= 10`

Unit test dan jsdom tidak menjalankan CSS layout engine nyata, font browser, maupun eksekusi Chromium sesungguhnya. Di titik inilah [Playwright](../../../05-lampiran/glosarium.md#playwright) menutup celah paling atas piramida pengujian: memastikan alur kritis **AntreRapi** berjalan utuh di browser terhadap build production (`vite preview`), menjaga regresi visual dengan screenshot comparison, mengaudit WCAG 2.2 AA memakai `@axe-core/playwright`, serta mengunci ukuran JavaScript bundle di CI melalui [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget).

Modul ini membahas arsitektur **Playwright 1.66** ([Page Object Model](../../../05-lampiran/glosarium.md#page-object-model), `storageState`, dan [web-first assertions](../../../05-lampiran/glosarium.md#web-first-assertions) tanpa `sleep`), mocking jaringan deterministik (`route.fulfill`), visual snapshot regression, gate aksesibilitas `@axe-core/playwright`, serta pemeriksaan ukuran bundle gzip di CI.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengonfigurasi **Playwright 1.66** (`playwright.config.ts`) melawan hasil build `vite preview` dengan paralelisme dan trace otomatis saat retry.
2. Menerapkan pola **Page Object Model (POM)**, `storageState` autentikasi ulang, serta **web-first assertions** (`await expect(locator).toBeVisible()`) bebas `waitForTimeout`.
3. Mengintersep request jaringan memakai `page.route` + `route.fulfill` agar skenario E2E berjalan deterministik, lalu memverifikasi visual snapshot dan `@axe-core/playwright`.
4. Membangun **CI bundle budget gate** (`scripts/check-bundle-budget.mjs`) yang menolak pull request apabila chunk JS gzip melampaui batas anggaran.

---

## Konsep

```mermaid
flowchart LR
    A["Build Production (vite build)"] --> B["Bundle Budget Gate (<= 95 KB gzip)"]
    B --> C["vite preview (:4173)"]
    C --> D["Playwright POM + route.fulfill"]
    D --> E["Visual Snapshot & AxeBuilder WCAG Gate"]
```

### Masalah yang diselesaikan

Suite E2E tradisional sering dijauhi tim engineering karena tiga sebab: selector CSS rapuh (`div > button:nth-child(2)`), pemakaian `sleep(3000)` yang lambat sekaligus tetap flaky di mesin CI, dan ketergantungan pada server backend staging yang datanya berubah-ubah. Selain itu, tanpa gate ukuran bundle otomatis di CI, penambahan satu library besar diam-diam menggandakan waktu muat awal aplikasi.

### 1. Page Object Model (POM), `storageState` & Web-First Assertions

- **Page Object Model** membungkus locator aksesibel (`getByRole`, `getByLabel`) dan aksi pengguna ke dalam class halaman (`BookingConsolePage`) agar spec E2E tetap ringkas dan mudah dipelihara.
- **Web-first assertions** (`await expect(locator).toHaveText('CHECKIN')`) otomatis melakukan retry hingga kondisi terpenuhi atau timeout habis, menghilangkan kebutuhan `waitForTimeout`.
- **`storageState`** menyimpan snapshot cookie sesi `HttpOnly` BFF dan preferensi non-rahasia di `localStorage` hasil login sekali saja agar ratusan skenario E2E tidak perlu mengulang formulir login berulang kali (jangan pernah menaruh JWT mentah di `localStorage`).

### 2. Network Mocking (`route.fulfill` / HAR), Visual Snapshot & `@axe-core/playwright`

Mengintersep endpoint API lewat `page.route('**/v1/bookings', ...)` menjamin data E2E selalu deterministik; untuk payload besar yang sudah direkam dari staging, Playwright juga menyediakan `page.routeFromHAR(...)`. Setelah halaman ter-render di browser nyata, `await expect(page).toHaveScreenshot(...)` membandingkan piksel tampilan (jalankan `pnpm exec playwright test --update-snapshots` pada run pertama untuk membentuk baseline), dan `new AxeBuilder({ page }).analyze()` memverifikasi aturan WCAG termasuk kontras warna nyata.

### 3. CI Bundle Budget Gate

Skrip Node ringkas (`scripts/check-bundle-budget.mjs`) membaca seluruh berkas `.js` dan `.css` di `dist/assets/`, menghitung ukuran kompresi `gzip`, dan mengembalikan exit code `1` bila per-chunk JS (`95 KB`), total JS (`120 KB`), maupun total CSS (`25 KB`) melewati ambang batas anggaran. Untuk monorepo besar, pendekatan ini sering dipasangkan dengan tool seperti `size-limit` di CI.

### Legacy Bridge Note

Codebase lama sering memakai **Selenium** atau **Cypress** generasi awal dengan `Thread.sleep` / `cy.wait(3000)`:

```typescript
// Pseudo-code, tidak untuk dijalankan
await driver.sleep(3000);
await driver.findElement(By.css('.btn-submit')).click();
```

Migrasi ke **Playwright** memberikan eksekusi paralel per worker browser context yang terisolasi, auto-waiting bawaan pada setiap aksi, serta trace viewer interaktif saat terjadi kegagalan di CI.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m16-e2e-ci-gates`) menyertakan konfigurasi Playwright 1.66, POM, spec E2E + Axe, skrip bundle budget, dan unit test gate CI.

### Langkah 1 · Page Object Model (`BookingConsolePage`)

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

### Langkah 2 · Spec E2E + Route Mock + Visual Snapshot + `@axe-core/playwright`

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

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-3-production-ready/16-end-to-end-testing-visual-regression-dan-ci-gates/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 16 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jalankan Playwright selalu melawan hasil production build (`vite preview`), aktifkan `trace: 'on-first-retry'` agar kegagalan flaky di CI dapat diinspeksi ulang, dan jalankan bundle budget gate di setiap pull request.

- **Larang `page.waitForTimeout(...)` di kode review:** Selalu pakai web-first assertions (`toBeVisible`, `toHaveText`, `toHaveURL`).
- **Pakai `storageState` untuk sesi login E2E:** Pisahkan setup login sekali di proyek setup Playwright agar suite utama tetap cepat.
- **Ambil visual snapshot di lingkungan OS/container konsisten:** Gunakan Docker Linux yang sama pada CI agar rendering font antialiasing tidak menimbulkan false positive.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengandalkan `await page.waitForTimeout(3000)` membuat test tetap gagal ketika CI sedang padat beban CPU dan membuang waktu puluhan detik di setiap run yang sebenarnya sukses dalam 100ms.

### 1. Memakai `waitForTimeout` alih-alih web-first assertion

```typescript
// Pseudo-code, tidak untuk dijalankan
await page.click('button');
await page.waitForTimeout(3000);
```

**Akibatnya:** Suite E2E menjadi sangat lambat dan tetap flaky saat jaringan lambat. **Perbaikannya:**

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

**Akibatnya:** Menambah satu `<div>` wrapper mematahkan seluruh skenario E2E. **Perbaikannya:**

```typescript
// Kode benar: locator berbasis role dan accessible name
await page.getByRole('button', { name: 'Check-in AR-101' }).click();
```

---

## Di dunia nyata

Dalam pipeline rilis modern aplikasi SaaS seperti AntreRapi, Playwright bertindak sebagai penjaga gerbang akhir sebelum deploy ke production: memastikan alur check-in, tampilan visual, skor aksesibilitas Axe, serta batas ukuran bundle JavaScript tidak pernah mengalami kemunduran diam-diam.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Implementasikan `checkBundleBudget` untuk mendeteksi chunk JS/CSS yang melebihi batas byte gzip CI ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* Mengembalikan `passed: false` disertai daftar nama berkas yang melanggar batas.
2. **[Menengah]** Bangun `buildAuthStorageState` yang menghasilkan struktur JSON `storageState` Playwright aman tanpa rahasia di URL ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Origin tidak valid ditolak (`toThrow()`) dan `localStorage` berisi sesi tenant + role.
3. **[Menengah]** Implementasikan `createRouteMockRegistry` untuk memetakan pola URL ke respons deterministik `200`/`409` ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* URL check-in `AR-102` mengembalikan status `409` sedangkan URL tak dikenal mengembalikan `null`.
4. **[Tantangan]** Buat `summarizeAxeGate` yang hanya meloloskan pipeline bila nol pelanggaran `critical` maupun `serious` ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Pelanggaran `critical` mengembalikan `passed: false` beserta `blockingRuleIds`.

---

## Ringkasan

- Jalankan **Playwright 1.66** melawan build `vite preview` menggunakan **Page Object Model (POM)** dan **web-first assertions** tanpa `waitForTimeout`.
- Gunakan **`storageState`** untuk mempercepat autentikasi ulang dan **`page.route` / `route.fulfill`** agar test E2E tetap deterministik.
- Gabungkan **visual snapshot** (`toHaveScreenshot`) dan **`@axe-core/playwright`** sebagai gate kualitas tampilan serta aksesibilitas WCAG 2.2 AA.
- Tegakkan **bundle budget gate** di CI (`check-bundle-budget.mjs`) untuk menjaga performa LCP.

---

## Referensi resmi

- [Playwright · Page Object Models](https://playwright.dev/docs/pom)
- [Playwright · Best Practices & Web-First Assertions](https://playwright.dev/docs/best-practices)
- [Playwright · Accessibility Testing (`@axe-core/playwright`)](https://playwright.dev/docs/accessibility-testing)
- [Playwright · Visual Comparisons](https://playwright.dev/docs/test-snapshots)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Alur kritis papan antrean, booking baru, dan jadwal live teruji E2E dengan Playwright POM + route mock deterministik.
- [ ] Gate `@axe-core/playwright` serta anggaran ukuran bundle produksi lulus di CI GitHub Actions.

---

← [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [17 · Error handling, observability & monitoring web](../17-error-handling-observability-dan-monitoring-web/README.md) →
