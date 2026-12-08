# Bab 04: Tooling, Build System & Developer Experience (DX)

> **Bagian:** 01 — Fondasi Web, Bahasa & Tooling | **Level:** Pemula → Architect | **Prasyarat:** [Bab 03](./03-typescript-untuk-arsitektur-frontend.md) | **Estimasi Baca:** 35 menit

[Daftar Isi](../README.md) | [← Bab 03: TypeScript untuk Arsitektur Frontend](./03-typescript-untuk-arsitektur-frontend.md) | [Bab Berikutnya: Arsitektur Komponen & Template →](../02-core-side-by-side/05-arsitektur-komponen-dan-template.md)

---

## Mengapa Tooling Memengaruhi Produktivitas & Stabilitas Production?

Dua tim dengan kemampuan engineering setara bisa memiliki kecepatan rilis yang sangat berbeda hanya karena kualitas *tooling*. Build lambat (menunggu 45 detik setiap *save*), ketidakkonsistenan formatting di Pull Request, atau *supply-chain mismatch* karena versi library berbeda antara laptop developer dan CI adalah pemborosan nyata. Bab ini membedah ekosistem Node, bundler modern, quality gates otomatis, serta perbedaan filosofi *composable tooling* (React) vs *batteries-included CLI* (Angular).

---

## 1. Runtime & Package Manager Modern

Setiap proyek React dan Angular berjalan di atas runtime JavaScript server-side (**Node.js LTS** atau **Bun**) untuk menjalankan compiler TypeScript, bundler, linter, dan test runner.

### Perbandingan Package Manager

| Package Manager | Struktur `node_modules` | Kecepatan & Disk Efficiency | Keunggulan & Catatan Enterprise |
| :--- | :--- | :--- | :--- |
| **`npm`** (bawaan Node) | *Hoisted / Flat* | Cukup cepat | Standar universal tanpa instalasi tambahan; rentan *phantom dependency* (kode tidak sengaja meng-import paket yang tidak tertulis di `package.json`). |
| **`pnpm`** (Rekomendasi Utama) | *Content-Addressable Store + Symlinks* | Sangat cepat, hemat disk hingga 70% | **Strict `node_modules`**: mencegah *phantom dependency*, dukungan *Monorepo Workspaces* kelas satu, ideal untuk React & Angular skala besar. |
| **`Yarn` (Berry / v4)** | *Plug'n'Play (PnP)* atau `node_modules` | Sangat cepat | Fitur constraints & zero-installs kuat, meski mode PnP terkadang butuh penyesuaian ekstra pada plugin Angular/IDE tertentu. |
| **`Bun`** | Global binary cache + hardlinks | Tercepat saat install & run scripts | Sangat cepat untuk proyek React/Vite modern; di proyek Angular enterprise tetap uji kompatibilitas Angular CLI / Native addons di CI. |

> **Aturan Lockfile, Node Pinning & Supply-Chain**:
> - Commit `pnpm-lock.yaml`, `package-lock.json`, atau `yarn.lock` ke Git dan jalankan install deterministik di CI (`pnpm install --frozen-lockfile` / `npm ci`).
> - Kunci versi Node via `.nvmrc` / `.node-version` dan field `"packageManager": "pnpm@9.15.0"` di `package.json` (aktifkan Corepack) agar seluruh tim memakai tool yang identik.
> - Pahami SemVer (`^1.2.3` mengizinkan minor/patch, `~1.2.3` hanya patch) dan jalankan `pnpm audit --audit-level=high` di CI untuk mendeteksi kerentanan *supply chain*.

---

## 2. Arsitektur Build System: Vite vs Angular Application Builder vs Webpack

```mermaid
flowchart LR
    SRC["Source Code (TS, TSX/HTML, CSS)"]
    DEV["Dev Mode (Native ESM + HMR Kilat)"]
    PROD["Production Build (Minify, Tree-Shake, Code Split)"]

    SRC --> DEV
    SRC --> PROD

    DEV --> VITE_D["React Vite Dev Server / Angular Vite Dev Server"]
    PROD --> VITE_P["React: Rollup / Rolldown Bundle"]
    PROD --> ANG_P["Angular: Application Builder (esbuild + AOT)"]
```

### Evolusi Bundler Modern

