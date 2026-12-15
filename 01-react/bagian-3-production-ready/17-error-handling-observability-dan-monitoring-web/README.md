# Modul 17 · Error handling, observability & monitoring web

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Level:** Menengah · **Estimasi:** ±4 jam
>
> **Prasyarat:** [Modul 16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md), [Error boundary](../../../05-lampiran/glosarium.md#error-boundary), [Traceparent](../../../05-lampiran/glosarium.md#traceparent), [Source map](../../../05-lampiran/glosarium.md#source-map), Node.js `>= 26`, dan pnpm `>= 10`

Satu bug kecil pada widget statistik atau gagal parse payload API dapat menjatuhkan seluruh pohon komponen React menjadi **layar putih total** (White Screen of Death) apabila tidak dibatasi oleh Error Boundary. Di sisi lain, saat operator **AntreRapi** (`PT Antre Rapi Nusantara`) melaporkan error di browser, tim engineering membutuhkan stack trace asli melalui **hidden source maps**, pelacakan `unhandledrejection`, serta korelasi header **W3C `traceparent`** agar keluhan di UI terhubung langsung ke log API backend tanpa membocorkan data PII pelanggan (`BR-05`).

Modul ini membahas isolasi kegagalan per widget menggunakan **`react-error-boundary`**, penangkapan **`unhandledrejection`** global dengan redaksi PII ala Sentry + **hidden source maps** Vite 8, propagasi **OpenTelemetry Browser (`traceparent`)** beserta **RUM Core Web Vitals**, dan migrasi dari class `getDerivedStateFromError` legacy.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Mengisolasi kegagalan render di tiap widget menggunakan **`ErrorBoundary`** (`react-error-boundary`) beserta tombol recovery (`resetErrorBoundary`) agar widget tetangga tetap berjalan.
2. Menangkap error asinkron melalui listener global **`unhandledrejection`** dan menyensor NIK, nomor telepon, email, serta token Bearer (`BR-05`) sebelum payload dikirim ke error tracker.
3. Mengonfigurasi **hidden source maps** (`build.sourcemap: 'hidden'`) di Vite 8 sehingga berkas `.js.map` tersedia untuk pipeline Sentry/OTel tanpa terekspos di bundle publik pengguna.
4. Menyuntikkan header **W3C `traceparent`** (`00-<traceId>-<spanId>-01`) ke request API serta mengukur skor **RUM Core Web Vitals** (`LCP`, `INP`, `CLS`).

---

## Konsep

```mermaid
flowchart LR
    A["Error Widget / Promise Rejection"] --> B["ErrorBoundary / Listener Global"]
    B --> C["Redaksi PII UU PDP (BR-05)"]
    C --> D["Sentry + Hidden Source Maps (.js.map)"]
    E["Aksi Fetch Operator"] --> F["Header traceparent W3C + X-Tenant-Slug"]
    F --> G["API Backend & Grafana OTel (infra/)"]
```

### Masalah yang diselesaikan

Tanpa Error Boundary per widget, satu exception di komponen minor langsung mengosongkan seluruh halaman konsol resepsionis. Tanpa redaksi PII sebelum mengirim telemetry, pesan error yang membawa NIK atau nomor telepon pelanggan langsung melanggar **UU PDP** di dashboard monitoring. Tanpa `traceparent`, tim frontend dan backend sulit menghubungkan request lambat di browser dengan span di backend.

### 1. Error Boundary Per Widget (`react-error-boundary`)

Error Boundary menangkap error JavaScript pada fase render, lifecycle, dan constructor komponen anak di bawahnya—lalu menampilkan UI fallback aksesibel (`role="alert"`) dan tombol **Muat ulang widget** (`resetErrorBoundary`). Error Boundary tidak menangkap error di event handler atau Promise asinkron, sehingga keduanya perlu ditangani dengan `try/catch` serta listener global.

### 2. Global `unhandledrejection`, Redaksi PII & Hidden Source Maps

- **Listener global (`error` & `unhandledrejection`):** menangkap Promise reject yang terlupa `.catch()`, membersihkan NIK/telepon/email/token lewat `redactSensitiveText`, dan selalu mengembalikan fungsi cleanup agar tidak bocor listener.
- **Hidden Source Maps (`sourcemap: 'hidden'`):** Vite 8 tetap menghasilkan berkas `.js.map` untuk diunggah ke Sentry saat CI deploy, tetapi menghapus komentar `//# sourceMappingURL=...` dari berkas `.js` produksi sehingga kode sumber mentah tidak terbuka di DevTools pengguna umum.

### 3. OpenTelemetry `traceparent` & RUM Core Web Vitals

Setiap request API penting menyisipkan header W3C `traceparent` (`00-<32hex>-<16hex>-01`) dan `X-Tenant-Slug` (`BR-01`) sehingga trace frontend dapat dipantau berdampingan di profile `observability` [infra/docker-compose.yml](../../../infra/docker-compose.yml) (`grafana/otel-lgtm`). Untuk **Real User Monitoring (RUM)**, sampel `LCP`, `INP`, dan `CLS` dikelompokkan ke rating `good`, `needs-improvement`, atau `poor` sebelum dikirim secara batch.

### Legacy Bridge Note

Codebase React lama mendefinisikan Error Boundary sebagai class component dengan `static getDerivedStateFromError` dan `componentDidCatch` tanpa mekanisme reset:

```tsx
// Pseudo-code, tidak untuk dijalankan
class LegacyBoundary extends React.Component<Props, { hasError: boolean }> {
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? <p>Terjadi error.</p> : this.props.children;
  }
}
```

Membungkus widget modern dengan **`react-error-boundary`** menghilangkan boilerplate class component sekaligus menyediakan prop `onReset`, `resetKeys`, dan `resetErrorBoundary` siap pakai.

---

## Praktik

Proyek pendamping di [`kode/`](kode/README.md) (`antrerapi-m17-observability`) mengimplementasikan `WidgetErrorBoundary`, global `unhandledrejection` capture dengan redaksi PII, Vite hidden source maps, propagasi W3C `traceparent`, serta evaluasi RUM Core Web Vitals.

### Langkah 1 · Error Boundary Per Widget (`WidgetErrorBoundary`)

```tsx
// File: src/components/widget-error-boundary.tsx
import type { ReactNode } from 'react';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import { buildErrorReport, type TelemetryErrorEvent } from '../observability/error-reporter.ts';

function WidgetFallback({
  widgetName,
  error,
  resetErrorBoundary,
}: FallbackProps & { widgetName: string }) {
  const safeMessage = error instanceof Error ? error.message : 'Terjadi gangguan pada widget.';
  return (
    <div role="alert" className="error-banner">
      <p>
        <strong>Widget {widgetName} mengalami gangguan:</strong> {safeMessage}
      </p>
      <button type="button" onClick={resetErrorBoundary}>
        Muat ulang widget {widgetName}
      </button>
    </div>
  );
}

export function WidgetErrorBoundary({
  widgetName,
  tenantSlug,
  onReport,
  onReset,
  children,
}: {
  widgetName: string;
  tenantSlug: string;
  onReport?: (event: TelemetryErrorEvent) => void;
  onReset?: () => void;
  children: ReactNode;
}) {
  return (
    <ErrorBoundary
      fallbackRender={(props) => <WidgetFallback {...props} widgetName={widgetName} />}
      onError={(error) => {
        onReport?.(
          buildErrorReport({
            error,
            source: 'error-boundary',
            tenantSlug,
            widgetName,
          }),
        );
      }}
      {...(onReset ? { onReset } : {})}
    >
      {children}
    </ErrorBoundary>
  );
}
```

### Langkah 2 · Redaksi PII & Listener Global `unhandledrejection`

```typescript
// File: src/observability/error-reporter.ts
// ...
export function redactSensitiveText(raw: string): string {
  return raw
    .replace(NIK_PATTERN, '[NIK-DISENSOR]')
    .replace(PHONE_PATTERN, '[TELEPON-DISENSOR]')
    .replace(EMAIL_PATTERN, '[EMAIL-DISENSOR]')
    .replace(BEARER_PATTERN, 'Bearer [TOKEN-DISENSOR]');
}
```

### Langkah 3 · Propagasi `traceparent` & Hidden Source Maps Vite 8

```typescript
// File: src/observability/traceparent.ts
// ...
export async function tracedFetch(
  url: string,
  {
    tenantSlug,
    traceparent = createTraceparent(),
    init = {},
  }: {
    tenantSlug: string;
    traceparent?: string;
    init?: RequestInit;
  },
): Promise<{ response: Response; traceparent: string }> {
  const headers = new Headers(init.headers);
  headers.set('traceparent', traceparent);
  headers.set('X-Tenant-Slug', tenantSlug);

  const response = await fetch(url, {
    ...init,
    headers,
  });

  return { response, traceparent };
}
```

### Menjalankan dan menguji proyek pendamping

```powershell
cd 01-react/bagian-3-production-ready/17-error-handling-observability-dan-monitoring-web/kode
pnpm install --frozen-lockfile
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
SEMUA LULUS (7/7 pemeriksaan Modul 17 React).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Aktifkan `build.sourcemap: 'hidden'`, unggah berkas `.js.map` hanya ke server Sentry/observability internal di pipeline CI, lalu hapus `.js.map` sebelum artefak `dist/` di-deploy ke CDN publik.

- **Pasang Error Boundary per fitur/widget utama:** Jangan hanya memasang satu boundary di root `<App />`; isolasi tiap widget agar error di satu panel tidak menghentikan seluruh transaksi outlet.
- **Sensor seluruh PII sebelum payload keluar dari browser (`BR-05`):** Redaksi NIK, nomor telepon, email, serta header `Authorization` wajib berjalan sebelum telemetry dikirim ke pihak ketiga.
- **Sertakan `traceparent` di layer HTTP client terpusat:** Hindari menyuntikkan header trace secara manual di setiap komponen.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengaktifkan `sourcemap: true` di production membuat browser memuat komentar `//# sourceMappingURL=...` dan membocorkan seluruh struktur TypeScript asli beserta komentar bisnis internal ke publik.

### 1. Membiarkan `sourcemap: true` terbuka di CDN publik

```typescript
// Pseudo-code, tidak untuk dijalankan
export default defineConfig({
  build: { sourcemap: true }, // Komentar sourceMappingURL ikut ter-deploy ke publik!
});
```

**Akibatnya:** Siapa pun dapat membuka tab Sources di DevTools dan mengunduh source code TypeScript lengkap. **Perbaikannya:**

```typescript
// Kode benar: hasilkan .js.map tersembunyi untuk diunggah ke Sentry dari pipeline CI
export default defineConfig({
  build: { sourcemap: 'hidden' },
});
```

### 2. Mengirim objek `Error` mentah ke telemetry tanpa redaksi PII

```typescript
// Pseudo-code, tidak untuk dijalankan
telemetry.captureException(err); // Pesan error bisa membawa NIK/telepon pelanggan!
```

**Akibatnya:** Data pribadi pelanggan tercatat permanen di log monitoring dan melanggar UU PDP. **Perbaikannya:**

```typescript
// Kode benar: redaksi seluruh data sensitif sebelum payload dikirim
const safeReport = buildErrorReport({ error: err, source: 'window-error', tenantSlug });
```

---

## Di dunia nyata

Saat ribuan gerai UMKM memakai AntreRapi secara bersamaan, kombinasi Error Boundary per widget, hidden source maps, redaksi PII UU PDP, dan korelasi `traceparent` mempercepat MTTR (Mean Time to Resolution) tim engineering tanpa mengorbankan privasi pelanggan maupun stabilitas operasional meja kasir.

---

## Latihan

Seluruh latihan berada di folder `solusi/latihan-1` sampai `solusi/latihan-4`:

1. **[Dasar]** Bangun `WidgetFallbackBoundary` memakai `react-error-boundary` dengan tombol pemulihan `resetErrorBoundary` ([solusi/latihan-1/](solusi/latihan-1/README.md)).
   - *Kriteria selesai:* Widget yang crash menampilkan `role="alert"` dan pulih kembali saat tombol retry diklik.
2. **[Menengah]** Implementasikan `redactErrorEvent` untuk menyensor NIK, telepon, email, dan header `Authorization` (`BR-05`) ([solusi/latihan-2/](solusi/latihan-2/README.md)).
   - *Kriteria selesai:* Seluruh nilai sensitif terganti placeholder sensor dan lulus `pnpm test`.
3. **[Menengah]** Buat `createTraceparentHeader` dan `fetchWithTraceparent` untuk propagasi header W3C `traceparent` via MSW 3 ([solusi/latihan-3/](solusi/latihan-3/README.md)).
   - *Kriteria selesai:* Header cocok dengan pola `00-<32hex>-<16hex>-01` dan diterima di handler MSW 3.
4. **[Tantangan]** Bangun `evaluateWebVital` dan `createRumBatcher` untuk klasifikasi `LCP`/`INP`/`CLS` serta flush antrean metrik ([solusi/latihan-4/](solusi/latihan-4/README.md)).
   - *Kriteria selesai:* Threshold `good`/`needs-improvement`/`poor` akurat dan `flush()` mengosongkan antrean.

---

## Ringkasan

- Isolasi error render tiap widget dengan **`react-error-boundary`** + tombol recovery `resetErrorBoundary`.
- Tangkap error asinkron global lewat **`unhandledrejection`** dan wajibkan redaksi PII (`BR-05`) sebelum dikirim ke telemetry.
- Gunakan **`build.sourcemap: 'hidden'`** di Vite 8 agar debugging stack trace di Sentry tetap akurat tanpa membocorkan source code ke publik.
- Suntikkan header **W3C `traceparent`** di HTTP client serta pantau **RUM Core Web Vitals** (`LCP`, `INP`, `CLS`).

---

## Referensi resmi

- [React Documentation · Catching rendering errors with an error boundary](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [`react-error-boundary` Documentation](https://github.com/bvaughn/react-error-boundary)
- [W3C Trace Context Specification (`traceparent`)](https://www.w3.org/TR/trace-context/)
- [web.dev · Core Web Vitals (`LCP`, `INP`, `CLS`)](https://web.dev/articles/vitals)

---

## Checkpoint capstone

Terapkan modul ini ke [capstone AntreRapi Console](../../capstone-saas-booking-console/README.md) (Milestone M3):

- [ ] Setiap widget utama konsol dibungkus `WidgetErrorBoundary` dengan tombol pemulihan mandiri.
- [ ] Seluruh request API konsol menyuntikkan header `traceparent` W3C dan build produksi memakai `sourcemap: 'hidden'`.

---

← [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../../bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) →
