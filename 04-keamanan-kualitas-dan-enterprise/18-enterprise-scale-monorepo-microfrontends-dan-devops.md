# Bab 18: Enterprise Scale — Monorepo, Micro-Frontends & DevOps

> **Bagian:** 04 — Keamanan, Kualitas & Skala Enterprise | **Level:** Senior → Architect | **Prasyarat:** [Bab 04](../01-fondasi/04-tooling-build-system-dan-dx.md), [Bab 17](./17-arsitektur-folder-design-patterns-dan-clean-frontend.md) | **Estimasi Baca:** 55 menit

[Daftar Isi](../README.md) | [← Bab 17: Arsitektur Folder, Design Patterns & Clean Frontend](./17-arsitektur-folder-design-patterns-dan-clean-frontend.md) | [Bab Berikutnya: Studi Kasus React — Consumer E-Commerce →](../05-studi-kasus/19-case-study-react-consumer-ecommerce-platform.md)

---

## Mengelola Kompleksitas Organisasi, Deploy & Platform Lintas Tim

Ketika perusahaan tumbuh dari 1 aplikasi menjadi 5 aplikasi (Storefront, Seller Portal, Backoffice Admin, Mobile Web, Design System) yang dikerjakan oleh beberapa tim, masalahnya bergeser dari *sintaks komponen* menjadi *ekosistem pengiriman perangkat lunak*: bagaimana berbagi tipe API tanpa publish paket npm berulang kali, kapan memecah aplikasi ke Micro-Frontends, bagaimana membangun Docker image yang aman, dan menyiapkan Feature Flags, i18n, serta kemampuan Offline/PWA.

---

## 1. Monorepo: Nx vs Turborepo

Menempatkan aplikasi web, paket design system, dan shared TypeScript schemas dalam satu **Monorepo** menghilangkan gesekan *version mismatch*. Namun, monorepo tanpa *smart build system* akan sangat lambat karena membangun ulang semua proyek di setiap commit.

```mermaid
flowchart LR
    PR["Pull Request Mengubah lib/design-tokens"] --> PG["Project Graph Analysis (Nx / Turborepo)"]
    PG --> AFF["Hitung Proyek Terdampak (affected)"]
    AFF -->|"Berubah"| B1["Test & Build: storefront-next (React)"]
    AFF -->|"Berubah"| B2["Test & Build: backoffice-ng (Angular)"]
    AFF -->|"Tidak Terdampak (Cache Hit)"| SKIP["Skip Rebuild: admin-legacy (Ambil dari Remote Cache)"]
```

| Dimensi | **Nx** | **Turborepo** |
| :--- | :--- | :--- |
| **Filosofi & Kedalaman** | *Smart Monorepo Platform* lengkap dengan **Code Generators, Module Boundary Enforcement, Plugin resmi Angular & React, Graph Visualizer, serta Distributed Task Execution**. | *High-Performance Task Runner* minimalis di atas `pnpm`/`npm` workspaces. Berfokus murni pada pipeline caching & eksekusi paralel cepat. |
| **Dukungan Angular vs React** | **Gold Standard untuk Angular** (dan sangat kuat untuk polyglot React + Angular + NestJS dalam satu repo). | Sangat populer di ekosistem **React / Next.js / TypeScript**; butuh konfigurasi manual lebih banyak untuk Angular CLI. |
| **Remote Caching** | Nx Cloud (atau self-hosted custom remote cache). | Vercel Remote Cache (atau self-hosted API). |

> **Berbagi Kode antara React & Angular di Monorepo**: Aplikasi React dan Angular dalam satu Nx monorepo bisa berbagi 100% library **framework-agnostic TypeScript**: `libs/shared/api-contracts` (OpenAPI/Zod schemas), `libs/shared/domain-math` (kalkulasi pajak/diskon murni), `libs/shared/design-tokens` (CSS Variables & Tailwind preset), hingga **Web Components**!

