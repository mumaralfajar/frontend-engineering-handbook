<!-- kerangka:stub -->
# Modul 14 · Otorisasi, XSS/CSRF hardening & UU PDP

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian III:** Production-ready · **Estimasi:** ±5 jam · **Status:** Belum ditulis (Fase 4)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 4 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- RBAC/ABAC di UI React (prinsip UX saja, bukan batas keamanan sebenarnya) + protected route & conditional menu
- Mencegah XSS: bahaya dangerouslySetInnerHTML, sanitasi DOMPurify, dan konfigurasi CSP + Trusted Types
- Proteksi CSRF saat berbicara ke BFF dan masking data pribadi (NIK/telepon/saldo) sesuai UU PDP
- Legacy Bridge: me-render HTML user langsung tanpa sanitasi di komponen rich text lama

---

← [13 · Autentikasi & manajemen sesi browser](../13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Bagian III](../README.md) · [Silabus](../../../SILABUS.md) · [15 · Testing piramida: unit, komponen & integrasi](../15-testing-piramida-unit-komponen-dan-integrasi/README.md) →
