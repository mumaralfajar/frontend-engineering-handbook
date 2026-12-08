# Bab 16: Testing, Quality Engineering & Observability

> **Bagian:** 04 — Keamanan, Kualitas & Skala Enterprise | **Level:** Menengah → Architect | **Prasyarat:** [Bab 12](../03-state-data-dan-rendering/12-integrasi-api-realtime-dan-backend.md), [Bab 15](./15-authentication-authorization-dan-frontend-security.md) | **Estimasi Baca:** 50 menit

[Daftar Isi](../README.md) | [← Bab 15: Authentication, Authorization & Frontend Security](./15-authentication-authorization-dan-frontend-security.md) | [Bab Berikutnya: Arsitektur Folder, Design Patterns & Clean Frontend →](./17-arsitektur-folder-design-patterns-dan-clean-frontend.md)

---

## Mengapa "100% Unit Test Coverage" Tetap Bisa Gagal di Production?

Banyak tim menulis ratusan unit test yang menguji detail implementasi internal (mengetik mock untuk semua child component dan mengecek apakah `setState` dipanggil) — test selalu hijau, tetapi tombol checkout patah di production karena kontrak HTTP berubah atau error runtime tidak pernah dilaporkan ke tim engineering.

Arsitektur kualitas modern berdiri di atas **Testing Trophy** + **Production Observability** (menangkap apa yang terjadi di browser pengguna nyata).

```mermaid
flowchart BT
    S["Static Analysis (TypeScript Strict + ESLint / Angular Template Check)"]
    U["Unit Tests (Pure Logic: Mappers, Reducers, Validators, Pipes)"]
    I["Integration / Component Tests (RTL / Angular ComponentHarness + MSW)"]
    E["E2E Critical Flows (Playwright di Real Browser)"]
    O["Production Observability (Error Boundaries, Sentry, OpenTelemetry, RUM)"]

    S --> U --> I --> E --> O
```

---

## 1. Strategi Testing Trophy: Apa yang Harus Diuji di Tiap Lapisan?

1. **Static Analysis (Biaya termurah, ROI tertinggi)**: TypeScript `strict` + ESLint / Biome menangkap ribuan bug tipe sebelum 1 baris test pun ditulis.
2. **Unit Tests (Cepat, dalam milidetik)**: Uji fungsi murni (*domain mappers, fee calculator, Zod schema, reducer, Angular custom validator & pure pipe*).
3. **Integration / Component Tests (Fokus Utama Frontend)**: Uji interaksi komponen layaknya pengguna sungguhan (klik tombol, ketik input, lihat pesan error/sukses) dengan jaringan di-mock di level network menggunakan **MSW (Mock Service Worker)** — bukan mem-mock `fetch`/`HttpClient` dengan stub rapuh!
4. **End-to-End (E2E) Tests (Playwright)**: Uji 5–10 alur bisnis paling kritis (*Login → Cari Produk → Checkout → Verify Order*) di browser asli (Chromium/WebKit) terhadap backend/staging nyata atau terisolasi.

---

## 2. Unit & Component Testing Side-by-Side (Vitest, Testing Library, `ComponentHarness` & MSW)

### 2.1 Setup Network Mocking Realistis dengan MSW (Dipakai Bersama di React & Angular!)

**Mock Service Worker (MSW)** mencegat request HTTP keluar pada level *Network/Service Worker* (atau `msw/node` saat test Vitest/Jest). Keunggulannya: kode aplikasi tetap menjalankan `fetch`, `TanStack Query`, maupun Angular `HttpClient` + `HttpInterceptorFn` secara asli!

```typescript
// mocks/handlers.ts — Handler mock HTTP yang identik untuk test React maupun Angular
import { http, HttpResponse } from "msw";

export const handlers = [
  http.post("/api/coupons/apply", async ({ request }) => {
    const body = (await request.json()) as { code: string };
    if (body.code === "HEMAT50") {
      return HttpResponse.json({ code: "HEMAT50", discountIDR: 50_000 });
    }
    return HttpResponse.json(
      { detail: "Kode kupon tidak berlaku atau sudah kedaluwarsa." },
      { status: 422 }
    );
  }),
];
```

