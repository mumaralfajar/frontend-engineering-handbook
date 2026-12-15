# Kode Modul 23 — CI/CD, Supply Chain Security & Feature Flags

Proyek referensi AntreRapi untuk pipeline CI/CD produksi (GitHub Actions dengan pnpm cache, `--frozen-lockfile`, audit kerentanan, dan ekspor SBOM) serta evaluasi Feature Flags standar OpenFeature (targeting per tenant, rollout bertahap deterministik, dan kill switch).

## Struktur Berkas

- [workflows/ci-production-sample.yml](workflows/ci-production-sample.yml) — Contoh workflow GitHub Actions dengan prinsip least-privilege (`contents: read`), concurrency cancellation, `--frozen-lockfile`, `pnpm audit`, dan ekspor lisensi SBOM.
- [src/flags/openfeature-client.ts](src/flags/openfeature-client.ts) — Evaluator flag OpenFeature dengan hash deterministik (`hashToBucket`), targeting `tenantPlan`, dan `KILL_SWITCH`.
- [src/security/supply-chain.ts](src/security/supply-chain.ts) — Evaluator gate keamanan supply chain (lockfile, CVE `high`/`critical`, kelengkapan SBOM).
- [src/app.tsx](src/app.tsx) — Panel simulasi release control plane AntreRapi.

## Cara Menjalankan

```powershell
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build
pnpm test
.\uji.ps1
```
