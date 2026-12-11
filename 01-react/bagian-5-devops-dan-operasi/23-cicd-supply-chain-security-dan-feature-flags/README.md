<!-- kerangka:stub -->
# Modul 23 · CI/CD, supply chain security & feature flags

> **Track:** React (TypeScript 7 · Vite 8) · **Bagian V:** DevOps & operasi · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 6)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 6 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- GitHub Actions workflow produksi: pnpm store cache, typecheck, Biome/ESLint, Vitest coverage, dan Playwright CI
- Supply chain hygiene: pnpm --frozen-lockfile, pnpm audit, Dependabot, dan SBOM/lockfile review
- Trunk-based deployment dengan feature flags standar OpenFeature (react-sdk) + gradual rollout & kill switch
- Legacy Bridge: deploy FTP/manual dari laptop dan feature toggle hardcode berbasis environment variable

---

← [22 · Containerization, multi-stage Docker & runtime config](../22-containerization-multistage-docker-dan-runtime-config/README.md) · [Bagian V](../README.md) · [Silabus](../../../SILABUS.md) · [24 · Hosting, CDN caching & PWA / offline-first](../24-hosting-cdn-caching-dan-pwa-offline-first/README.md) →
