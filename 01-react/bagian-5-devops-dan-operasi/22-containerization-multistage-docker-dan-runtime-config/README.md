<!-- kerangka:stub -->
# Modul 22 · Containerization, multi-stage Docker & runtime config

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian V:** DevOps & operasi · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 6)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 6 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Multi-stage Dockerfile untuk React SPA: build dengan Node/pnpm → sajikan statis lewat Nginx non-root (port 8080)
- Mengatasi masalah VITE_* yang terbakar saat build: pola runtime config window.__ENV__ / env.js saat container start
- Security headers Nginx untuk SPA fallback (try_files $uri /index.html) & healthcheck
- Legacy Bridge: satu image Nginx berat berisi seluruh node_modules atau image terpisah per environment dev/staging/prod

---

← [21 · Micro-frontends & migrasi legacy (Strangler Fig)](../../bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) · [Bagian V](../README.md) · [Silabus](../../../SILABUS.md) · [23 · CI/CD, supply chain security & feature flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) →
