# Modul 23 · CI/CD, Supply Chain Security & Feature Flags

**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Memahami containerization multi-stage Docker pada Modul 22 dan pengujian unit/integrasi Vitest.

---

## Tujuan Pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menyusun pipeline GitHub Actions produksi dengan permission minimal (`contents: read`), pnpm cache, `tsc --noEmit`, unit test coverage, dan build deterministik.
2. Menerapkan pengamanan rantai pasok dependency melalui `--frozen-lockfile`, `pnpm audit --audit-level=high`, Dependabot, serta ekspor [SBOM](../../../05-lampiran/glosarium.md#sbom).
3. Mengimplementasikan feature flag sesuai standar [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) untuk gradual rollout deterministik, targeting tenant, dan kill switch instan tanpa deploy ulang.
4. Memigrasikan deploy manual atau kondisi environment hardcoded di aplikasi legacy ke alur release terotomasi.

---

## 1. Pipeline CI/CD Produksi yang Deterministik

Pipeline CI frontend tidak cukup hanya menjalankan `vite build`. Pada [kode/workflows/ci-production-sample.yml](kode/workflows/ci-production-sample.yml), setiap pull request dan push ke `main` melewati gerbang berurutan:

```mermaid
flowchart LR
    A["Checkout & pnpm cache"] --> B["pnpm install --frozen-lockfile"]
    B --> C["typecheck + vitest --coverage"]
    C --> D["pnpm audit --audit-level=high"]
    D --> E["vite build + SBOM licenses"]
    E --> F["Upload release artifact"]
```

Praktik utama pada workflow tersebut:

- **`permissions: contents: read`:** Token GitHub Actions dibatasi seminimal mungkin (least privilege).
- **`concurrency.cancel-in-progress: true`:** Membatalkan run lama pada branch PR yang sama ketika commit baru masuk agar antrean runner tetap efisien.
- **`--frozen-lockfile`:** Menggagalkan build seketika jika `pnpm-lock.yaml` tidak sinkron dengan `package.json`.

---

## 2. Supply Chain Security & SBOM

Aplikasi React modern menarik ratusan paket transitif dari npm. Tanpa pengamanan rantai pasok, satu paket yang disusupi atau memiliki CVE kritis bisa ikut terbawa ke bundle produksi.

Implementasi gate di [kode/src/security/supply-chain.ts](kode/src/security/supply-chain.ts) memverifikasi tiga hal:

1. **Integritas lockfile:** Memastikan instalasi memakai `--frozen-lockfile` dan SHA integritas pada `pnpm-lock.yaml`.
2. **Pemindaian advisory (`pnpm audit`):** Memblokir rilis bila ditemukan kerentanan `high` atau `critical` yang belum di-patch.
3. **Ekspor [SBOM](../../../05-lampiran/glosarium.md#sbom) & Lisensi:** Workflow contoh mengekspor daftar lisensi via `pnpm licenses list --json > sbom-licenses.json` (atau generator CycloneDX seperti `@cyclonedx/cyclonedx-npm` untuk format `purl` lengkap seperti `pkg:npm/react@19.3.1`) sebagai jejak audit saat terjadi insiden zero-day.

> [!IMPORTANT]
> **Di production:** Jalankan `pnpm install --frozen-lockfile` dan `pnpm audit --audit-level=high` sebagai gerbang wajib sebelum build container produksi agar dependency transitif yang berubah diam-diam tidak pernah lolos ke rilis.

> [!WARNING]
> **Jebakan:** Menggunakan `Math.random()` untuk rollout persentase feature flag membuat UI seorang tenant berubah-ubah di setiap refresh halaman; gunakan fungsi hash deterministik berbasis `targetingKey:flagKey`.

---

## 3. Feature Flags dengan Standar OpenFeature

Memisahkan deployment (mengunggah kode) dari release (mengaktifkan fitur untuk user) mengurangi risiko rilis besar. [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) menyediakan spesifikasi vendor-netral dengan `EvaluationContext` (`targetingKey`, `tenantPlan`, `appEnv`) dan alasan evaluasi (`TARGETING_MATCH`, `SPLIT`, `KILL_SWITCH`, `DEFAULT`).

Pada [kode/src/flags/openfeature-client.ts](kode/src/flags/openfeature-client.ts):

- **Gradual Rollout Deterministik:** `hashToBucket` menggunakan hash FNV-1a pada `targetingKey:flagKey` sehingga tenant `klinik-sehat` selalu mendapat hasil konsisten untuk persentase rollout tertentu.
- **Targeting Tenant:** Tenant paket `enterprise` dapat menerima fitur priority SLA lebih awal (`TARGETING_MATCH`).
- **Kill Switch Instan:** Jika `checkoutMaintenanceKillSwitch` aktif, evaluator langsung mengembalikan `false` dengan alasan `KILL_SWITCH` tanpa menunggu rollback image Docker.

---

## 4. Jembatan Legacy: Dari FTP Manual & Flag Hardcoded ke Release Aman

Banyak proyek legacy masih mengunggah folder `dist/` via FTP manual atau menulis `if (process.env.NODE_ENV !== 'production')` di komponen UI. Langkah migrasi aman:

1. Pindahkan langkah build & test ke workflow CI yang selalu menghasilkan artefak dari commit bersih.
2. Bungkus kondisi `appEnv !== 'production'` ke dalam adapter seperti `resolveLegacyToggle` sehingga provider OpenFeature dapat mengambil alih kendali per tenant tanpa mengubah seluruh komponen.

---

## 5. Latihan Praktik

1. **Rollout Bertahap Deterministik** — Implementasikan fungsi hash FNV-1a untuk memetakan `tenantSlug:flagKey` ke bucket `0..99`.  
   *Kriteria selesai:* Bucket selalu identik untuk input sama dan mematuhi batas `0%` serta `100%`. Solusi: [solusi/latihan-1/](solusi/latihan-1/README.md).
2. **Kill Switch & Safe Default Fallback** — Buat evaluator asinkron yang memprioritaskan kill switch dan kembali ke `safeDefault` bila provider error.  
   *Kriteria selesai:* Pengujian memverifikasi `KILL_SWITCH` dan `FALLBACK_ERROR`. Solusi: [solusi/latihan-2/](solusi/latihan-2/README.md).
3. **Audit Supply Chain & Lisensi SBOM** — Implementasikan policy gate yang menolak lockfile tidak frozen, CVE `high`/`critical`, dan lisensi copyleft ketat.  
   *Kriteria selesai:* Gate gagal saat salah satu syarat dilanggar. Solusi: [solusi/latihan-3/](solusi/latihan-3/README.md).
4. **Migrasi Toggle Hardcoded ke OpenFeature** — Tulis adapter transisi agar override OpenFeature menimpa toggle environment legacy.  
   *Kriteria selesai:* Production dapat menyalakan fitur via override tanpa deploy ulang. Solusi: [solusi/latihan-4/](solusi/latihan-4/README.md).

---

## Rangkuman

- Pipeline CI produksi menjaga kualitas dan keamanan melalui `typecheck`, test coverage, `--frozen-lockfile`, `pnpm audit`, dan ekspor SBOM.
- OpenFeature memisahkan logika aplikasi dari vendor flag dan memungkinkan gradual rollout serta kill switch instan per tenant.

---

## Checkpoint capstone

- [x] Pipeline CI/CD GitHub Actions menjalankan `lint:boundaries`, `typecheck`, `build`, bundle budget gate, dan unit/integrasi test pada [Capstone AntreRapi](../../capstone-saas-booking-console/README.md).

---

## Referensi

- [OpenFeature Specification & React SDK](https://openfeature.dev/)
- [GitHub Actions Security Hardening](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions)
- [pnpm Lockfile & Supply Chain Security](https://pnpm.io/cli/install#--frozen-lockfile)

---

← [Modul 22 · Containerization, Multi-Stage Docker & Runtime Config](../22-containerization-multistage-docker-dan-runtime-config/README.md) · [Modul 24 · Hosting, CDN Caching & PWA Offline-First](../24-hosting-cdn-caching-dan-pwa-offline-first/README.md) →
