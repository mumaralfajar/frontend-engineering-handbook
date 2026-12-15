# Modul 17 · Error Handling, Observability & Monitoring Web

**Level:** Menengah  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami App Router routing/layout, `proxy.ts`, dan keamanan UU PDP pada Modul 05–16.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Membangun hirarki pemulihan error App Router memakai `error.tsx` ([Error Boundary](../../../05-lampiran/glosarium.md#error-boundary) segmen dengan `reset()`), `global-error.tsx`, dan `not-found.tsx`.
2. Mengonfigurasi `src/instrumentation.ts` (`register()` dan `onRequestError()`) serta propagasi W3C `traceparent` [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry) antara Server Components dan backend API.
3. Menerapkan telemetri terstruktur dual-side (Server, Proxy, dan Browser) serta penyaringan PII sesuai [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) sebelum log dikirim ke Sentry atau collector.
4. Memigrasi halaman `_error.tsx` statis pada Pages Router lama ke batas pemulihan App Router.

---

## 1. Hirarki Pemulihan Error App Router

Next.js App Router menyediakan pemulihan error bertingkat per segmen route sehingga kegagalan di satu komponen tidak merobohkan seluruh aplikasi:

| Berkas | Lokasi Tangkap | Catatan Penting |
|---|---|---|
| `not-found.tsx` | Pemanggilan `notFound()` | Mengembalikan HTTP 404 bersih |
| `error.tsx` | Error di `page.tsx` / child segmen | Wajib `"use client"`, menerima `error` (`digest`) & `reset()` |
| `global-error.tsx` | Error di `RootLayout` | Wajib `"use client"` dan me-render `<html><body>` sendiri |

```mermaid
flowchart TD
    Req["Request ke App Router"] --> Global["global-error.tsx (Root fallback)"]
    Global --> Layout["RootLayout"]
    Layout --> SegErr["error.tsx (Segment Error Boundary + reset())"]
    SegErr --> Page["Page / Server Component"]
    Page -->|"Exception Server"| Hook["instrumentation.ts onRequestError() + OTel traceparent"]
```

---

## 2. `instrumentation.ts`, `onRequestError` & OpenTelemetry

Di Next.js 16, [`kode/src/instrumentation.ts`](kode/src/instrumentation.ts) menjadi titik masuk resmi untuk observability server:

- `register()` dipanggil sekali saat instance server Next.js menyala untuk menginisialisasi SDK OpenTelemetry (`service.name: 'nusamarket-web'`).
- `onRequestError(err, request, context)` menangkap error tak tertangani pada Server Components, Route Handlers, Server Actions, maupun `proxy.ts`, lengkap dengan konteks rute (`routerKind`, `routePath`).

Dengan menyertakan header W3C `traceparent` (`00-<traceId>-<spanId>-01`) dari [`kode/src/lib/telemetry.ts`](kode/src/lib/telemetry.ts), engineer NusaMarket dapat menelusuri satu error checkout dari browser hingga log layanan pembayaran backend.

> [!WARNING]
> **Jebakan:** Jangan pernah mengirim stack trace mentah atau data PII (`email`, `nik`, `token`, `cookie`) langsung ke Sentry atau log collector tanpa redaksi. Selalu lewati fungsi sanitasi seperti `redactTelemetryPayload` agar tetap patuh pada UU PDP.

> [!IMPORTANT]
> **Di production:** Korelasikan properti `error.digest` yang tampil di `error.tsx` dengan `digest` pada log `onRequestError` di server. Pengguna cukup menyebutkan kode digest saat menghubungi support NusaMarket tanpa perlu melihat detail internal server di browser.

---

## 3. Jembatan Legacy: Halaman `_error.tsx` di Pages Router

Pada Pages Router lama, seluruh error 404 maupun 500 ditangani terpusat di satu file `pages/_error.tsx` berdasarkan `res.statusCode`.

Di App Router Next.js 16, pecah penanganan tersebut menjadi `not-found.tsx` untuk sumber daya yang tidak ditemukan dan `error.tsx` / `global-error.tsx` untuk kegagalan runtime yang dapat dicoba ulang melalui `reset()`.

---

## Latihan

1. **Latihan 1 — Parser & Generator W3C `traceparent` (`solusi/latihan-1`):** Buat fungsi pembuat dan parser header `traceparent` format W3C (`00-<32hex>-<16hex>-01`) untuk korelasi trace lintas layanan.
2. **Latihan 2 — Redaktor PII Telemetri UU PDP (`solusi/latihan-2`):** Implementasikan `redactTelemetryRecord` yang menyamarkan `email`, `nik`, `authorization`, dan `cookie` sebelum dikirim ke Sentry/OTel.
3. **Latihan 3 — Error Boundary `error.tsx` & `reset()` (`solusi/latihan-3`):** Uji komponen error boundary Client yang menampilkan `error.digest` dan memanggil `reset()` saat tombol Coba Lagi diklik.
4. **Latihan 4 — Adapter Migrasi `pages/_error.tsx` ke App Router (`solusi/latihan-4`):** Buat mapper yang memisahkan kode status legacy `404` ke `not-found.tsx` dan `5xx` ke `error.tsx` / `global-error.tsx`.

Jalankan seluruh verifikasi modul ini lewat PowerShell:

```powershell
.\kode\uji.ps1
```

---

## Checkpoint capstone

- [x] `error.tsx`, `global-error.tsx`, `not-found.tsx`, serta `src/instrumentation.ts` (`register()` + `onRequestError()`) dengan redaksi PII dan OpenTelemetry `traceparent` aktif pada [Capstone NusaMarket Milestone M3](../../capstone-nusamarket/README.md).

---

← [16 · End-to-end testing, visual regression & CI gates](../16-end-to-end-testing-visual-regression-dan-ci-gates/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [18 · Arsitektur folder, Feature-Sliced Design & boundaries](../../bagian-4-arsitektur-skala-besar/18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) →
