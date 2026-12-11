<!-- kerangka:stub -->
# Modul 14 · Otorisasi, XSS/CSRF hardening & UU PDP

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian III:** Production-ready · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Otorisasi RBAC + ABAC (alur maker-checker FinCore) lewat CanMatchFn guard & permission directive
- Security context bawaan Angular: DomSanitizer, auto-escaping template, CSP nonce & Trusted Types
- Proteksi XSRF bawaan HttpClient (withXsrfConfiguration) serta masking NIK & audit action UU PDP
- Legacy Bridge: bypassSecurityTrustHtml berlebihan tanpa audit sanitizer

---

← [13 · Autentikasi & manajemen sesi browser](../13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) →
