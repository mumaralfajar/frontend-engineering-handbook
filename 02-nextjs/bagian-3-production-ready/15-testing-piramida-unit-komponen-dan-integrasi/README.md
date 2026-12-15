# Modul 15 · Testing Piramida: Unit, Komponen & Integrasi

**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Memahami Server Actions, Data Access Layer (`server-only`), dan Client islands pada Modul 04–14.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Merancang piramida test Next.js: unit test murni di Vitest untuk Server Actions dan DAL (`server-only`) tanpa perlu me-boot server Next.js.
2. Menulis component integration test untuk Client Components interaktif memakai React Testing Library dan [MSW 3](../../../05-lampiran/glosarium.md#msw) (`msw/node` `setupServer`).
3. Menguji async Server Component yang mengembalikan JSX secara terisolasi dan mengetahui kapan harus menyerahkan verifikasi penuh ke Playwright E2E.
4. Memigrasi test suite legacy berbasis Jest dan `next-router-mock` ke Vitest 5 dan MSW 3.

---

## 1. Piramida Test di Next.js App Router

Tidak semua lapisan Next.js cocok diuji dengan alat yang sama. Menjalankan browser Playwright untuk sekadar mengecek rumus diskon voucher terlalu lambat; sebaliknya, memaksa `jsdom` mensimulasikan routing penuh App Router terlalu rapuh.

```mermaid
flowchart BT
    Unit["1. Unit Test (Vitest): DAL server-only, Zod 4, Server Actions murni"] --> Comp["2. Integration Component (Testing Library + MSW 3): Client Islands & HTTP stub"]
    Comp --> E2E["3. E2E Browser (Playwright): Routing penuh, proxy.ts, RSC streaming"]
```

---

## 2. Unit Test DAL (`server-only`) & Server Actions

Karena paket `server-only` akan melempar exception jika di-import di lingkungan Vitest non-RSC, cukup alias-kan `'server-only'` ke modul kosong di [`kode/vitest.config.ts`](kode/vitest.config.ts) saat testing unit/komponen, sementara `next build` tetap memaksa aturan batas Server/Client yang sesungguhnya.

Di [`kode/src/app/actions/voucher-actions.ts`](kode/src/app/actions/voucher-actions.ts), Server Action menerima `FormData`, memvalidasi via Zod 4, lalu memanggil `calculateDiscountedTotalIdr` (`BR-01`, `BR-02`) di [`kode/src/server/voucher-dal.ts`](kode/src/server/voucher-dal.ts) — semuanya dapat diuji dalam hitungan milidetik.

---

## 3. Component Integration Test dengan MSW 3 & Async RSC

Untuk Client Component seperti [`kode/src/components/voucher-checker-island.tsx`](kode/src/components/voucher-checker-island.tsx) yang memanggil `fetch('/api/v1/vouchers/check')`:

- Gunakan `setupServer(...)` dari `msw/node` di [`kode/test/testing-pyramid.test.tsx`](kode/test/testing-pyramid.test.tsx) agar skenario sukses (`200`) maupun error (`404`) teruji lewat stack HTTP sesungguhnya tanpa meng-stub `global.fetch` secara rapuh.
- Untuk async Server Component sederhana tanpa `cookies()`/`headers()` (seperti [`kode/src/components/editorial-card-rsc.tsx`](kode/src/components/editorial-card-rsc.tsx)), kita dapat memanggil `const jsx = await EditorialCardRsc(...)` lalu `render(jsx)`.

> [!WARNING]
> **Jebakan:** Jangan memanggil `render(<AsyncServerComponent />)` langsung di React Testing Library tanpa `await`, karena React 19 di `jsdom` akan menganggapnya async Client Component yang tidak sah. Panggil `await` pada fungsinya terlebih dahulu, atau serahkan halaman RSC penuh dengan `Suspense`/`cookies()` ke Playwright E2E (Modul 16).

> [!IMPORTANT]
> **Di production:** Pastikan `server.resetHandlers()` selalu dijalankan pada `afterEach` dan `server.close()` pada `afterAll` agar override handler `404`/`500` dari satu test tidak bocor ke test berikutnya.

---

## 4. Jembatan Legacy: Jest + `next-router-mock`

Di proyek Pages Router lama, tim biasa memakai Jest dan `next-router-mock` untuk mensimulasikan `useRouter` dari `next/router`.

Di App Router + Vitest 5:

1. Pisahkan logika bisnis ke fungsi DAL/Action murni sehingga mayoritas unit test tidak memerlukan mock router sama sekali.
2. Untuk komponen Client yang memanggil `useRouter()` dari `next/navigation`, gunakan `vi.mock('next/navigation', ...)` yang eksplisit dan terisolasi per file test.

---

## Latihan

1. **Latihan 1 — Unit Test Server Action & Zod 4 (`solusi/latihan-1`):** Uji validasi kode voucher dan kalkulasi potongan harga integer IDR (`BR-01`, `BR-02`).
2. **Latihan 2 — Handler MSW 3 Sukses & Error (`solusi/latihan-2`):** Konfigurasikan `setupServer` MSW 3 serta `server.use(...)` override untuk menguji respons `200` dan `500` dari endpoint katalog.
3. **Latihan 3 — Test Async Server Component Terisolasi (`solusi/latihan-3`):** Uji komponen RSC asinkron dengan men-`await` hasil JSX-nya sebelum memverifikasi output DOM.
4. **Latihan 4 — Adapter Migrasi Jest `next-router-mock` ke Vitest (`solusi/latihan-4`):** Buat helper mock navigasi App Router berbasis `vi.fn()` sebagai pengganti `next-router-mock` lama.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [ ] Test suite piramida lengkap mencakup unit test DAL/Action murni serta component integration test memakai Testing Library + MSW 3 pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).

---

← [14 · Otorisasi, XSS/CSRF hardening & UU PDP](../14-otorisasi-xss-csrf-hardening-dan-uu-pdp/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) →