### 2.2 Implementasi React 19+: Vitest + React Testing Library (`userEvent`)

Aturan emas **React Testing Library (RTL)**: cari elemen berdasarkan peran aksesibilitasnya (`getByRole`, `getByLabelText`) — bukan `className` atau `data-testid` jika masih bisa dijangkau lewat peran semantik! Ini otomatis menguji aksesibilitas form kamu.

```tsx
// CouponBox.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { handlers } from "./mocks/handlers";
import { CouponBox } from "./CouponBox";

const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("CouponBox Integration", () => {
  it("menampilkan diskon saat kupon valid dan pesan error saat kupon ditolak", async () => {
    const user = userEvent.setup();
    render(<CouponBox />);

    const input = screen.getByLabelText(/kode kupon/i);
    const applyBtn = screen.getByRole("button", { name: /terapkan/i });

    // Skenario 1: Kupon salah
    await user.type(input, "EXPIRED");
    await user.click(applyBtn);
    expect(await screen.findByRole("alert")).toHaveTextContent(/tidak berlaku/i);

    // Skenario 2: Kupon valid
    await user.clear(input);
    await user.type(input, "HEMAT50");
    await user.click(applyBtn);
    expect(await screen.findByText(/diskon rp 50\.000/i)).toBeInTheDocument();
  });
});
```

### 2.3 Implementasi Angular v19+: TestBed (Vitest / Jest) + `@testing-library/angular` & `ComponentHarness`

Angular v19+ mendukung penuh testing komponen **Zoneless** (dengan `provideExperimentalZonelessChangeDetection()` di `TestBed`) serta menyediakan dua cara elegan berinteraksi dengan UI:
1. **`@testing-library/angular`**: Pengalaman query berbasis aksesibilitas yang identik dengan React Testing Library.
2. **Angular CDK `ComponentHarness`**: Abstraksi *Page Object* di level komponen yang sangat kuat untuk library UI kompleks (seperti Angular Material `MatSelectHarness`, `MatDialogHarness`) sehingga test tidak pernah pecah ketika struktur DOM internal Material berubah!

```typescript
// coupon-box.component.spec.ts (Angular TestBed + HttpClient + MSW / Testing Library)
import { provideHttpClient } from "@angular/common/http";
import { provideExperimentalZonelessChangeDetection } from "@angular/core";
import { render, screen } from "@testing-library/angular";
import userEvent from "@testing-library/user-event";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { handlers } from "./mocks/handlers";
import { CouponBoxComponent } from "./coupon-box.component";

const server = setupServer(...handlers);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("CouponBoxComponent (Zoneless)", () => {
  it("memvalidasi kupon via HttpClient & menampilkan hasil berbasis Signal", async () => {
    const user = userEvent.setup();

    await render(CouponBoxComponent, {
      providers: [
        provideExperimentalZonelessChangeDetection(),
        provideHttpClient(),
      ],
    });

    await user.type(screen.getByLabelText(/kode kupon/i), "HEMAT50");
    await user.click(screen.getByRole("button", { name: /terapkan/i }));

    expect(await screen.findByText(/diskon rp 50\.000/i)).toBeInTheDocument();
  });
});
```

---

## 3. End-to-End (E2E) Testing dengan Playwright

**Playwright** adalah standar E2E modern (menggantikan Selenium & banyak kasus Cypress) karena mendukung multi-browser (Chromium, Firefox, WebKit), *auto-waiting* deterministik, eksekusi paralel (*sharding*) super cepat di CI, dan *Trace Viewer* interaktif untuk debugging test yang gagal di CI.

### Praktik Terbaik Playwright Production

1. **Reuse Authentication State (`storageState`)**: Jangan mengulang alur login UI di 50 test! Buat 1 project `setup` yang login sekali dan menyimpan cookie/state ke `.auth/user.json`, lalu test lain langsung mulai dalam kondisi terautentikasi.
2. **Anti-Flake Rules**:
   - **Dilarang keras** memakai `await page.waitForTimeout(3000)` (*hardcoded sleep*)!
   - Selalu gunakan **Web-First Assertions** (`await expect(locator).toBeVisible()`) dan *role-based locators* (`page.getByRole('button', { name: 'Bayar' })`).
