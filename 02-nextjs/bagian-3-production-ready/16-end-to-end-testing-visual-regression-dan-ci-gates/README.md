# Modul 16 · End-to-End Testing, Visual Regression & CI Gates

**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami piramida test Next.js (Vitest + MSW 3) dan `proxy.ts` pada Modul 13–15.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjalankan [Playwright](../../../05-lampiran/glosarium.md#playwright) terhadap build production sesungguhnya (`next build && next start`) melalui konfigurasi `webServer`.
2. Memverifikasi end-to-end Server Actions, redirect `proxy.ts`, security/cache headers, status code HTTP SSR (`200`/`404`), serta bebas console/hydration error di browser.
3. Menerapkan CI gates otomatis untuk ukuran bundle Client JS (First Load JS) dan ambang batas Lighthouse / Core Web Vitals.
4. Memigrasi pengujian SSR manual legacy menjadi asersi Playwright otomatis di pipeline CI.

---

## 1. Mengapa Playwright Harus Melawan `next build && next start`

Menguji Next.js hanya dengan `next dev` sering menyembunyikan bug production: perilaku prerendering statis, optimasi `next/image`, pemangkasan header cache, serta eksekusi `proxy.ts` pada build terkompilasi.

Di [`kode/playwright.config.ts`](kode/playwright.config.ts):

```mermaid
flowchart LR
    CI["CI Runner"] -->|"1. pnpm run build"| Build[".next Production Build"]
    Build -->|"2. pnpm run budget"| Budget["Check Client JS Budget (KB)"]
    Build -->|"3. pnpm run start"| Server["next start (127.0.0.1:3000)"]
    Server -->|"4. playwright test"| E2E["E2E Spec: 200/404, proxy.ts, 0 console error"]
```

- `webServer.command` menjalankan `pnpm run build && pnpm run start -- --hostname 127.0.0.1 --port 3000`.
- `reuseExistingServer: !isCi` memudahkan pengembang lokal memakai server yang sudah berjalan, sedangkan di CI server selalu dibentuk bersih.

---

## 2. Verifikasi SSR `200`/`404`, `proxy.ts`, dan Hydration Error

Pada [`kode/e2e/nusamarket-production.spec.ts`](kode/e2e/nusamarket-production.spec.ts), setiap skenario E2E memeriksa hal-hal yang tidak terjangkau `jsdom`:

1. Status HTTP `200` pada beranda (`/`) dan `404` pada rute tidak dikenal (`/products/tidak-ada`) lengkap dengan halaman [`kode/src/app/not-found.tsx`](kode/src/app/not-found.tsx).
2. Header yang disuntikkan oleh [`kode/src/proxy.ts`](kode/src/proxy.ts) (`x-nusamarket-proxy: active`).
3. Listener `page.on('console', ...)` dan `page.on('pageerror', ...)` untuk memastikan nol galat hydration di browser sesungguhnya.

> [!WARNING]
> **Jebakan:** Mengabaikan console error saat E2E dapat meloloskan hydration mismatch ke production karena browser tetap me-render fallback client meski React mencetak warning di console.

---

## 3. CI Gates: Budget Bundle Client JS & Lighthouse

Selain test fungsional, pipeline CI NusaMarket mengecek dua gerbang kualitas sebelum merge (`kode/scripts/check-client-budget.mjs` dan `kode/src/lib/ci-gates.ts`):

- **Client JS Budget:** Menghitung total ukuran berkas `.next/static/chunks/*.js` setelah `next build` dan menggagalkan build jika melampaui ambang KB yang disepakati.
- **Core Web Vitals / Lighthouse Gate:** Memastikan status HTTP valid, nol hydration error, dan skor performa memenuhi target rilis.

> [!IMPORTANT]
> **Di production:** Sertakan `pnpm run typecheck` terhadap berkas `e2e/*.spec.ts` dan `playwright.config.ts` (lihat `include` di `kode/tsconfig.json`) agar perubahan kontrak halaman langsung terdeteksi sebagai galat tipe sebelum suite E2E dijalankan di CI.

---

## 4. Jembatan Legacy: Pengujian SSR Manual Tanpa Console Audit

Pada workflow lama, tim QA memverifikasi halaman SSR dengan membuka browser secara manual dan mengecek tampilan visual saja tanpa memeriksa console error maupun status HTTP 404 sesungguhnya.

Dengan Playwright + `check-client-budget.mjs`, seluruh checklist QA manual tersebut berubah menjadi gerbang otomatis yang berjalan deterministik pada setiap pull request.

---

## Latihan

1. **Latihan 1 — Konfigurasi Playwright `webServer` Production (`solusi/latihan-1`):** Buat fungsi pembangun objek `webServer` Playwright yang menjalankan `next build && next start` dan menonaktifkan `reuseExistingServer` di CI.
2. **Latihan 2 — Gerbang Console & Hydration Error (`solusi/latihan-2`):** Implementasikan evaluator daftar log console browser yang menggagalkan pipeline jika ditemukan error atau teks hydration mismatch.
3. **Latihan 3 — Pemeriksa Budget First Load Client JS (`solusi/latihan-3`):** Buat kalkulator total ukuran chunk JavaScript client (KB) yang menolak build bila melebihi budget rute.
4. **Latihan 4 — Konverter Checklist QA Manual ke Asersi Playwright (`solusi/latihan-4`):** Tulis helper yang memetakan daftar pemeriksaan QA manual (`status-404`, `no-console-error`, `proxy-header`) menjadi spesifikasi test otomatis.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] Suite Playwright E2E melawan build production (`next build && next start`) lengkap beserta pemeriksaan status HTTP, `proxy.ts`, dan console bebas hydration error disiapkan pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).

---

← [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [17 · Error handling, observability & monitoring web](../17-error-handling-observability-dan-monitoring-web/README.md) →
