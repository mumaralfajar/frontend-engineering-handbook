# Modul 23 · CI/CD, Supply Chain Security & Feature Flags

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian V:** DevOps & Operasi  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai Nx monorepo, `CanMatchFn`, dan CLI budgets (Modul 14, 16, 20).

> **Ringkasan singkat:** Merancang pipeline CI/CD cepat dan terpercaya untuk **FinCore** Angular 22 lewat Nx `affected` + CLI [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget), pengamanan rantai pasok ([SBOM](../../../05-lampiran/glosarium.md#sbom) CycloneDX, lockfile ketat, audit CVE, dan verifikasi [CSP](../../../05-lampiran/glosarium.md#csp)), serta kontrol rilis progresif menggunakan feature flags [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) yang terhubung ke `CanMatchFn` dan Signal service.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menyusun pipeline CI berbasis `nx affected` yang hanya me-rebuild dan menguji library terdampak sambil menegakkan CLI [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di `angular.json`.
2. Mengintegrasikan gerbang keamanan supply chain: `pnpm install --frozen-lockfile`, audit kerentanan dependensi, pembuatan [SBOM](../../../05-lampiran/glosarium.md#sbom) CycloneDX, serta penandatanganan artifact.
3. Menghubungkan evaluasi feature flag berbasis [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) ke `FeatureFlagsService` (Signal) dan route guard `CanMatchFn` sehingga fitur baru dapat diaktifkan bertahap per cabang atau dimatikan seketika (kill switch).
4. Memangkas pipeline monolitik legacy 45 menit menjadi pipeline modular paralel yang cepat.

---

## Konsep

### 1. Pipeline Supply Chain Security & OpenFeature Flags

```mermaid
flowchart LR
    A["frozen-lockfile + pnpm audit"] --> B["SBOM CycloneDX + Sign Artifact"]
    B --> C["nx affected (Build + Budgets + Vitest)"]
    C --> D["Deploy + OpenFeature CanMatchFn Canary Cabang"]
```

Memisahkan **deploy** (mengirim kode ke server) dari **release** (mengaktifkan fitur untuk user) memakai feature flag mencegah tim harus melakukan rollback Docker image darurat ketika ada anomali bisnis di satu cabang.

### 2. Integrasi `OpenFeature` dengan `CanMatchFn`

Dengan `featureFlagCanMatch('fincore.biFastBatch')`, rute fitur eksperimental bahkan tidak akan di-download bundel chunk-nya oleh browser jika flag untuk kode cabang tersebut masih `false`.

### Legacy Bridge Note

Di tim bank tradisional, setiap PR kecil (bahkan hanya ubah 1 label) memicu pipeline Jenkins monolitik berdurasi 45 menit yang me-rebuild seluruh portal dari nol, tanpa lockfile ketat maupun pemeriksaan SBOM. Beralih ke `pnpm --frozen-lockfile`, `nx affected`, dan feature flags memangkas lead time rilis dari hitungan minggu ke jam.

---

## Contoh implementasi

1. **FeatureFlagsService** (`kode/src/app/core/feature-flags.service.ts`): Service berbasis Signal berpola OpenFeature dengan targeting kode cabang dan instant kill switch.
2. **featureFlagCanMatch** (`kode/src/app/core/feature-flag.guard.ts`): Functional guard `CanMatchFn` yang mengecek status flag sebelum mencocokkan rute lazy.
3. **Verifikasi Vitest 5** (`kode/src/app/app.component.spec.ts`): Menguji evaluasi flag per cabang serta `featureFlagCanMatch` menolak navigasi saat flag mati dan meloloskan saat aktif.

---

## Di dunia nyata

Serangan rantai pasok (dependency confusion atau paket npm yang disusupi) serta fitur baru yang bermasalah di satu wilayah cabang adalah dua risiko operasional terbesar aplikasi web perbankan. Kombinasi `--frozen-lockfile` + [SBOM](../../../05-lampiran/glosarium.md#sbom) + kill switch [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) memitigasi keduanya secara sistematis.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan evaluator flag [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) dengan rule targeting kode cabang (`evaluateFeatureFlag`).
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun verifier manifest [SBOM](../../../05-lampiran/glosarium.md#sbom) CycloneDX (`validateSbomComponents`) agar setiap komponen memiliki `name`, `version`, dan `purl`.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang auditor dependensi versi pinned (`auditPinnedDependencies`) yang menolak range `^` / `*` / `latest` pada `package.json` produksi.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan fungsi bucket rollout deterministik (`isInRolloutBucket`) berdasar hash cabang dan persentase rollout.

---

## Bacaan lanjutan

- [OpenFeature Web SDK Docs](https://openfeature.dev/docs/reference/technologies/client/web/)
- [OWASP CycloneDX SBOM Standard](https://cyclonedx.org/)

---

## Checkpoint capstone

- [ ] Pipeline CI FinCore menegakkan bundle budgets, lockfile ketat, dan feature flags `CanMatchFn` pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 22: Docker & Runtime Config](../22-containerization-multistage-docker-dan-runtime-config/README.md) · [Bagian V: DevOps & Operasi](../README.md) · [Modul 24: Hosting, CDN Caching & PWA →](../24-hosting-cdn-caching-dan-pwa-offline-first/README.md) · [Silabus](../../../SILABUS.md)