3. **Page Object Model (POM)**: Bungkus selector & aksi halaman kompleks dalam class POM agar perubahan UI hanya di-update di 1 file.

```typescript
// tests/e2e/checkout.spec.ts
import { expect, test } from "@playwright/test";

test("pengguna dapat menerapkan kupon dan menyelesaikan checkout", async ({ page }) => {
  await page.goto("/checkout");

  await page.getByLabel("Kode Kupon").fill("HEMAT50");
  await page.getByRole("button", { name: "Terapkan" }).click();

  await expect(page.getByText(/Diskon Rp 50\.000/i)).toBeVisible();
  await page.getByRole("button", { name: "Buat Pesanan" }).click();

  await expect(page).toHaveURL(/\/orders\/ord_/);
  await expect(page.getByRole("heading", { name: /Pesanan Berhasil/i })).toBeVisible();
});
```

---

## 4. Production Observability: Error Boundaries, Sentry, OpenTelemetry & RUM

Pengujian sebelum rilis tidak pernah bisa mensimulasikan semua kombinasi ekstensi browser, jaringan 3G terputus, dan perangkat pengguna di dunia nyata. Kamu butuh **Observability** di tiga pilar:

### 4.1 Global Error Handling & Graceful Degradation

- **React 19+**: Bungkus widget independen (Sidebar, Chart, Checkout Summary) dengan **`ErrorBoundary`** (`react-error-boundary`) agar jika 1 widget crash, halaman tidak menjadi layar putih kosong (*White Screen of Death*) dan user masih bisa memakai navigasi atau tombol *Try Again*. Tangkap error yang terjadi di luar siklus render (event handler/async) secara eksplisit ke Sentry.
- **Angular v19+**: Daftarkan implementasi custom **`ErrorHandler`** (`{ provide: ErrorHandler, useClass: GlobalObservabilityErrorHandler }`) di `app.config.ts` untuk menangkap seluruh unhandled exceptions di level aplikasi sekaligus memicu toast pemberitahuan user yang ramah.

### 4.2 Sentry + Source Maps CI & OpenTelemetry (`traceparent`)

1. **Sentry Error Tracking**:
   - Upload **Hidden Source Maps** saat build CI dengan tag `release` Git SHA yang persis sama dengan bundle deploy. Ini memungkinkan kamu melihat baris TypeScript asli di stack trace error production tanpa membuka source map ke publik.
   - Tambahkan **User Context** (ID user/tenant tanpa PII sensitif seperti password/NIK) dan **Breadcrumbs** (aksi klik/navigasi terakhir sebelum crash).
2. **OpenTelemetry Distributed Tracing di Browser**:
   - Saat aplikasi React (`fetch`) atau Angular (`HttpInterceptorFn`) memanggil backend, suntikkan header W3C **`traceparent`** dari OpenTelemetry Browser SDK!
   - Hasilnya luar biasa: ketika halaman lambat 6 detik, tim bisa melacak satu *Trace ID* mulai dari **klik tombol di browser → waktu eksekusi BFF → query SQL di microservice backend** dalam satu timeline terpadu (Grafana Tempo / Datadog / Jaeger).
3. **RUM (Real User Monitoring) Web Vitals**:
   - Gunakan paket ringan `web-vitals` (`onLCP`, `onINP`, `onCLS`) untuk mengirim metrik performa asli pengguna production (dikelompokkan per route & tipe koneksi/perangkat) ke sistem analitik, bukan hanya mengandalkan skor Lighthouse di laptop developer yang kencang.

---

## 5. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Menguji Detail Implementasi Internal & Hardcoded Sleep di Test

```tsx
// BAD: Test rapuh yang menguji nama fungsi internal / state hook / DOM class CSS,
// sehingga refactor internal tanpa mengubah perilaku user langsung mematahkan test!
expect(wrapper.find(".btn-blue-v2").exists()).toBe(true);
expect(mockSetState).toHaveBeenCalledWith("loading");

// GOOD: Test perilaku nyata yang dilihat dan dirasakan pengguna / screen reader
expect(screen.getByRole("button", { name: /bayar/i })).toBeDisabled();
expect(await screen.findByRole("status")).toHaveTextContent(/pembayaran berhasil/i);
```