```json
// turbo.json — Skema Turborepo v2+ (`tasks`, menggantikan `pipeline` v1)
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"]
    },
    "test": {
      "dependsOn": ["^build"],
      "inputs": ["src/**", "tests/**"]
    },
    "lint": {}
  }
}
```

---

## 2. Micro-Frontends (MFE): Arsitektur, Module vs Native Federation & Kapan Menjadi Jebakan

**Hukum Conway (*Conway's Law*)**: Arsitektur sistem mencerminkan struktur komunikasi organisasi. Micro-Frontends memecah satu frontend raksasa menjadi beberapa aplikasi kecil (*Shell/Host* + *Remotes*) yang dikembangkan dan di-deploy secara **independen oleh tim otonom berbeda**.

### Kapan MFE Dibenarkan vs Menjadi Kontraproduktif?

- **DIBENARKAN jika**: Ada 4+ tim terpisah (40+ frontend engineers) yang benar-benar butuh **jadwal rilis independen** per domain (mis. tim Checkout rilis 10x sehari tanpa menunggu tim Katalog atau tim Laporan), atau perusahaan sedang melakukan migrasi bertahap dari sistem legacy Angular/React lama ke sistem baru (**Strangler Fig Pattern**).
- **JEBAKAN (*Anti-Pattern*) jika**: Tim hanya berjumlah 3–12 orang yang sebenarnya rilis bersamaan! MFE menambah beban kompleksitas besar: sinkronisasi versi singleton library (dua versi React di satu halaman langsung crash!), latency network tambahan untuk remote entry, duplikasi CSS/bundle, dan kesulitan E2E testing terintegrasi. **Untuk tim kecil–menengah, Modular Monolith dalam Monorepo jauh lebih unggul.**

### Mekanisme Implementasi MFE

1. **Module Federation (Webpack/Rspack/Vite) vs Native Federation (Angular esbuild)**:
   - **Module Federation (`@module-federation/vite` / Rspack / Webpack)**: Host memuat **`remoteEntry.js`** (atau **`mf-manifest.json`** pada Module Federation v2) dari aplikasi *Remote* secara dinamis saat runtime.
   - **Native Federation (`@angular-architects/native-federation`)**: Untuk Angular v19+ berbasis esbuild/Application Builder tanpa Webpack; bekerja memakai standar browser **ES Modules & Import Maps** dengan manifest **`remoteEntry.json`**.
   - Kunci stabilitas keduanya: mendeklarasikan library inti (`react`, `react-dom`, `@angular/core`, `@angular/router`) sebagai **`singleton: true, strictVersion: true`** agar tidak dimuat ganda di memori browser.

```javascript
// federation.config.js (Remote Angular v19+ Native Federation)
const { withNativeFederation, shareAll } = require("@angular-architects/native-federation/config");

module.exports = withNativeFederation({
  name: "checkout_remote",
  exposes: {
    "./Routes": "./src/app/checkout.routes.ts",
  },
  shared: {
    ...shareAll({ singleton: true, strictVersion: true, requiredVersion: "auto" }),
  },
});
```

2. **Web Components (`@angular/elements` / Custom Elements)**:
   - Saat aplikasi **Host React** harus merender widget kompleks dari **Angular** (atau sebaliknya) dengan isolasi maksimal, bungkus widget tersebut menjadi standar browser `<fincore-approval-widget>` menggunakan Web Components + komunikasi berbasis atribut & `CustomEvent`.
3. **Aturan Komunikasi Antar-MFE**: Jangan pernah berbagi global Redux/NgRx store antar MFE (itu menciptakan *Distributed Monolith* yang rapuh!). Gunakan URL, `CustomEvent` browser, atau kontrak event bus minimal, sementara state autentikasi dikelola terpusat oleh Host/BFF.

---

## 3. DevOps, Containerization (Docker), Runtime Config & CI/CD

### 3.1 Multi-Stage Dockerfile untuk SPA (Nginx Non-Root) vs SSR (Node.js)

```dockerfile
# Dockerfile.spa — Berlaku untuk Vite React SPA (`dist`) maupun Angular (`dist/<app>/browser`)
# Stage 1: Build Production Artifacts
FROM node:22-alpine AS builder
ARG DIST_DIR=dist
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

# Stage 2: Minimal Non-Root Nginx Runtime (~25MB image, berjalan di UID 101!)
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/${DIST_DIR} /usr/share/nginx/html
COPY --chmod=755 docker-entrypoint.sh /docker-entrypoint.sh
EXPOSE 8080
ENTRYPOINT ["/docker-entrypoint.sh"]
```

Jangan lupa sertakan **`.dockerignore`** (`node_modules`, `.git`, `.nx`, `.turbo`, `dist`, `.next`, `.env*`, `coverage`, `playwright-report`) agar context Docker tidak membengkak ratusan megabyte dan file `.env` lokal tidak ikut terbawa ke build stage.

Konfigurasi **Nginx (`nginx.conf`)** wajib menangani tiga hal:
1. **SPA Fallback Routing (`try_files $uri $uri/ /index.html;`)** agar refresh browser langsung di `/orders/123` tidak mengembalikan `404 Not Found`.
2. **Immutable Caching Strategy**: `index.html` dan `/assets/env.js` diberi `Cache-Control: no-store, no-cache, must-revalidate`, sedangkan aset ber-hash (`/assets/*.js`, `/assets/*.css`) diberi `Cache-Control: public, max-age=31536000, immutable`.
3. **Health Check (`/healthz`) & Non-Root Port (`listen 8080`)**: Kubernetes/ECS membutuhkan endpoint readiness probe yang cepat tanpa fallback HTML.

Untuk **SSR (Next.js standalone output atau Angular SSR Node server)**, Stage 2 menggunakan `node:22-alpine` dengan `USER node` (non-root) dan menjalankan `node dist/server/server.mjs` (atau `node server.js` pada Next.js `output: "standalone"`).

### 3.2 Runtime Environment Configuration ("Build Once, Deploy Anywhere")

Jangan pernah mem-build image Docker berbeda untuk Staging dan Production hanya karena URL API berbeda! Pada SPA statis, variabel `VITE_*` sudah membeku di dalam JS saat `pnpm build`.

**Solusi Enterprise (Kompatibel Non-Root UID 101 & Read-Only Root Filesystem)**:
- Karena container `nginx-unprivileged` berjalan sebagai UID 101 dan tidak punya hak tulis ke `/usr/share/nginx/html/`, generate output **`/tmp/env.js`** lewat `envsubst` saat startup, lalu sajikan sebagai URL `/assets/env.js` melalui Nginx `alias /tmp/env.js;`!
- Aplikasi React (`main.tsx`) atau Angular (`provideAppInitializer()` di `app.config.ts`) membaca `window.__APP_CONFIG__` sebelum bootstrap komponen root.

```sh
#!/bin/sh
set -eu

: "${API_BASE_URL:?API_BASE_URL environment variable is required}"
: "${OIDC_ISSUER:?OIDC_ISSUER environment variable is required}"

envsubst '${API_BASE_URL} ${OIDC_ISSUER}' \
  < /usr/share/nginx/html/assets/env.template.js \
  > /tmp/env.js

exec nginx -g 'daemon off;'
```

```typescript
// app.config.ts (Angular) / config.ts (React) — Membaca runtime config yang tidak pernah di-cache browser
export interface RuntimeEnv {
  apiBaseUrl: string;
  oidcIssuer: string;
}

export function getRuntimeEnv(): RuntimeEnv {
  const win = window as Window & { __APP_CONFIG__?: RuntimeEnv };
  return win.__APP_CONFIG__ ?? { apiBaseUrl: "/api", oidcIssuer: "" };
}
```

### 3.3 Pipeline CI/CD GitHub Actions Standar Production

```yaml
# .github/workflows/ci-frontend.yml
name: Frontend Quality & Build Pipeline
on:
  pull_request:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # Dibutuhkan oleh Nx/Turborepo affected analysis

      # Versi pnpm otomatis dibaca dari field `packageManager` di package.json
      - uses: pnpm/action-setup@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm

      - run: pnpm install --frozen-lockfile
      - run: pnpm audit --audit-level=high
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm test:unit --coverage
      - run: pnpm build

      - name: Install Playwright & Run Critical E2E
        run: |
          pnpm exec playwright install --with-deps chromium
          pnpm test:e2e

      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 7
```

---

## 4. Kapabilitas Platform: i18n, Feature Flags & PWA / Offline-First

1. **Internationalization (i18n)**:
   - **React**: `react-i18next` (SPA fleksibel dengan namespace lazy loading) atau `next-intl` (Next.js App Router dengan dukungan RSC penuh).
   - **Angular**: **`@angular/localize`** (kompilasi AOT menghasilkan bundle terpisah per bahasa — performa runtime tercepat!) atau **Transloco** (jika bahasa harus bisa diganti seketika di browser tanpa me-reload halaman).
   - Gunakan API standar browser **`Intl.NumberFormat('id-ID', ...)`** dan **`Intl.DateTimeFormat`** alih-alih library berat seperti Moment.js.
2. **Feature Flags (Decouple Deploy from Release)**:
   - Gunakan standar terbuka **OpenFeature** (dengan provider seperti Unleash, LaunchDarkly, atau Flagsmith) untuk memisahkan **Deployment** (kode sudah naik ke production) dari **Release** (fitur dinyalakan bertahap ke 5% user atau tenant spesifik, serta dapat dimatikan instan dalam 1 detik lewat *Kill Switch* tanpa rollback Docker!).
   - **Peringatan Keamanan Feature Flag**: Jangan pernah mengandalkan flag sisi client untuk membatasi hak akses, fitur berbayar (*entitlement*), atau endpoint admin — nilai boolean di browser dapat diubah via DevTools! Selalu tegakkan verifikasi fitur & otorisasi yang sama di backend/BFF.
3. **PWA & Offline-First**:
   - **React**: `vite-plugin-pwa` (berbasis Google **Workbox**).
   - **Angular**: **`@angular/service-worker`** (`ngsw-config.json`) dengan dukungan built-in deteksi versi baru (`SwUpdate.versionUpdates`) untuk memberi notifikasi "Versi baru tersedia, muat ulang sekarang".
   - **Jebakan Service Worker + Runtime Config**: Pastikan `/assets/env.js` (atau `runtime-config.json`) **dikecualikan** dari precache & strategi `cacheFirst` di Service Worker (`ngsw-config.json` `urls: ["!/assets/env.js"]` atau Workbox `NetworkOnly`), jika tidak browser akan terus memakai konfigurasi environment lama secara offline!
   - Untuk aplikasi kasir/field-ops offline, simpan antrean mutasi di **IndexedDB** dengan pola *Outbox Sync* dan `idempotency-key` agar sinkronisasi ulang saat internet kembali tidak menggandakan transaksi.

---

## 5. Anti-Pattern (Bad) vs Production Best Practice (Good)

```nginx
# BAD (nginx.conf): Tidak membedakan cache index.html / env.js vs hashed JS chunks!
# Akibatnya browser terus memakai index.html basi -> chunk lama hilang -> App Crash!
location / {
  add_header Cache-Control "public, max-age=86400";
}

# GOOD (nginx.conf): Non-root port 8080, /assets/env.js exact-match sebelum /assets/, + header keamanan
server {
  listen 8080;
  server_tokens off;
  root /usr/share/nginx/html;

  gzip on;
  gzip_types text/plain text/css application/javascript application/json image/svg+xml;

  # Endpoint kesiapan Kubernetes/ECS
  location = /healthz {
    access_log off;
    add_header Content-Type text/plain;
    return 200 "ok";
  }

  # WAJIB diletakkan SEBELUM `location /assets/` agar tidak terkena cache immutable 1 tahun!
  location = /assets/env.js {
    alias /tmp/env.js;
    add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  }

  # Aset build ber-hash aman di-cache 1 tahun immutable
  # Catatan Nginx trap: setiap `location` dengan `add_header` menimpa seluruh `add_header` parent `server`!
  location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  }

  location = /index.html {
    add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header X-Frame-Options "DENY" always;
  }

  # SPA history API fallback + mencegah cache pada fallback /index.html
  location / {
    add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    try_files $uri $uri/ /index.html;
  }
}
```

---

## 6. Legacy Bridge Note (Untuk Codebase Enterprise Lama)

- **Monorepo & MFE Legacy**: Proyek lama memakai **Lerna** (yang kini dikelola oleh tim Nx) untuk multi-package publish, atau mengimplementasikan Micro-Frontend memakai `<iframe>` bersarang (menimbulkan masalah tinggi dinamis, URL routing terputus, dan modal terpotong batas frame). Saat memodernisasi, **Native Federation** (atau Web Components ringan untuk lintas framework) menggantikan iframe tanpa kehilangan isolasi deploy.

---

## 7. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Modular Monolith vs Micro-Frontends & Nx vs Turborepo

| Keputusan | Pilih Opsi A | Pilih Opsi B | Trade-off & Konsekuensi |
| :--- | :--- | :--- | :--- |
| **Monolith vs MFE** | **Modular Monolith dalam Monorepo** (Default 85% tim) | **Micro-Frontends (Module / Native Federation)** | MFE menyelesaikan masalah **independensi rilis antar banyak tim besar**, tetapi menambah risiko *version skew*, duplikasi bundle, dan kompleksitas debug. Jangan adopsi MFE sebelum batasan organisasi menuntutnya. |
| **Nx vs Turborepo** | **Nx** | **Turborepo** | Pilih **Nx** jika repo berisi Angular, polyglot React+Angular, atau butuh boundary linting dan generator terstandar. Pilih **Turborepo** jika seluruh repo homogen React/Next.js dan tim menginginkan tool seminimalis mungkin. |
| **i18n Angular (`@angular/localize` vs Transloco)** | **`@angular/localize`** | **Transloco** | `@angular/localize` memberi performa & bundle terbaik per bahasa namun perlu reload/subpath (`/id/`, `/en/`) saat ganti bahasa; Transloco mengganti bahasa secara reaktif di runtime. |

---

## 8. Cek Pemahaman & Mini-Challenge

1. **Cache Bug Production**: Setelah tim men-deploy rilis baru ke Nginx, beberapa pengguna lama mengalami `ChunkLoadError: Loading chunk 42 failed`. Mengapa masalah ini terjadi pada `index.html` yang ter-cache di browser/CDN, dan bagaimana header `Cache-Control` memperbaikinya?
2. **MFE Trap**: Sebuah startup dengan 6 orang developer frontend berencana memecah 1 aplikasi admin menjadi 4 Micro-Frontends (Auth, Users, Orders, Reports) agar "arsitekturnya modern". Berikan argumen arsitektural objektif mengapa rencana itu berisiko memperlambat mereka, dan usulkan alternatif yang lebih tepat!
3. **Mini-Challenge (Bridge ke [Lab 10](../06-referensi-dan-latihan/22-hands-on-labs-dan-tantangan-arsitektur.md))**: Buat konfigurasi multi-stage `Dockerfile` + `nginx.conf` untuk SPA yang mendukung *Runtime Config Injection* (`env.js` di-generate saat container menyala dari environment variables Kubernetes/Docker) sehingga satu image yang sama bisa berjalan di Staging maupun Production.

---

[Daftar Isi](../README.md) | [← Bab 17: Arsitektur Folder, Design Patterns & Clean Frontend](./17-arsitektur-folder-design-patterns-dan-clean-frontend.md) | [Bab Berikutnya: Studi Kasus React — Consumer E-Commerce →](../05-studi-kasus/19-case-study-react-consumer-ecommerce-platform.md)
