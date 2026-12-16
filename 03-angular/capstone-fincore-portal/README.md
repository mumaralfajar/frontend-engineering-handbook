<!-- status:draft -->
# Capstone · Enterprise Core Banking Portal (FinCore)

> Track Angular (TypeScript 6 · Signals/Zoneless) · Spesifikasi produk dan teknis · Dibangun bertahap dalam 5 milestone (±60 jam)

Dokumen ini adalah spesifikasi capstone track Angular 22. Setiap modul Bagian I–VI punya bagian **Checkpoint capstone** yang merujuk ke milestone dan aturan bisnis (`BR-xx`) di sini. Capstone ini dapat berjalan mandiri secara lokal memakai test/HTTP mock, dan dirancang sejalan sebagai portal back-office operasional bagi backend Spring Boot (`Mini Core Banking`) di [backend-engineering-handbook](https://github.com/mumaralfajar/backend-engineering-handbook).

| Milestone | Dikerjakan setelah | Modul terkait | Estimasi | Fokus |
|---|---|---|---|---|
| M1 | Bagian I | 01–07 | 10 jam | Shell portal Zoneless, pencarian nasabah CIF/rekening, form transaksi `Signal Forms` + RxJS anti-race-condition |
| M2 | Bagian II | 08–12 | 12 jam | `SignalStore` (`@ngrx/signals`), `HttpClient` + `httpResource()`, Material M3 + CDK Dialog, mutasi stream ber-backpressure |
| M3 | Bagian III | 13–17 | 14 jam | OIDC/BFF Keycloak + guard maker-checker, Trusted Types & UU PDP masking, Vitest + Harness + Playwright, OTel `traceparent` |
| M4 | Bagian IV–V | 18–24 | 12 jam | Nx workspace boundaries, Docker + `provideAppInitializer` runtime config, CI CLI budgets & Service Worker outbox |
| M5 | Bagian VI | 25–30 | 12 jam | Lokalisasi `id-ID` + input nominal rupiah, approval workflow & data grid enterprise, asisten CS berbasis SOP streaming |

> [!NOTE]
> Milestone **M1**, **M2**, **M3**, & **M4** sudah terimplementasi di [`kode/`](kode/README.md) (`@angular/core@22.3.3`, `@ngrx/signals@22.0.1`, `@angular/material@22.3.3`, `@angular/cdk@22.3.3`, `@angular/service-worker@22.3.3`, `@playwright/test@1.66.0`, `typescript@6.0.3`, `rxjs@7.8.2`, `vitest@5.1.2`). Milestone M5 masih berstatus draft bertahap.

---

## 1. Ringkasan dan latar belakang bisnis

**Bank Nusantara Digital** (bank fiktif untuk keperluan edukasi) mengoperasikan **FinCore Portal**, aplikasi operasional back-office dan cabang internal di domain `fincore.test`.

Kebutuhan kritis aplikasi enterprise perbankan:

- Teller, customer service (CS), dan supervisor mengelola ribuan data nasabah (CIF), pemblokiran saldo, koreksi jurnal, serta persetujuan transaksi bernilai besar (**dual control / maker-checker**).
- Kesalahan input nominal (floating-point rounding), double submit saat jaringan lambat, atau kebocoran data PII (NIK/saldo) di log/DOM memiliki dampak kepatuhan serius terhadap regulasi OJK dan UU PDP.
- Aplikasi harus konsisten dipakai oleh beberapa squad internal melalui arsitektur terstandar, test aksesibilitas dengan CDK Harness, dan batas ukuran bundle yang ditegakkan otomatis di CI.

---

## 2. Tujuan belajar capstone

1. Membangun aplikasi Angular 22 Standalone + Signals + Zoneless berskala enterprise tanpa `NgModule` maupun overhead Zone.js.
2. Menguasai validasi form ketat dengan **Signal Forms** dan **Typed Reactive Forms** (`ControlValueAccessor` untuk input nominal/CIF kustom).
3. Mengombinasikan Signals untuk state UI sinkron dengan **RxJS** untuk orchestrasi request asinkron (`switchMap`, `exhaustMap`, `bufferTime`/`auditTime`).
4. Menerapkan keamanan browser berlapis khas perbankan: BFF/OIDC PKCE, otorisasi `CanMatchFn` maker-checker, CSP + Trusted Types, masking UU PDP, serta audit correlation ID (`traceparent`).
5. Mengelola arsitektur multi-library di Nx Workspace, containerisasi berkonfigurasi runtime, budget CLI, dan pengujian end-to-end hingga level arsitek.

---

## 3. Role pengguna dan aturan bisnis (Business Rules)

- **Role operasional (`TELLER_MAKER`, `CS_AGENT`, `SUPERVISOR_CHECKER`, `AUDITOR_READONLY`):** setiap rute dan aksi dilindungi route guard `CanMatchFn`/`CanActivateFn` serta diverifikasi ulang oleh backend.
- **Aturan bisnis inti:**
  - `BR-01` **Prinsip Maker-Checker (Dual Control):** transaksi koreksi/transfer di atas batas ambang yang dibuat oleh `MAKER` tidak boleh dapat disetujui (`approve`) oleh user ID pembuatnya sendiri — tombol persetujuan di UI maupun guard backend harus menolak pembuat yang sama.
  - `BR-02` **Presisi uang rupiah tanpa floating-point:** nominal dihitung dan dikirim dalam integer rupiah/sen yang terdefinisi jelas; komponen input nominal custom CVA menjaga pemisah ribuan `id-ID` secara visual tanpa mengubah tipe nilai integer model.
  - `BR-03` **Anti-race-condition & double submission:** pencarian CIF memakai `switchMap` (membatalkan query usang); aksi submit persetujuan/transfer memakai `exhaustMap` (mengabaikan klik ganda saat request in-flight) dan mengirim `Idempotency-Key`.
  - `BR-04` **Perlindungan PII sesuai UU PDP:** NIK nasabah (`3171000000000001` → `3171********0001`) di-mask secara default di daftar/tabel dan pengungkapan penuh memicu endpoint + log audit ber-alasan.
  - `BR-05` **Timestamp bisnis & timezone:** `business_date` ditampilkan konsisten dalam zona waktu cabang (`Asia/Jakarta` / `Asia/Makassar` / `Asia/Jayapura`) dari payload UTC backend.

---

## 4. Acceptance criteria bertahap (M1–M5)

### M1 · Portal CIF & Form Transaksi Aman (setelah Bagian I)
- [x] Aplikasi Angular 22 (TypeScript 6.0, Standalone default, `OnPush`, Zoneless) dengan fitur lazy routing `loadComponent`.
- [x] Pencarian CIF nasabah real-time bebas race condition (`switchMap`) dan input transaksi divalidasi Signal Forms + Typed Reactive Forms lengkap dengan pesan error inline yang mudah dibaca.
- [x] Seluruh service menggunakan `inject()` / `@Service()` DI modern tanpa boilerplate `NgModule`.

### M2 · SignalStore, HttpClient, Material M3 & Live Stream (setelah Bagian II)
- [x] State portal dikelola lewat `@ngrx/signals` SignalStore + `httpResource()` & `HttpInterceptorFn` (`FetchBackend`, mapping RFC 9457, Anti-Corruption Layer DTO).
- [x] Komponen UI tabel, dialog konfirmasi, dan drawer detail menggunakan Angular Material 22 M3 + Angular CDK dengan pengujian CDK `ComponentHarness`.
- [x] Stream antrean mutasi berfrekuensi tinggi diredam memakai `bufferTime`/`auditTime` sebelum memperbarui SignalStore + `@defer` menunda komponen panel non-kritis.

### M3 · Keamanan Perbankan, Vitest & Playwright (setelah Bagian III)
- [x] Autentikasi OIDC PKCE / BFF Keycloak dengan silent refresh single-flight dan `CanMatchFn` untuk pemisahan portal maker vs checker (`BR-01`).
- [x] Trusted Types aktif tanpa error console, masking NIK (`BR-04`), Global `ErrorHandler`, dan propagasi `traceparent` + `X-Correlation-Id` ke OpenTelemetry.
- [x] Seluruh unit/integration test lulus di **Vitest 5** (default Angular 22 CLI) + Playwright E2E + audit aksesibilitas WCAG 2.2 AA.

### M4 · Nx Boundaries, Docker Runtime Config & Offline Outbox (setelah Bagian IV–V)
- [x] Portal terpecah menjadi library Nx (`feature`, `data-access`, `ui`, `util`) dengan pengecekan boundary hijau (`pnpm run lint:boundaries` sesuai aturan `@nx/enforce-module-boundaries`) tanpa pelanggaran dependensi.
- [x] Image Docker Nginx non-root (dan opsi `@angular/ssr`) memuat `/config.json` via `provideAppInitializer` tanpa rebuild per environment, serta CLI `budgets` di `angular.json` terpenuhi di GitHub Actions.
- [x] `@angular/service-worker` aktif untuk asset portal + draft antrean input tervalidasi saat koneksi cabang terputus sementara.

### M5 · Data Grid Enterprise, Lokalisasi & Asisten CS AI (setelah Bagian VI)
- [ ] `LOCALE_ID: 'id-ID'`, custom CVA input rupiah, serta workflow persetujuan multi-tahap di enterprise data grid dengan keyboard navigation penuh.
- [ ] Asisten CS internal membaca streaming SOP/RAG via `ReadableStream` + Signal, dengan sanitasi Markdown bebas XSS dan konfirmasi human-in-the-loop sebelum aksi.
- [ ] Hardening akhir & Native Federation demo (ekstraksi micro-frontend modul laporan opsional) lulus tanpa warning compiler.
