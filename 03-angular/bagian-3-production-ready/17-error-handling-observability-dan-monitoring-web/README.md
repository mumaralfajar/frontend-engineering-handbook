# Modul 17 · Error Handling, Observability & Monitoring Web

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-Ready  
**Level:** Menengah–Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai `ErrorHandler`, `HttpInterceptorFn`, dan perlindungan PII (Modul 09, 13–14).

> **Ringkasan singkat:** Membangun sistem observabilitas end-to-end pada portal **FinCore** Angular 22 melalui `ErrorHandler` global kustom dengan redaksi PII (`BR-04`), propagasi header W3C [traceparent](../../../05-lampiran/glosarium.md#traceparent) dan `X-Correlation-Id` lewat `HttpInterceptorFn` menuju backend Spring Boot, serta pelacakan error & [RUM](../../../05-lampiran/glosarium.md#rum) Web Vitals ke [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry) (`otel-lgtm` Grafana) dan Sentry Angular.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengimplementasikan `ErrorHandler` global kustom di `appConfig` untuk menangkap error sinkron maupun asinkron tak tertangani tanpa menjatuhkan seluruh aplikasi.
2. Menyuntikkan header W3C [traceparent](../../../05-lampiran/glosarium.md#traceparent) (`00-<32hex>-<16hex>-01`) dan `X-Correlation-Id` secara otomatis pada setiap request `HttpClient` lewat `HttpInterceptorFn`.
3. Menyensor data sensitif PII (NIK 16 digit `BR-04`) sebelum payload error dikirim ke Sentry atau collector OpenTelemetry.
4. Menghubungkan jejak frontend dengan microservice Spring Boot serta metrik Web Vitals ([INP](../../../05-lampiran/glosarium.md#inp), [LCP](../../../05-lampiran/glosarium.md#lcp), [CLS](../../../05-lampiran/glosarium.md#cls)) di dashboard `otel-lgtm`.
5. Mengaudit dan menghilangkan pola legacy `subscribe({ error: () => {} })` yang menelan error secara senyap.

---

## Konsep

### 1. Distributed Tracing Frontend ↔ Spring Boot

```mermaid
flowchart LR
    A["Angular HttpClient + tracePropagationInterceptor"] -->|"traceparent + X-Correlation-Id"| B["API Gateway / Spring Boot FinCore"]
    C["FinCoreGlobalErrorHandler"] -->|"Redact NIK BR-04"| D["OpenTelemetry / Sentry"]
```

Dengan menyematkan `traceparent` berformat W3C (`00-<traceId 32 hex>-<spanId 16 hex>-01`) di setiap HTTP request, tim SRE bisa menelusuri satu keluhan teller dari klik tombol di browser hingga query SQL di core banking.

### 2. Global `ErrorHandler` & Redaksi PII (`BR-04`)

Setiap pesan exception yang masuk ke `FinCoreGlobalErrorHandler.handleError(error)` wajib melewati `redactPii()` agar NIK 16 digit tidak pernah bocor ke log eksternal.

### Legacy Bridge Note

Di aplikasi Angular lama, error sering ditangani secara ad-hoc dengan `.subscribe({ next: ..., error: (e) => console.log(e) })` atau bahkan `catchError(() => EMPTY)` tanpa meneruskan ke collector terpusat. Akibatnya, kegagalan di mesin teller cabang tidak pernah tercatat di Sentry/Grafana sampai nasabah mengajukan komplain.

---

## Contoh implementasi

1. **TelemetryService** (`kode/src/app/core/telemetry.service.ts`): Membuat W3C `traceparent` dan `X-Correlation-Id` valid serta mencatat log terstruktur yang sudah disensor (`BR-04`).
2. **FinCoreGlobalErrorHandler** (`kode/src/app/core/global-error.handler.ts`): `ErrorHandler` kustom terdaftar di `appConfig`.
3. **tracePropagationInterceptor** (`kode/src/app/core/trace-propagation.interceptor.ts`): Menyuntikkan `traceparent` dan `X-Correlation-Id` pada semua request HTTP.
4. **Verifikasi Vitest 5** (`kode/src/app/app.component.spec.ts`): Menguji format regex `traceparent`, keberadaan `X-Correlation-Id`, dan redaksi NIK oleh `FinCoreGlobalErrorHandler`.

---

## Di dunia nyata

Ketika transaksi RTGS gagal dengan status `504` pada jam sibuk tutup buku, tanpa `X-Correlation-Id` dan `traceparent`, tim backend dan frontend saling melempar tanggung jawab karena tidak ada ID tunggal untuk mencocokkan log browser dengan span microservice.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan generator & validator format W3C [traceparent](../../../05-lampiran/glosarium.md#traceparent) (`buildW3cTraceparent` & `isValidW3cTraceparent`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun fungsi redaksi PII untuk payload telemetry (`sanitizeTelemetryPayload`, `BR-04`).
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang klasifikator tingkat keparahan error global (`classifyErrorSeverity`).
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan formatter payload [RUM](../../../05-lampiran/glosarium.md#rum) Web Vitals (`formatWebVitalMetric`) menuju collector `otel-lgtm`.

---

## Bacaan lanjutan

- [Angular Docs: ErrorHandler](https://angular.dev/api/core/ErrorHandler)
- [W3C Trace Context Specification](https://www.w3.org/TR/trace-context/)

---

## Checkpoint capstone

- [ ] Global `ErrorHandler` (redaksi NIK `BR-04`) dan propagasi `traceparent` + `X-Correlation-Id` terpasang di [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 16: End-to-End Testing & CI Gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 18: Arsitektur Folder & FSD →](../../bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) · [Silabus](../../../SILABUS.md)
