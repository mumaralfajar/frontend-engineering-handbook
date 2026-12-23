# Modul 20 · Monorepo, Shared Design System & Tooling

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam  
> **Prasyarat:** Menguasai Angular Material M3, boundaries, dan arsitektur modular (Modul 10, 18, 19).

Modul ini membahas cara mengelola banyak portal operasional perbankan **FinCore** (Portal Teller, Portal CS, dan Portal Treasury) dalam satu [Monorepo](../../../05-lampiran/glosarium.md#monorepo) berbasis Nx Workspace yang dipadukan dengan Angular 22 (Standalone, Signals, [Zoneless](../../../05-lampiran/glosarium.md#zoneless), dan `OnPush` default). Kita akan merancang project graph serta caching tugas agar pipeline CI tetap cepat, menyusun shared design system berbasis [Design tokens](../../../05-lampiran/glosarium.md#design-tokens) dan validator lintas portal, mengemas library siap distribusi memakai `ng-packagr` (Angular Package Format), serta mendokumentasikan komponen UI secara terisolasi dengan Storybook CSF3.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi [Monorepo](../../../05-lampiran/glosarium.md#monorepo) Nx untuk ekosistem Angular 22 (`nx.json`, `namedInputs`, dan `targetDefaults` dengan computation caching) serta merancang strategi `nx affected` di CI agar hanya aplikasi dan library yang terdampak saja yang di-build dan di-test ulang.
2. Merancang arsitektur shared library (`ui-tokens`, `ui-components`, `shared-validation`) berbasis Standalone component, Signals, dan `OnPush` yang dipakai serentak oleh portal Teller, CS, dan Treasury tanpa menduplikasi aturan bisnis inti (`BR-01`, `BR-02`, `BR-04`).
3. Membedakan konsumsi library internal di dalam satu workspace (TypeScript path mapping) dengan pengemasan library siap distribusi ke repository eksternal menggunakan `ng-packagr` dan Angular Package Format (APF).
4. Membuat kontrak dokumentasi komponen UI yang terisolasi dengan Storybook CSF3 serta memvalidasi konsistensi token semantik dan metadata `project.json` melalui otomasi tooling dan Vitest 5.
5. Menganalisis keterbatasan workspace Angular CLI multi-project klasik (`angular.json` tanpa Nx boundaries dan tanpa task caching) serta merencanakan jalur migrasi bertahap yang aman bagi tim produksi.

---

## Konsep

### Masalah yang diselesaikan

Saat produk perbankan internal seperti FinCore Portal berkembang dari satu aplikasi menjadi banyak portal—Portal Teller (`teller.fincore.test`), Portal Customer Service (`cs.fincore.test`), dan Portal Treasury (`treasury.fincore.test`)—ada dua ekstrem arsitektur repository yang sama-sama mahal jika tidak dikelola dengan sadar.

Ekstrem pertama adalah **polyrepo tanpa tata kelola shared package**. Setiap portal memiliki repository dan jadwal rilis sendiri, lalu menyalin-tempel komponen tombol, badge persetujuan maker-checker (`BR-01`), formatter Rupiah (`BR-02`), masker NIK (`BR-04`), hingga regex CIF. Begitu aturan format CIF berubah, satu portal sering tertinggal dan menolak nasabah yang sah di portal lain. Mempublikasikan paket ke registry internal pun menambah friksi koordinasi: satu perubahan tombol kecil menuntut rilis versi baru lalu tiga PR terpisah di tiga repository portal.

Ekstrem kedua adalah **workspace `angular.json` multi-project tanpa graph dan caching**. Seluruh proyek memang satu repository, tetapi Angular CLI klasik tidak menyediakan graf dependensi tugas maupun task caching lintas-commit. Setiap PR yang hanya mengubah dokumentasi di Portal CS tetap memaksa rebuild dan retest seluruh portal lain dari nol.

**Nx Monorepo dengan Shared Design System** menjawab keduanya. Semua portal dan library berada dalam satu repository sehingga perubahan kontrak dapat dikirim dalam satu PR atomik, sementara project graph dan computation caching memastikan hanya target yang benar-benar terdampak yang dijalankan ulang.

### Mental model monorepo vs polyrepo dan kapan memilihnya

Keputusan monorepo bergantung pada seberapa erat keterkaitan kode antar portal. Di FinCore, portal Teller, CS, dan Treasury berbagi bahasa visual, aturan kontras [WCAG](../../../05-lampiran/glosarium.md#wcag), formatter uang Rupiah, serta validasi identitas nasabah. Dalam satu monorepo, perubahan signature `isValidFinCoreCif` langsung ditangkap oleh compiler TypeScript di seluruh portal sebelum PR di-merge.

Trade-off utama yang tetap perlu Anda kelola:

- **Biaya tooling awal:** Anda harus merawat `nx.json`, aturan boundary ESLint, CI berbasis diff Git (`origin/main...HEAD`), dan cache lokal/remote.
- **Disiplin ownership:** Tanpa `CODEOWNERS` dan tag `scope:*`, batas tanggung jawab antar squad mudah kabur.
- **Single-version policy:** Seluruh portal berbagi satu versi Angular, RxJS, TypeScript, dan Vitest—mencegah bentrok versi, namun menuntut upgrade versi mayor secara terkoordinasi.

Polyrepo tetap tepat jika modul memiliki isolasi akses hukum yang ketat (misalnya vendor eksternal yang tidak boleh membaca source code core banking) atau stack yang sama sekali terpisah. Pola hybrid yang umum adalah menyimpan portal internal dalam satu monorepo, lalu mempublikasikan paket design system ke repository mitra melalui Angular Package Format (APF).

### Project graph, `namedInputs`, `targetDefaults`, dan `nx affected`

Nx membangun graf berarah asiklik (DAG) yang memetakan aplikasi dan library sebagai node serta `import` TypeScript sebagai sisi dependensi.

```mermaid
flowchart LR
    T["shared/ui-tokens (design tokens)"]
    V["shared/validation (CIF dan nominal)"]
    C["shared/ui-components (StatusPill)"]
    P1["portal-teller (app)"]
    P2["portal-cs (app)"]
    P3["portal-treasury (app)"]
    A["shared/auth (OIDC/BFF)"]

    C --> T
    P1 --> C
    P1 --> V
    P2 --> C
    P2 --> V
    P3 --> A
```

Ketika sebuah PR mengubah `shared/ui-tokens`, Nx menelusuri graf secara transitif: `shared/ui-components`, `portal-teller`, dan `portal-cs` ikut terdampak. Perintah `nx affected -t build,test` hanya menjalankan empat proyek itu, sedangkan `portal-treasury` dan `shared/auth` dilewati karena tidak memiliki jalur dependensi ke `shared/ui-tokens`.

Agar hash cache tetap akurat, `nx.json` memadukan tiga konsep:

1. **`namedInputs`:** Memisahkan `default` (seluruh berkas proyek + `sharedGlobals`) dari `production` (tanpa `*.spec.ts`). Eksklusi spec ini memastikan perubahan unit test tidak memicu rebuild bundle produksi.
2. **`sharedGlobals`:** Memuat `{workspaceRoot}/tsconfig.json`. Perubahan compiler flag global seperti `strictTemplates` otomatis meng-invalidate cache lama.
3. **`targetDefaults`:** Mengatur `dependsOn: ["^build"]` agar library hulu di-build sebelum aplikasi hilir, serta `inputs: ["production", "^production"]` pada `build` agar perubahan pada dependensi hulu ikut memperbarui hash cache aplikasi.

> [!NOTE]
> Memakai `inputs: ["default", "^production"]` pada target `test` adalah keseimbangan penting: perubahan kode produksi di library hulu tetap menguji ulang aplikasi hilir, sementara perubahan file `*.spec.ts` internal di library hulu tidak menyebabkan cache busting yang tidak perlu.

### Arsitektur shared design system dan design tokens multi-portal

Design system dipisahkan menjadi dua lapisan agar tidak terjadi kopling antar peran:

- **`ui-tokens`:** Berisi konstanta semantik bebas framework (warna, spasi, tipografi) sehingga ringan dan bisa dipakai ulang oleh tooling Node, Storybook, atau tema Angular Material M3.
- **`ui-components`:** Berisi Standalone component Angular 22 (`OnPush`, signal `input()`, `computed()`) yang murni presentasional—tanpa `HttpClient`, tanpa `SignalStore` fitur, dan tanpa aturan otorisasi halaman.

Penggunaan **token semantik** (`colorPrimary`, `colorSuccess`, `colorWarning`, `colorDanger`) menggantikan hex literal yang tersebar di puluhan template. Saat kontras tema perlu diperbarui, Anda cukup mengedit satu sumber kebenaran. Pada mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dengan [Change detection](../../../05-lampiran/glosarium.md#change-detection) berbasis Signals, `computed()` pada `StatusPillComponent` hanya memperbarui node DOM yang berubah ketika signal `tone()` diperbarui.

### Shared validation dan batas domain lintas portal

Selain UI, duplikasi aturan domain memicu inkonsistensi fatal di perbankan. FinCore menyatukan validasi lintas portal (`BR-01` keseragaman status maker-checker, `BR-02` integer Rupiah tanpa floating-point, dan `BR-04` masking PII serta validasi CIF) dalam library murni `shared-validation` tanpa dependensi Angular.

```ts
// Contoh konsep: formatter nominal Rupiah murni di paket shared-validation/currency.ts
export function formatRupiah(amountInteger: number): string {
  if (!Number.isSafeInteger(amountInteger)) {
    throw new RangeError('Nominal Rupiah wajib berupa integer aman.');
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amountInteger);
}
```

Karena murni TypeScript, validator di `shared-validation` dapat diuji di Vitest dalam hitungan milidetik tanpa `TestBed` dan bahkan dipakai ulang di skrip Node atau layer BFF.

### Angular Package Format (APF) dan `ng-packagr` vs internal workspace imports

Untuk library privat di dalam satu monorepo, konsumsi langsung lewat TypeScript `paths` (*non-buildable libs*) adalah pilihan tercepat karena esbuild langsung mengompilasi perubahan dengan HMR instan.

Gunakan **`ng-packagr` dan Angular Package Format (APF)** ketika library harus didistribusikan ke repository lain atau registry npm internal.

```mermaid
flowchart TB
    Src["Source library TypeScript (src/public-api.ts)"] --> Pack["ng-packagr (ng build lib)"]
    Pack --> Dist["dist/fincore-ui/"]
    Dist --> Pkg["package.json (exports map dan sideEffects)"]
    Dist --> Types["index.d.ts (deklarasi tipe dan metadata Ivy)"]
    Dist --> Fesm["fesm2022/fincore-ui.mjs (bundle ESM datar)"]
```

Output APF wajib menyediakan `fesm2022/*.mjs` untuk [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) optimal, deklarasi `.d.ts` beserta metadata Ivy parsial, serta `exports` map di `package.json` (`types` → `./index.d.ts`, `default` → `./fesm2022/*.mjs`) agar konsumen tidak dapat mengimpor file internal.

### Dokumentasi komponen terisolasi dengan Storybook CSF3

Storybook **Component Story Format 3 (CSF3)** mengekspor setiap varian state komponen sebagai objek deklaratif bertipe ketat yang langsung cocok dengan signal `input()` Angular 22. Manfaat utamanya adalah verifikasi state langka (seperti `REVERSED_BY_CHECKER` atau `CIF INVALID`) tanpa menyiapkan data backend rumit, kesepakatan visual paralel antara tim desain dan engineering, serta dukungan impor ulang `*.stories.ts` ke dalam unit test Vitest maupun visual regression test.

### Workspace generators dan boundary enforcement

Tanpa pagar pengaman otomatis, struktur folder monorepo akan cepat menyimpang antar squad. Nx menegakkannya lewat dua mekanisme:

1. **Workspace Generators:** Membentuk library baru lengkap dengan struktur folder standar dan tag `scope:*` serta `type:*` di `project.json`.
2. **Module Boundary Enforcement (`@nx/enforce-module-boundaries`):** Memeriksa setiap `import` terhadap aturan tag—`type:ui` hanya boleh mengimpor `type:ui` atau `type:util`, `type:util` hanya `type:util`, dan satu `scope:*` domain dilarang mengimpor domain lain secara langsung tanpa melalui `scope:shared`.

```mermaid
flowchart TB
    F["type:feature (halaman dan orkestrasi)"] --> DA["type:data-access (HTTP dan SignalStore)"]
    F --> UI["type:ui (komponen presentasional)"]
    F --> U["type:util (validator dan formatter murni)"]
    DA --> U
    UI --> U
```

### Legacy Bridge Note

Pada kode perbankan lama, masalah yang paling sering ditemui adalah `angular.json` multi-project tanpa Nx boundaries maupun caching, `NgModule` feature klasik, **`SharedModule` raksasa** yang mengekspor ulang puluhan komponen sekaligus, serta **inheritance class service bertumpuk** yang menyembunyikan ketergantungan [Dependency injection](../../../05-lampiran/glosarium.md#dependency-injection).

Migrasi paling aman dilakukan bertahap tanpa menghentikan rilis fitur:

1. Pasang Nx di atas `angular.json` yang ada untuk langsung memperoleh task graph dan caching lokal.
2. Bekukan pertumbuhan `SharedModule`; wajibkan komponen baru memakai Standalone + `OnPush` di library berfokus tunggal.
3. Ekstrak logika bisnis murni (regex CIF, masker NIK, format Rupiah) keluar dari class inheritance ke library `type:util`.
4. Terapkan tag `scope:legacy` pada kode lama dan aktifkan `@nx/enforce-module-boundaries` mulai dari warning hingga error untuk kode baru.

---

## Praktik

Pada bagian praktik ini, kita membedah seluruh berkas nyata di dalam folder `./kode/` Modul 20. Proyek ini menyimulasikan fondasi monorepo FinCore dengan Angular 22.3.3, TypeScript 6.0.3, mode Zoneless, konfigurasi `nx.json`, tiga paket internal (`ui-tokens`, `shared-validation`, `ui-components`), deskriptor story Storybook CSF3, serta pengujian Vitest 5.1.2.

### Langkah 1 · Memahami konfigurasi tooling dan workspace (`package.json`, `nx.json`, `angular.json`, `tsconfig.json`)

Mulailah dengan memeriksa `package.json` untuk melihat versi baseline Angular 22, TypeScript 6, dan Vitest 5 serta skrip verifikasi yang dipakai oleh pipeline lokal maupun `uji.ps1`.

```jsonc
// File: package.json
{
  "name": "fincore-m20-monorepo-nx-ds",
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

Perhatikan bagaimana tidak ada `zone.js` sama sekali di `dependencies`. Angular 22 berjalan Zoneless secara bawaan sehingga ukuran bundle awal jauh lebih ramping. Selain itu, skrip `typecheck` menjalankan `tsc --noEmit` terpisah dari `ng build` agar pengecekan tipe ketat dapat berjalan cepat di CI.

Selanjutnya, periksa konfigurasi inti monorepo di `nx.json`.

```jsonc
// File: nx.json
{
  "namedInputs": {
    "default": ["{projectRoot}/**/*", "sharedGlobals"],
    "production": ["default", "!{projectRoot}/**/*.spec.ts"],
    "sharedGlobals": ["{workspaceRoot}/tsconfig.json"]
  },
  "targetDefaults": {
    "build": {
      "cache": true,
      "dependsOn": ["^build"],
      "inputs": ["production", "^production"]
    },
    "test": {
      "cache": true,
      "inputs": ["default", "^production"]
    }
  }
}
```

Ada tiga keputusan desain yang patut dicermati di sini. Pertama, `sharedGlobals` menunjuk ke `{workspaceRoot}/tsconfig.json`, sehingga setiap pelonggaran atau pengetatan flag TypeScript langsung membatalkan cache lama secara global. Kedua, `build` memakai `dependsOn: ["^build"]` dan `inputs: ["production", "^production"]` agar perubahan pada file `*.spec.ts` tidak memicu rebuild bundle produksi. Ketiga, `test` memakai `inputs: ["default", "^production"]` sehingga perubahan unit test internal pada library hulu tidak memaksa ulang eksekusi unit test milik aplikasi hilir, tetapi perubahan kode produksi library hulu tetap memicu test aplikasi hilir.

Bandingkan konfigurasi Nx tersebut dengan `angular.json` berikut yang tetap mengatur builder aplikasi, anggaran ukuran bundle (`budgets`), dan runner unit test Vitest melalui `@angular/build:unit-test`.

```jsonc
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
    "fincore-m20": {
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
              "buildTarget": "fincore-m20:build:production"
            },
            "development": {
              "buildTarget": "fincore-m20:build:development"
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

Seluruh kompilasi TypeScript dan template HTML dikawal oleh `tsconfig.json` dengan flag ketat termasuk `strict: true`, `noPropertyAccessFromIndexSignature: true`, dan `strictTemplates: true`.

```jsonc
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

Kombinasi `isolatedModules: true` dan `strictTemplates: true` memastikan setiap paket internal aman diproses per-berkas oleh esbuild maupun Vitest tanpa ketergantungan pada transformasi lintas-berkas tersembunyi.

### Langkah 2 · Membangun lapisan token desain semantik (`ui-tokens`)

Lapisan paling bawah dalam design system kita adalah `ui-tokens`. Berkas `src/app/packages/ui-tokens/design-tokens.ts` mendefinisikan palet semantik FinCore dengan `as const` agar nilai hex dan tipe union `FinCoreTone` terkunci rapat pada waktu kompilasi.

```ts
// File: src/app/packages/ui-tokens/design-tokens.ts
export const FINCORE_DESIGN_TOKENS = {
  colorPrimary: '#0b4f6c',
  colorSuccess: '#166534',
  colorWarning: '#92400e',
  colorDanger: '#991b1b',
} as const;

export type FinCoreTone = 'primary' | 'success' | 'warning' | 'danger';
```

Warna-warna di atas sengaja dipilih dengan kontras gelap di atas latar terang agar aman untuk badge status operasional perbankan sesuai standar aksesibilitas [WCAG](../../../05-lampiran/glosarium.md#wcag) AA. Karena berkas ini tidak mengimpor modul Angular apa pun, ia dapat di-import dari skrip validasi Node, konfigurasi Storybook, maupun aplikasi portal mana pun tanpa overhead runtime.

### Langkah 3 · Menulis validator domain lintas portal (`shared-validation`)

Selanjutnya, aturan format identitas nasabah (CIF) ditempatkan pada `src/app/packages/shared-validation/cif-validator.ts`. Satu fungsi tunggal ini menjadi sumber kebenaran bersama bagi portal Teller, CS, dan Treasury.

```ts
// File: src/app/packages/shared-validation/cif-validator.ts
export function isValidFinCoreCif(raw: string): boolean {
  return /^CIF-\d{3,8}$/.test(raw.trim().toUpperCase());
}
```

Perhatikan normalisasi `raw.trim().toUpperCase()` sebelum pencocokan regex. Dengan menaruh normalisasi langsung di dalam validator bersama, input seperti `' cif-2026 '` yang ditempel teller dari spreadsheet tetap ditangani secara seragam di seluruh portal. Ketika suatu saat kebijakan bank memperpanjang format digit CIF menjadi 10 digit, kita hanya mengubah satu baris ini dan seluruh portal yang bergantung padanya langsung diuji ulang oleh `nx affected`.

### Langkah 4 · Membuat komponen UI bersama berbasis Signals (`ui-components`) dan Storybook CSF3

Kini kita naik ke lapisan presentasional. `StatusPillComponent` mengonsumsi token dari `../ui-tokens/design-tokens`, menggunakan `ChangeDetectionStrategy.OnPush`, serta menerima `label` dan `tone` melalui signal `input()`.

```ts
// File: src/app/packages/ui-components/status-pill.component.ts
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  FINCORE_DESIGN_TOKENS,
  type FinCoreTone,
} from '../ui-tokens/design-tokens';

const TONE_COLOR: Record<FinCoreTone, string> = {
  primary: FINCORE_DESIGN_TOKENS.colorPrimary,
  success: FINCORE_DESIGN_TOKENS.colorSuccess,
  warning: FINCORE_DESIGN_TOKENS.colorWarning,
  danger: FINCORE_DESIGN_TOKENS.colorDanger,
};

@Component({
  selector: 'fc-status-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      data-testid="status-pill"
      [style.borderColor]="colorHex()"
      [style.color]="colorHex()"
      style="border: 1px solid; padding: 2px 8px; border-radius: 999px;"
    >
      {{ label() }}
    </span>
  `,
})
export class StatusPillComponent {
  readonly label = input.required<string>();
  readonly tone = input<FinCoreTone>('primary');
  readonly colorHex = computed(() => TONE_COLOR[this.tone()]);
}
```

Ada dua keunggulan penting pada implementasi ini. Pertama, tipe `Record<FinCoreTone, string>` memaksa compiler TypeScript memastikan setiap tone baru yang kelak ditambahkan ke `design-tokens.ts` wajib dipetakan warnanya di `StatusPillComponent`—jika tidak, build langsung gagal dengan error tipe. Kedua, `colorHex` adalah `computed()` signal sehingga hanya dievaluasi ulang ketika signal `tone()` berubah, sangat efisien di mode Zoneless.

Di sebelah komponen, kita menyimpan berkas story `status-pill.stories.ts` dengan pola deskriptor CSF3 agar state komponen terdokumentasi dan dapat diverifikasi lintas tim.

```ts
// File: src/app/packages/ui-components/status-pill.stories.ts
import type { FinCoreTone } from '../ui-tokens/design-tokens';
import { StatusPillComponent } from './status-pill.component';

export interface StoryDescriptor<T> {
  readonly title: string;
  readonly component: unknown;
  readonly args: T;
}

export const statusPillApprovedStory: StoryDescriptor<{
  readonly label: string;
  readonly tone: FinCoreTone;
}> = {
  title: 'FinCore/UI/StatusPill/Approved',
  component: StatusPillComponent,
  args: {
    label: 'APPROVED',
    tone: 'success',
  },
};
```

Perhatikan bagaimana story tersebut bersifat deklaratif, bebas efek samping, dan memiliki tipe `args` yang ketat. Jika kelak `tone: 'success'` dihapus dari `FinCoreTone`, TypeScript langsung menandai `status-pill.stories.ts` sebagai error sehingga dokumentasi komponen tidak pernah diam-diam menjadi basi.

### Langkah 5 · Merangkai portal Zoneless dan menguji integrasi dengan Vitest 5

Sekarang kita mengonsumsi kedua paket internal (`shared-validation` dan `ui-components`) di dalam shell aplikasi Zoneless. Konfigurasi provider aplikasi berada di `src/app/app.config.ts`.

```ts
// File: src/app/app.config.ts
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection()],
};
```

Dan `src/app/app.component.ts` menggabungkan hasil validasi `isValidFinCoreCif` ke dalam signal `cifValid` yang di-render oleh `fc-status-pill`.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { isValidFinCoreCif } from './packages/shared-validation/cif-validator';
import { StatusPillComponent } from './packages/ui-components/status-pill.component';

@Component({
  selector: 'fc-root',
  imports: [StatusPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M20 · Monorepo Nx &amp; Shared Design System</h1>
      <fc-status-pill
        [label]="cifValid() ? 'CIF VALID' : 'CIF INVALID'"
        [tone]="cifValid() ? 'success' : 'danger'"
      />
    </main>
  `,
})
export class AppComponent {
  readonly cifValid = signal(isValidFinCoreCif('CIF-2026'));
}
```

Seluruh rantai integrasi—mulai dari bootstrap Zoneless, evaluasi validator CIF bersama, rendering `StatusPillComponent`, hingga kontrak objek `statusPillApprovedStory`—diverifikasi dalam `src/app/app.component.spec.ts` menggunakan Vitest 5.

```ts
// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { isValidFinCoreCif } from './packages/shared-validation/cif-validator';
import { statusPillApprovedStory } from './packages/ui-components/status-pill.stories';

describe('Modul 20 · Monorepo Shared Design System & Validation', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('me-render shared StatusPillComponent dengan token dan shared CIF validator', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="status-pill"]')
        ?.textContent
    ).toContain('CIF VALID');
    expect(isValidFinCoreCif('BAD-12')).toBe(false);
    expect(statusPillApprovedStory.args.tone).toBe('success');
  });
});
```

Penggunaan `await fixture.whenStable()` menggantikan pola lama `fixture.detectChanges()` berulang karena pada Angular 22 Zoneless, `whenStable()` menunggu seluruh penjadwalan reactivity signal dan rendering DOM selesai dengan cara yang sesuai dengan perilaku runtime produksi.

### Menjalankan dan menguji

Masuk ke folder `kode/` lalu jalankan perintah verifikasi PowerShell berikut:

```powershell
Set-Location .\kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran verifikasi penuh `pwsh -NoProfile -File .\uji.ps1` yang diharapkan adalah sebagai berikut:

```text
=== Menguji Modul 20 Angular (Monorepo Nx & Shared Design System) ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0

> fincore-m20-monorepo-nx-ds@1.0.0 build ...
> ng build

Initial chunk files | Names         |  Raw size | Estimated transfer size
main-6YFWQ4BG.js    | main          | 106.94 kB |                32.27 kB
styles-7UQPVZRG.css | styles        |  54 bytes |                54 bytes

                    | Initial total | 106.99 kB |                32.33 kB

Application bundle generation complete. [3.856 seconds]

> fincore-m20-monorepo-nx-ds@1.0.0 typecheck ...
> tsc --noEmit

> fincore-m20-monorepo-nx-ds@1.0.0 test ...
> ng test --no-watch --no-progress

 RUN  v5.1.2 ...

 ✓  fincore-m20  src/app/app.component.spec.ts (1 test) 73ms

 Test Files  1 passed (1)
      Tests  1 passed (1)

LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, nx.json & pnpm-lock.yaml lengkap
LULUS  [7/7] Monorepo Nx config, Shared UI & Validation terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 20 Angular).
```

Perhatikan betapa kecilnya bundle awal (`106.99 kB` raw, `32.33 kB` estimasi transfer) karena kita menjalankan Angular 22 Zoneless tanpa `Zone.js` maupun `SharedModule` gemuk.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengaktifkan remote computation cache tanpa kontrol akses dan sanitasi input. Rahasia runtime seperti token API atau `environment.prod.ts` yang berisi kredensial tidak boleh masuk ke dalam artefak `dist/` yang di-cache bersama oleh seluruh developer dan CI runner. Gunakan pemuatan konfigurasi runtime (misalnya `/config.json` via `provideAppInitializer`) agar build hasil cache tetap identik dan bebas rahasia di semua environment (`staging.fincore.test`, `uat.fincore.test`, `portal.fincore.test`).

Berikut standar operasional yang direkomendasikan ketika monorepo dan shared design system FinCore masuk ke skala produksi:

1. **Disiplin taksonomi tag dan `CODEOWNERS`:** Terapkan minimal dua dimensi tag di setiap `project.json`: dimensi domain (`scope:teller`, `scope:cs`, `scope:treasury`, `scope:shared`) dan dimensi lapisan (`type:feature`, `type:data-access`, `type:ui`, `type:util`). Selaraskan tag `scope:*` tersebut dengan file `.github/CODEOWNERS` agar setiap perubahan pada `libs/shared/ui-tokens` atau `libs/shared/validation` wajib mendapatkan persetujuan tim platform atau desain.
2. **Kebijakan single-version yang ketat:** Simpan seluruh dependency inti (`@angular/*`, `rxjs`, `typescript`, `vitest`) di `package.json` root dan kunci dengan `pnpm-lock.yaml` (`--frozen-lockfile` di CI). Gunakan jadwal upgrade kuartalan yang terencana untuk meminimalkan drift antar portal.
3. **Konfigurasi `affected` yang akurat di CI:** Gunakan `--base=origin/main --head=HEAD` untuk PR, dan simpan cache CI berdasarkan hash lockfile serta `namedInputs`. Untuk branch `main`, tetap jalankan pipeline penuh secara terjadwal (misalnya nightly build) guna mendeteksi kerusakan tersembunyi dari ketergantungan implisit yang belum tercatat di graf.
4. **Pisahkan token dari implementasi komponen dan lakukan audit kontras:** Pastikan perubahan nilai hex di `ui-tokens` melewati validasi kontrak (skema kunci wajib dan format hex 6 digit) serta pemeriksaan rasio kontras minimum 4.5:1 untuk teks normal sesuai [WCAG](../../../05-lampiran/glosarium.md#wcag) AA.
5. **Kontrak publik eksplisit dan `sideEffects: false`:** Baik pada library internal maupun paket APF hasil `ng-packagr`, hanya ekspor simbol yang benar-benar menjadi API publik lewat `src/public-api.ts` dan definisikan `exports` map yang ketat. Cantumkan `"sideEffects": false` pada `package.json` library murni agar bundler konsumen dapat melakukan [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) agresif.
6. **Validasi Storybook dan test aksesibilitas sebagai bagian dari PR:** Setiap perubahan di `ui-components` sebaiknya menyertakan pembaruan berkas `*.stories.ts` untuk seluruh state kritis (normal, loading, empty, error, disabled). Untuk portal perbankan yang mengandalkan keyboard-first navigation teller, gabungkan Storybook dengan Playwright + axe atau CDK `ComponentHarness`.
7. **Pisahkan *non-buildable* libs dan *buildable/publishable* libs:** Mulailah dengan library internal yang langsung dikonsumsi via TypeScript paths agar developer experience tetap cepat. Naikkan status library ke `ng-packagr` APF hanya ketika ada konsumen eksternal repository lain atau ketika metrik waktu build menunjukkan keuntungan cache kompilasi per-library yang nyata.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Membentuk satu folder `shared/` tanpa sub-batas (`type:ui`, `type:util`, `type:data-access`) terlihat cepat pada bulan pertama, tetapi dalam enam bulan folder itu akan berubah menjadi "tempat sampah global" tempat semua fitur saling mengimpor diam-diam. Begitu satu file di `shared/` berubah, `nx affected` menganggap seluruh portal di monorepo terdampak sehingga manfaat utama monorepo hilang total.

### 1. [Barrel file](../../../05-lampiran/glosarium.md#barrel-file) atau `SharedModule` raksasa yang mencampur segalanya

**Salah:**

```ts
// File: libs/shared/src/index.ts (anti-pattern mega-barrel)
export * from './tokens/design-tokens';
export * from './validators/cif-validator';
export * from './ui/status-pill.component';
export * from './ui/heavy-treasury-grid.component';
export * from './http/audit-logger.service';
```

**Akibatnya:** Setiap aplikasi yang hanya membutuhkan `isValidFinCoreCif` ikut menyeret dependensi ke graf `heavy-treasury-grid.component` dan `audit-logger.service`. Akibatnya, [Tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking) menjadi rapuh, circular dependency mudah muncul, dan perubahan satu karakter pada grid Treasury memaksa CI mem-build dan me-test ulang portal Teller dan CS.

**Benar:** Pecah menjadi paket kecil sesuai peran dan konsumennya, masing-masing dengan entrypoint terpisah (`@fincore/ui-tokens`, `@fincore/shared-validation`, `@fincore/ui-components`, dan `@fincore/treasury-grid`). Portal Teller hanya mengimpor paket yang memang dipakainya sehingga graf `nx affected` tetap ramping.

### 2. Salah mengatur `namedInputs` dan lupa dependensi transitif (`^production`)

**Salah:**

```jsonc
// File: nx.json (anti-pattern cache tidak akurat)
{
  "targetDefaults": {
    "build": {
      "cache": true,
      "inputs": ["{projectRoot}/**/*"]
    },
    "test": {
      "cache": true,
      "inputs": ["{projectRoot}/**/*", "^default"]
    }
  }
}
```

**Akibatnya:** Dua bug operasional muncul bersamaan. Pertama, target `build` tidak memasukkan `^production` maupun `sharedGlobals` (`tsconfig.json`), sehingga perubahan pada library `ui-tokens` atau perubahan compiler flag global dapat menghasilkan **false cache hit**—CI meloloskan artefak `dist/` lama yang sebenarnya sudah rusak! Kedua, target `test` memasukkan `^default` sehingga setiap kali seseorang mengubah file `*.spec.ts` di library hulu, test suite seluruh aplikasi hilir ikut kehilangan cache dan berjalan ulang tanpa alasan.

**Benar:** Gunakan pola `inputs: ["production", "^production"]` untuk `build` dan `inputs: ["default", "^production"]` untuk `test`, serta cantumkan berkas konfigurasi global seperti `{workspaceRoot}/tsconfig.json` di `sharedGlobals` seperti pada `./kode/nx.json`.

### 3. Menyisipkan aturan bisnis atau pemanggilan HTTP di dalam library `type:ui`

**Salah:**

```ts
// File: libs/ui-components/cif-badge.component.ts (anti-pattern UI berkopling domain)
@Component({ selector: 'fc-cif-badge', template: `<span>{{ status() }}</span>` })
export class CifBadgeComponent {
  private readonly http = inject(HttpClient);
  readonly status = signal('MEMUAT...');

  constructor() {
    this.http.get<{ state: string }>('https://api.fincore.test/cif/check').subscribe((res) => {
      this.status.set(res.state);
    });
  }
}
```

**Akibatnya:** Komponen tidak lagi dapat digunakan di Storybook secara terisolasi tanpa mocking `HttpClient` dan endpoint `https://api.fincore.test`, tidak dapat dipakai ulang oleh Portal Treasury yang memiliki endpoint berbeda, dan pengujian unit komponen menjadi lambat serta rapuh.

**Benar:** Jaga komponen `type:ui` tetap murni presentasional seperti `StatusPillComponent` di `./kode/src/app/packages/ui-components/status-pill.component.ts`. Terima data melalui signal `input()` dan serahkan orkestrasi HTTP serta state `BR-01` / `BR-04` kepada lapisan `type:feature` atau `type:data-access`.

### 4. Mengabaikan validasi `exports` map pada paket Angular Package Format (`ng-packagr`)

**Salah:**

```jsonc
// File: dist/fincore-ui/package.json (anti-pattern entrypoint APF tidak lengkap)
{
  "name": "@fincore/ui",
  "version": "1.2.0",
  "exports": {
    ".": {
      "default": "./index.js"
    }
  }
}
```

**Akibatnya:** Konsumen TypeScript 6 dengan `moduleResolution: "bundler"` atau mode strict kehilangan berkas deklarasi tipe `.d.ts` sehingga semua import berubah menjadi `any` atau gagal kompilasi. Selain itu, absennya bundle datar `.mjs` (`fesm2022/`) memaksa bundler konsumen menangani resolusi modul CommonJS/lama yang menghambat tree-shaking dan membengkakkan bundle portal.

**Benar:** Pastikan proses build `ng-packagr` selalu menghasilkan entrypoint `"."` lengkap dengan bidang `types` yang mengarah ke `./index.d.ts` dan bidang `default` yang mengarah ke `./fesm2022/*.mjs`, serta lindungi kontrak tersebut melalui pemeriksaan otomatis di CI (seperti yang Anda bangun di Latihan 2).

---

## Di dunia nyata

Bayangkan operasional teknologi di **Bank Nusantara Digital** (bank fiktif dalam domain studi kasus kita) yang menjalankan tiga aplikasi web internal secara bersamaan di bawah jaringan korporat: `teller.fincore.test` untuk transaksi loket cabang, `cs.fincore.test` untuk layanan data nasabah dan blokir kartu, serta `treasury.fincore.test` untuk pemantauan likuiditas dan persetujuan bernilai besar (`BR-01`). Tiga squad berbeda mengembangkan ketiga portal tersebut dengan ritme rilis dua mingguan.

Sebelum mengadopsi monorepo Nx dan shared design system, tim menghadapi gejala klasik. Pertama, format validasi CIF disalin ke masing-masing repository. Ketika migrasi format nomor nasabah dijalankan untuk segmen UMKM baru, squad Teller dan CS memperbarui regex pada sprint ke-14, sementara squad Treasury lupa memperbaruinya hingga muncul tiket insiden operasional cabang karena beberapa nasabah sah gagal dicari saat otorisasi transaksi. Kedua, tim desain memperbarui warna badge peringatan (`warning`) agar memenuhi rasio kontras [WCAG](../../../05-lampiran/glosarium.md#wcag) AA pada monitor cabang yang silau, tetapi hanya satu dari tiga portal yang menerapkan perubahan tersebut dalam kuartal itu. Ketiga, ketika tim sempat menyatukan ketiga aplikasi dalam satu `angular.json` tanpa Nx, durasi pipeline CI membengkak mendekati 45 menit karena setiap PR harus membangun dan menguji seluruh portal secara penuh.

Setelah memigrasikan ketiga portal ke satu monorepo Nx dengan pemisahan paket `ui-tokens`, `ui-components`, dan `shared-validation`, alur kerja berubah drastis:

- Perubahan aturan format CIF kini dilakukan satu kali di `shared-validation` dalam satu PR atomik yang langsung memverifikasi dampak di portal Teller, CS, dan Treasury secara otomatis.
- Untuk PR rutin yang hanya menyentuh satu layar di `portal-treasury`, `nx affected -t build,test` melewati seluruh proyek Teller dan CS serta memanfaatkan cache hasil build library bersama, memangkas waktu tunggu CI dari puluhan menit menjadi hanya beberapa menit.
- Perubahan token warna semantik di `ui-tokens` langsung terlihat di Storybook CSF3 sehingga tim desain dapat menyetujui tampilan baru sebelum kode di-merge, lalu secara serentak diterapkan ke semua portal tanpa find-and-replace manual.

Penting untuk diingat bahwa monorepo bukanlah solusi ajaib tanpa biaya. Tim Bank Nusantara Digital tetap harus meluangkan investasi platform sekitar satu orang engineer paruh waktu untuk merawat kesehatan graf, menjaga agar remote cache tetap bersih dan aman, memperbarui aturan `@nx/enforce-module-boundaries`, serta mengawal proses upgrade Angular versi mayor secara terkoordinasi lintas squad. Pada skala tiga hingga sepuluh portal internal yang berbagi domain bisnis yang sama, investasi platform kecil tersebut kembali berkali-kali lipat dalam bentuk kecepatan rilis, konsistensi regulasi, dan berkurangnya insiden mismatch antar aplikasi.

---

## Latihan

Seluruh latihan berikut memiliki referensi solusi lengkap dan unit test Vitest yang dapat Anda jalankan secara mandiri di subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan sendiri terlebih dahulu sebelum membuka berkas solusi.

1. **Latihan 1 `[Dasar]` — Resolver graf transitif `nx affected` (`solusi/latihan-1/`):**  
   Implementasikan fungsi `computeAffectedProjects(depsByProject, changedLib)` di `src/affected-graph.ts` yang menerima peta dependensi setiap proyek dan nama library yang berubah, lalu mengembalikan daftar terurut seluruh proyek yang terdampak secara transitif (termasuk library itu sendiri) tanpa memasukkan aplikasi yang independen seperti `portal-treasury`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-1/` lulus tanpa error, serta test `test/affected-graph.test.ts` membuktikan perubahan `'ui-tokens'` mengembalikan `['portal-teller', 'ui-components', 'ui-tokens']` tanpa menyertakan `'portal-treasury'` maupun `'shared-auth'`.

2. **Latihan 2 `[Menengah]` — Validator `exports` Angular Package Format (`solusi/latihan-2/`):**  
   Bangun fungsi `validateApfExports(exportsMap)` di `src/apf-exports.ts` untuk memvalidasi struktur `exports` hasil `ng-packagr`. Fungsi wajib mengembalikan `true` hanya apabila entrypoint `"."` memiliki bidang `types` yang berakhiran `.d.ts` dan bidang `default` yang berakhiran `.mjs`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-2/` lulus, termasuk penolakan terhadap konfigurasi `exports` yang hanya menyediakan `./index.js` tanpa deklarasi `.d.ts`.

3. **Latihan 3 `[Menengah]` — Validator kontrak design tokens semantik (`solusi/latihan-3/`):**  
   Buat fungsi `validateSharedDesignTokens(tokens)` di `src/token-contract.ts` yang memverifikasi seluruh token wajib FinCore (`colorPrimary`, `colorSuccess`, `colorWarning`, `colorDanger`) hadir dan masing-masing bernilai string hex 6 digit yang valid (`^#[0-9a-fA-F]{6}$`).
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-3/` lulus, menerima objek token lengkap FinCore (`#0b4f6c`, `#166534`, `#92400e`, `#991b1b`) dan menolak objek yang kehilangan salah satu kunci wajib atau memiliki format warna tidak sah.

4. **Latihan 4 `[Tantangan]` — Generator konfigurasi `project.json` library internal (`solusi/latihan-4/`):**  
   Implementasikan fungsi `generateLibProjectJson(scope, type, name)` di `src/lib-generator.ts` yang menghasilkan objek metadata `project.json` standar Nx lengkap dengan `name` (`<scope>-<name>`), `projectType: 'library'`, `sourceRoot` (`libs/<scope>/<name>/src`), serta array `tags` berisi `scope:<scope>` dan `type:<type>`.
   - *Kriteria selesai:* `pnpm run typecheck` dan `pnpm test` di dalam `solusi/latihan-4/` lulus, dan pemanggilan `generateLibProjectJson('transfer', 'ui', 'amount-badge')` menghasilkan metadata `project.json` lengkap dengan tags `['scope:transfer', 'type:ui']`.

---

## Ringkasan

- Monorepo Nx menyatukan banyak portal FinCore (`teller.fincore.test`, `cs.fincore.test`, `treasury.fincore.test`) agar perubahan lintas library dapat dilakukan secara atomik tanpa mengorbankan kecepatan CI.
- Project graph Nx, `namedInputs` (`default`, `production`, `sharedGlobals`), dan `targetDefaults` (`dependsOn: ["^build"]`, `^production`) memastikan `nx affected` dan computation caching akurat tanpa false cache hit maupun cache busting berlebihan.
- Shared design system dipisahkan tegas antara `ui-tokens` (token semantik bebas framework), `shared-validation` (aturan bisnis murni seperti CIF dan format integer Rupiah), dan `ui-components` (Standalone component `OnPush` berbasis Signals).
- Library internal dalam satu monorepo idealnya dimulai lewat TypeScript paths agar developer experience cepat; `ng-packagr` dan Angular Package Format (`fesm2022/*.mjs`, `.d.ts`, `exports` map) digunakan saat paket didistribusikan ke luar workspace.
- Storybook CSF3 menjadikan setiap varian state komponen terdokumentasi sebagai objek TypeScript bertipe ketat yang sekaligus dapat diverifikasi dalam pengujian otomatis.
- Generator `project.json` dan aturan `@nx/enforce-module-boundaries` berbasis tag `scope:*` serta `type:*` menjaga disiplin arsitektur secara otomatis seiring bertambahnya jumlah squad.
- Migrasi dari workspace `angular.json` legacy dan `SharedModule` raksasa paling aman dilakukan bertahap dengan menambahkan Nx di atas struktur yang ada terlebih dahulu, membekukan growth kode lama, lalu mengekstrak utilitas murni dan komponen Standalone satu per satu.

---

## Referensi resmi

- [Nx Docs: Mental Model & Project Graph](https://nx.dev/concepts/mental-model)
- [Nx Docs: Caching & Named Inputs](https://nx.dev/concepts/how-caching-works)
- [Nx Docs: Enforce Module Boundaries](https://nx.dev/features/enforce-module-boundaries)
- [Angular Docs: Creating Libraries & Angular Package Format](https://angular.dev/tools/libraries/creating-libraries)
- [Angular Docs: Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [Storybook Docs: Component Story Format (CSF3)](https://storybook.js.org/docs/api/csf)
- [Vitest Docs: Test Runner & Configuration](https://vitest.dev/guide/)

---

## Checkpoint capstone

- [x] Shared design tokens, validation schema, dan konfigurasi workspace monorepo FinCore siap pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).
- [ ] Jalankan seluruh latihan (`solusi/latihan-1` sampai `solusi/latihan-4`) dan pastikan seluruh pemeriksaan `pwsh -NoProfile -File .\uji.ps1` di `./kode/` lulus 7/7.
- [ ] Verifikasi pembagian tag `scope:*` dan `type:*` di proyek portal Anda bebas pelanggaran aturan boundary sebelum melanjutkan ke integrasi Micro-Frontends pada Modul 21.

---

**Navigasi:** [← Modul 19: Design Patterns & Clean Architecture](../19-design-patterns-dan-clean-architecture-di-frontend/README.md) · [Bagian IV: Arsitektur Skala Besar](../README.md) · [Modul 21: Micro-Frontends & Strangler Fig →](../21-micro-frontends-dan-migrasi-legacy-strangler-fig/README.md) · [Silabus](../../../SILABUS.md)