### Kasus 2: Mengirim Data Sensitif (PII) ke Sentry & Mengabaikan `onUnhandledRequest` di MSW

```typescript
// BAD: MSW diam-diam meloloskan request yang lupa di-mock ke jaringan asli atau logging payload kartu kredit!
// GOOD: Selalu set `{ onUnhandledRequest: "error" }` di test suite agar endpoint tak terduga langsung ketahuan,
// serta pasang `beforeSend` di Sentry untuk menyaring (scrub) field `password`, `token`, dan `nik`.
```

---

## 6. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Codebase lama memakai **Enzyme** (`shallow()`, `mount()`) dan **Jest** dengan banyak snapshot test raksasa (`toMatchSnapshot()`) yang sering di-update membabi-buta dengan `jest -u` tanpa dibaca. Ekosistem modern mengganti Enzyme dengan **React Testing Library** dan bermigrasi ke **Vitest** (kompatibel API Jest namun jauh lebih cepat berkat native ESM & Vite).
- **Angular Legacy**: Proyek Angular lama memakai **Karma + Jasmine** + `async`/`fakeAsync`/`tick()` yang lambat karena meluncurkan browser Chrome hanya untuk unit test. Mulai Angular v16–v19+, tim modern beralih ke **Jest** atau **Vitest** (didukung builder eksperimental Angular / AnalogJS Vitest) serta memakai **`TestBed.flushEffects()`** untuk menguji Signal effects secara deterministik. Untuk E2E, **Protractor** sudah resmi dihentikan dan wajib diganti ke **Playwright** atau Cypress.

---

## 7. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Stack Testing & Observability

| Kebutuhan | Pilihan Rekomendasi | Alternatif | Trade-off & Catatan |
| :--- | :--- | :--- | :--- |
| **Test Runner Unit & Komponen** | **Vitest** (React & Angular modern) | Jest | Vitest jauh lebih cepat pada proyek ESM/Vite; di Angular tetap pastikan konfigurasi analog/jest-preset sesuai versi `@angular/core`. |
| **Mocking API di Integration Test** | **MSW (Mock Service Worker)** | `vi.spyOn(global, 'fetch')` / `HttpTestingController` | MSW menguji seluruh pipeline nyata (termasuk `HttpInterceptorFn` & TanStack Query retry). `HttpTestingController` Angular tetap bagus khusus untuk menguji logika unit sebuah interceptor secara terisolasi. |
| **E2E Framework** | **Playwright** | Cypress | Playwright unggul di eksekusi paralel gratis di CI, multi-tab/iframe auth SSO (Keycloak/OAuth redirect lintas domain!), dan kecepatan. |

---

## 8. Cek Pemahaman & Mini-Challenge

1. **Testing Trophy Focus**: Mengapa 80% usaha testing komponen sebaiknya berada di **Integration Test berbasis Testing Library + MSW**, bukan 100% di *shallow unit test* yang mem-mock semua child dan service?
2. **Observability Correlation**: Bagaimana cara menghubungkan keluhan pengguna *"Halaman Invoice loading 8 detik"* di frontend React/Angular langsung ke log slow query database di backend?
3. **Mini-Challenge**: Ambil komponen Form atau Pencarian dari Bab 09/10, buat handler **MSW** untuk kondisi sukses (`200`), validasi error (`422`), dan network failure (`500`), lalu tulis test integrasi menggunakan **Vitest + Testing Library** yang memverifikasi state tombol disabled, pesan `role="alert"`, dan pemulihan saat user mencoba ulang.

---

[Daftar Isi](../README.md) | [← Bab 15: Authentication, Authorization & Frontend Security](./15-authentication-authorization-dan-frontend-security.md) | [Bab Berikutnya: Arsitektur Folder, Design Patterns & Clean Frontend →](./17-arsitektur-folder-design-patterns-dan-clean-frontend.md)
