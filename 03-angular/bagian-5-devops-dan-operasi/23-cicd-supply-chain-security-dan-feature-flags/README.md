# Modul 23 · CI/CD, Supply Chain Security & Feature Flags

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian V:** DevOps & operasi · **Level:** Lanjut · **Estimasi:** ±4 jam
>
> **Prasyarat:** Menguasai Nx monorepo, `CanMatchFn`, dan CLI budgets (Modul 14, 16, 20).

Pada modul ini Anda merancang dan menguji fondasi pengiriman perangkat lunak yang cepat, terverifikasi, dan dapat dikendalikan saat runtime untuk **FinCore Portal** berbasis Angular 22. Kita menggabungkan pipeline CI modular berbasis `nx affected` dan CLI [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget), pertahanan rantai pasok perangkat lunak melalui `--frozen-lockfile`, [SBOM](../../../05-lampiran/glosarium.md#sbom) CycloneDX, serta verifikasi [CSP](../../../05-lampiran/glosarium.md#csp), lalu memisahkan proses deploy dari release lewat feature flags [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) yang terhubung ke Signal service dan route guard `CanMatchFn`.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. Merancang pipeline CI modular berbasis `nx affected` yang menjalankan build, typecheck, unit test, dan penegakan CLI [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di `angular.json` hanya pada proyek terdampak tanpa mengorbankan determinisme hasil build.
2. Mengintegrasikan gerbang supply chain security pada workflow CI menggunakan `pnpm install --frozen-lockfile`, exact version pinning, audit kerentanan dependensi, validasi manifest [SBOM](../../../05-lampiran/glosarium.md#sbom) CycloneDX berformat `purl`, serta strategi artifact signing dan verifikasi [CSP](../../../05-lampiran/glosarium.md#csp).
3. Membedakan tanggung jawab **deploy** dan **release** dengan pola evaluator [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) yang mendukung global kill switch, allowlist kode cabang, dan rollout bucket deterministik berbasis hash.
4. Mengimplementasikan `FeatureFlagsService` berbasis [Signal](../../../05-lampiran/glosarium.md#signal) yang reaktif pada Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless) serta menghubungkannya ke functional guard `CanMatchFn` agar chunk fitur non-aktif tidak pernah di-download oleh browser.
5. Menguji jalur flag aktif maupun non-aktif secara otomatis menggunakan [Vitest](../../../05-lampiran/glosarium.md#vitest) 5 dan memvalidasi kepatuhan kontrak kode serta dependensi lewat skrip otomasi `uji.ps1`.

## Konsep

### Masalah yang diselesaikan

Tim operasional **Bank Nusantara Digital** mengelola **FinCore Portal** pada `portal.fincore.test` untuk teller, customer service, dan supervisor di puluhan cabang. Pada fase awal, setiap perubahan kecil—bahkan perbaikan label validasi—memicu pipeline CI monolitik 45 menit karena me-rebuild seluruh portal, memasang ulang dependensi dengan rentang longgar (`^` atau `latest`), dan melepas fitur baru serentak ke semua cabang saat deploy selesai.

Model ini memicu tiga risiko operasional serius. Pertama, lead time panjang mendorong tim menumpuk perubahan dalam rilis mingguan besar sehingga sumber regresi sulit dilacak. Kedua, tanpa kontrol rantai pasok (supply chain), paket npm berbahaya atau perubahan versi transitif bisa masuk diam-diam dan tim keamanan kesulitan menjawab versi produksi mana yang memuat CVE kritis. Ketiga, saat fitur transfer **BI-FAST Batch** mengalami anomali di cabang pilot `JKT-01`, satu-satunya opsi adalah rollback container image selama puluhan menit—fitur sehat lain ikut terhenti dan antrean maker-checker (`BR-01`) menumpuk.

Solusi jangka panjangnya bukan sekadar menambah server build lebih besar, melainkan tiga pilar saling melengkapi: CI/CD selektif berbasis grafik dependensi dengan batas bundle otomatis, verifikasi integritas supply chain yang menjamin provenance setiap artifact, dan feature flag standar terbuka untuk memisahkan **deploy** dari **release**.

### Pipeline CI modular berbasis Nx affected dan CLI bundle budget

Pipeline monolitik lambat bukan karena kurang CPU, melainkan karena buta terhadap struktur kode. Dalam [monorepo](../../../05-lampiran/glosarium.md#monorepo) Angular berbasis Nx (Bagian IV), aplikasi dan library—`feature-transfer`, `data-access-cif`, `ui-design-system`, `util-format`—membentuk *directed acyclic graph* (DAG). Jika PR hanya mengubah `feature-transfer`, CI tidak perlu me-rebuild atau menguji modul laporan pajak yang tidak terhubung dengannya.

`nx affected` membandingkan HEAD dengan `origin/main`, memetakan berkas yang berubah, lalu menelusuri grafik dependensi ke hulu untuk menentukan proyek terdampak saja. Dipadukan dengan remote caching (Nx Cloud atau self-hosted cache), hasil build library yang tidak berubah cukup di-fetch dalam hitungan detik. Trade-off utamanya adalah disiplin aturan `@nx/enforce-module-boundaries` dan kebersihan alias `tsconfig`: jika kode menumpuk di satu proyek raksasa atau terjebak circular dependency lewat barrel file berlapis, `nx affected` kehilangan manfaatnya karena hampir setiap perubahan menandai seluruh workspace sebagai terdampak.

```mermaid
flowchart LR
    A["Install (--frozen-lockfile)"] --> B["Audit CVE dan Pinned Deps"]
    B --> C["SBOM CycloneDX dan Signing"]
    A --> D["nx affected (Lint dan Typecheck)"]
    D --> E["nx affected (Build dan Budgets)"]
    E --> F["nx affected (Vitest 5)"]
    C --> G["Artifact Promotion (Docker Registry)"]
    F --> G
    G --> H["Deploy dan OpenFeature Rollout Cabang"]
```

Di atas grafik paralel tersebut, kita memasang CLI [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di `angular.json`. Pembengkakan JavaScript biasanya terjadi diam-diam: bertambah 18 kB dari utilitas tanggal, lalu 40 kB dari library grafik di chunk awal. Dengan `maximumWarning` (`500kB`) dan `maximumError` (`1MB`) pada tipe `initial`, builder `@angular/build:application` langsung menggagalkan CI saat batas keras terlampaui.

Budget `initial` hanya menghitung bundel yang di-download di muat awal—bukan total chunk lazy-loaded—sehingga [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) dan [Code splitting](../../../05-lampiran/glosarium.md#code-splitting) (`loadComponent`, `loadChildren`, `@defer`) harus berjalan bersama. Selalu pantau dua angka hasil build: *raw size* (biaya parse CPU perangkat teller) dan *estimated transfer size* (biaya unduh jaringan sebelum kompresi [Brotli](../../../05-lampiran/glosarium.md#brotli)/gzip CDN).

### Pengamanan supply chain: lockfile ketat, pinning, SBOM CycloneDX, dan provenance

Sebagian besar kode frontend berasal dari ratusan paket npm langsung maupun transitif. Ada empat ancaman rantai pasok utama:

- **Dependency confusion & typosquatting:** penyerang menerbitkan paket publik berversi tinggi mirip paket internal bank.
- **Version drift:** rentang longgar (`^22.3.3`, `latest`) membuat build lokal dan CI tidak reproducible karena menarik versi patch berbeda.
- **Kompromi skrip lifecycle:** paket transitif berbahaya menjalankan `postinstall` untuk mencuri token CI atau menyisipkan kode eksfiltrasi.
- **Inventaris buta saat CVE baru muncul:** tanpa daftar komponen resmi, audit insiden membutuhkan pemeriksaan manual di banyak repository.

Pertahanan dimulai dengan `pnpm install --frozen-lockfile`. Flag ini menggagalkan CI jika `pnpm-lock.yaml` tidak selaras dengan `package.json` sekaligus memvalidasi checksum tarball. Struktur `node_modules` terisolasi milik pnpm juga mencegah [Phantom dependency](../../../05-lampiran/glosarium.md#phantom-dependency). Di atasnya, **exact version pinning** (`"rxjs": "7.8.2"`) menghilangkan perubahan versi diam-diam; trade-off-nya, pembaruan patch dilakukan eksplisit lewat PR terjadwal (Renovate/Dependabot) yang wajib lulus seluruh test dan audit CVE.

Pasca-build, CI menghasilkan [SBOM](../../../05-lampiran/glosarium.md#sbom) **CycloneDX**—inventaris JSON standar berisi `name`, `version`, lisensi, hash, dan **Package URL (`purl`)** seperti `pkg:npm/%40angular/core@22.3.3`. Saat advisory CVE diumumkan, tim SecOps cukup menelusuri arsip SBOM per tag rilis untuk memastikan image produksi `v2.14.3` terdampak atau aman dalam hitungan detik.

Contoh ringkas komponen CycloneDX yang divalidasi CI:

```json
{
  "bomFormat": "CycloneDX",
  "specVersion": "1.6",
  "components": [
    {
      "type": "library",
      "name": "@angular/core",
      "version": "22.3.3",
      "purl": "pkg:npm/%40angular/core@22.3.3"
    },
    {
      "type": "library",
      "name": "rxjs",
      "version": "7.8.2",
      "purl": "pkg:npm/rxjs@7.8.2"
    }
  ]
}
```

Setelah build, **artifact signing dan provenance** (Sigstore Cosign, SLSA attestation) membuktikan image container benar-benar berasal dari workflow CI resmi. Di browser, pertahanan ditutup dengan header [CSP](../../../05-lampiran/glosarium.md#csp) ketat, [Trusted Types](../../../05-lampiran/glosarium.md#trusted-types), dan [Source map](../../../05-lampiran/glosarium.md#source-map) mode `hidden` agar stack trace error terbaca tanpa mengekspos source TypeScript. Tetap jaga pemisahan konfigurasi (Modul 22): jangan pernah menaruh secret ke dalam `environment.prod.ts`.

### Memisahkan deploy dari release dengan OpenFeature dan evaluasi targeting

**Deploy** adalah pengiriman artifact ke server dengan fitur baru masih bernilai `false`; **release** adalah pengaktifan bertahap ke kelompok cabang (`JKT-01`, `SBY-02`, canary 10%, hingga 100%) beserta kemampuan **kill switch** instan saat metrik memburuk.

Spesifikasi [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) menjaga aplikasi netral-vendor: kode bisnis memanggil API evaluasi dan *evaluation context* (`branchCode`, `role`), sedangkan *provider* (JSON lokal saat test, atau Unleash/Flagd/LaunchDarkly di produksi) cukup ditukar di `appConfig` tanpa mengubah komponen UI maupun guard.

Evaluasi rule wajib deterministik dan **fail-closed** (`false` bila rule hilang atau `enabled: false`). Untuk canary rollout, hindari `Math.random()` karena refresh halaman bisa membuat fitur berkedip ON/OFF; petakan `branchCode` lewat hash deterministik ke bucket `0–99` lalu bandingkan dengan persentase rollout.

```mermaid
flowchart TD
    A["Request Evaluasi Flag (key, branchCode)"] --> B{"Rule ada dan rule.enabled true?"}
    B -- "Tidak" --> C["Return false (Fail-Closed / Kill Switch)"]
    B -- "Ya" --> D{"branchCode ada di allowedBranches?"}
    D -- "Ya" --> E["Return true (Pilot Allowlist)"]
    D -- "Tidak" --> F{"Bucket Hash (branchCode) < percentage?"}
    F -- "Ya" --> G["Return true (Canary Rollout)"]
    F -- "Tidak" --> H["Return defaultValue (false)"]
```

Hierarki ini memudahkan respons insiden: membalik `enabled: false` langsung menghentikan fitur di langkah pertama tanpa menghapus allowlist satu per satu.

### Integrasi Signal service dan CanMatchFn pada Angular 22 Zoneless

Pada Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dengan `OnPush`, simpan peta flag di `Injectable` service memakai [Signal](../../../05-lampiran/glosarium.md#signal) dan ekspos `.asReadonly()`. Pembaruan immutable melalui `flagsSignal.update(...)` memicu pemeriksaan ulang lokal otomatis pada template maupun `computed()` tanpa Zone.js.

Untuk rute lazy-loaded, perbedaan `CanActivateFn` dan `CanMatchFn` menentukan keamanan dan efisiensi jaringan:

| Aspek | `CanActivateFn` | `CanMatchFn` |
|---|---|---|
| Momen eksekusi | Setelah route cocok dan chunk lazy JS mulai/selesai di-download | Sebelum route dicocokkan dan sebelum chunk lazy JS diminta |
| Kebocoran kode baru | Kode fitur belum rilis tetap masuk ke cache browser | Chunk fitur tidak pernah di-download saat flag `false` |
| Fallback multi-versi | Sulit memakai dua `path` identik | Mendukung dua rute `path` sama (v2 mati → jatuh ke v1) |
| Tanpa rute cocok | Mengembalikan `UrlTree` sesuai logika guard | Melempar `NG04002` bila tidak ada fallback/wildcard |

Karena itu FinCore selalu memasang `featureFlagCanMatch(flagKey)` pada rute eksperimental. Pastikan di produksi tersedia rute fallback atau wildcard `**` agar klik lama tidak berakhir pada `NG04002`. Ingat juga tab teller yang terbuka seharian berpotensi membaca state flag usang tanpa mekanisme sinkronisasi (polling/SSE/WebSocket)—karena itu aturan bisnis sensitif seperti maker-checker (`BR-01`) dan audit PII (`BR-04`) wajib selalu diverifikasi ulang oleh backend.

### Siklus hidup feature flag, audit trail, dan pencegahan technical debt

Tanpa tata kelola, flag dapat menumpuk menjadi *dead code*. Bagi flag ke empat kategori:

1. **Release flag (2–6 minggu):** menyembunyikan fitur selama rollout; wajib memiliki tiket pembersihan setelah 100% stabil.
2. **Ops / kill-switch flag (jangka panjang):** memutus fitur berat atau integrasi bermasalah saat degradasi.
3. **Experiment flag (jangka pendek–menengah):** uji A/B dengan metrik dan tanggal berakhir jelas.
4. **Entitlement flag (jangka panjang):** kapabilitas per segmen cabang; tetap tidak menggantikan [RBAC](../../../05-lampiran/glosarium.md#rbac)/[ABAC](../../../05-lampiran/glosarium.md#abac) backend.

Setiap perubahan flag di staging/production wajib tercatat dalam audit trail (operator, timestamp UTC untuk konversi zona waktu cabang `BR-05`, nilai sebelum/sesudah, cabang terdampak, dan alasan) tanpa menyertakan PII nasabah mentah seperti NIK (`BR-04`).

### Legacy Bridge Note

Pada codebase Angular v14–v16 korporasi, lima pola lama sering menghambat CI/CD modern:

- **`SharedModule` raksasa & `NgModule` klasik:** satu perubahan kecil memicu rebuild luas dan melemahkan `nx affected` serta tree-shaking.
- **Inheritance class service bertumpuk:** pengecekan flag di constructor induk menyulitkan mocking Vitest dibanding `inject()` dan [InjectionToken](../../../05-lampiran/glosarium.md#injection-token).
- **Angular CLI multi-app tanpa Nx boundaries:** impor relatif panjang merusak analisis batas modul di CI.
- **Bake-in rahasia & flag di `environment.prod.ts`:** mengubah satu boolean menuntut rebuild penuh dan Docker image baru.
- **Default `@angular/service-worker`:** caching agresif dapat menahan manifest flag lama sehingga kill switch tampak tidak bekerja.

Migrasikan bertahap tanpa membekukan delivery: mulai dari `--frozen-lockfile`, pinning, dan SBOM di CI; bungkus flag `environment.ts` di balik `FeatureFlagsService` Signal; alihkan rute berisiko ke `CanMatchFn`; lalu pecah `SharedModule` sedikit demi sedikit menjadi library Standalone.

## Praktik

Pada bagian ini kita menelusuri implementasi nyata di direktori `./kode/` secara berurutan, dari konfigurasi workspace ketat, CLI bundle budgets, layanan `FeatureFlagsService` berbasis Signal, guard `CanMatchFn`, pengujian Vitest 5, hingga skrip gerbang kualitas `uji.ps1`. Setiap blok kode yang merujuk berkas proyek disalin persis seperti yang ada di repository agar Anda dapat memverifikasinya secara langsung.

### Langkah 1 · Menyiapkan workspace dan meninjau package.json serta tsconfig.json

Sebelum menulis satu baris kode Angular pun, pastikan fondasi ketergantungan dan aturan compiler TypeScript sudah terkunci ketat. Perhatikan bahwa di `kode/package.json` seluruh versi paket `dependencies` maupun `devDependencies` ditulis dalam format exact semver tanpa prefix `^` atau `~` maupun kata kunci `latest`. Kebijakan ini memastikan bahwa setiap build di laptop developer maupun CI menghasilkan graf paket yang sama persis ketika digabungkan dengan `pnpm-lock.yaml`.

```json
// File: package.json
{
  "name": "fincore-m23-cicd-flags",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "ng serve",
    "build": "ng build",
    "typecheck": "tsc --noEmit",
    "test": "ng test --no-watch --no-progress"
  },
  "dependencies": {
    "@angular/common": "22.3.3",
    "@angular/compiler": "22.3.3",
    "@angular/core": "22.3.3",
    "@angular/forms": "22.3.3",
    "@angular/platform-browser": "22.3.3",
    "@angular/router": "22.3.3",
    "rxjs": "7.8.2",
    "tslib": "2.8.1"
  },
  "devDependencies": {
    "@angular/build": "22.3.1",
    "@angular/cli": "22.3.1",
    "@angular/compiler-cli": "22.3.3",
    "@types/node": "22.15.3",
    "jsdom": "26.1.0",
    "typescript": "6.0.3",
    "vitest": "5.1.2"
  }
}
```

Selanjutnya periksa konfigurasi TypeScript 6.0 strict pada `tsconfig.json`, `tsconfig.app.json`, dan `tsconfig.spec.json`. Opsi `noPropertyAccessFromIndexSignature: true` penting saat Anda memetakan objek dinamis seperti payload flag atau respons JSON dari provider eksternal, sedangkan `strictTemplates: true` memastikan kesalahan pemanggilan method atau tipe pada template Angular tertangkap saat build CI, bukan di layar teller.

```json
// File: tsconfig.json
{
  "compileOnSave": false,
  "compilerOptions": {
    "strict": true,
    "noImplicitOverride": true,
    "noPropertyAccessFromIndexSignature": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "experimentalDecorators": true,
    "importHelpers": true,
    "target": "ES2023",
    "module": "preserve",
    "noEmit": true
  },
  "angularCompilerOptions": {
    "enableI18nLegacyMessageIdFormat": false,
    "strictInjectionParameters": true,
    "strictInputAccessModifiers": true,
    "strictTemplates": true
  },
  "include": ["src/**/*.ts"]
}
```

Pemisahan konfigurasi aplikasi dan pengujian mencegah tipe global test seperti `describe` atau `expect` bocor ke kode produksi, sekaligus menjaga `types: ["vitest/globals"]` hanya berlaku pada berkas `.spec.ts`.

```json
// File: tsconfig.app.json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "outDir": "./out-tsc/app",
    "types": []
  },
  "include": ["src/**/*.ts"],
  "exclude": ["src/**/*.spec.ts"]
}
```

```json
// File: tsconfig.spec.json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "outDir": "./out-tsc/spec",
    "types": ["vitest/globals"]
  },
  "include": ["src/**/*.spec.ts", "src/**/*.d.ts"]
}
```

### Langkah 2 · Mengonfigurasi CLI bundle budget di angular.json

Agar CI dapat menggagalkan build secara otomatis saat ukuran bundle melampaui batas toleransi, kita mendeklarasikan `budgets` di bawah `configurations.production` pada `angular.json`. Perhatikan juga `outputHashing: "all"` yang menyematkan hash isi pada nama file JavaScript dan CSS hasil build agar aman di-cache permanen (`immutable`) di CDN tanpa risiko file usang setelah deployment baru, serta penggunaan `@angular/build:application` dan `@angular/build:unit-test` bawaan Angular 22.

```json
// File: angular.json
{
  "$schema": "./node_modules/@angular/cli/lib/config/schema.json",
  "version": 1,
  "cli": {
    "analytics": false,
    "packageManager": "pnpm"
  },
  "newProjectRoot": "projects",
  "projects": {
    "fincore-m23": {
      "projectType": "application",
      "root": "",
      "sourceRoot": "src",
      "prefix": "fc",
      "architect": {
        "build": {
          "builder": "@angular/build:application",
          "options": {
            "browser": "src/main.ts",
            "tsConfig": "tsconfig.app.json",
            "assets": [],
            "styles": ["src/styles.css"]
          },
          "configurations": {
            "production": {
              "budgets": [
                {
                  "type": "initial",
                  "maximumWarning": "500kB",
                  "maximumError": "1MB"
                }
              ],
              "outputHashing": "all"
            },
            "development": {
              "optimization": false,
              "extractLicenses": false,
              "sourceMap": true
            }
          },
          "defaultConfiguration": "production"
        },
        "serve": {
          "builder": "@angular/build:dev-server",
          "configurations": {
            "production": {
              "buildTarget": "fincore-m23:build:production"
            },
            "development": {
              "buildTarget": "fincore-m23:build:development"
            }
          },
          "defaultConfiguration": "development"
        },
        "test": {
          "builder": "@angular/build:unit-test",
          "options": {
            "tsConfig": "tsconfig.spec.json"
          }
        }
      }
    }
  }
}
```

### Langkah 3 · Mengonfigurasi bootstrap Zoneless dan kerangka aplikasi

Titik masuk aplikasi Angular 22 kita dirancang minimalis dengan `provideZonelessChangeDetection()` agar seluruh reaktivitas digerakkan oleh Signals tanpa beban Zone.js. Kita menyiapkan dokumen HTML berbahasa Indonesia (`lang="id"`), style dasar bersih, bootstrap `main.ts`, dan `appConfig`.

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore M23 · CI/CD, Supply Chain &amp; Feature Flags</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <fc-root></fc-root>
  </body>
</html>
```

```css
/* File: src/styles.css */
:root {
  font-family: system-ui, -apple-system, sans-serif;
}
```

```typescript
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => {
  console.error('Gagal bootstrap FinCore M23:', err);
});
```

```typescript
// File: src/app/app.config.ts
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection()],
};
```

Pada aplikasi portal penuh (seperti yang Anda hubungkan pada Modul 22 dan capstone M4), di `appConfig` inilah provider OpenFeature maupun `provideAppInitializer()` pemuat `/config.json` didaftarkan agar status awal feature flag sudah tersedia sebelum rute pertama di-render.

### Langkah 4 · Membangun FeatureFlagsService berbasis Signal

Service ini bertindak sebagai batas abstraksi antara komponen Angular dan mekanisme penyedia flag di belakang layar. Dengan memakai `signal<FinCoreFlagMap>` yang hanya diekspos ke luar sebagai read-only signal (`flags = this.flagsSignal.asReadonly()`), seluruh komponen yang membaca `flags.isEnabled(...)` otomatis berlangganan pembaruan nilai tanpa risiko mutasi state liar. Perhatikan penggunaan operator nullish coalescing `?? false`: bila ada key flag yang salah ketik atau belum dikirim backend, perilaku default-nya selalu **fail-closed**.

```typescript
// File: src/app/core/feature-flags.service.ts
import { Injectable, signal } from '@angular/core';

export type FinCoreFlagMap = Record<string, boolean>;

@Injectable({ providedIn: 'root' })
export class FeatureFlagsService {
  private readonly flagsSignal = signal<FinCoreFlagMap>({
    'fincore.biFastBatch': false,
    'fincore.auditExport': true,
  });

  readonly flags = this.flagsSignal.asReadonly();

  isEnabled(flagKey: string): boolean {
    return this.flagsSignal()[flagKey] ?? false;
  }

  setFlag(flagKey: string, enabled: boolean): void {
    this.flagsSignal.update((current) => ({ ...current, [flagKey]: enabled }));
  }
}
```

Pembaruan melalui `update((current) => ({ ...current, [flagKey]: enabled }))` menjaga prinsip immutability agar perbandingan referensi selalu deterministik dan aman untuk komponen `OnPush` maupun `computed()` turunan. Di production, `setFlag` dapat dipanggil dari listener event provider OpenFeature (misalnya saat menerima update streaming dari Unleash atau Flagd) sekaligus mencatat perubahan ke sistem audit lokal tanpa perlu memodifikasi komponen UI.

### Langkah 5 · Mengimplementasikan guard fungsional featureFlagCanMatch

Dengan helper factory `featureFlagCanMatch(flagKey)`, setiap definisi rute cukup memasang satu baris `canMatch: [featureFlagCanMatch('fincore.biFastBatch')]`. Karena `inject(FeatureFlagsService)` dipanggil di dalam fungsi yang dikembalikan (bukan di luar saat array route dideklarasikan), pemanggilan selalu berada dalam Angular injection context yang sah.

```typescript
// File: src/app/core/feature-flag.guard.ts
import { inject } from '@angular/core';
import type { CanMatchFn } from '@angular/router';
import { FeatureFlagsService } from './feature-flags.service';

export function featureFlagCanMatch(flagKey: string): CanMatchFn {
  return () => inject(FeatureFlagsService).isEnabled(flagKey);
}
```

Desain yang sangat ringkas ini menyimpan kekuatan arsitektur besar: ia dapat diuji terisolasi, tidak memerlukan class boilerplate `implements CanMatch`, dan menjamin Angular Router menghentikan pencocokan rute sebelum memicu dynamic import untuk lazy chunk fitur tersebut.

### Langkah 6 · Mengintegrasikan flag pada AppComponent dan menguji jalur ON/OFF di Vitest 5

Komponen akar `AppComponent` meng-inject `FeatureFlagsService` dan menampilkan status flag `fincore.biFastBatch` secara deklaratif dengan `ChangeDetectionStrategy.OnPush`. Karena `isEnabled` membaca `this.flagsSignal()`, perubahan flag akan langsung menjadwalkan update tampilan di mode Zoneless.

```typescript
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FeatureFlagsService } from './core/feature-flags.service';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M23 · CI/CD &amp; OpenFeature Flags</h1>
      <p data-testid="flag-status">
        BI-FAST Batch: {{ flags.isEnabled('fincore.biFastBatch') ? 'ON' : 'OFF' }}
      </p>
    </main>
  `,
})
export class AppComponent {
  readonly flags = inject(FeatureFlagsService);
}
```

Pengujian di `src/app/app.component.spec.ts` menggunakan Vitest 5 (default `@angular/build:unit-test` di Angular 22) untuk memverifikasi kedua sisi perilaku guard: saat flag masih `false`, navigasi ke `/bi-fast-batch` ditolak dengan `NG04002` (rute tidak pernah cocok), dan begitu `flags.setFlag('fincore.biFastBatch', true)` dipanggil, navigasi yang sama langsung berhasil (`true`).

```typescript
// File: src/app/app.component.spec.ts
import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { featureFlagCanMatch } from './core/feature-flag.guard';
import { FeatureFlagsService } from './core/feature-flags.service';

@Component({
  selector: 'fc-dummy-batch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>Batch</p>`,
})
class DummyBatchComponent {}

describe('Modul 23 · OpenFeature Signal Service & CanMatchFn', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          {
            path: 'bi-fast-batch',
            canMatch: [featureFlagCanMatch('fincore.biFastBatch')],
            component: DummyBatchComponent,
          },
        ]),
      ],
    }).compileComponents();
  });

  it('memblokir rute saat flag OFF dan mengizinkan setelah kill-switch/flag diaktifkan', async () => {
    const flags = TestBed.inject(FeatureFlagsService);
    const router = TestBed.inject(Router);

    await expect(router.navigateByUrl('/bi-fast-batch')).rejects.toThrow(
      /NG04002/
    );

    flags.setFlag('fincore.biFastBatch', true);
    expect(await router.navigateByUrl('/bi-fast-batch')).toBe(true);
  });
});
```

### Langkah 7 · Mengotomatisasi gerbang kualitas dengan uji.ps1 dan contoh workflow CI

Seluruh pemeriksaan lokal modul ini disatukan dalam `kode/uji.ps1`. Skrip ini bertindak sebagai mini-pipeline deterministik: memvalidasi versi Node.js (>= 26) dan pnpm (>= 10), menjalankan `pnpm install --frozen-lockfile`, `ng build` (memicu evaluasi CLI bundle budgets), `tsc --noEmit`, dan `ng test`, mengulang typecheck serta Vitest pada seluruh `solusi/latihan-1..4/`, lalu melakukan pemeriksaan hygiene file (header `File:`, bebas UTF-8 BOM dan byte NUL, kelengkapan berkas wajib, serta keberadaan `CanMatchFn`).

```powershell
# File: uji.ps1
$ErrorActionPreference = 'Stop'