1. **Webpack (Legacy Era)**: Menggabungkan seluruh grafik modul aplikasi sebelum dev server siap menerima koneksi. Pada proyek besar, *cold start* bisa memakan waktu 30–90 detik. Masih ditemui di proyek React (CRA / legacy) dan Angular v16 ke bawah (`@angular-devkit/build-angular:browser`).
2. **Vite (Standar React SPA Modern)**:
   - **Dev Mode**: Tidak mem-bundle seluruh aplikasi saat startup; melayani file lewat **Native ESM** on-demand dan melakukan pre-bundling dependensi pihak ketiga dengan **esbuild** (ditulis dalam Go — 10–100x lebih cepat dari JS).
   - **Production Build**: Menggunakan **Rollup** (dan evolusi **Rolldown**) untuk menghasilkan chunk optimal dengan *tree-shaking* agresif.
3. **Angular Application Builder (`@angular/build:application`)**:
   - Standar resmi Angular modern (v17+/v19+). Menggantikan arsitektur Webpack lama dengan **esbuild** untuk build production super cepat dan **Vite** untuk dev server + HMR, plus dukungan SSR/prerendering terpadu dalam satu builder.

### Konsep Kritis Build Pipeline

- **Tree-Shaking**: Menghapus dead code yang tidak terpakai saat production build. Syaratnya: gunakan ES Modules (`import`/`export`) dan tandai `"sideEffects": false` di `package.json` library internal.
- **Code Splitting & Lazy Chunks**: Memecah aplikasi menjadi *initial bundle* kecil dan chunk terpisah per route (`React.lazy` atau `loadComponent` di Angular) sehingga pengguna halaman login tidak perlu mengunduh kode halaman laporan analitik.
- **HMR (Hot Module Replacement)**: Memperbarui modul yang diedit langsung di browser tanpa me-reload seluruh halaman dan tanpa menghapus state yang sedang diisi di form.
- **Source Maps**: Memetakan kode production yang sudah di-minify kembali ke baris TypeScript asli. **Praktik keamanan**: aktifkan `hidden` source maps, upload `dist/**/*.map` ke **Sentry/Observability** saat CI, lalu **hapus seluruh file `*.map` dari folder `dist/`** (mis. lewat `filesToDeleteAfterUpload` di `@sentry/vite-plugin` atau langkah CI) sebelum deploy ke CDN/Nginx agar kode sumber tidak dapat diunduh lewat tebakan URL.
- **Path Aliases (`tsconfig.json` `paths`)**: Menggunakan `@features/cart` alih-alih `../../../../features/cart`. Di Vite React, alias di-resolve lewat plugin `vite-tsconfig-paths` atau `resolve.alias`; di Angular, `ng` builder otomatis membaca `paths` dari `tsconfig.json`.

### Contoh Konfigurasi Build Production: Vite (React) vs Angular `angular.json`

```typescript
// vite.config.ts — Standar Vite React SPA dengan Path Alias, Manual Chunk Splitting & Hidden Source Maps
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  build: {
    sourcemap: "hidden", // Hasilkan .map untuk Sentry CI tanpa mengekspos komentar //# sourceMappingURL
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom"],
          "vendor-query": ["@tanstack/react-query"],
        },
      },
    },
  },
});
```

```jsonc
// angular.json — Konfigurasi Angular Application Builder modern dengan hidden source maps
{
  "builder": "@angular/build:application",
  "options": {
    "outputPath": "dist/my-app",
    "browser": "src/main.ts",
    "tsConfig": "tsconfig.app.json"
  },
  "configurations": {
    "production": {
      "sourceMap": { "scripts": true, "styles": false, "hidden": true }
    }
  }
}
```

### Environment Variables, Secret Boundary & DevTools Workflow

- **Peringatan Secret Boundary**: Seluruh nilai yang diawali `VITE_` (React Vite), `NEXT_PUBLIC_` (Next.js), atau yang tertulis di `environment.ts` (Angular) di-inline sebagai **plaintext ke dalam bundle JavaScript browser** saat build. Jangan pernah menyimpan API Secret Key, token database, atau Client Secret di sana — letakkan secret hanya di backend/BFF.
- **Debugging Workflow**: Gunakan **Chrome DevTools** (tab *Network*, *Performance* untuk Long Tasks, *Memory* untuk snapshot leak) bersama ekstensi **React Developer Tools** (Profiler & Component tree) dan **Angular DevTools** (Signal/Injector tree & Change Detection profiler).

---

## 3. Quality Gates Otomatis & Alur Kerja Git

Menyerahkan kerapian kode ke review manusia membuang waktu Senior Engineer. Semua hal mekanis harus diotomasi:

1. **Linter (`ESLint Flat Config` atau `Biome`)**:
   - **React**: `eslint-plugin-react-hooks` v6+/v7+ (kini sudah mencakup aturan **React Compiler** secara terpadu; paket lama `eslint-plugin-react-compiler` telah digabung/deprecated) dan `eslint-plugin-jsx-a11y`.
   - **Angular**: `angular-eslint` (`@angular-eslint/template` untuk mengecek template HTML seperti larangan memanggil fungsi berat di binding atau validasi `@for track`).
   - **Biome**: Alternatif all-in-one berbasis Rust (linter + formatter 10–30x lebih cepat dari ESLint+Prettier) yang sangat populer di proyek React/Vite/Next.js, meski untuk aturan template HTML spesifik Angular saat ini `angular-eslint` masih jauh lebih matang.
2. **Formatter (`Prettier`)**: Menghilangkan perdebatan gaya penulisan secara mutlak; pasang `eslint-config-prettier` agar aturan formatting ESLint tidak bentrok dengan Prettier.
3. **Pre-Commit Hooks (`Husky` + `lint-staged` + `commitlint`)**: Menjalankan linter & formatter hanya pada file yang di-`git add` sebelum commit tercipta, serta memvalidasi format **Conventional Commits** (`feat(checkout): add idempotency key`, `fix(auth): prevent refresh token race condition`).
4. **Branching Strategy (Trunk-Based Development vs GitFlow)**:
   - Untuk web SaaS modern dengan rilis harian, **Trunk-Based Development** (branch pendek berumur 1–2 hari ke `main` + Feature Flags) jauh lebih sehat daripada *long-lived feature branches* ala GitFlow yang memicu *merge conflict* raksasa.

```javascript
// eslint.config.mjs — ESLint 9 Flat Config valid dengan type-checked rules (`projectService`)
import { defineConfig } from "eslint/config";
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default defineConfig(
  { ignores: ["dist/**", "coverage/**", ".angular/**", "eslint.config.mjs"] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports" }],
      "no-console": ["warn", { allow: ["warn", "error", "info"] }],
    },
  }
);
```

---

## 4. Filosofi Tooling: Composable React vs Opinionated Angular CLI

| Aspek DX & Tooling | Ekosistem React (Vite / Next.js) | Ekosistem Angular (`@angular/cli`) |
| :--- | :--- | :--- |
| **Inisialisasi & Konfigurasi** | Minimalis (`package.json` + `vite.config.ts`). Kamu bebas memilih router, state, form, dan test runner sendiri. | Terpadu (`angular.json` + `ng new`). CLI mengatur build, lint, test, budget bundle, assets, dan SSR dalam satu skema standar. |
| **Code Generation** | Umumnya manual atau tambah generator eksternal (Plop, Nx generators). | Bawaan (`ng generate component`, `ng g service`, atau **Schematics** custom perusahaan). |
| **Upgrade Versi Mayor** | Manual per library (React, Router, Query, Vite, ESLint di-upgrade terpisah). | **`ng update @angular/core @angular/cli`** secara otomatis menjalankan *AST codemods* untuk memigrasikan sintaks lama (misal `*ngIf` → `@if`, `@Input` → `input()`). |
| **Bundle Budget Enforcement** | Perlu setup plugin tambahan (`rollup-plugin-visualizer` + CI script). | Bawaan di `angular.json` (`budgets`: `maximumWarning`, `maximumError` langsung menggagalkan build jika ukuran bundle membengkak!). |

---

## 5. Anti-Pattern (Bad) vs Production Best Practice (Good)

### Kasus 1: Mengimpor Seluruh Library & Mengabaikan Build Budget

```typescript
// BAD: Mengimpor seluruh bundle library atau membiarkan barrel file berat ter-load di awal
import _ from "lodash"; // CommonJS non-tree-shakeable di banyak setup -> +70KB!
import * as Icons from "@mui/icons-material"; // Dapat memperlambat dev server & membengkakkan bundle

// GOOD: Gunakan native JS / named ESM import granular + konfigurasi budget eksplisit
import { groupBy } from "lodash-es"; // ESM tree-shakeable (atau Object.groupBy bawaan ES2024!)
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
```

Contoh penegakan **Bundle Budget** bawaan di `angular.json` dan pola setara di React Vite:

```jsonc
// GOOD (Angular `angular.json`): Build langsung FAIL jika initial bundle melebihi 500 kB
{
  "budgets": [
    {
      "type": "initial",
      "maximumWarning": "350kB",
      "maximumError": "500kB"
    },
    {
      "type": "anyComponentStyle",
      "maximumWarning": "6kB",
      "maximumError": "12kB"
    }
  ]
}
```

