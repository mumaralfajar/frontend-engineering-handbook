<!-- kerangka:stub -->
# Modul 14 · Otorisasi, XSS/CSRF hardening & UU PDP

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian III:** Production-ready · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Membangun CSP dengan cryptographic nonce dinamis di proxy.ts dan security headers di next.config.ts
- Perlindungan CSRF bawaan Server Actions + validasi Origin header pada Route Handlers
- Pencegahan bocornya data antar-user via React taint APIs / DTO mapper ketat di DAL + kepatuhan UU PDP
- Legacy Bridge: header CSP statis unsafe-inline di konfigurasi Nginx lama

---

← [13 · Autentikasi & manajemen sesi browser](../13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) →