Write-Host "=== Menguji Modul 23 Angular (CI/CD, Supply Chain & Feature Flags) ===" -ForegroundColor Cyan

$nodeMajor = [int]((node -v).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 26) { throw "Node.js >= 26 wajib terpasang (ditemukan $(node -v))." }
$pnpmMajor = [int]((pnpm -v).Split('.')[0])
if ($pnpmMajor -lt 10) { throw "pnpm >= 10 wajib terpasang (ditemukan $(pnpm -v))." }
Write-Host "LULUS  [1/7] Node.js $(node -v) dan pnpm $(pnpm -v)" -ForegroundColor Green

$modulDir = Split-Path -Parent $PSScriptRoot
Push-Location $PSScriptRoot
try {
  pnpm install --frozen-lockfile --silent
  if ($LASTEXITCODE -ne 0) { throw "pnpm install gagal di kode/" }
  pnpm run build
  if ($LASTEXITCODE -ne 0) { throw "ng build gagal di kode/" }
  pnpm run typecheck
  if ($LASTEXITCODE -ne 0) { throw "tsc --noEmit gagal di kode/" }
  pnpm test
  if ($LASTEXITCODE -ne 0) { throw "ng test gagal di kode/" }
  Write-Host "LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)" -ForegroundColor Green
} finally {
  Pop-Location
}