```jsonc
// GOOD (React Vite): Set `build.chunkSizeWarningLimit: 350` di vite.config.ts + CI budget gate via `size-limit`
{
  "size-limit": [
    { "path": "dist/assets/index-*.js", "limit": "150 kB" },
    { "path": "dist/assets/vendor-react-*.js", "limit": "80 kB" }
  ]
}
```

### Kasus 2: Menjalankan `eslint` + `tsc` Terlalu Lambat Secara Global di Pre-Commit

```jsonc
// BAD (.husky/pre-commit): Menjalankan full build dan full test suite di setiap commit
// Membuat developer mematikan hook dengan `git commit --no-verify`!

// GOOD (package.json + lint-staged): Cepat (< 3 detik) di lokal, verifikasi penuh di CI
{
  "scripts": {
    "dev": "vite",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "test:unit": "vitest run",
    "build": "tsc --noEmit && vite build"
  },
  "lint-staged": {
    "*.{ts,tsx}": [
      "eslint --fix",
      "prettier --write"
    ],
    "*.{json,css,md,html}": [
      "prettier --write"
    ]
  }
}
```
*(Catatan: pada proyek Angular dengan `angular-eslint`, file template komponen `*.component.html` juga dapat dimasukkan ke rule ESLint.)*

### Kasus 3: Path Alias Tidak Sinkron antara TypeScript & Test Runner

```jsonc
// GOOD (tsconfig.json): Tanpa `baseUrl` (deprecated di TS 6.0), gunakan path relatif eksplisit
{
  "compilerOptions": {
    "paths": {
      "@shared/*": ["./src/shared/*"],
      "@features/*": ["./src/features/*"]
    }
  }
}
```

---

## 6. Matriks Keputusan Teknis & Trade-off (ADR-Style)

### ADR: Memilih Stack Build & Quality Tooling Awal Proyek

| Keputusan | Pilihan untuk Proyek React | Pilihan untuk Proyek Angular | Trade-off & Konsekuensi |
| :--- | :--- | :--- | :--- |
| **Build Tool** | **Vite** (SPA) / **Next.js (Turbopack)** (Full-stack) | **`@angular/build:application`** (bawaan v19+) | Vite/esbuild memangkas waktu startup dev hingga di bawah 1 detik; pastikan plugin lama yang masih mengandalkan CommonJS atau global `process.env` dimigrasikan ke `import.meta.env` / Angular `environment.ts`. |
| **Linter & Formatter** | **Biome** (tim kecil/cepat) atau **ESLint Flat Config + Prettier** (enterprise custom rules) | **ESLint (`angular-eslint`) + Prettier** | Biome sangat cepat untuk TSX/TS, namun belum mem-parsing aturan semantik template HTML Angular. Gunakan `angular-eslint` pada Angular agar template HTML ikut tervalidasi. |
| **Package Manager** | **`pnpm`** (wajib di monorepo atau multi-app) | **`pnpm`** atau **`npm`** (stabilitas CLI maksimal) | `pnpm` menghemat ruang disk dan mencegah *phantom dependencies*, meski beberapa skrip generator pihak ketiga lama kadang perlu flag `shamefully-hoist` jika ada dependency tidak terdeklarasi. |

---

## 7. Cek Pemahaman & Mini-Challenge

1. **Diagnostik Bundle**: Mengapa mengimpor `import _ from 'lodash'` di aplikasi Vite atau Angular menaikkan ukuran bundle lebih besar daripada `import { debounce } from 'lodash-es'`? Apa peran format modul **ESM** dalam proses ini?
2. **Security & Observability**: Mengapa men-deploy file `.js.map` ke web server produksi publik merupakan kesalahan, tetapi membuang source map sepenuhnya juga menyulitkan tim engineering? Bagaimana pola produksi yang benar?
3. **Mini-Challenge**: Rancang skrip `package.json` dan konfigurasi `lint-staged` untuk memastikan tidak ada kode yang masuk ke branch `main` apabila: (a) ada TypeScript error (`tsc --noEmit`), (b) ada pelanggaran rule React Hooks / Angular Template, atau (c) ukuran initial bundle melebihi batas anggaran.

---

[Daftar Isi](../README.md) | [← Bab 03: TypeScript untuk Arsitektur Frontend](./03-typescript-untuk-arsitektur-frontend.md) | [Bab Berikutnya: Arsitektur Komponen & Template →](../02-core-side-by-side/05-arsitektur-komponen-dan-template.md)
