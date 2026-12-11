<!-- kerangka:stub -->
# Modul 22 · Containerization, multi-stage Docker & runtime config

> **Track:** Next.js (TypeScript 7 · App Router) · **Bagian V:** DevOps & operasi · **Estimasi:** ±4 jam · **Status:** Belum ditulis (Fase 6)

Halaman ini masih kerangka. Isi lengkapnya ditulis pada Fase 6 mengikuti [template modul](../../../_template/README-modul.md) dan [panduan penulisan](../../../PANDUAN-PENULISAN.md).

## Cakupan yang direncanakan

- Multi-stage Dockerfile optimal dengan output: "standalone" di next.config.ts (ukuran image minimal, non-root user)
- Membedakan environment variable runtime server (tanpa rebuild) vs NEXT_PUBLIC_* build-time
- Menjalankan Next.js di container replika horizontal: catatan cache handler (Redis) & sticky session/statelessness
- Legacy Bridge: menjalankan next start dengan seluruh devDependencies di image produksi 1GB+

---

← [21 · Micro-frontends & migrasi legacy (Strangler Fig)](../../bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) · [Bagian V](../README.md) · [Silabus](../../../SILABUS.md) · [23 · CI/CD, supply chain security & feature flags](../23-cicd-supply-chain-security-dan-feature-flags/README.md) →