1..4 | ForEach-Object {
  $latihanDir = Join-Path $modulDir "solusi\latihan-$_"
  if (-not (Test-Path (Join-Path $latihanDir "pnpm-lock.yaml"))) {
    throw "pnpm-lock.yaml wajib ada di solusi/latihan-$_"
  }
  Push-Location $latihanDir
  try {
    pnpm install --frozen-lockfile --silent
    if ($LASTEXITCODE -ne 0) { throw "pnpm install gagal di latihan-$_" }
    pnpm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "typecheck gagal di latihan-$_" }
    pnpm test
    if ($LASTEXITCODE -ne 0) { throw "test gagal di latihan-$_" }
  } finally {
    Pop-Location
  }
}
Write-Host "LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)" -ForegroundColor Green

$extRegex = '\.(ts|tsx|css|html|js|mjs)$'
$roots = @($PSScriptRoot) + (1..4 | ForEach-Object { Join-Path $modulDir "solusi\latihan-$_" })
foreach ($root in $roots) {
  $files = Get-ChildItem -Path $root -Recurse -File | Where-Object {
    $_.FullName -notmatch '\\(node_modules|dist|\.angular)\\' -and $_.Name -match $extRegex
  }
  foreach ($f in $files) {
    $rel = [IO.Path]::GetRelativePath($root, $f.FullName).Replace('\', '/')
    $firstLine = (Get-Content -Path $f.FullName -TotalCount 1)
    if ($firstLine -notmatch [regex]::Escape("File: $rel")) {
      throw "Header 'File: $rel' tidak ditemukan pada baris 1 berkas $($f.FullName)"
    }
  }
}
Write-Host "LULUS  [4/7] Header File: di semua berkas kode" -ForegroundColor Green

foreach ($root in $roots) {
  $allFiles = Get-ChildItem -Path $root -Recurse -File | Where-Object {
    $_.FullName -notmatch '\\(node_modules|dist|\.angular)\\'
  }
  foreach ($f in $allFiles) {
    $bytes = [IO.File]::ReadAllBytes($f.FullName)
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
      throw "UTF-8 BOM ditemukan pada $($f.FullName)"
    }
    if ($bytes -contains 0) {
      throw "Byte NUL ditemukan pada $($f.FullName)"
    }
  }
}
Write-Host "LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL" -ForegroundColor Green

