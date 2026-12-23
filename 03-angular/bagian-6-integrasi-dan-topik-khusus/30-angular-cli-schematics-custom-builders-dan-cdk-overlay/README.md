# Modul 30 · Angular CLI Schematics, Custom Builders & CDK Overlay Architecture

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±4 jam
> **Prasyarat:** Menguasai Angular CLI, Standalone component, serta [ARIA](../../../05-lampiran/glosarium.md#aria) dari Modul 10, 20, dan 29.

Modul ini membedah tiga fondasi rekayasa platform pada aplikasi Angular 22 berskala enterprise: pembuatan custom Angular Schematics untuk menegakkan standar arsitektur fitur di banyak squad, pemanfaatan arsitektur Angular Architect bersama `@angular/build:application` berbasis [esbuild](../../../05-lampiran/glosarium.md#esbuild) untuk kustomisasi build yang aman, serta perancangan lapisan dialog, drawer, dan popover memakai `@angular/cdk/overlay` dan `ComponentPortal`. Di sepanjang pembahasan, kita menerapkannya pada konteks operasional FinCore Portal (`*.fincore.test`) yang mengutamakan konsistensi kode, kendali risiko maker-checker (`BR-01`), dan keamanan audit trail PII (`BR-04`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** blueprint dan custom Angular Schematics yang menghasilkan komponen Standalone `OnPush`, layanan, serta berkas uji Vitest secara konsisten sesuai konvensi repository tim FinCore.
2. **Membedakan** arsitektur pipeline build Angular Architect modern (`@angular/build:application` berbasis [esbuild](../../../05-lampiran/glosarium.md#esbuild) dan Vite) dari pendekatan lama berbasis Webpack serta memvalidasi kontrak plugin esbuild secara eksplisit.
3. **Mengonfigurasi** `@angular/cdk/overlay` dengan `Overlay`, `ComponentPortal`, `GlobalPositionStrategy`, dan `ScrollStrategy` (`block`, `reposition`, `close`) untuk menangani dialog bertumpuk tanpa terpotong oleh `overflow: hidden` atau konflik `z-index`.
4. **Mengimplementasikan** pola pengelolaan siklus hidup `OverlayRef.dispose()`, atribut [ARIA](../../../05-lampiran/glosarium.md#aria) (`role="dialog"`, `aria-modal="true"`), pengembalian fokus keyboard, dan reaktivitas Signal yang selaras dengan mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless).
5. **Menguji** keluaran schematic, kontrak plugin builder, kalkulasi tumpukan layer overlay, dan perilaku pembukaan/penutupan dialog menggunakan Vitest 5 serta Angular `TestBed`.

---

## Konsep

### Masalah yang diselesaikan

Pada aplikasi operasional berskala kecil dengan dua atau tiga developer, konvensi penulisan kode, pengaturan build, dan perilaku dialog modal masih mudah dijaga lewat review pull request secara lisan. Situasinya berubah drastis ketika portal seperti FinCore Portal berkembang menjadi puluhan domain bisnis—mulai dari profil nasabah CIF, mutasi rekening, rekonsiliasi ERP, hingga persetujuan transaksi maker-checker (`BR-01`)—yang dikerjakan secara paralel oleh banyak squad. Tiga sumber kerapuhan struktural hampir selalu muncul lebih dulu pada fase ini.

Pertama, **inkonsistensi scaffolding fitur baru**. Developer yang dikejar tenggat cenderung menyalin folder fitur lain lalu mengganti nama kelas secara manual. Saat menyalin fitur warisan, kebiasaan lama ikut terbawa: change detection default tanpa `OnPush`, selector tanpa prefix `fc-`, absennya `.spec.ts` berbasis Vitest, atau lupa aturan audit trail `BR-04`. Menangkap detail mekanis ini saat review mahal dan melelahkan. Angular CLI Schematics memindahkan aturan standar ke kode yang dijalankan mesin.

Kedua, **rapuhnya kustomisasi build pipeline**. Di masa lalu, banyak tim menyuntikkan plugin Webpack ad-hoc untuk kebutuhan kecil seperti banner versi rilis atau transformasi aset. Setiap kali Angular CLI naik versi mayor, hook internal Webpack ikut berubah dan memutus CI. Di Angular 22, builder resmi `@angular/build:application` telah beralih penuh ke [esbuild](../../../05-lampiran/glosarium.md#esbuild) dan Vite sehingga ekstensi build dilakukan lewat kontrak plugin esbuild yang ramping dan teruji.

Ketiga, **rapuhnya UI mengambang di pohon DOM biasa**. Di FinCore Portal, dialog konfirmasi otorisasi transfer bernominal besar sering dipicu dari dalam kartu atau drawer detail CIF ber-CSS `overflow: hidden`, `transform`, atau `position: relative`. Jika modal di-render sebagai anak DOM biasa, ia terjebak di dalam [stacking context](../../../05-lampiran/glosarium.md#stacking-context) induknya sehingga terpotong atau tertutup header tetap. Tanpa penguncian scroll, pengurutan layer deterministik, kepatuhan [ARIA](../../../05-lampiran/glosarium.md#aria), dan pembersihan referensi DOM, dialog berisiko bocor memori atau memicu salah klik otorisasi.

```mermaid
flowchart LR
    A["Custom Schematic (ng generate)"] --> B["Tree Virtual & Aturan Transformasi"]
    B --> C["Standalone OnPush + Service + Vitest Spec"]
    D["Angular Architect (@angular/build:application)"] --> E["esbuild Plugin (name + setup)"]
    E --> F["Bundle Teroptimasi & Source Map"]
    G["FincoreOverlayService (Signal State)"] --> H["Overlay.create() + ComponentPortal"]
    H --> I["cdk-overlay-container di Root Body"]
```

Diagram di atas memperlihatkan bahwa ketiga pilar ini sama-sama menjaga *boundary*: Schematics menjaga kualitas saat *authoring time*, builder `@angular/build:application` menjaga transformasi artefak saat *build time*, dan `@angular/cdk/overlay` menjaga penempatan DOM, fokus, serta aksesibilitas saat *runtime*.

### Arsitektur Angular CLI Schematics: Tree, Rule, dan Blueprint Deterministik

Schematics jauh lebih aman daripada script Node.js biasa yang memanggil `fs.writeFileSync` karena bekerja di atas **virtual file system** bernama `Tree`. Seluruh operasi pembuatan berkas atau modifikasi konfigurasi direkam di memori oleh fungsi `Rule` bertipe `(tree: Tree, context: SchematicContext) => Tree | Observable<Tree> | Rule`. Berkat lapisan virtual ini, Angular CLI bisa menjalankan `--dry-run` tanpa menyentuh disk, dan kegagalan di tengah proses otomatis membatalkan seluruh perubahan secara atomik sehingga tidak meninggalkan berkas yatim di `src/app/features/`.

Selain keamanan atomik, Schematics menormalisasi input pengguna yang beragam (`Audit Trail`, `audit_trail`, `KYC-Audit`) menjadi satu `slug` kebab-case untuk path berkas serta selector (`fc-audit-trail`) dan `className` PascalCase (`AuditTrailComponent`). Dari satu sumber kebenaran itu, blueprint selalu menghasilkan berkas standar:

- Komponen [Standalone component](../../../05-lampiran/glosarium.md#standalone-component) dengan `ChangeDetectionStrategy.OnPush` eksplisit agar siap berjalan di mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless).
- Layanan domain (bila dibutuhkan) dengan `providedIn: 'root'` untuk disiplin [Dependency injection (DI)](../../../05-lampiran/glosarium.md#dependency-injection).
- Berkas uji `.spec.ts` yang langsung mengimpor `vitest` (`describe`, `expect`, `it`) agar tidak mencampur API test runner lama.

Sebaiknya pisahkan arsitektur ini menjadi dua lapis: **fungsi generator murni** yang mengembalikan array `{ path, content }` (seperti `SchematicBlueprintService` dan `solusi/latihan-1/`), lalu **adaptor CLI** `@angular-devkit/schematics` yang mendaftarkan outputnya ke `Tree.create(path, content)`. Logika penamaan dan template pun dapat diuji dalam hitungan milidetik di [Vitest](../../../05-lampiran/glosarium.md#vitest) tanpa mem-boot seluruh ekosistem devkit.

Contoh konseptual adaptor tipis dari generator murni ke `Rule` Schematics terlihat seperti berikut:

```ts
// Contoh konseptual adaptor Schematics Rule
import type { Rule, Tree } from '@angular-devkit/schematics';

export interface BlueprintFile {
  readonly path: string;
  readonly content: string;
}

export function createFeatureRule(files: readonly BlueprintFile[]): Rule {
  return (tree: Tree) => {
    for (const file of files) {
      if (!tree.exists(file.path)) {
        tree.create(file.path, file.content);
      }
    }
    return tree;
  };
}
```

Perhatikan guard `if (!tree.exists(file.path))` sebelum `tree.create`. Pada organisasi besar, pengamanan terhadap penimpaan tak sengaja jauh lebih penting daripada fleksibilitas berlebihan. Apabila Anda memang membutuhkan pembaruan idempoten pada file konfigurasi yang sudah ada (misalnya mendaftarkan route lazy loading baru), gunakan manipulasi AST TypeScript alih-alih penggantian regex buta, agar komentar audit atau impor khusus di berkas tersebut tetap utuh.

### Angular Architect dan Builder Modern `@angular/build:application`

Setiap perintah `ng build`, `ng serve`, dan `ng test` tidak dijalankan langsung oleh Angular CLI secara monolitik. CLI bertindak sebagai orkestrator yang membaca berkas `angular.json`, mencari target di dalam blok `architect`, lalu memuat paket builder yang tertulis pada properti `builder`. Di Angular 22, tiga builder bawaan yang bekerja bersama adalah:

1. `@angular/build:application` — menangani kompilasi TypeScript 6, bundling produksi berbasis [esbuild](../../../05-lampiran/glosarium.md#esbuild), pemrosesan CSS, [code splitting](../../../05-lampiran/glosarium.md#code-splitting), [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking), penegakan [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget), serta hashing output (`outputHashing: "all"`).
2. `@angular/build:dev-server` — menjalankan development server modern berbasis Vite dengan modul ESM cepat dan pembaruan instan saat kode disimpan.
3. `@angular/build:unit-test` — mengeksekusi unit test menggunakan [Vitest](../../../05-lampiran/glosarium.md#vitest) dengan dukungan lingkungan `jsdom` yang dikonfigurasi lewat `tsconfig.spec.json`.

Mengapa Angular beralih dari Webpack ke `@angular/build:application` berbasis [esbuild](../../../05-lampiran/glosarium.md#esbuild)? Webpack berbasis JavaScript single-threaded memproses loader secara berantai di memori Node.js, sedangkan esbuild berbahasa Go memproses parsing, resolution, [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking), dan minifikasi secara paralel lintas core CPU. Pada aplikasi ratusan rute lazy-loaded, waktu cold build dan rebuild CI turun drastis.

Saat benar-benar butuh kustomisasi build—misalnya menyisipkan banner metadata rilis atau memblokir impor yang melanggar aturan domain `BR-04`—kita menggunakan **kontrak plugin esbuild** yang wajib memenuhi dua syarat:

- `name` berupa string kebab-case unik (`^[a-z0-9-]+$`) untuk diagnostik error build.
- `setup` berupa fungsi penerima objek `build` untuk mendaftarkan hook `onResolve`, `onLoad`, `onStart`, atau `onEnd`.

```ts
// Contoh konseptual plugin esbuild untuk verifikasi aturan build FinCore
export interface BuildBannerPlugin {
  readonly name: string;
  setup(build: { onEnd: (cb: () => void) => void }): void;
}

export const fincoreAuditBannerPlugin: BuildBannerPlugin = {
  name: 'fincore-audit-banner',
  setup(build) {
    build.onEnd(() => {
      // Titik ekstensi aman untuk pencatatan metadata artefak di CI
    });
  },
};
```

Validasi kontrak plugin lebih awal di unit test mencegah error samar di pipeline CI saat kompilasi paralel berjalan—misalnya bila seseorang mengekspor nama berhuruf besar (`Invalid Name`) atau `setup: null`.

### Arsitektur Internal `@angular/cdk/overlay` dan `ComponentPortal`

Sebagai primitif [Headless UI](../../../05-lampiran/glosarium.md#headless-ui), `@angular/cdk/overlay` mengurusi mekanika tersulit UI mengambang tanpa memaksakan gaya visual: penempatan di luar pohon DOM lokal, koordinat posisi, strategi scroll, backdrop, dan siklus hidup referensi DOM.

Kunci ketahanannya terhadap `overflow: hidden` adalah `OverlayContainer`, yaitu satu `<div class="cdk-overlay-container">` langsung di dalam `document.body`. Setiap `overlay.create(config)` membuat `.cdk-overlay-pane` baru di container tersebut dan mengembalikan `OverlayRef` sebagai pegangan kendali tunggal. Untuk mengisi pane itu dengan komponen Angular, kita memakai `ComponentPortal` dari `@angular/cdk/portal`. Saat `ref.attach(new ComponentPortal(Komponen))` dipanggil, Angular me-render komponen secara dinamis, menghubungkannya ke hierarki [Dependency injection (DI)](../../../05-lampiran/glosarium.md#dependency-injection) (atau injector kustom berisi [InjectionToken](../../../05-lampiran/glosarium.md#injection-token)), dan menempelkan elemen host-nya tepat di `.cdk-overlay-pane`.

```mermaid
flowchart TB
    Body["document.body"] --> AppRoot["fc-root (Aplikasi Utama)"]
    Body --> Container["cdk-overlay-container (Root Layer)"]
    AppRoot --> Card["Kartu CIF (overflow: hidden)"]
    Card --> Trigger["Tombol Otorisasi (BR-01)"]
    Container --> Backdrop["cdk-overlay-backdrop"]
    Container --> Pane["cdk-overlay-pane (z-index terkelola)"]
    Pane --> Portal["ComponentPortal (OverlayConfirmPanelComponent)"]
    Portal --> Dialog["div role=dialog aria-modal=true"]
```

Visualisasi tersebut menjelaskan satu keunggulan arsitektural besar: meskipun tombol pemicu berada lima tingkat di dalam kartu dengan `overflow: hidden`, `transform: translateZ(0)`, atau `contain: paint`, dialog yang dihasilkan tetap bebas berdiri di level teratas `document.body`. Di sinilah [stacking context](../../../05-lampiran/glosarium.md#stacking-context) terisolasi dengan bersih.

### Position Strategy, Scroll Strategy, dan Determinisme Stacking Modal

Sebuah lapisan overlay tidak pernah berdiri sendiri; ia selalu berinteraksi dengan viewport browser dan pengguna yang sedang men-scroll halaman. `@angular/cdk/overlay` memisahkan keputusan tersebut menjadi dua abstraksi yang bisa dikomposisikan sesuai jenis UI:

**1. `PositionStrategy`** menentukan *di mana* panel diletakkan. Untuk modal dialog konfirmasi transaksi atau form otorisasi berisiko tinggi, kita memakai `GlobalPositionStrategy` melalui `overlay.position().global().centerHorizontally().centerVertically()`. Sebaliknya, untuk dropdown menu aksi atau tooltip informasi kolom mutasi yang menempel pada tombol tertentu, pendekatan yang tepat adalah `FlexibleConnectedPositionStrategy` (melalui `overlay.position().flexibleConnectedTo(originElement)`) sehingga panel otomatis membalik arah ke atas bila ruang bawah layar tidak cukup.

**2. `ScrollStrategy`** menentukan *apa yang terjadi* ketika pengguna menggerakkan roda mouse atau layar sentuh saat overlay sedang terbuka. Memilih strategi yang salah menghasilkan pengalaman operasional yang membingungkan:

| Jenis Overlay | Strategi CDK | Alasan UX & Integritas Operasional |
|---|---|---|
| `modal-dialog` | `scrollStrategies.block()` | Mengunci scroll dokumen di belakang backdrop agar petugas fokus menyelesaikan keputusan otorisasi `BR-01` tanpa konteks tabel di belakang bergeser. |
| `dropdown-menu` | `scrollStrategies.close()` | Menutup menu segera saat halaman di-scroll agar menu aksi tidak melayang lepas jauh dari baris nasabah aslinya dan memicu salah klik. |
| `tooltip` | `scrollStrategies.reposition()` | Memindahkan koordinat tooltip secara presisi mengikuti elemen pemicunya selama pengguna menelusuri tabel mutasi yang panjang. |

Pemilihan strategi ini sebaiknya dimodelkan sebagai fungsi murni bertipe ketat (menggunakan union `'modal-dialog' | 'dropdown-menu' | 'tooltip'`) sehingga mudah diaudit dan diuji tanpa browser nyata—persis seperti yang akan kita lihat pada `solusi/latihan-4/`.

**3. Determinisme `z-index` untuk modal bertumpuk.** Di portal perbankan, pengguna sering membuka lebih dari satu lapisan sekaligus: misalnya membuka drawer detail nasabah CIF, lalu membuka modal konfirmasi penolakan transaksi di atasnya, lalu memunculkan toast peringatan audit. Mengandalkan nilai CSS sembarang seperti `z-index: 9999` atau `z-index: 999999` adalah awal dari perang spesifisitas yang mustahil dipelihara. Solusi yang deterministik adalah menghitung nilai `z-index` berdasarkan indeks tumpukan aktif: `baseZIndex + Math.max(0, activeCount) * 10`. Jarak kelipatan `10` sengaja menyisakan ruang aman antara backdrop dan panel untuk setiap lapisan, sehingga urutan `backdrop(1000) < panel(1001) < backdrop-2(1010) < panel-2(1011)` selalu terjamin dan tidak pernah bisa menghasilkan nilai negatif meskipun argumen `activeCount` tidak sengaja dihitung kurang dari nol.

### Reaktivitas Signals, Mode Zoneless, dan Aksesibilitas Overlay

Karena FinCore Portal berjalan di Angular 22 mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) (`provideZonelessChangeDetection()`), mekanisme pembaruan UI tidak lagi bergantung pada monkey-patching global `Zone.js`. Oleh karena itu, status lapisan overlay di dalam service tidak cukup disimpan sebagai boolean biasa (`isOpen = false`). Jika Anda mengubah properti boolean biasa setelah aksi asinkron (seperti timeout penutupan toast atau konfirmasi API), template komponen [Standalone component](../../../05-lampiran/glosarium.md#standalone-component) bertipe `OnPush` tidak akan tahu bahwa ia perlu di-render ulang.

Menyimpan status terbuka sebagai [Signal](../../../05-lampiran/glosarium.md#signal) (`readonly isOpen = signal(false)`) di `FincoreOverlayService` menjamin setiap pembaca di template (`{{ overlay.isOpen() ? 'Terbuka' : 'Tertutup' }}`) otomatis terdaftar sebagai konsumen reaktif. Begitu `isOpen.set(true)` dipanggil saat overlay di-attach atau `isOpen.set(false)` dipanggil setelah `dispose()`, Angular menjadwalkan pembaruan DOM lokal yang presisi dan hemat CPU.

Dari sisi aksesibilitas ([WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA dan [ARIA](../../../05-lampiran/glosarium.md#aria)), panel dialog konfirmasi minimal wajib memiliki atribut `role="dialog"`, `aria-modal="true"`, serta label deskriptif melalui `aria-label` atau `aria-labelledby`. Pada implementasi produksi lengkap, Anda juga memadukannya dengan `@angular/cdk/a11y` (`CdkTrapFocus` atau `ConfigurableFocusTrapFactory`) untuk menciptakan [focus trap](../../../05-lampiran/glosarium.md#focus-trap) sehingga penekanan tombol `Tab` tidak melompat keluar ke halaman belakang yang tertutup backdrop, memantau penekanan tombol `Escape` via `ref.keydownEvents()`, serta mengembalikan fokus ke tombol pemicu segera setelah dialog ditutup.

### Legacy Bridge Note

Jika Anda memelihara aplikasi Angular enterprise versi lawas (Angular 12–16), Anda hampir pasti menemukan empat pola lama yang relevan langsung dengan topik modul ini:

1. **Builder kustom berbasis `@angular-builders/custom-webpack`:** Tim lama sering memasang paket pihak ketiga ini untuk menyuntikkan plugin Webpack (`DefinePlugin`, `BannerPlugin`, atau loader SVG kustom) lewat berkas `extra-webpack.config.js`. Beban pemeliharaannya tinggi setiap kali upgrade mayor Angular. Jalur migrasi modern adalah mengganti builder ke `@angular/build:application` bawaan, memindahkan opsi statis ke `angular.json` (`budgets`, `sourceMap`, `assets`, `outputHashing`), dan membatasi kustomisasi build hanya melalui plugin [esbuild](../../../05-lampiran/glosarium.md#esbuild) yang tipis dan tervalidasi kontraknya.
2. **Schematics lama berbasis `NgModule`:** Generator internal terdahulu biasanya memodifikasi `*.module.ts` menggunakan manipulasi string untuk menambahkan komponen baru ke array `declarations` dan mengimpor `CommonModule`. Pada Angular 22, setiap schematic baru tidak lagi menyentuh `declarations`—seluruh komponen bersifat `standalone: true`, memakai `ChangeDetectionStrategy.OnPush`, dan pengujian diarahkan ke [Vitest](../../../05-lampiran/glosarium.md#vitest) alih-alih Karma/Jasmine.
3. **Deteksi perubahan overlay berbasis `Zone.js`:** Di kode klasik yang masih memakai [NgZone](../../../05-lampiran/glosarium.md#ngzone), developer terbiasa mengubah flag dialog biasa di dalam callback `backdropClick().subscribe()` lalu berharap tampilan otomatis sinkron. Saat aplikasi dimigrasikan ke [Zoneless](../../../05-lampiran/glosarium.md#zoneless), flag tersebut wajib diganti menjadi [Signal](../../../05-lampiran/glosarium.md#signal) atau memanggil pembaruan state reaktif eksplisit agar template `OnPush` selalu mutakhir.
4. **Angular Material/CDK v14 legacy & MDC migration:** Aplikasi v14 sering memakai overlay wrapper dengan class CSS internal yang tidak stabil, `MatDialog` legacy non-MDC, atau `ComponentFactoryResolver` yang kini sudah usang. Di Angular 22, penempelan komponen dinamis ke overlay sepenuhnya dilakukan lewat `ComponentPortal` dan API `Overlay` modern tanpa ketergantungan pada `entryComponents` maupun `ComponentFactoryResolver`.

---

## Praktik

Pada bagian ini, kita menelusuri seluruh berkas inti pada direktori `./kode/` langkah demi langkah. Setiap kode yang ditampilkan diambil secara langsung dan akurat dari berkas nyata di proyek latihan Modul 30.

### Langkah 1 · Konfigurasi Angular Architect dan TypeScript 6 ketat

Sebelum menulis kode layanan atau UI, kita perlu memastikan fondasi build dan pengujian sudah memakai builder modern Angular 22 serta aturan compiler ketat. Periksa berkas `kode/angular.json` untuk melihat bagaimana target `build`, `serve`, dan `test` dipetakan ke builder `@angular/build`.

Berkas `kode/angular.json` (JSON konfigurasi workspace):

```json
{
  "$schema": "./node_modules/@angular/cli/lib/config/schema.json",
  "version": 1,
  "cli": {
    "analytics": false,
    "packageManager": "pnpm"
  },
  "newProjectRoot": "projects",
  "projects": {
    "fincore-m30": {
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
              "buildTarget": "fincore-m30:build:production"
            },
            "development": {
              "buildTarget": "fincore-m30:build:development"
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

Perhatikan beberapa keputusan penting pada konfigurasi tersebut: prefix selector diset ke `"fc"` agar selaras dengan konvensi FinCore, [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) produksi langsung mengunci batas `initial` pada peringatan `500kB` dan error `1MB`, serta `test` memanfaatkan `@angular/build:unit-test` yang langsung terhubung ke [Vitest](../../../05-lampiran/glosarium.md#vitest) 5.1.2 (bisa Anda lihat pada `kode/package.json`).

### Langkah 2 · Bootstrap aplikasi dalam mode Zoneless

Aplikasi FinCore Portal berjalan tanpa `Zone.js`. Oleh karena itu, seluruh penyedia aplikasi didaftarkan di `app.config.ts` dengan memanggil `provideZonelessChangeDetection()`.

```ts
// File: src/app/app.config.ts
import { type ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [provideZonelessChangeDetection()],
};
```

Berkas konfigurasi terpisah ini juga memudahkan pengujian karena `TestBed.configureTestingModule({ providers: [...appConfig.providers] })` bisa mewarisi konfigurasi produksi yang persis sama.

### Langkah 3 · Merancang layanan blueprint Schematics murni

Selanjutnya, kita membangun `SchematicBlueprintService` yang menormalisasi nama fitur menjadi `slug` kebab-case yang aman untuk sistem berkas serta `className` PascalCase yang valid sebagai identifier TypeScript. Outputnya dikembalikan sebagai array immutable `readonly SchematicFileOutput[]` sehingga mudah dipakai ulang baik oleh adaptor CLI `@angular-devkit/schematics` maupun oleh unit test.

```ts
// File: src/app/core/schematic-blueprint.service.ts
import { Injectable } from '@angular/core';

export interface SchematicFileOutput {
  readonly path: string;
  readonly content: string;
}

@Injectable({ providedIn: 'root' })
export class SchematicBlueprintService {
  generateFeatureFiles(featureName: string): readonly SchematicFileOutput[] {
    const slug = featureName.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const className = slug
      .split('-')
      .filter(Boolean)
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join('');

    return [
      {
        path: `src/app/features/${slug}/${slug}.component.ts`,
        content: `import { ChangeDetectionStrategy, Component } from '@angular/core';\n@Component({ selector: 'fc-${slug}', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush, template: '' })\nexport class ${className}Component {}\n`,
      },
      {
        path: `src/app/features/${slug}/${slug}.component.spec.ts`,
        content: `import { describe, expect, it } from 'vitest';\nimport { ${className}Component } from './${slug}.component';\ndescribe('${className}Component', () => { it('terdefinisi', () => expect(${className}Component).toBeDefined()); });\n`,
      },
    ];
  }
}
```

Perhatikan bagaimana setiap berkas hasil generator langsung menegakkan tiga aturan tim sekaligus: prefix selector `fc-`, mode `standalone: true` dengan `ChangeDetectionStrategy.OnPush`, dan impor eksplisit dari `vitest`. Karena fungsi ini murni dan tidak langsung menyentuh disk, ia aman diuji kapan saja tanpa risiko membuat file sampah di workspace.

### Langkah 4 · Membuat panel dialog konfirmasi yang aksesibel

Komponen yang akan di-render di dalam `ComponentPortal` tetap harus ditulis sebagai komponen Standalone `OnPush` yang bersih dan memiliki semantik aksesibilitas lengkap. Perhatikan penggunaan `role="dialog"`, `aria-modal="true"`, dan `aria-label` pada elemen akar template panel.

```ts
// File: src/app/shared/overlay-confirm-panel.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

@Component({
  selector: 'fc-overlay-confirm-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="dialog" aria-modal="true" aria-label="Konfirmasi Aksi FinCore">
      <p data-testid="overlay-msg">{{ message() }}</p>
    </div>
  `,
})
export class OverlayConfirmPanelComponent {
  readonly message = signal('Konfirmasi otorisasi cabang aktif.');
}
```

Pesan di dalam komponen disimpan menggunakan `signal(...)` sehingga apabila nanti teks berubah secara dinamis—misalnya saat menerima data nominal Rupiah hasil `Intl.NumberFormat('id-ID', ...)` atau waktu otorisasi cabang dalam `Asia/Jakarta`—komponen tetap ter-render ulang secara lokal di mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless).

### Langkah 5 · Mengorkestrasi siklus hidup dialog dengan `FincoreOverlayService`

Inti dari lapisan dialog enterprise terletak pada `FincoreOverlayService`. Service ini menyuntikkan `Overlay` dari `@angular/cdk/overlay`, menahan referensi aktif di `activeRef`, mengekspos status terbuka sebagai `Signal` read-only (`isOpen`), serta memastikan pembersihan `dispose()` selalu dipanggil baik saat dialog baru menggantikan dialog lama maupun saat `close()` dipanggil secara eksplisit.

```ts
// File: src/app/core/fincore-overlay.service.ts
import { Overlay, type OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { Injectable, inject, signal } from '@angular/core';
import { OverlayConfirmPanelComponent } from '../shared/overlay-confirm-panel.component';

@Injectable({ providedIn: 'root' })
export class FincoreOverlayService {
  private readonly overlay = inject(Overlay);
  private activeRef: OverlayRef | null = null;
  readonly isOpen = signal(false);

  openConfirmDialog(): OverlayRef {
    this.close();
    const ref = this.overlay.create({
      hasBackdrop: true,
      scrollStrategy: this.overlay.scrollStrategies.block(),
      positionStrategy: this.overlay
        .position()
        .global()
        .centerHorizontally()
        .centerVertically(),
    });
    ref.attach(new ComponentPortal(OverlayConfirmPanelComponent));
    this.activeRef = ref;
    this.isOpen.set(true);
    return ref;
  }

  close(): void {
    if (this.activeRef) {
      this.activeRef.dispose();
      this.activeRef = null;
    }
    this.isOpen.set(false);
  }
}
```

Dua detail yang patut dicermati pada kode di atas. Pertama, baris `this.close()` di awal `openConfirmDialog()` mencegah terjadinya duplikasi DOM overlay yatim apabila pemicu diklik dua kali secara cepat sebelum dialog pertama sempat ditutup. Kedua, `this.activeRef.dispose()` bukan sekadar menyembunyikan CSS dengan `display: none`; ia benar-benar melepas `ComponentPortal`, menghancurkan instance komponen Angular, menghapus elemen backdrop serta pane dari `cdk-overlay-container`, dan membebaskan memori.

### Langkah 6 · Mengintegrasikan ke komponen akar dan menulis pengujian Vitest

Di komponen akar `AppComponent`, kedua service di-inject memakai fungsi `inject()` modern tanpa boilerplate constructor.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FincoreOverlayService } from './core/fincore-overlay.service';
import { SchematicBlueprintService } from './core/schematic-blueprint.service';

@Component({
  selector: 'fc-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore · CLI Schematics, Builders &amp; CDK Overlay</h1>
      <p data-testid="overlay-state">{{ overlay.isOpen() ? 'Terbuka' : 'Tertutup' }}</p>
    </main>
  `,
})
export class AppComponent {
  readonly overlay = inject(FincoreOverlayService);
  readonly blueprint = inject(SchematicBlueprintService);
}
```

Terakhir, berkas `app.component.spec.ts` memverifikasi dua kontrak utama dengan `TestBed` dan [Vitest](../../../05-lampiran/glosarium.md#vitest): bahwa blueprint yang dihasilkan memuat `OnPush` serta impor `vitest`, dan bahwa dialog CDK Overlay benar-benar memiliki elemen `[role="dialog"]` saat dibuka lalu mengubah `isOpen()` kembali menjadi `false` saat ditutup.

```ts
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { appConfig } from './app.config';
import { FincoreOverlayService } from './core/fincore-overlay.service';
import { SchematicBlueprintService } from './core/schematic-blueprint.service';

describe('Modul 30 · Angular CLI Schematics, Builders & CDK Overlay', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('menghasilkan blueprint komponen Standalone OnPush + spec Vitest dari SchematicBlueprintService', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const blueprint = TestBed.inject(SchematicBlueprintService);
    const files = blueprint.generateFeatureFiles('audit-trail');

    expect(files).toHaveLength(2);
    expect(files[0].path).toBe('src/app/features/audit-trail/audit-trail.component.ts');
    expect(files[0].content).toContain('ChangeDetectionStrategy.OnPush');
    expect(files[1].content).toContain('vitest');
  });

  it('membuka dan menutup dialog CDK Overlay dengan role="dialog" secara aman', () => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers] });
    const service = TestBed.inject(FincoreOverlayService);

    const ref = service.openConfirmDialog();
    expect(service.isOpen()).toBe(true);
    expect(ref.overlayElement.querySelector('[role="dialog"]')).not.toBeNull();

    service.close();
    expect(service.isOpen()).toBe(false);
  });
});
```

### Menjalankan dan menguji

Jalankan seluruh rangkaian instalasi, build, typecheck, unit test, dan skrip verifikasi otomatis `uji.ps1` dari dalam folder `kode/` menggunakan PowerShell:

```powershell
Set-Location .\03-angular\bagian-6-integrasi-dan-topik-khusus\30-angular-cli-schematics-custom-builders-dan-cdk-overlay\kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1` mencakup tujuh pemeriksaan lengkap (versi Node.js >= 26 & pnpm >= 10, build/typecheck/test di `kode/`, typecheck & Vitest untuk `solusi/latihan-1..4`, pengecekan header `File:`, validasi bebas BOM/byte NUL, kelengkapan berkas wajib beserta `pnpm-lock.yaml`, serta verifikasi penggunaan `@angular/cdk/overlay` dan `ComponentPortal`):

```text
=== Menguji Modul 30 Angular (Schematics, Builders & CDK Overlay) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] Schematics blueprint & CDK Overlay terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 30 Angular).
```

---

## Konvensi & best practice production

Menerapkan Schematics, custom builder, dan CDK Overlay pada kode produksi perbankan membutuhkan disiplin operasional yang lebih ketat daripada contoh minimal. Berikut panduan yang digunakan pada standar tim FinCore Portal.

- **Pisahkan logika generator dari adaptor CLI:** Simpan logika normalisasi slug, pembentukan nama kelas, dan pembuatan konten template di fungsi atau service murni yang mengembalikan daftar `{ path, content }`. Dengan demikian Anda dapat menjalankan unit test cepat di Vitest sebelum membungkusnya menjadi `Rule` `@angular-devkit/schematics` atau menjalankannya dengan flag `--dry-run`.
- **Pastikan Schematics idempoten dan aman dari penimpaan:** Selalu cek keberadaan berkas (`tree.exists(path)`) sebelum membuat berkas baru, serta sediakan skema validasi (`schema.json`) agar opsi yang salah langsung ditolak dengan pesan jelas sebelum menulis ke `Tree`. Tambahkan juga dokumentasi konvensi prefix `fc-`, aturan `BR-04` (tanpa menaruh data PII mentah di parameter route atau log console), dan standar `OnPush` langsung di template yang di-generate.
- **Prioritaskan konfigurasi deklaratif `angular.json` dibanding plugin custom:** Sebelum menulis plugin esbuild baru, pastikan kebutuhan Anda belum terpenuhi oleh opsi bawaan `@angular/build:application` seperti `budgets`, `outputHashing: "all"`, `fileReplacements`, atau `sourceMap: { scripts: true, styles: false, hidden: true }` untuk produksi (lihat [Source map](../../../05-lampiran/glosarium.md#source-map)). Setiap plugin kustom wajib tervalidasi kontraknya (`name` kebab-case unik dan `setup` berupa fungsi) dan diuji di CI.
- **Kelola data sensitif dan format lokal di dalam dialog overlay:** Dialog konfirmasi persetujuan maker-checker (`BR-01`) wajib menampilkan nominal transaksi integer Rupiah yang diformat memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` serta stempel waktu UTC ISO-8601 yang baru dikonversi ke zona waktu cabang (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`) di layer tampilan. Untuk mematuhi aturan audit trail `BR-04` dan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp), data identitas sensitif seperti NIK atau nomor rekening penuh wajib di-mask di dalam panel modal dan tidak boleh disimpan di `localStorage` maupun dicatat ke log browser saat dialog ditutup.
- **Jamin pembersihan overlay di setiap jalur keluar:** Jangan hanya memanggil `dispose()` di tombol "Tutup". Hubungkan pembersihan ke `DestroyRef.onDestroy()`, event `backdropClick()`, dan penekanan tombol `Escape` (melalui `keydownEvents()`). Bila dialog di-attach dari komponen fitur berumur pendek, Anda dapat mengaitkan penutupan otomatisnya dengan `takeUntilDestroyed()` agar navigasi route tidak meninggalkan panel melayang di atas halaman berikutnya.
- **Terapkan pengelolaan fokus menyeluruh dan uji dengan `ComponentHarness`:** Kombinasikan `role="dialog"` dan `aria-modal="true"` dengan `FocusTrap` dari `@angular/cdk/a11y`, simpan elemen pemicu (`document.activeElement`) sebelum membuka overlay, lalu kembalikan fokus setelah `dispose()`. Saat menulis pengujian komponen kompleks, pertimbangkan abstraksi [ComponentHarness](../../../05-lampiran/glosarium.md#component-harness) atau query berdasarkan peran ARIA agar test tetap tangguh terhadap perubahan class CSS internal.

> [!IMPORTANT]
> **Di production:** Jangan pernah menggunakan `scrollStrategies.noop()` untuk dialog konfirmasi transaksi kritis (`BR-01`) atau membiarkan `OverlayRef` terbuka melewati navigasi route maupun sesi logout. Saat sesi berakhir karena timeout keamanan atau pencabutan token di `auth.fincore.test`, layanan overlay global wajib menjalankan `disposeAll()` untuk menyapu seluruh panel dialog dari DOM agar data nasabah (PII sesuai `BR-04`) tidak tertinggal di layar operator cabang.

---

## Kesalahan umum (anti-pattern)

### 1. Memanggil `ref.detach()` atau menyembunyikan CSS alih-alih `ref.dispose()`

Banyak developer menutup modal hanya dengan menyembunyikan class CSS atau memanggil `detach()` pada `OverlayRef` dengan anggapan performa akan lebih cepat jika elemen dipakai ulang.

```ts
// Salah: hanya melepas konten portal atau menyembunyikan elemen tanpa menghancurkan OverlayRef
closeDialog(ref: OverlayRef): void {
  ref.detach();
  ref.overlayElement.classList.add('is-hidden');
}
```

**Akibatnya:** Setiap kali petugas membuka detail transaksi baru, elemen `.cdk-overlay-pane` kosong beserta backdrop dan subscription internalnya menumpuk di dalam `cdk-overlay-container` pada `document.body`. Dalam sesi kerja operasional delapan jam penuh di cabang, ratusan node DOM yatim akan menghabiskan memori browser, memblokir klik di area layar tertentu, dan memperlambat interaksi (memperburuk INP).

```ts
// Benar: hancurkan OverlayRef sepenuhnya dan bersihkan referensi agar GC bekerja
closeDialog(): void {
  if (this.activeRef) {
    this.activeRef.dispose();
    this.activeRef = null;
  }
  this.isOpen.set(false);
}
```

### 2. Mengandalkan `z-index: 9999` manual dan me-render modal di dalam card `overflow: hidden`

Ketika modal ditulis langsung sebagai `<div>` di dalam komponen tabel atau kartu ringkasan CIF, developer biasanya berusaha mengalahkan header atau sidebar dengan menaikkan `z-index` secara acak.

```css
/* Salah: perang z-index di dalam stacking context lokal */
.modal-konfirmasi {
  position: fixed;
  z-index: 999999;
}
```

**Akibatnya:** Begitu salah satu leluhur komponen memiliki properti `transform`, `filter`, atau `opacity < 1`, browser membentuk [stacking context](../../../05-lampiran/glosarium.md#stacking-context) baru sehingga `z-index: 999999` hanya berlaku *di dalam* kartu itu saja. Dialog tetap terpotong oleh batas `overflow: hidden` atau tertutup drawer lain yang berada di atasnya.

```ts
// Benar: serahkan penempatan ke CDK OverlayContainer dan hitung z-index secara deterministik
const zIndex = 1000 + Math.max(0, activeCount) * 10;
const ref = this.overlay.create({
  hasBackdrop: true,
  scrollStrategy: this.overlay.scrollStrategies.block(),
  positionStrategy: this.overlay.position().global().centerHorizontally().centerVertically(),
});
ref.overlayElement.style.zIndex = String(zIndex);
```

### 3. Menyimpan status overlay di boolean biasa pada aplikasi Zoneless

Kode migrasi dari Angular klasik sering menyisakan properti boolean biasa di dalam service yang dipakai langsung oleh template `OnPush`.

```ts
// Salah: boolean biasa tidak memberi tahu Angular Zoneless bahwa template perlu diperbarui
@Injectable({ providedIn: 'root' })
export class LegacyDialogService {
  isOpen = false;

  markClosed(): void {
    this.isOpen = false;
  }
}
```

**Akibatnya:** Di Angular 22 dengan `provideZonelessChangeDetection()`, perubahan properti biasa dari timer, `backdropClick()`, atau callback jaringan tidak memicu change detection. Indikator status di UI tetap tertulis "Terbuka" padahal panel dialognya sudah lama hilang dari layar.

```ts
// Benar: gunakan Signal agar template OnPush selalu reaktif di mode Zoneless
@Injectable({ providedIn: 'root' })
export class ModernDialogService {
  readonly isOpen = signal(false);

  markClosed(): void {
    this.isOpen.set(false);
  }
}
```

### 4. Menggunakan nama plugin esbuild tidak valid dan menulis schematic yang langsung memutasi disk

Menyusun custom builder tanpa validasi kontrak plugin atau menjalankan `fs.writeFileSync` langsung di generator internal membuat kegagalan baru terasa jauh setelah perubahan masuk ke branch utama.

```ts
// Salah: nama plugin melanggar kebab-case dan setup bukan fungsi; generator menulis langsung
export const badPlugin = { name: 'Fincore Banner Plugin!', setup: null };
```

**Akibatnya:** Build `@angular/build:application` gagal di tahap resolusi plugin dengan pesan yang membingungkan squad lain. Sementara pada schematic yang langsung menulis ke disk, kegagalan di tengah proses meninggalkan berkas setengah jadi tanpa mekanisme `--dry-run`.

```ts
// Benar: validasi kontrak plugin kebab-case + fungsi setup, dan hasilkan daftar berkas murni dulu
export const validPlugin = {
  name: 'fincore-banner-plugin',
  setup: () => {},
};
```

> [!WARNING]
> **Jebakan:** Di lingkungan pengembangan dengan `jsdom` atau pengujian unit Vitest, CDK `OverlayContainer` tetap menempelkan elemen ke `document.body` lintas test apabila `OverlayRef` tidak di-`dispose()` di akhir test. Selalu bersihkan overlay di blok `afterEach()` (atau lewat method `close()` layanan) bersama `TestBed.resetTestingModule()` agar assertion `querySelector('[role="dialog"]')` pada test berikutnya tidak secara keliru membaca sisa DOM dari test sebelumnya.

---

## Di dunia nyata

Bayangkan tim platform frontend di **FinCore Portal** (`portal.fincore.test`), sebuah portal operasional core banking dan ERP internal yang melayani kantor cabang di tiga zona waktu sekaligus: WIB (`Asia/Jakarta`), WITA (`Asia/Makassar`), dan WIT (`Asia/Jayapura`). Ada enam squad fitur yang berjalan paralel—mengelola profil nasabah CIF, mutasi harian, pembiayaan, rekonsiliasi ERP, audit trail PII (`BR-04`), dan antrean persetujuan maker-checker (`BR-01`).

Pada fase awal pertumbuhan portal, tim mengalami dua insiden berulang. Pertama, ketika squad baru membuat fitur `kyc-audit` dengan menyalin folder lama, mereka secara tidak sengaja membawa pola `NgModule` usang dan lupa menyalakan `OnPush`, sehingga ukuran bundle melonjak melampaui peringatan `500kB` di `angular.json`. Kedua, ketika seorang checker membuka drawer ringkasan mutasi nasabah dan mengeklik tombol **Setujui Transfer**, dialog konfirmasi untuk nominal integer Rupiah besar (misalnya `Rp250.000.000` yang diformat via `Intl.NumberFormat('id-ID', ...)`) tertutup separuh oleh batas scroll tabel mutasi. Petugas bahkan sempat men-scroll halaman latar belakang hingga tidak yakin transaksi mana yang sedang mereka otorisasi.

Tim platform kemudian merapikan ketiga lapisan arsitektur seperti yang dibahas dalam modul ini:

1. **Standardisasi onboarding fitur lewat Schematics:** Setiap fitur baru seperti `audit-trail` atau `kyc-audit` diwajibkan melewati generator blueprint internal yang otomatis membuat `*.component.ts` (Standalone, `OnPush`, prefix `fc-`), `*.service.ts`, dan `*.component.spec.ts` berbasis Vitest. Review pull request tidak lagi habis untuk mengomentari format file dasar, melainkan fokus pada validasi aturan bisnis `BR-01` dan masking data sensitif `BR-04`.
2. **Pembersihan pipeline CI dengan `@angular/build:application`:** Seluruh patch Webpack lama dipensiunkan. Tim platform hanya mengizinkan plugin [esbuild](../../../05-lampiran/glosarium.md#esbuild) internal yang lolos uji kontrak `validateEsbuildPluginContract`, dan menjaga batas `initial` bundle di `angular.json` (`500kB` warning, `1MB` error) bersama output hashing untuk caching CDN aman.
3. **Lapisan overlay terpusat untuk alur maker-checker (`BR-01`):** Seluruh konfirmasi transaksi kritis—termasuk peninjauan stempel waktu `2026-12-23T04:15:00Z` yang ditampilkan dalam `Asia/Makassar` atau `Asia/Jakarta` sesuai cabang operator—wajib melalui layanan terpusat berbasis `@angular/cdk/overlay` dan `ComponentPortal`. Modal konfirmasi selalu memakai `scrollStrategies.block()`, dropdown aksi per baris tabel memakai `scrollStrategies.close()`, tooltip kode COA memakai `scrollStrategies.reposition()`, dan tumpukan dialog bertingkat dihitung deterministik mulai dari `z-index: 1000` dengan kelipatan `10`. Saat operator menekan `Escape` atau sesi kedaluwarsa di `auth.fincore.test`, `OverlayRef.dispose()` membersihkan seluruh jejak dialog dari memori dan DOM.

Hasilnya adalah penurunan nyata regresi visual modal di semua resolusi layar kantor cabang, waktu build CI yang konsisten cepat, serta standar kode lintas squad yang terjaga otomatis sejak hari pertama fitur dibuat.

---

## Latihan

Seluruh latihan berikut selaras dengan subfolder nyata di `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Setiap folder memiliki konfigurasi `package.json`, `tsconfig.json`, `src/`, serta pengujian Vitest sendiri di `test/` yang dapat Anda jalankan dengan `pnpm test`.

### 1. Generator daftar berkas schematic fitur `[Dasar]`

Buka subfolder `solusi/latihan-1/` (`src/feature-schematic.ts` dan `test/feature-schematic.test.ts`). Implementasikan fungsi `generateFeatureSchematicFiles(slug: string): string[]` yang membersihkan spasi serta mengubah huruf ke lowercase, lalu mengembalikan tiga path standar fitur FinCore secara berurutan: berkas komponen (`*.component.ts`), layanan (`*.service.ts`), dan unit test (`*.component.spec.ts`) di bawah `src/app/features/<slug>/`.

- *Kriteria selesai:* Memanggil `generateFeatureSchematicFiles('kyc-audit')` mengembalikan array persis `['src/app/features/kyc-audit/kyc-audit.component.ts', 'src/app/features/kyc-audit/kyc-audit.service.ts', 'src/app/features/kyc-audit/kyc-audit.component.spec.ts']`, dan perintah `pnpm run typecheck && pnpm test` di `solusi/latihan-1/` lulus tanpa error.

### 2. Validator kontrak plugin esbuild `[Dasar]`

Buka subfolder `solusi/latihan-2/` (`src/esbuild-plugin-contract.ts` dan `test/esbuild-plugin-contract.test.ts`). Definisikan interface `EsbuildPluginLike` dengan properti `readonly name: string` dan `readonly setup: unknown`, lalu implementasikan `validateEsbuildPluginContract(plugin: EsbuildPluginLike): boolean`. Fungsi wajib memverifikasi bahwa `name` hanya memuat huruf kecil, angka, dan tanda hubung (kebab-case `^[a-z0-9-]+$`) serta `typeof plugin.setup === 'function'`.

- *Kriteria selesai:* `validateEsbuildPluginContract({ name: 'fincore-banner', setup: () => {} })` mengembalikan `true`, sedangkan `{ name: 'Invalid Name', setup: null }` mengembalikan `false`, dan perintah `pnpm run typecheck && pnpm test` di `solusi/latihan-2/` lulus seluruhnya.

### 3. Kalkulasi `z-index` modal bertumpuk deterministik `[Menengah]`

Buka subfolder `solusi/latihan-3/` (`src/overlay-stack.ts` dan `test/overlay-stack.test.ts`). Bangun fungsi `computeOverlayStackZIndex(activeCount: number, baseZIndex = 1000): number` yang menghitung nilai `z-index` lapisan aktif secara deterministik dengan kelipatan `10` per lapisan dan melindungi perhitungan terhadap nilai `activeCount` negatif memakai `Math.max(0, activeCount)`.

- *Kriteria selesai:* `computeOverlayStackZIndex(0)` menghasilkan `1000`, `computeOverlayStackZIndex(2)` menghasilkan `1020`, nilai negatif tetap tidak turun di bawah `baseZIndex`, serta `pnpm run typecheck && pnpm test` di `solusi/latihan-3/` lulus.

### 4. Pemilihan strategi scroll CDK Overlay berdasarkan jenis panel `[Tantangan]`

Buka subfolder `solusi/latihan-4/` (`src/scroll-strategy.ts` dan `test/scroll-strategy.test.ts`). Definisikan tipe union `OverlayKind = 'modal-dialog' | 'dropdown-menu' | 'tooltip'` lalu implementasikan `selectCdkScrollStrategy(kind: OverlayKind): 'block' | 'reposition' | 'close'` untuk memilih strategi scroll yang tepat sesuai karakteristik interaksi UX perbankan: mengunci scroll untuk modal dialog konfirmasi, menutup menu dropdown saat halaman bergeser, dan mereposisi tooltip secara dinamis.

- *Kriteria selesai:* Pemanggilan `selectCdkScrollStrategy` mengembalikan `'block'` untuk `'modal-dialog'`, `'close'` untuk `'dropdown-menu'`, dan `'reposition'` untuk `'tooltip'`; seluruh uji di `solusi/latihan-4/` lulus dengan `pnpm run typecheck && pnpm test`, serta pemeriksaan menyeluruh `pwsh -NoProfile -File .\uji.ps1` dari `kode/` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 30 Angular).`.

---

## Ringkasan

- Angular CLI Schematics bekerja di atas virtual file system `Tree` dan fungsi `Rule` sehingga mendukung eksekusi `--dry-run`, menjaga sifat atomik pembuatan berkas, dan menegakkan standar fitur (`fc-`, `standalone: true`, `OnPush`, test Vitest) lintas squad.
- Memisahkan logika blueprint murni (seperti `SchematicBlueprintService`) dari adaptor `@angular-devkit/schematics` memungkinkan pengujian template dalam hitungan milidetik di Vitest.
- Angular 22 memakai builder `@angular/build:application` berbasis [esbuild](../../../05-lampiran/glosarium.md#esbuild) dan `@angular/build:dev-server` berbasis Vite, menggantikan kebutuhan patch Webpack rapuh (`@angular-builders/custom-webpack`) dengan opsi deklaratif di `angular.json` serta kontrak plugin esbuild yang ringkas (`name` kebab-case + fungsi `setup`).
- `@angular/cdk/overlay` menempelkan `ComponentPortal` ke `cdk-overlay-container` di root `document.body`, membebaskan modal dan popover dari pemotongan `overflow: hidden` maupun perang [stacking context](../../../05-lampiran/glosarium.md#stacking-context) lokal.
- Pemilihan `ScrollStrategy` harus disesuaikan jenis panel: `block()` untuk modal dialog kritis (`BR-01`), `close()` untuk dropdown menu, dan `reposition()` untuk tooltip; tumpukan modal dikelola secara deterministik (`baseZIndex + Math.max(0, activeCount) * 10`).
- Pada aplikasi [Zoneless](../../../05-lampiran/glosarium.md#zoneless), status overlay wajib disimpan dalam [Signal](../../../05-lampiran/glosarium.md#signal) dan setiap `OverlayRef` wajib diakhiri dengan `dispose()` agar tidak menimbulkan kebocoran memori maupun node DOM yatim.
- Kepatuhan aksesibilitas overlay membutuhkan minimal `role="dialog"`, `aria-modal="true"`, `aria-label`, pengelolaan [focus trap](../../../05-lampiran/glosarium.md#focus-trap), dan pengembalian fokus ke elemen pemicu saat dialog ditutup.

---

## Referensi resmi

- [Angular Docs · Authoring Schematics](https://angular.dev/tools/cli/schematics) — Panduan resmi pembuatan `Tree`, `Rule`, schema validasi, dan pengujian Angular Schematics.
- [Angular Docs · Build System Overview (`@angular/build:application`)](https://angular.dev/tools/cli/build-system-migration) — Penjelasan arsitektur builder berbasis esbuild dan Vite serta migrasi dari pipeline Webpack lama.
- [Angular CDK · Overlay Overview](https://material.angular.io/cdk/overlay/overview) — Dokumentasi resmi `Overlay`, `OverlayRef`, `ComponentPortal`, strategi posisi, dan `ScrollStrategy`.
- [Angular Docs · Zoneless Change Detection](https://angular.dev/guide/zoneless) — Panduan penggunaan `provideZonelessChangeDetection()` dan reaktivitas berbasis Signals.
- [esbuild Docs · Plugins API](https://esbuild.github.io/plugins/) — Spesifikasi resmi kontrak plugin `name` dan hook `setup(build)` pada esbuild.
- [W3C WAI-ARIA Authoring Practices · Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) — Standar resmi peran `dialog`, `aria-modal`, fokus keyboard, dan penanganan tombol `Escape`.

---

## Checkpoint capstone

- [x] Blueprint fitur terstruktur, arsitektur `@angular/build:application`, dan integrasi CDK A11y/Overlay siap dipakai di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).
- [ ] Seluruh unit test di `kode/` dan `solusi/latihan-1..4/` telah lulus verifikasi lokal menggunakan `pwsh -NoProfile -File .\uji.ps1`.
- [ ] Layanan dialog konfirmasi maker-checker (`BR-01`) dan pembersihan sesi overlay untuk data PII (`BR-04`) telah terhubung ke penanganan tombol `Escape`, `backdropClick()`, dan `DestroyRef`.

---

**Navigasi:** [← Modul 29: Migrasi Angular Klasik → Standalone/Zoneless](../29-migrasi-angular-klasik-ke-standalone-signals-dan-zoneless/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Capstone FinCore Portal →](../../capstone-fincore-portal/README.md) · [Silabus](../../../SILABUS.md)
