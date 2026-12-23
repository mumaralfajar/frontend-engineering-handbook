# Modul 14 · Otorisasi, XSS/CSRF Hardening & UU PDP

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-Ready  
**Level:** Menengah  
**Estimasi:** ±5 jam  
**Prasyarat:** Menguasai Angular Guards, DI `inject()`, dan Auth Session (Modul 04, 05, 13).

> **Ringkasan singkat:** Menerapkan pertahanan berlapis pada aplikasi perbankan **FinCore**: kontrol akses [RBAC](../../../05-lampiran/glosarium.md#rbac) + [ABAC](../../../05-lampiran/glosarium.md#abac) (`BR-01` maker-checker) melalui `CanMatchFn` dan permission directive, mitigasi [XSS](../../../05-lampiran/glosarium.md#xss) via security context Angular (`DomSanitizer`, `CSP_NONCE`, [CSP](../../../05-lampiran/glosarium.md#csp), [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types)), proteksi [CSRF](../../../05-lampiran/glosarium.md#csrf) bawaan `withXsrfConfiguration`, serta perlindungan PII [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-04`) berupa masking NIK default dan log audit pengungkapan data.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memisahkan kewenangan UI dan rute menggunakan [RBAC](../../../05-lampiran/glosarium.md#rbac) + [ABAC](../../../05-lampiran/glosarium.md#abac) (`BR-01`: checker tidak boleh menyetujui transaksi buatannya sendiri maupun di luar cabang wewenangnya).
2. Memanfaatkan auto-escaping template Angular, `CSP_NONCE`, dan [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) tanpa membobol [DomSanitizer](../../../05-lampiran/glosarium.md#dom-sanitizer) secara sembarangan.
3. Mengaktifkan proteksi XSRF `HttpClient` lewat `withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' })`.
4. Menegakkan aturan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-04`): me-mask NIK secara default (`3171********0001`) dan mewajibkan alasan audit tertulis saat petugas mengungkap NIK penuh.
5. Mengaudit dan merefactor pemakaian `bypassSecurityTrustHtml` pada codebase legacy.

---

## Konsep

### 1. RBAC + ABAC (`BR-01`) & Proteksi XSRF

RBAC memeriksa peran (`role === 'CHECKER'`), sedangkan ABAC memeriksa atribut transaksi dan konteks (`tx.makerId !== actor.userId` dan `tx.branchCode === actor.branchCode`):

```mermaid
flowchart LR
    A["Actor + Transaksi"] --> B["RBAC: role === CHECKER"]
    B --> C["ABAC BR-01: makerId !== actor.userId"]
    C -->|"Lulus"| D["Izinkan Otorisasi + X-XSRF-TOKEN"]
    C -->|"Gagal"| E["Tolak di Guard / Policy"]
```

### 2. Security Context, Trusted Types & UU PDP (`BR-04`)

- **Auto-Escaping & `DomSanitizer`:** Angular otomatis meng-escape interpolasi `{{ catatan }}` sehingga tag `<script>` hanya tampil sebagai teks mati. Jangan pernah memakai `bypassSecurityTrustHtml` pada input bebas nasabah.
- **`CSP_NONCE` & Trusted Types:** Menyediakan token `CSP_NONCE` di `appConfig` agar tag `<style>` dinamis Angular tetap diizinkan oleh kebijakan CSP ketat tanpa `'unsafe-inline'`.
- **Audit Pengungkapan PII (`BR-04`):** Fungsi pengungkapan NIK wajib menolak panggilan jika `reason` kosong dan mencatat `actorId`, `cif`, serta timestamp ke audit log.

### Legacy Bridge Note

Di codebase Angular lama, developer sering mengakali kebutuhan rich-text catatan nasabah dengan `this.sanitizer.bypassSecurityTrustHtml(note)` langsung di komponen. Kebiasaan ini membuka celah [XSS](../../../05-lampiran/glosarium.md#xss) fatal jika `note` berasal dari form bebas; selalu render teks biasa atau sanitasi ketat lewat allowlist sebelum menyentuh DOM.

---

## Contoh implementasi

1. **RbacAbacService** (`kode/src/app/core/rbac-abac.service.ts`): Mengevaluasi `canApproveTransfer(actor, tx)` sesuai `BR-01` dan menyediakan `checkerPortalCanMatch`.
2. **HasPermissionDirective** (`kode/src/app/shared/has-permission.directive.ts`): Attribute directive berbasis Signal yang menandai/menonaktifkan kontrol UI jika peran tidak terpenuhi.
3. **PiiAuditService** (`kode/src/app/core/pii-audit.service.ts`): **Mock UI in-memory** untuk demo masking NIK default (`BR-04`), validasi alasan pengungkapan PII, pembersihan karakter kontrol (`\u0000-\u001F`, `\u007F`), serta pencatatan timestamp `recordedAtIso`. Di production, otorisasi pengungkapan dan persistensi audit trail wajib ditegakkan di backend (server-side).
4. **AppConfig Hardened** (`kode/src/app/app.config.ts`): Mengaktifkan `CSP_NONCE` dan `provideHttpClient(withFetch(), withXsrfConfiguration(...))`.

---

## Di dunia nyata

Kebocoran 100.000 NIK nasabah akibat operator yang meng-export halaman atau serangan [XSS](../../../05-lampiran/glosarium.md#xss) pada kolom keterangan transfer langsung melanggar [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) No. 27/2022 dengan ancaman sanksi administratif berat. Menggabungkan auto-escaping Angular, masking default `BR-04`, dan audit trail wajib menutup celah tersebut sejak di lapisan UI.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan evaluator kebijakan [RBAC](../../../05-lampiran/glosarium.md#rbac) + [ABAC](../../../05-lampiran/glosarium.md#abac) `evaluateMakerCheckerPolicy` untuk `BR-01`.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun pembentuk header [CSP](../../../05-lampiran/glosarium.md#csp) & [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types) (`buildStrictCspHeader`) dengan `nonce`.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang validator header XSRF untuk request mutasi (`validateXsrfDoubleSubmit`).
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan fungsi redaksi PII otomatis untuk string log (`redactNikInLog`, `BR-04`).

---

## Bacaan lanjutan

- [Angular Docs: Security & XSS Prevention](https://angular.dev/best-practices/security)
- [Angular Docs: HttpClient XSRF Protection](https://angular.dev/guide/http/security)

---

## Checkpoint capstone

- [x] Trusted Types aktif tanpa error console, masking NIK (`BR-04`), dan proteksi XSRF terpasang di [Capstone FinCore Portal Milestone M3](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 13: Autentikasi & Manajemen Sesi](../13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Bagian III: Production-Ready](../README.md) · [Modul 15: Testing Piramida →](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) · [Silabus](../../../SILABUS.md)