$required = @(
  "pnpm-lock.yaml",
  "angular.json",
  "tsconfig.json",
  "src\app\core\feature-flags.service.ts",
  "src\app\core\feature-flag.guard.ts",
  "src\app\app.component.spec.ts"
)
foreach ($r in $required) {
  if (-not (Test-Path (Join-Path $PSScriptRoot $r))) {
    throw "Berkas wajib hilang: $r"
  }
}
Write-Host "LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap" -ForegroundColor Green

$guardSrc = Get-Content -Path (Join-Path $PSScriptRoot "src\app\core\feature-flag.guard.ts") -Raw
if ($guardSrc -notmatch 'CanMatchFn') {
  throw "featureFlagCanMatch (CanMatchFn) wajib terimplementasi di feature-flag.guard.ts"
}
Write-Host "LULUS  [7/7] OpenFeature Signal & CanMatchFn guard terverifikasi" -ForegroundColor Green
Write-Host "SEMUA LULUS (7/7 pemeriksaan Modul 23 Angular)." -ForegroundColor Cyan
```

Sebagai gambaran bagaimana pola yang sama dieksekusi pada server CI produksi (bukan berkas di dalam `./kode/`), berikut contoh referensi workflow GitHub Actions dengan permission minimum (`permissions: contents: read`), aksi yang di-pin pada commit SHA atau versi terkontrol, `--frozen-lockfile`, audit kerentanan, pembuatan SBOM CycloneDX, serta `nx affected`:

```yaml
# Contoh referensi pipeline (tidak ada di dalam ./kode/)
name: FinCore CI & Supply Chain

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  supply-chain:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: pnpm/action-setup@v4
        with:
          version: 10.15.0
      - uses: actions/setup-node@v4
        with:
          node-version: 26
          cache: pnpm
      - run: pnpm install --frozen-lockfile --ignore-scripts
      - run: pnpm audit --prod --audit-level=high
      - run: npx @cyclonedx/cyclonedx-npm --output-file sbom-cyclonedx.json
      - uses: actions/upload-artifact@v4
        with:
          name: fincore-sbom
          path: sbom-cyclonedx.json

  verify-affected:
    needs: supply-chain
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: pnpm/action-setup@v4
        with:
          version: 10.15.0
      - uses: actions/setup-node@v4
        with:
          node-version: 26
          cache: pnpm
      - run: pnpm install --frozen-lockfile --ignore-scripts
      - run: pnpm exec nx affected -t lint,typecheck,build,test --base=origin/main --head=HEAD
