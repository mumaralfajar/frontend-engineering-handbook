# Modul 22 · Containerization, Multi-Stage Docker & Runtime Config

**Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian V:** DevOps & Operasi  
**Level:** Lanjut  
**Estimasi:** ±4 jam  
**Prasyarat:** Menguasai `appConfig`, `HttpClient`, dan arsitektur modular (Modul 01, 09, 18–20).

> **Ringkasan singkat:** Mengemas portal **FinCore** Angular 22 ke dalam container Docker multi-stage yang ramping dan aman (non-root Nginx untuk SPA maupun non-root Node.js untuk `@angular/ssr`), serta menerapkan prinsip **build once, deploy anywhere** memakai [Runtime config](../../../05-lampiran/glosarium.md#runtime-config) (`/config.json`) yang dimuat sebelum aplikasi boot lewat `provideAppInitializer()`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memilih topologi container Angular 22 yang tepat: Nginx non-root (`nginxinc/nginx-unprivileged`) untuk SPA murni vs Node.js non-root untuk server `@angular/ssr`.
2. Menginjeksikan konfigurasi environment di runtime (`/config.json`) menggunakan `provideAppInitializer()` sebelum komponen akar di-render sehingga satu image Docker bisa berpindah dari Staging ke Production tanpa rebuild.
3. Mengonfigurasi `nginx.conf` dengan fallback SPA (`try_files`), header keamanan, serta [Cache-Control](../../../05-lampiran/glosarium.md#cache-control) `no-store` pada `/config.json` & `/index.html` dan `immutable` pada bundel JS/CSS ber-hash serta kompresi [Brotli](../../../05-lampiran/glosarium.md#brotli)/gzip.
4. Menghilangkan pola legacy `fileReplacements` (`environment.prod.ts` / `environment.staging.ts`) yang menanamkan URL backend ke dalam bundel saat compile.

---

## Konsep

### 1. Build Once, Deploy Anywhere dengan `provideAppInitializer()`

```mermaid
flowchart LR
    A["Docker Image Tunggal (dist/fincore/browser)"] --> B["Mount /config.json per Environment"]
    B --> C["provideAppInitializer -> HttpClient.get('/config.json')"]
    C --> D["RuntimeConfigService Signal Siap Sebelum AppComponent"]
```

Jika URL API bank di-hardcode saat `ng build`, tim DevOps terpaksa me-build ulang image Docker berbeda untuk dev, UAT, dan production — padahal artifact yang diuji di UAT seharusnya identik byte-for-byte dengan yang di-deploy ke production.

### 2. Multi-Stage Docker & Hardening Nginx Non-Root

- **Stage 1 (`node:26-alpine`):** Menjalankan `pnpm install --frozen-lockfile` dan `ng build`.
- **Stage 2 (`nginxinc/nginx-unprivileged:1.27-alpine`):** Berjalan sebagai non-root (`USER 101`), hanya membawa file statis `dist/.../browser` dan `nginx.conf` tanpa `node_modules` atau source TypeScript.

### Legacy Bridge Note

Pada project Angular v14–v16 lama, konfigurasi API disimpan di `src/environments/environment.staging.ts` dan `environment.prod.ts` lewat `fileReplacements` di `angular.json`. Pola tersebut memaksa build terpisah per lingkungan; migrasi ke `public/config.json` + `provideAppInitializer()` langsung membuat pipeline CD jauh lebih cepat dan deterministik.

---

## Contoh implementasi

1. **Multi-stage Dockerfile & Nginx Non-Root** (`kode/Dockerfile`, `kode/nginx.conf`, `kode/public/config.json`): Image produksi non-root (`USER 101`) dengan `Cache-Control: no-store` untuk `/config.json`.
2. **RuntimeConfigService & App Initializer** (`kode/src/app/core/runtime-config.service.ts`, `kode/src/app/app.config.ts`): Memvalidasi payload `/config.json` sebelum aplikasi boot via `provideAppInitializer()`.
3. **Verifikasi Vitest 5** (`kode/src/app/app.component.spec.ts`): Menguji `provideAppInitializer()` + `HttpTestingController` memuat `/config.json` saat boot dan me-render region cabang.

---

## Di dunia nyata

Di lingkungan perbankan yang diaudit OJK, image container yang lolos pengujian UAT harus menjadi image exact yang dipromosikan ke Production (hanya dengan mengganti ConfigMap `/config.json` di Kubernetes). Memisahkan konfigurasi runtime lewat `provideAppInitializer()` mencegah insiden fatal seperti portal Production masih menembak database UAT akibat salah pilih flag build.

---

## Latihan

1. **Latihan 1 (`solusi/latihan-1/`):** Implementasikan parser & validator skema `/config.json` (`parseRuntimeConfig`) yang menolak URL non-HTTPS di production.
2. **Latihan 2 (`solusi/latihan-2/`):** Bangun resolver header `Cache-Control` Nginx (`resolveNginxCacheHeader`) untuk `/config.json`, `index.html`, dan file hashed `.js`/`.css`.
3. **Latihan 3 (`solusi/latihan-3/`):** Rancang auditor keamanan `Dockerfile` (`auditDockerfileSecurity`) yang memeriksa multi-stage `AS`, user non-root, dan larangan `chmod 777`.
4. **Latihan 4 (`solusi/latihan-4/`):** Implementasikan pemeriksa kepatuhan build-once (`isBuildOnceCompliant`) yang mendeteksi pemakaian `fileReplacements` environment.

---

## Bacaan lanjutan

- [Angular Docs: provideAppInitializer](https://angular.dev/api/core/provideAppInitializer)
- [Docker Docs: Multi-stage Builds](https://docs.docker.com/build/building/multi-stage/)

---

## Checkpoint capstone

- [x] Image Docker Nginx non-root dan `provideAppInitializer` pemuat `/config.json` terpasang di [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).

---

**Navigasi:** [← Modul 21: Micro-Frontends & Strangler Fig](../../bagian-4-arsitektur-skala-besar/21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) · [Bagian V: DevOps & Operasi](../README.md) · [Modul 23: CI/CD, Security & Feature Flags →](../23-cicd-supply-chain-security-dan-feature-flags/README.md) · [Silabus](../../../SILABUS.md)
