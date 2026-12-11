<!-- kerangka:stub -->
# Modul 22 · Containerization, multi-stage Docker & runtime config

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian V:** DevOps & operasi · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 6)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 6 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Dua topologi Docker Angular 22: Nginx non-root untuk SPA murni vs Node non-root untuk server @angular/ssr
- Injeksi konfigurasi runtime environment sebelum aplikasi boot via provideAppInitializer() memuat /config.json
- Reverse proxy headers, gzip/brotli pre-compression, dan non-root hardening container
- Legacy Bridge: file-replacements build per environment (environment.staging.ts/environment.prod.ts) yang melanggar "build once, deploy anywhere"

---

← [21 · Micro-frontends & migrasi legacy (Strangler Fig)](../../bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) · [Bagian V](../README.md) · [Silabus](../../../SILABUS.md) · [23 · CI/CD, supply chain security & feature flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) →