```

Perhatikan flag `--ignore-scripts` pada langkah install di CI: jika ada paket transitif yang disusupi skrip `postinstall` berbahaya, skrip tersebut tidak akan langsung tereksekusi dengan akses lingkungan runner CI (kecuali untuk paket yang secara eksplisit Anda izinkan lewat `onlyBuiltDependencies` di pnpm).

### Menjalankan dan menguji

Jalankan perintah berikut dari dalam direktori `kode/` pada PowerShell:

```powershell
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Hasil yang diharapkan:

```text
=== Menguji Modul 23 Angular (CI/CD, Supply Chain & Feature Flags) ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0

> fincore-m23-cicd-flags@1.0.0 build ...\kode
> ng build

Initial chunk files | Names         | Raw size | Estimated transfer size
main-NDBGHIX6.js    | main          | 96.97 kB |                29.16 kB
styles-7UQPVZRG.css | styles        | 54 bytes |                54 bytes

                    | Initial total | 97.03 kB |                29.21 kB

Application bundle generation complete.

> fincore-m23-cicd-flags@1.0.0 typecheck ...\kode
> tsc --noEmit

> fincore-m23-cicd-flags@1.0.0 test ...\kode
> ng test --no-watch --no-progress

 RUN  v5.1.2 ...\kode

 ✓  fincore-m23  src/app/app.component.spec.ts (1 test) 49ms

 Test Files  1 passed (1)
      Tests  1 passed (1)

LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
...
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] OpenFeature Signal & CanMatchFn guard terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 23 Angular).
```

