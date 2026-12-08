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
// mocks/handlers.ts — Handler mock HTTP bertipe aman (identik untuk React maupun Angular)
import { http, HttpResponse } from "msw";

interface ApplyCouponPayload {
  code: string;
}

export const handlers = [
  http.post<never, ApplyCouponPayload>("/api/coupons/apply", async ({ request }) => {
    const body = await request.json();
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

Pastikan `vitest.setup.ts` (didaftarkan di `setupFiles` pada `vitest.config.ts`) mengimpor matcher `jest-dom` untuk Vitest dan membersihkan DOM setiap selesai test:

```typescript
// vitest.setup.ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});
```

> **Tip Komponen dengan TanStack Query**: Jika komponen memakai `useQuery`/`useMutation`, bungkus komponen pada helper `renderWithClient()` dengan `new QueryClient({ defaultOptions: { queries: { retry: false } } })` baru di **setiap test** agar cache antar-test tidak bocor dan error 500/422 langsung gagal tanpa menunggu 3x retry.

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

Angular v19+ mendukung penuh testing komponen **Zoneless** (memakai `provideExperimentalZonelessChangeDetection()` di v19, yang resmi stabil menjadi `provideZonelessChangeDetection()` di Angular v20+) serta menyediakan dua cara elegan berinteraksi dengan UI:
1. **`@testing-library/angular`**: Pengalaman query berbasis aksesibilitas yang identik dengan React Testing Library.
2. **Angular CDK `ComponentHarness`**: Abstraksi *Page Object* di level komponen yang sangat kuat untuk library UI kompleks (seperti Angular Material `MatSelectHarness`, `MatDialogHarness`) sehingga test tidak pernah pecah ketika struktur DOM internal Material berubah!

```typescript
// coupon-box.component.spec.ts (Angular TestBed + HttpClient withFetch + MSW)
import { provideHttpClient, withFetch } from "@angular/common/http";
import { provideExperimentalZonelessChangeDetection } from "@angular/core"; // v20+: provideZonelessChangeDetection()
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
        provideHttpClient(withFetch()),
      ],
    });

    await user.type(screen.getByLabelText(/kode kupon/i), "HEMAT50");
    await user.click(screen.getByRole("button", { name: /terapkan/i }));

    expect(await screen.findByText(/diskon rp 50\.000/i)).toBeInTheDocument();
  });
});
```

Berikut pola **Angular CDK `ComponentHarness`** untuk menjaga test komponen/desain sistem tetap tahan terhadap perubahan struktur DOM internal:

```typescript
// coupon-box.harness.ts & coupon-box.harness.spec.ts
import { ComponentHarness } from "@angular/cdk/testing";
import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { provideHttpClient, withFetch } from "@angular/common/http";
import { provideExperimentalZonelessChangeDetection } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { CouponBoxComponent } from "./coupon-box.component";

export class CouponBoxHarness extends ComponentHarness {
  static hostSelector = "app-coupon-box";

  private getCouponInput = this.locatorFor("input[name='coupon']");
  private getApplyButton = this.locatorFor("button[type='submit']");
  private getDiscountBanner = this.locatorForOptional("[data-testid='discount-banner']");

  async applyCoupon(code: string): Promise<void> {
    const input = await this.getCouponInput();
    await input.clear();
    await input.sendKeys(code);
    await (await this.getApplyButton()).click();
  }

  async getDiscountText(): Promise<string | null> {
    const banner = await this.getDiscountBanner();
    return banner ? banner.text() : null;
  }
}

// Pemakaian di spec: TestbedHarnessEnvironment menangani change detection & stabilitas otomatis
it("menerapkan kupon lewat ComponentHarness", async () => {
  TestBed.configureTestingModule({
    imports: [CouponBoxComponent],
    providers: [provideExperimentalZonelessChangeDetection(), provideHttpClient(withFetch())],
  });
  const fixture = TestBed.createComponent(CouponBoxComponent);
  const harness = await TestbedHarnessEnvironment.harnessForFixture(fixture, CouponBoxHarness);

  await harness.applyCoupon("HEMAT50");
  expect(await harness.getDiscountText()).toContain("50.000");
});
```

---

## 3. End-to-End (E2E) Testing, Contract Testing & Automated A11y

**Playwright** adalah standar E2E modern (menggantikan Selenium & banyak kasus Cypress) karena mendukung multi-browser (Chromium, Firefox, WebKit), *auto-waiting* deterministik, eksekusi paralel (*sharding*) super cepat di CI, dan *Trace Viewer* interaktif untuk debugging test yang gagal di CI.

### 3.1 Praktik Terbaik Playwright Production

1. **Reuse Authentication State (`storageState`)**: Jangan mengulang alur login UI di 50 test! Buat 1 project `setup` yang login sekali dan menyimpan cookie/state ke `.auth/user.json`, lalu test lain langsung mulai dalam kondisi terautentikasi. **Wajib masukkan `.auth/` ke `.gitignore`** agar cookie/token sesi test tidak pernah ter-commit ke repositori!
2. **Anti-Flake Rules**:
   - **Dilarang keras** memakai `await page.waitForTimeout(3000)` (*hardcoded sleep*)!
   - Selalu gunakan **Web-First Assertions** (`await expect(locator).toBeVisible()`) dan *role-based locators* (`page.getByRole('button', { name: 'Bayar' })`).
3. **Page Object Model (POM)**: Bungkus selector & aksi halaman kompleks dalam class POM agar perubahan UI hanya di-update di 1 file.

```typescript
// playwright.config.ts (Cuplikan Konfigurasi Setup + StorageState + Trace)
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    baseURL: process.env["E2E_BASE_URL"] ?? "http://localhost:4200",
    trace: "on-first-retry", // Rekam DOM/Network/Console trace hanya saat retry di CI
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: ".auth/user.json" },
      dependencies: ["setup"],
    },
  ],
});
```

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

### 3.2 Contract Testing & Automated Accessibility / Visual Testing

- **API Contract Testing**: Mock MSW manual bisa melenceng dari backend asli (*mock drift*). Untuk mitigasi:
  - Hasilkan tipe TypeScript & mock validator langsung dari spesifikasi **OpenAPI/Swagger** backend (misalnya `openapi-typescript` + `openapi-msw` / validasi skema **Zod** yang dibagikan di monorepo), atau jalankan **Consumer-Driven Contract Testing (Pact)** agar perubahan field breaking di backend memblokir pipeline sebelum deploy.
- **Automated Accessibility (`axe-core`) & Visual Regression**:
  - Di Playwright, gabungkan `@axe-core/playwright` (`new AxeBuilder({ page }).analyze()`) pada alur kritis untuk mendeteksi pelanggaran kontras WCAG AA, label hilang, dan ARIA invalid secara otomatis; di Vitest, pakai `vitest-axe` untuk komponen UI terisolasi.
  - Untuk desain sistem, jalankan visual snapshot terstandar (misalnya Playwright `toHaveScreenshot()` di dalam container Docker Linux yang konsisten font/DPI-nya, atau layanan seperti Chromatic/Percy).

---

## 4. Production Observability: Error Boundaries, Sentry, OpenTelemetry & RUM

Pengujian sebelum rilis tidak pernah bisa mensimulasikan semua kombinasi ekstensi browser, jaringan 3G terputus, dan perangkat pengguna di dunia nyata. Kamu butuh **Observability** di tiga pilar:

### 4.1 Global Error Handling & Graceful Degradation

- **React 19+**: Gunakan `onCaughtError` dan `onUncaughtError` pada `createRoot()` sebagai hook terpusat ke Sentry, lalu bungkus widget independen (Sidebar, Chart, Checkout Summary) dengan **`ErrorBoundary`** (`react-error-boundary`) agar crash 1 widget tidak menghasilkan *White Screen of Death*.
- **Angular v19+**: Daftarkan custom **`ErrorHandler`** di `app.config.ts` untuk menangkap unhandled exceptions level aplikasi sekaligus melaporkan ke Sentry tanpa memblokir pengguna.

```tsx
// React 19 Error Monitoring Root + Granular ErrorBoundary
import * as Sentry from "@sentry/react";
import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "react-error-boundary";

createRoot(document.getElementById("root")!, {
  onCaughtError: (error, errorInfo) => {
    Sentry.captureException(error, { extra: { componentStack: errorInfo.componentStack } });
  },
  onUncaughtError: (error, errorInfo) => {
    Sentry.captureException(error, { extra: { componentStack: errorInfo.componentStack } });
  },
});

export function WidgetShell({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary
      fallbackRender={({ resetErrorBoundary }) => (
        <div role="alert">
          <p>Widget gagal dimuat.</p>
          <button type="button" onClick={resetErrorBoundary}>Coba Lagi</button>
        </div>
      )}
    >
      {children}
    </ErrorBoundary>
  );
}
```

```typescript
// Angular GlobalObservabilityErrorHandler (app.config.ts: { provide: ErrorHandler, useClass: GlobalObservabilityErrorHandler })
import { ErrorHandler, Injectable, inject } from "@angular/core";
import * as Sentry from "@sentry/angular";
import { ToastService } from "./toast.service";

@Injectable()
export class GlobalObservabilityErrorHandler implements ErrorHandler {
  private readonly toast = inject(ToastService);

  handleError(error: unknown): void {
    Sentry.captureException(error);
    this.toast.showError("Terjadi gangguan tak terduga. Tim kami telah menerima laporannya.");
    console.error("[GlobalObservability]", error);
  }
}
```

### 4.2 Sentry Source Maps, OpenTelemetry (`traceparent`) & RUM Web Vitals

1. **Sentry Error Tracking + Hidden Source Maps**:
   - Upload **Hidden Source Maps** saat build CI dengan tag `release` Git SHA yang persis sama dengan bundle deploy (lalu hapus `.map` sebelum upload ke CDN publik). Ini menampilkan baris TypeScript asli di Sentry tanpa membocorkan kode sumber ke browser pengguna.
   - Tambahkan **User Context** (ID user/tenant yang sudah di-hash atau non-PII, tanpa password/NIK) dan **Breadcrumbs**.
2. **OpenTelemetry Distributed Tracing di Browser**:
   - Injeksi header W3C **`traceparent`** otomatis pada request `fetch`/`XHR` ke API backend agar satu *Trace ID* menelusuri klik tombol browser → BFF → query SQL microservice di Grafana Tempo/Datadog/Jaeger.
   - **Penting (CORS)**: Server API **wajib** mengizinkan header `traceparent` dan `tracestate` pada `Access-Control-Allow-Headers` saat CORS preflight `OPTIONS` agar browser tidak memblokir request terinstrumentasi!
3. **RUM (Real User Monitoring) Web Vitals**:
   - Kirim metrik performa dunia nyata via `navigator.sendBeacon()` agar tetap terkirim saat user menutup atau berpindah tab.

```typescript
// telemetry.ts — Cuplikan Inisialisasi OpenTelemetry Browser + Web Vitals RUM
import { ZoneContextManager } from "@opentelemetry/context-zone"; // Opsional di Angular Zone; di Zoneless/React cukup default StackContextManager
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { registerInstrumentations } from "@opentelemetry/instrumentation";
import { FetchInstrumentation } from "@opentelemetry/instrumentation-fetch";
import { WebTracerProvider, BatchSpanProcessor } from "@opentelemetry/sdk-trace-web";
import { onCLS, onINP, onLCP, type Metric } from "web-vitals";

export function initTelemetry(): void {
  const exporter = new OTLPTraceExporter({ url: "/api/otel/v1/traces" });
  const provider = new WebTracerProvider({
    spanProcessors: [new BatchSpanProcessor(exporter)],
  });
  provider.register({ contextManager: new ZoneContextManager() }); // Hapus contextManager pada app Zoneless/React murni

  registerInstrumentations({
    instrumentations: [
      new FetchInstrumentation({
        // WAJIB dibatasi ke origin backend milik sendiri agar header traceparent tidak bocor ke pihak ke-3!
        propagateTraceHeaderCorsUrls: [/^https:\/\/api\.tokoku\.id\/.*/],
      }),
    ],
  });

  const sendVital = (metric: Metric): void => {
    const body = JSON.stringify({
      name: metric.name,
      value: metric.value,
      rating: metric.rating,
      path: window.location.pathname,
    });
    navigator.sendBeacon("/api/rum/vitals", body);
  };

  onLCP(sendVital);
  onINP(sendVital);
  onCLS(sendVital);
}
```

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
// BAD: MSW diam-diam meloloskan request ke internet saat test, dan Sentry mengirim payload sensitif apa adanya!
server.listen();
Sentry.init({ dsn: "..." }); // Authorization header / NIK / password bisa ikut terkirim di breadcrumb/request!

// GOOD: Gagalkan test seketika bila ada endpoint belum ter-mock & scrub PII di beforeSend Sentry
import * as Sentry from "@sentry/react";

server.listen({ onUnhandledRequest: "error" });

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  release: import.meta.env.VITE_GIT_SHA,
  sendDefaultPii: false,
  beforeSend(event) {
    if (event.request?.headers) {
      delete event.request.headers["authorization"];
      delete event.request.headers["cookie"];
    }
    if (event.extra) {
      for (const key of ["password", "token", "nik", "creditCard"]) {
        if (key in event.extra) {
          event.extra[key] = "[REDACTED]";
        }
      }
    }
    return event;
  },
});
```

---

## 6. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **React Legacy**: Codebase lama memakai **Enzyme** (`shallow()`, `mount()`) dan **Jest** dengan banyak snapshot test raksasa (`toMatchSnapshot()`) yang sering di-update membabi-buta dengan `jest -u` tanpa dibaca. Ekosistem modern mengganti Enzyme dengan **React Testing Library** dan bermigrasi ke **Vitest** (kompatibel API Jest namun jauh lebih cepat berkat native ESM & Vite).
- **Angular Legacy**: Proyek Angular lama memakai **Karma + Jasmine** + `async`/`fakeAsync`/`tick()` yang lambat karena meluncurkan browser Chrome hanya untuk unit test. Mulai Angular v19–v20+, tim modern beralih ke **Jest** atau **Vitest** (didukung builder `@angular/build:unit-test` / AnalogJS Vitest) serta memakai **`TestBed.flushEffects()`** untuk mengeksekusi Signal effects terisolasi, atau **`fixture.detectChanges()`** / **`await fixture.whenStable()`** (dan **`TestBed.tick()`** pada Angular v20+) untuk mengevaluasi template + efek secara penuh di mode Zoneless. Untuk E2E, **Protractor** sudah resmi dihentikan dan wajib diganti ke **Playwright** atau Cypress.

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