Perhatikan ukuran awal `Initial total` hanya `97.03 kB` raw (`29.21 kB` estimated transfer), jauh di bawah ambang `maximumWarning` (`500kB`) dan `maximumError` (`1MB`) di `angular.json`.

## Konvensi & best practice production

Tim engineering frontend pada lingkungan berregulasi tinggi mengikuti serangkaian konvensi tegas agar kecepatan rilis tidak mengorbankan stabilitas maupun keamanan:

- **Konvensi penamaan feature flag:** gunakan pola `<domain>.<kapabilitas>` seperti `fincore.biFastBatch` atau `fincore.auditExport`. Hindari nama samar seperti `newUiV2` atau `tempFix123` karena enam bulan kemudian tidak ada anggota tim yang tahu fitur mana yang dikontrol.
- **Metadata wajib di registri flag:** setiap flag baru wajib mencantumkan pemilik tim (*owner*), tipe flag (`release`, `ops`, `experiment`, atau `entitlement`), perilaku default (`false` untuk fitur baru), serta target tanggal penghapusan (*expiry date*) khusus untuk flag rilis berumur pendek.
- **Least privilege di workflow CI:** selalu nyatakan `permissions: contents: read` di level atas workflow GitHub Actions dan hanya berikan izin tulis (`packages: write` atau `id-token: write` untuk OIDC Cosign signing) secara spesifik pada job penerbitan artifact.
- **Pinning terukur dan audit berkelanjutan:** gunakan `pnpm-lock.yaml` dengan `--frozen-lockfile` dan exact semver di `package.json` produksi; kombinasikan dengan Renovate/Dependabot mingguan serta `pnpm audit --prod --audit-level=high` agar dependensi tidak menua tanpa pembaruan keamanan.
- **Verifikasi kedua jalur di test:** setiap fitur di balik flag harus diuji baik saat flag `false` (tidak me-render kontrol, tidak mengunduh chunk, atau mengembalikan fallback aman) maupun saat flag `true` (alur utama bekerja lengkap).
- **Format uang dan data fiktif tetap konsisten:** bila UI yang dikontrol flag menampilkan ringkasan transaksi Rupiah, selalu simpan dan proses nominal dalam integer Rupiah lalu format di lapisan tampilan memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`, serta gunakan domain fiktif seperti `*.fincore.test` di seluruh fixture CI dan Playwright.
- **Kebijakan header keamanan sebagai gerbang CD:** setelah deployment staging selesai, jalankan smoke test otomatis (Playwright atau curl terstruktur) yang memverifikasi respons HTML menyertakan header [CSP](../../../05-lampiran/glosarium.md#csp) ketat, `require-trusted-types-for 'script'`, dan `Cache-Control: no-store` untuk `/config.json` maupun endpoint konfigurasi flag.

> [!IMPORTANT]
> **Di production:** Feature flag di sisi browser **bukanlah** mekanisme otorisasi atau keamanan data. Untuk aturan bisnis kritis seperti maker-checker (`BR-01`) dan pengungkapan NIK nasabah (`BR-04`), backend wajib selalu memverifikasi peran pengguna, batas nominal, serta status flag di sisi server—nilai `true` yang dimodifikasi pengguna melalui DevTools browser tidak boleh pernah mengizinkan eksekusi mutasi terlarang.

## Kesalahan umum (anti-pattern)

### 1. Memakai `CanActivateFn` alih-alih `CanMatchFn` untuk rute ber-feature flag

- **Kode salah:**

```typescript
import type { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { FeatureFlagsService } from './core/feature-flags.service';

export const routes: Routes = [
  {
    path: 'bi-fast-batch',
    canActivate: [() => inject(FeatureFlagsService).isEnabled('fincore.biFastBatch')],
    loadComponent: () => import('./batch/batch.component').then((m) => m.BatchComponent),
  },
];
```

- **Akibatnya:** Angular Router tetap mencocokkan rute `/bi-fast-batch` lalu mengunduh file chunk JavaScript `batch.component` ke browser cabang meskipun flag masih `false`. Selain membuang kuota jaringan cabang, teks antarmuka atau logika bisnis fitur yang belum dirilis dapat langsung diinspeksi melalui tab Network DevTools.
- **Kode benar:**

```typescript
import type { Routes } from '@angular/router';
import { featureFlagCanMatch } from './core/feature-flag.guard';

export const routes: Routes = [
  {
    path: 'bi-fast-batch',
    canMatch: [featureFlagCanMatch('fincore.biFastBatch')],
    loadComponent: () => import('./batch/batch.component').then((m) => m.BatchComponent),
  },
];
```

### 2. Memasang dependensi di CI tanpa `--frozen-lockfile` dan membiarkan rentang `^` atau `latest`

- **Kode salah:**

```json
{
  "dependencies": {
    "@angular/core": "^22.3.3",
    "rxjs": "latest"
  }
}
```

```powershell
pnpm install
```

- **Akibatnya:** CI diam-diam mengunduh versi patch atau major baru ketika ada rilis upstream di tengah malam. Build menjadi tidak reproducible, pengujian lokal tidak lagi mencerminkan isi container production, dan permukaan serangan supply chain meningkat drastis jika salah satu versi terbaru baru saja disusupi.
- **Kode benar:**

```json
{
  "dependencies": {
    "@angular/core": "22.3.3",
    "rxjs": "7.8.2"
  }
}
```

```powershell
pnpm install --frozen-lockfile --ignore-scripts
```

### 3. Mengandalkan `Math.random()` untuk persentase canary rollout cabang

- **Kode salah:**

```typescript
export function isInCanary(percentage: number): boolean {
  return Math.random() * 100 < percentage;
}
```

- **Akibatnya:** setiap kali pengguna me-refresh halaman atau berpindah rute, status fitur berubah secara acak. Teller di cabang `JKT-01` mengalami antarmuka yang berkedip ON/OFF, dan tim support tidak dapat mereproduksi laporan bug karena tidak ada pemetaan konsisten antara kode cabang dan pengalaman UI.
- **Kode benar:**

```typescript
export function isInRolloutBucket(key: string, percentage: number): boolean {
  if (percentage <= 0) return false;
  if (percentage >= 100) return true;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 100;
  }
  return hash < percentage;
}
```

### 4. Menyimpan secret dan status feature flag rilis di dalam `environment.prod.ts`

- **Kode salah:**

```typescript
export const environment = {
  production: true,
  apiKeyInternal: 'fc-live-secret-example-only',
  enableBiFastBatch: true,
};
```

- **Akibatnya:** nilai `apiKeyInternal` ter-bake menjadi string teks biasa di dalam bundel JavaScript yang di-download oleh setiap browser pengguna. Selain itu, setiap kali tim bisnis ingin mematikan fitur `enableBiFastBatch` secara mendadak, tim DevOps terpaksa mengubah kode, menjalankan ulang CI penuh, dan men-deploy image container baru.
- **Kode benar:**

Simpan seluruh rahasia integrasi di sisi backend atau BFF di luar bundel Angular, muat URL endpoint non-rahasia melalui `/config.json` saat runtime (Modul 22), dan kendalikan visibilitas fitur secara dinamis lewat `FeatureFlagsService` berpola OpenFeature dengan default fail-closed `false`.

> [!WARNING]
> **Jebakan:** Menguji rute ber-feature flag hanya dengan kondisi flag menyala (`true`) menciptakan rasa aman palsu di CI. Bug paling mahal di production justru sering muncul saat kill switch dimatikan: misalnya halaman menu masih menampilkan tautan ke `/bi-fast-batch`, sehingga saat flag bernilai `false`, klik pengguna berujung pada error `NG04002` atau layar kosong alih-alih diarahkan ke rute fallback atau pesan informatif.

## Di dunia nyata

Untuk melihat bagaimana ketiga pilar modul ini bekerja bersamaan di lapangan, perhatikan skenario operasional umum pada portal core banking dan ERP internal (nama domain dan nominal sepenuhnya fiktif untuk ilustrasi).

**Skenario 1 · Rollout BI-FAST Batch dengan kill switch cepat.**
**Bank Nusantara Digital** merilis unggah transfer massal **BI-FAST Batch** di `portal.fincore.test` dengan nilai rata-rata `Rp250.000.000` (integer `250000000` diformat via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`). Container yang sudah di-sign di-deploy dengan `fincore.biFastBatch` bernilai `false`, lalu dibuka khusus bagi cabang `JKT-01`. Saat trace [Traceparent](../../../05-lampiran/glosarium.md#traceparent) di [OpenTelemetry](../../../05-lampiran/glosarium.md#opentelemetry) mendeteksi lonjakan timeout validasi `Idempotency-Key` pukul 10.15 WIB, operator cukup membalik kill switch menjadi `false`. `featureFlagCanMatch` langsung menutup rute baru tanpa rollback container dan tanpa memutus sesi teller di cabang lain.

**Skenario 2 · Respons cepat saat CVE npm diumumkan.**
Ketika advisory keamanan melaporkan celah kritis pada sebuah paket utilitas, tim keamanan memindai arsip SBOM CycloneDX berformat `purl` dari seluruh rilis aktif FinCore. Dalam hitungan menit mereka mengetahui versi image mana yang terdampak dan menaikkan versi exact pinned lewat satu PR teraudit tanpa menebak isi `node_modules`.

**Skenario 3 · Pemangkasan lead time lintas squad.**
Pemisahan library Nx untuk CIF, mutasi, maker-checker `BR-01`, dan audit UU PDP `BR-04` dipadukan dengan `nx affected` serta CLI bundle budget memangkas umpan balik CI dari ~45 menit menjadi di bawah 6 menit untuk mayoritas PR, sembari merekam setiap perubahan flag tanpa menyentuh PII nasabah mentah.

## Latihan

Empat latihan di bawah ini selaras langsung dengan solusi dan suite pengujian Vitest 5 pada folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan secara mandiri terlebih dahulu sebelum memeriksa implementasi referensi, lalu verifikasi setiap folder dengan `pnpm run typecheck` dan `pnpm test`.

1. **[Dasar] Latihan 1 · Evaluator OpenFeature Targeting Cabang (`solusi/latihan-1/`):**
   Implementasikan fungsi `evaluateFeatureFlag(rule, branchCode, defaultValue)` pada `src/openfeature-eval.ts` dengan tipe `FlagRule` (`enabled: boolean` dan opsional `allowedBranches?: readonly string[]`). Pastikan global kill switch (`!rule || !rule.enabled`) selalu mengembalikan `false`, rule aktif tanpa `allowedBranches` mengembalikan `true`, dan rule aktif dengan `allowedBranches` mengevaluasi apakah `branchCode` termasuk di dalam daftar atau jatuh ke `defaultValue`. Sebagai bahan refleksi lanjutan, perhatikan bahwa saat `allowedBranches` diisi dan `defaultValue` bernilai `true`, ekspresi `includes || defaultValue` akan mengembalikan `true` sehingga di kode produksi pastikan pemanggil selalu meneruskan `defaultValue = false` untuk rollout allowlist yang ketat.
   - *Kriteria selesai:* `solusi/latihan-1/test/openfeature-eval.test.ts` lulus 100% di Vitest (`JKT-01` lolos saat aktif, ditolak saat `enabled: false`, dan `SBY-02` ditolak bila tidak ada di `allowedBranches`), serta `pnpm run typecheck` bebas error.

2. **[Menengah] Latihan 2 · Verifier Manifest SBOM CycloneDX (`solusi/latihan-2/`):**
   Bangun fungsi `validateSbomComponents(components)` pada `src/sbom-verifier.ts` yang memeriksa tipe `SbomComponent` (`name`, `version`, `purl`). Fungsi wajib menolak daftar kosong dan memastikan setiap komponen memiliki `name` serta `version` yang tidak kosong setelah `trim()`, plus `purl` berawalan `pkg:npm/`.
   - *Kriteria selesai:* `solusi/latihan-2/test/sbom-verifier.test.ts` lulus 100% (menerima komponen `@angular/core` versi `22.3.3` dengan `purl: 'pkg:npm/%40angular/core@22.3.3'` dan menolak komponen dengan `purl: 'bad'`), serta `pnpm run typecheck` lulus bersih.

3. **[Menengah] Latihan 3 · Auditor Dependensi Pinned Version (`solusi/latihan-3/`):**
   Rancang fungsi `auditPinnedDependencies(deps)` pada `src/pinned-deps.ts` yang menerima `Record<string, string>` lalu memverifikasi bahwa seluruh nilai versi mematuhi format exact semver (`^\d+\.\d+\.\d+$`) tanpa operator range seperti `^`, `~`, `*`, maupun alias dinamis seperti `latest`.
   - *Kriteria selesai:* `solusi/latihan-3/test/pinned-deps.test.ts` lulus 100% (menerima `{ '@angular/core': '22.3.3', rxjs: '7.8.2' }`, menolak `^7.8.2` dan `latest`), serta `pnpm run typecheck` lulus tanpa peringatan.

4. **[Tantangan] Latihan 4 · Bucket Rollout Canary Deterministik (`solusi/latihan-4/`):**
   Implementasikan fungsi `isInRolloutBucket(key, percentage)` pada `src/rollout-bucket.ts` yang menangani batas `percentage <= 0` (`false`) dan `percentage >= 100` (`true`), serta menghitung hash deterministik berbasis karakter `key` modulo `100` lalu mengembalikan `hash < percentage` sehingga keputusan canary per kode cabang selalu konsisten di setiap reload browser.
   - *Kriteria selesai:* `solusi/latihan-4/test/rollout-bucket.test.ts` lulus 100% untuk batas `0%`, `100%`, dan konsistensi berulang pada key `JKT-01` di angka `25%`, serta seluruh pemeriksaan otomatis `pwsh -NoProfile -File .\uji.ps1` di folder `kode/` menunjukkan `SEMUA LULUS (7/7 pemeriksaan Modul 23 Angular).`

## Ringkasan

- `nx affected` memangkas waktu eksekusi CI secara drastis dengan hanya mem-build, memeriksa tipe, dan menguji proyek yang benar-benar berubah atau bergantung pada perubahan tersebut; kombinasikan dengan batas modul ketat agar grafik dependensi tetap ramping.
- CLI [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di `angular.json` (`maximumWarning` dan `maximumError`) mengubah disiplin performa menjadi gerbang CI otomatis yang mencegah pembengkakan bertahap pada bundle awal.
- Pengamanan rantai pasok perangkat lunak bertumpu pada `pnpm install --frozen-lockfile --ignore-scripts`, exact version pinning tanpa `^`/`~`/`latest`, pembuatan serta validasi [SBOM](../../../05-lampiran/glosarium.md#sbom) CycloneDX berformat `purl`, penandatanganan artifact, serta verifikasi [CSP](../../../05-lampiran/glosarium.md#csp) di runtime.
- Memisahkan **deploy** dari **release** lewat spesifikasi [OpenFeature](../../../05-lampiran/glosarium.md#openfeature) mengurangi blast radius insiden karena tim dapat menghentikan fitur bermasalah lewat kill switch dalam hitungan detik tanpa rollback container image.
- Pada rollout bertahap per cabang, gunakan fungsi hash deterministik (`0–99`) dan prinsip fail-closed (`?? false`) alih-alih `Math.random()` agar pengalaman pengguna tidak berkedip.
- Bungkus status flag dalam `FeatureFlagsService` berbasis [Signal](../../../05-lampiran/glosarium.md#signal) yang read-only untuk Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless), lalu lindungi rute lazy-loaded dengan `CanMatchFn` (bukan `CanActivateFn`) agar chunk kode fitur non-aktif tidak pernah di-download browser.
- Feature flag browser bukan pengganti keamanan server: seluruh aturan kritikal seperti dual control maker-checker (`BR-01`) dan perlindungan PII (`BR-04`) wajib selalu diverifikasi ulang oleh backend.

## Referensi resmi

- [OpenFeature Web SDK Documentation](https://openfeature.dev/docs/reference/technologies/client/web/)
- [OWASP CycloneDX SBOM Standard](https://cyclonedx.org/)
- [Angular Docs: Configuring Size Budgets](https://angular.dev/tools/cli/build#configuring-size-budgets)
- [Angular API: CanMatchFn](https://angular.dev/api/router/CanMatchFn)
- [Nx Docs: Run Only Tasks Affected by a PR](https://nx.dev/ci/features/affected)
- [GitHub Docs: Security Guides for GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides)
- [pnpm Docs: `pnpm install --frozen-lockfile`](https://pnpm.io/cli/install#--frozen-lockfile)

## Checkpoint capstone

- [x] Pipeline CI FinCore menegakkan bundle budgets, lockfile ketat, dan feature flags `CanMatchFn` pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).
- [ ] Seluruh fitur berisiko tinggi (seperti `fincore.biFastBatch`) telah memiliki pemilik, tanggal kedaluwarsa flag, dan verifikasi ulang otorisasi `BR-01` di backend tanpa menaruh PII (`BR-04`) pada konteks evaluasi flag.
- [ ] Manifest SBOM CycloneDX berformat `purl` dihasilkan otomatis pada setiap tag rilis staging dan production sebelum container dipromosikan.

---

**Navigasi:** [← Modul 22: Docker & Runtime Config](../22-containerization-multistage-docker-dan-runtime-config/README.md) · [Bagian V: DevOps & Operasi](../README.md) · [Modul 24: Hosting, CDN Caching & PWA →](../24-hosting-cdn-caching-dan-pwa-offline-first/README.md) · [Silabus](../../../SILABUS.md)
