# Modul 12 · Performa Rendering & Pengalaman Pengguna

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±5 jam
> **Prasyarat:** Menguasai Angular Zoneless, CDK, dan SignalStore (Modul 01–11).

Modul ini membedah cara menjaga antarmuka operasional FinCore Portal tetap responsif di perangkat kerja cabang dengan mengendalikan ukuran bundle awal, jumlah node DOM aktif, dan strategi hidrasi melalui `@defer`, `@angular/cdk/scrolling`, serta `@angular/ssr` Hybrid Rendering. Pembahasan berfokus pada mental model internal [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) ([LCP](../../../05-lampiran/glosarium.md#lcp), [INP](../../../05-lampiran/glosarium.md#inp), [CLS](../../../05-lampiran/glosarium.md#cls)), disiplin [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dengan `OnPush`, dan batas keamanan data [TransferState](../../../05-lampiran/glosarium.md#transfer-state) sesuai aturan kepatuhan `BR-04`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengonfigurasi pemecahan bundle deklaratif ([Code splitting](../../../05-lampiran/glosarium.md#code-splitting)) menggunakan blok `@defer` beserta trigger (`on interaction`, `on viewport`, `on idle`, `prefetch on idle`), `@placeholder`, dan `@loading` untuk menurunkan ukuran JavaScript awal pada Angular 22.
2. Menjelaskan hubungan antara penjadwalan [Change detection](../../../05-lampiran/glosarium.md#change-detection) [Zoneless](../../../05-lampiran/glosarium.md#zoneless) + `OnPush`, kerja main thread browser, dan pencapaian ambang [INP](../../../05-lampiran/glosarium.md#inp) `<= 200 ms` tanpa kerja DOM berlebih.
3. Membuat tampilan daftar 5.000–10.000 baris mutasi rekening yang stabil dan hemat memori menggunakan `CdkVirtualScrollViewport` dan `*cdkVirtualFor` dari `@angular/cdk/scrolling` beserta `trackBy` deterministik.
4. Membedakan dan memilih strategi Hybrid Rendering `@angular/ssr` (`RenderMode.Prerender`, `RenderMode.Server`, `RenderMode.Client`), [Event replay](../../../05-lampiran/glosarium.md#event-replay), [Incremental hydration](../../../05-lampiran/glosarium.md#incremental-hydration), serta kunci [TransferState](../../../05-lampiran/glosarium.md#transfer-state) yang bebas data PII (`BR-04`).
5. Menguji transisi state blok `@defer` secara deterministik di Vitest 5 menggunakan `DeferBlockBehavior.Manual` dan `fixture.getDeferBlocks()`, sekaligus memverifikasi jumlah node DOM pada viewport virtual scroll.
6. Men-debug dan memigrasikan pola optimasi performa legacy berbasis `zone-flags.ts`, `PreloadAllModules`, serta `ChangeDetectionStrategy.Default` menuju arsitektur Angular 22 modern berbasis Signals dan `@defer`.

---

## Konsep

### Masalah yang diselesaikan

Aplikasi operasional seperti FinCore Portal menghadapi tekanan performa berbeda dari situs promosi biasa. Operator cabang membuka satu tab browser sepanjang jam kerja untuk memuat ribuan baris mutasi, memfilter data, dan sesekali membuka panel analitik risiko untuk persetujuan maker-checker (`BR-01`) di PC berspesifikasi terbatas.

Jika semua komponen di-render serentak saat pemuatan awal, dua beban terjadi bersamaan. Pertama, ukuran JavaScript awal membengkak oleh kode analitik dan audit yang belum tentu dipakai, memperlambat parsing dan eksekusi sebelum tombol utama siap diklik. Kedua, memasang 5.000–10.000 baris mutasi langsung ke DOM memicu puluhan ribu node HTML yang membebani layout recalculation dan paint saat scroll atau filter berubah.

Angular 22 mengatasinya lewat tiga lapisan yang saling melengkapi: `@defer` untuk menunda unduhan komponen non-kritis, [Virtualization](../../../05-lampiran/glosarium.md#virtualization) `@angular/cdk/scrolling` untuk membatasi node DOM aktif, dan Hybrid Rendering `@angular/ssr` untuk memilih cara penyajian awal per rute di atas fondasi [Zoneless](../../../05-lampiran/glosarium.md#zoneless) serta `OnPush`.

### Core Web Vitals untuk aplikasi operasional

Performa yang dirasakan operator diukur lewat [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) ditambah [TTFB](../../../05-lampiran/glosarium.md#ttfb) untuk rute [SSR](../../../05-lampiran/glosarium.md#ssr):

1. **[LCP](../../../05-lampiran/glosarium.md#lcp) (Largest Contentful Paint, target `<= 2,5 detik`):** Waktu hingga konten utama viewport (judul dan baris awal tabel mutasi) selesai digambar. Panel risiko yang ikut ke chunk awal langsung memperlambat LCP.
2. **[INP](../../../05-lampiran/glosarium.md#inp) (Interaction to Next Paint):** Latensi terburuk dari interaksi hingga frame visual berikutnya tergambar: `<= 200 ms` (`GOOD`), `<= 500 ms` (`NEEDS_IMPROVEMENT`), dan `> 500 ms` (`POOR`). INP terbagi menjadi *input delay*, *processing duration*, dan *presentation delay*; main thread yang tersumbat JS sinkron atau ribuan node DOM langsung merusak fase ini.
3. **[CLS](../../../05-lampiran/glosarium.md#cls) (Cumulative Layout Shift, target `<= 0,1`):** Pergeseran tata letak tak terduga saat pemuatan. Pastikan `@placeholder` mencadangkan tinggi ruang yang sepadan dan viewport virtual scroll memiliki tinggi tetap.

### Mekanisme internal Deferrable Views (`@defer`)

`@defer` adalah mekanisme [Code splitting](../../../05-lampiran/glosarium.md#code-splitting) tingkat template oleh compiler AOT Angular 22. Dependensi di dalamnya otomatis dipisahkan ke chunk lazy tanpa `import()` manual apabila dua syarat terpenuhi: seluruh komponen, directive, dan pipe bersifat **standalone**, serta tidak ikut dipakai secara eager di luar blok `@defer` pada template yang sama.

Siklus hidup blok `@defer` memiliki empat cabang deklaratif:

- **`@placeholder`:** Tampilan ringan di bundle utama sebelum trigger aktif; parameter `minimum` mencegah kedipan terlalu singkat.
- **`@loading`:** Tampilan transisi saat chunk diunduh; `(minimum 100ms)` menahan flicker di jaringan cepat, sedangkan `after` menunda spinner hingga unduhan benar-benar lambat.
- **`@error`:** Pemulihan aman bila koneksi putus atau hash chunk berubah setelah deployment baru.
- **Konten utama `@defer`:** Di-render hanya setelah trigger terpenuhi dan seluruh chunk dependensinya siap.

```mermaid
flowchart LR
    A["Initial Load FinCore"] --> B["@placeholder (Bundle Utama, 0 JS Panel Analitik)"]
    B -->|"Trigger on interaction(loadTrigger)"| C["@loading (Unduh Chunk Lazy, min 100ms)"]
    C -->|"Chunk Siap & Sukses"| D["AuditSummaryPanelComponent (Chunk Terpisah)"]
    C -->|"Gagal Unduh / Offline"| E["@error (Pesan Pemulihan & Muat Ulang)"]
    A --> F["CdkVirtualScrollViewport (Render Subset Baris Aktif)"]
```

Angular memisahkan **render trigger** (`on interaction(loadTrigger)`, `on viewport`, `on idle`, `on hover`, `on timer(2s)`, atau `when kondisi()`) dan **prefetch trigger** (unduhan di latar belakang tanpa langsung me-render). Kombinasi `on interaction(loadTrigger)` dengan `prefetch on idle` sering optimal di FinCore: bandwidth awal fokus ke tabel mutasi, chunk panel risiko diunduh saat main thread senggang, dan tombol terasa instan ketika diklik. Di Vitest, `DeferBlockBehavior.Manual` pada `TestBed` memungkinkan transisi `@placeholder -> @complete` diuji deterministik tanpa timer jaringan.

### Virtual Scrolling dengan `@angular/cdk/scrolling`

Jika `@defer` menekan ukuran JavaScript awal, [Virtualization](../../../05-lampiran/glosarium.md#virtualization) menekan jumlah node DOM. Pada layar setinggi `240px` dengan baris `40px`, hanya `6` baris yang tampak sekaligus; me-render `5.000` node `<div>` hanya membuang memori untuk `4.994` baris di luar pandang.

`CdkVirtualScrollViewport` dan `*cdkVirtualFor` membuat spacer tiruan setinggi `totalItems * itemSize` (`5.000 * 40px = 200.000px`) agar scrollbar native akurat, sementara DOM hanya memuat irisan baris di dekat posisi scroll ditambah penyangga *overscan*. Saat operator menggulir, CDK menggeser wrapper konten dengan `transform: translateY(...)` dan mendaur ulang node baris.

```mermaid
flowchart TD
    A["Dataset rows() = 5.000 Mutasi (200.000px Virtual Height)"] --> B["CdkVirtualScrollViewport (Tinggi Tetap 240px)"]
    B --> C["Hitung Indeks Terlihat (scrollTop / itemSize 40px)"]
    C --> D["Tambahkan Overscan Buffer (Atas & Bawah)"]
    D --> E["Render Subset Baris di DOM (±10–20 Elemen Aktif)"]
    E --> F["Geser Content Wrapper via CSS transform: translateY"]
```

Matematika jendela slice inilah yang nantinya Anda implementasikan ulang pada Latihan 1:

- `firstVisible = Math.floor(Math.max(0, scrollTopPx) / itemHeightPx)`
- `visibleCount = Math.ceil(viewportHeightPx / itemHeightPx)`
- `startIndex = Math.max(0, firstVisible - overscan)`
- `endIndex = Math.min(totalItems, firstVisible + visibleCount + overscan)`

Contoh konkret: `scrollTopPx = 400`, `viewportHeightPx = 240`, `itemHeightPx = 40`, `totalItems = 10000`, dan `overscan = 2` menghasilkan jendela `[8, 18)` — hanya `10` elemen DOM dari `10.000` baris (`O(viewport)` konstan, bukan `O(N)`). Pastikan dua hal wajib: gunakan tinggi baris tetap (`itemSize="40"`) agar posisi scroll dihitung `O(1)`, serta pasang `trackBy: trackById` agar pembaruan array tidak menghancurkan ulang node baris yang sama. Karena `Ctrl+F` browser tidak menjangkau baris di luar viewport, selalu pasangkan virtual scroll dengan input pencarian atau filter berbasis Signal/server.

### Zoneless, `OnPush`, dan anggaran rendering INP

Pada mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) (`provideZonelessChangeDetection()`), `Zone.js` dihapus sehingga ukuran bundle menyusut dan event scroll tidak lagi memicu change detection global. Bersama `ChangeDetectionStrategy.OnPush`, Angular hanya memeriksa subtree ketika Signal berubah, event template aktif, `AsyncPipe` memancarkan nilai, atau `markForCheck()` dipanggil. Agar *processing duration* tetap di bawah `200 ms`, taruh data turunan di `computed()`, hindari layout thrashing (membaca `offsetHeight` lalu menulis `style` dalam loop), dan pindahkan ekspor atau filter puluhan ribu baris ke Web Worker bila diperlukan.

### Hybrid Rendering `@angular/ssr`, `TransferState`, dan Incremental Hydration

Hybrid Rendering `@angular/ssr` di Angular 22 memungkinkan satu aplikasi menetapkan mode render berbeda per rute:

1. **`RenderMode.Prerender`:** HTML di-generate saat build untuk [TTFB](../../../05-lampiran/glosarium.md#ttfb) tercepat pada halaman statis (`/panduan`, `/login`).
2. **`RenderMode.Server`:** HTML di-render per request ([SSR](../../../05-lampiran/glosarium.md#ssr)) untuk rute publik dinamis (`/kurs-publik/usd`).
3. **`RenderMode.Client`:** Rendering penuh di browser setelah autentikasi; wajib untuk rute sensitif seperti `/transfer`, persetujuan maker-checker (`BR-01`), dan detail nasabah CIF (`BR-04`) guna mencegah kebocoran data lintas-sesi.

```mermaid
flowchart LR
    A["Request Masuk FinCore"] --> B{"Kebijakan RenderMode per Rute"}
    B -->|"/panduan, /login"| C["RenderMode.Prerender (HTML Statis CDN)"]
    B -->|"/kurs-publik/*"| D["RenderMode.Server (SSR + TransferState Bebas PII)"]
    B -->|"/transfer, /cif/*"| E["RenderMode.Client (CSR di Belakang Autentikasi)"]
    D --> F["withEventReplay() + withIncrementalHydration()"]
    F --> G["Hydrate Blok @defer Saat Interaksi"]
```

Pada rute `RenderMode.Server`, tiga mekanisme menjaga transisi ke browser tetap cepat dan aman:

- **[TransferState](../../../05-lampiran/glosarium.md#transfer-state):** Menyimpan hasil API publik dari server ke tag `<script>` HTML agar browser tidak melakukan *double fetch* saat [Hydration](../../../05-lampiran/glosarium.md#hydration). Karena tercetak terbuka di HTML, kunci dan payloadnya wajib bebas PII seperti NIK 16 digit (`BR-04`).
- **[Event replay](../../../05-lampiran/glosarium.md#event-replay) (`withEventReplay()`):** Merekam klik pengguna sebelum JS selesai di-hydrate dan memutar ulang setelah komponen siap.
- **[Incremental hydration](../../../05-lampiran/glosarium.md#incremental-hydration) (`withIncrementalHydration()`):** Menunda unduhan JS dan hidrasi blok `@defer (hydrate on interaction)` sampai dibutuhkan.

### Matriks trade-off strategi optimasi

Setiap teknik memiliki biaya rekayasa dan batas penggunaan yang jelas. Gunakan tabel berikut sebagai panduan pengambilan keputusan arsitektural di FinCore Portal:

| Strategi | Masalah Utama yang Diatasi | Dampak Utama ke Core Web Vitals | Kapan Tepat Dipakai | Biaya & Risiko yang Perlu Diwaspadai |
| --- | --- | --- | --- | --- |
| `@defer (on interaction; prefetch on idle)` | Bundle awal terlalu besar akibat komponen sekunder | Menurunkan LCP dan JS parse time; menjaga INP rendah | Panel analitik risiko, dialog ekspor, tab jarang dibuka | Memerlukan placeholder setinggi konten agar tidak memicu CLS; perlu `@error` fallback |
| `CdkVirtualScrollViewport` (`*cdkVirtualFor`) | Ribuan node DOM memperlambat scroll dan memori browser | Menekan INP dan pemakaian RAM secara drastis | Daftar mutasi 5.000–10.000 baris dengan tinggi seragam | `Ctrl+F` browser tidak menjangkau baris di luar viewport; wajib filter server/Signal & `trackBy` |
| `RenderMode.Prerender` | TTFB tinggi untuk halaman statis yang jarang berubah | LCP dan TTFB terbaik | `/panduan`, `/login`, dokumentasi publik | Tidak cocok untuk data dinamis per pengguna; butuh rebuild saat konten statis berubah |
| `RenderMode.Server` + `TransferState` | Tampilan awal lambat dan double fetch pada rute publik dinamis | Mempercepat LCP tanpa flash kosong | `/kurs-publik/*`, katalog informasi publik | Membebani CPU server; wajib disiplin bebas PII (`BR-04`) pada `TransferState` |
| `RenderMode.Client` | Risiko cache leakage dan overhead SSR pada rute sensitif | Menjaga keamanan sesi & beban server rendah | `/transfer`, `/cif/*`, antrean maker-checker (`BR-01`) | Pengguna perlu menunggu JS bootstrap sebelum layar penuh tampil (diatasi bundle ramping) |
| `withIncrementalHydration()` + `withEventReplay()` | Biaya CPU hidrasi penuh di halaman SSR kompleks | Menjaga INP saat transisi hidrasi; klik awal tidak hilang | Halaman SSR publik dengan beberapa widget interaktif | Kompleksitas konfigurasi dan pengujian skenario hidrasi lebih tinggi |

### Legacy Bridge Note

Apabila Anda memelihara project Angular lama yang masih berjalan di atas `Zone.js`, `NgModule`, `ChangeDetectionStrategy.Default`, atau arsitektur NgRx Store klasik (`Action`/`Reducer`/`Effect`) dengan `BehaviorSubject` di setiap layanan, pola tuning performa yang biasa ditemui akan sangat berbeda dengan pendekatan di atas:

- **`zone-flags.ts` dan patch manual:** Di era `Zone.js`, tim performa sering menambahkan berkas `src/zone-flags.ts` berisi `(window as any).__Zone_disable_requestAnimationFrame = true;` atau `__zone_symbol__UNPATCHED_EVENTS = ['scroll', 'mousemove']` agar event scroll tidak memicu pemeriksaan change detection di seluruh pohon komponen. Di Angular 22 [Zoneless](../../../05-lampiran/glosarium.md#zoneless), `Zone.js` sudah tidak dipasang sama sekali, sehingga `zone-flags.ts` tidak lagi relevan dan dapat dihapus saat migrasi selesai.
- **`PreloadAllModules` di `RouterModule.forRoot(...)`:** Project berbasis `NgModule` kerap mengaktifkan strategi preloading agresif yang diam-diam mengunduh seluruh feature module lazy tepat setelah startup. Pada perangkat cabang ber-bandwidth terbatas, ini justru menyaingi permintaan data API mutasi utama dan memperburuk utilisasi jaringan. Di Angular 22, kita lebih memilih `@defer (on interaction; prefetch on idle)` atau custom route preloading yang selektif.
- **`ChangeDetectionStrategy.Default` dan `BehaviorSubject` massal:** Ketika setiap layanan menyebarkan state lewat `BehaviorSubject` dan komponen masih memakai `Default`, satu perubahan kecil di state global NgRx dapat memaksa evaluasi ulang ribuan template binding yang tidak relevan—termasuk baris tabel yang belum divirtualisasi. Langkah migrasi bertahap yang paling aman adalah: (1) mengisolasi tabel panjang dengan `CdkVirtualScrollViewport` dan `trackBy`, (2) mengonversi komponen daun menjadi standalone + `OnPush` + Signals, (3) mengekstrak panel sekunder non-kritis ke dalam `@defer`, dan (4) melepas ketergantungan `Zone.js` serta `zone-flags.ts` secara permanen setelah seluruh komponen inti lulus tes Vitest dalam mode Zoneless.

---

## Praktik

Pada bagian ini kita menelusuri implementasi nyata di folder `./kode/` yang menggabungkan [Zoneless](../../../05-lampiran/glosarium.md#zoneless), `@defer (on interaction)`, dan `CdkVirtualScrollViewport` untuk 5.000 baris mutasi FinCore, lalu memverifikasinya menggunakan `ng build`, `tsc --noEmit`, Vitest 5, serta skrip otomatis `uji.ps1`.

### Langkah 1 · Memeriksa konfigurasi paket, build budget, dan TypeScript strict

Perhatikan bagaimana `./kode/package.json` menggunakan Angular `22.3.3` bersama `@angular/cdk`, TypeScript `6.0.3`, dan Vitest `5.1.2` tanpa mencantumkan `zone.js` sama sekali di daftar dependencies.

```json
// File: package.json
{
  "name": "fincore-m12-perf-defer-virtual",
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
    "@angular/cdk": "22.3.3",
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

Selanjutnya, `./kode/angular.json` memasang [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) ketat untuk konfigurasi `production`: peringatan muncul jika bundle awal menembus `500kB`, dan build gagal apabila melewati `1MB`. Konfigurasi `test` memakai builder `@angular/build:unit-test` yang menjalankan Vitest 5 secara native.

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
    "fincore-m12": {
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
              "buildTarget": "fincore-m12:build:production"
            },
            "development": {
              "buildTarget": "fincore-m12:build:development"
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

### Langkah 2 · Bootstrap aplikasi dalam mode Zoneless

File `src/main.ts` memanggil `bootstrapApplication` dengan `appConfig`, sementara `src/app/app.config.ts` secara eksplisit mendaftarkan `provideZonelessChangeDetection()`. Langkah ini menegaskan bahwa seluruh penjadwalan update UI bersandar penuh pada Signals dan penandaan view lokal, bukan monkey-patching `Zone.js`.

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => {
  console.error('Gagal bootstrap FinCore M12:', err);
});
```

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

### Langkah 3 · Memisahkan panel analitik berat ke komponen standalone lazy

Komponen `AuditSummaryPanelComponent` didesain ringan, berdiri sendiri (`standalone` secara default di Angular 22), memakai `ChangeDetectionStrategy.OnPush`, dan menerima data melalui Signal input `input.required<number>()`. Karena seluruh referensi template-nya nanti berada murni di dalam blok `@defer`, bundler otomatis menempatkannya di chunk terpisah dari bundle awal. Perhatikan pula penggunaan entitas HTML `&#64;defer` di dalam template agar karakter `@` tidak ditafsirkan sebagai control flow Angular.

```ts
// File: src/app/audit-summary-panel.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fc-audit-summary-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section data-testid="audit-panel">
      <h3>Panel Analitik Risiko Mutasi (Lazy via &#64;defer)</h3>
      <p>Total baris terpantau: {{ totalRows() }}</p>
    </section>
  `,
})
export class AuditSummaryPanelComponent {
  readonly totalRows = input.required<number>();
}
```

### Langkah 4 · Merangkai `@defer (on interaction)` dan `CdkVirtualScrollViewport`

File `src/app/app.component.ts` menggabungkan kedua teknik optimasi utama di satu tampilan:

- Tombol `<button type="button" #loadTrigger>` berperan sebagai pemicu eksplisit blok `@defer (on interaction(loadTrigger))`. Sebelum operator berinteraksi, browser hanya menampilkan `@placeholder` tanpa mengunduh chunk `AuditSummaryPanelComponent`. Saat diklik, `@loading (minimum 100ms)` menjaga transisi visual tidak berkedip tajam.
- Komponen `<cdk-virtual-scroll-viewport itemSize="40" class="fc-viewport">` merangkum `5.000` baris mutasi yang disimpan di dalam `signal<readonly LedgerRow[]>(...)`. Directive `*cdkVirtualFor="let row of rows(); trackBy: trackById"` memastikan hanya subset baris di sekitar area pandang yang dipasang ke DOM dengan identitas baris stabil berdasarkan `item.id`.

```ts
// File: src/app/app.component.ts
import { ScrollingModule } from '@angular/cdk/scrolling';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AuditSummaryPanelComponent } from './audit-summary-panel.component';

export interface LedgerRow {
  readonly id: string;
  readonly amountIdr: number;
}

@Component({
  selector: 'fc-root',
  imports: [ScrollingModule, AuditSummaryPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M12 · &#64;defer &amp; CDK Virtual Scrolling</h1>

      <button type="button" #loadTrigger>Tampilkan Analitik Risiko</button>

      @defer (on interaction(loadTrigger)) {
        <fc-audit-summary-panel [totalRows]="rows().length" />
      } @placeholder {
        <p data-testid="audit-placeholder">
          Panel analitik ditunda hingga interaksi operator.
        </p>
      } @loading (minimum 100ms) {
        <p data-testid="audit-loading">Memuat panel analitik...</p>
      }

      <cdk-virtual-scroll-viewport itemSize="40" class="fc-viewport">
        <div
          *cdkVirtualFor="let row of rows(); trackBy: trackById"
          class="fc-row"
          data-testid="virtual-row"
        >
          {{ row.id }} · Rp {{ row.amountIdr }}
        </div>
      </cdk-virtual-scroll-viewport>
    </main>
  `,
})
export class AppComponent {
  readonly rows = signal<readonly LedgerRow[]>(
    Array.from({ length: 5000 }, (_, i) => ({
      id: `MUT-${i + 1}`,
      amountIdr: (i + 1) * 10000,
    }))
  );

  trackById(_index: number, item: LedgerRow): string {
    return item.id;
  }
}
```

### Langkah 5 · Menetapkan dimensi viewport dan tinggi baris yang selaras

Syarat mutlak agar `CdkVirtualScrollViewport` bekerja tanpa rusak adalah kesesuaian antara nilai `itemSize="40"` di template dan tinggi nyata CSS `.fc-row` serta tinggi container `.fc-viewport` di `src/styles.css`. Jika `.fc-viewport` tidak diberi tinggi eksplisit, viewport akan menciut ke `0px` dan tidak me-render baris apa pun. Di sisi lain, `src/index.html` tetap ramping dengan host `<fc-root></fc-root>`.

```css
/* File: src/styles.css */
:root {
  font-family: system-ui, -apple-system, sans-serif;
}

.fc-viewport {
  height: 240px;
  width: 100%;
  border: 1px solid #cbd5e1;
}

.fc-row {
  height: 40px;
  display: flex;
  align-items: center;
  padding: 0 0.75rem;
}
```

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore M12 · @defer &amp; CDK Virtual Scrolling</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <fc-root></fc-root>
  </body>
</html>
```

### Langkah 6 · Menguji transisi `@defer` dan efisiensi DOM di Vitest 5

Lingkungan uji headless `jsdom` tidak menyediakan `ResizeObserver` bawaan browser yang dibutuhkan `@angular/cdk/scrolling`. Oleh karena itu, `src/app/app.component.spec.ts` mendaftarkan polyfill `ResizeObserver` minimalis di awal berkas. Pada `TestBed.configureTestingModule`, kita mengaktifkan `deferBlockBehavior: DeferBlockBehavior.Manual` bersama `provideZonelessChangeDetection()` agar pengujian dapat memastikan dua kontrak krusial secara deterministik:

1. Sebelum trigger selesai, elemen `[data-testid="audit-placeholder"]` tampil dan `[data-testid="audit-panel"]` belum ada di DOM. Setelah `deferBlocks[0]!.render(DeferBlockState.Complete)` dan `fixture.whenStable()`, barulah panel muncul menampilkan angka `5000`.
2. Jumlah node `[data-testid="virtual-row"]` yang ter-render di DOM secara nyata jauh lebih sedikit dari `5000` baris dataset.

```ts
// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import {
  DeferBlockBehavior,
  DeferBlockState,
  TestBed,
} from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

describe('Modul 12 · @defer & CDK Virtual Scrolling', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('menunda render panel analitik via @defer dan hanya me-render subset baris pada virtual scroll', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('[data-testid="audit-placeholder"]')
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('[data-testid="audit-panel"]')
    ).toBeNull();

    const deferBlocks = await fixture.getDeferBlocks();
    expect(deferBlocks.length).toBe(1);
    await deferBlocks[0]!.render(DeferBlockState.Complete);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="audit-panel"]')
        ?.textContent
    ).toContain('5000');

    const renderedRows = fixture.nativeElement.querySelectorAll(
      '[data-testid="virtual-row"]'
    );
    expect(renderedRows.length).toBeLessThan(5000);
  });
});
```

### Menjalankan dan menguji

Buka terminal PowerShell di direktori `./kode/` lalu jalankan seluruh rangkaian instalasi, build production, typecheck, unit test Vitest, dan skrip validasi menyeluruh `uji.ps1`:

```powershell
Set-Location .\kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` memverifikasi tujuh aspek sekaligus, mulai dari versi Node.js (`>= 26`) dan pnpm (`>= 10`), build dan test pada `kode/`, seluruh test pada `solusi/latihan-1..4`, header `File:` di tiap berkas kode, kebersihan byte NUL/BOM, kelengkapan berkas wajib, hingga keberadaan `@defer` dan `cdk-virtual-scroll-viewport`. Keluaran yang diharapkan tampak seperti berikut:

```text
=== Menguji Modul 12 Angular (@defer & CDK Virtual Scrolling) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] @defer & CDK Virtual Scrolling terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 12 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menganggap optimasi performa sebagai langkah tambalan setelah aplikasi selesai di-build. Tegakkan [Bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) otomatis di pipeline CI (`angular.json` dengan `maximumWarning: "500kB"` dan `maximumError: "1MB"`), pantau persentil p75 [INP](../../../05-lampiran/glosarium.md#inp) dan [LCP](../../../05-lampiran/glosarium.md#lcp) melalui Real User Monitoring (RUM) dari browser cabang nyata, serta perlakukan keamanan data pada `TransferState` setara ketatnya dengan endpoint API produksi (`BR-04`).

Beberapa konvensi operasional yang wajib diikuti saat membawa pola Modul 12 ke FinCore Portal produksi:

1. **Disiplin pemformatan nominal Rupiah tanpa biaya render berlebih:** Pada contoh minimalis `src/app/app.component.ts`, nominal ditampilkan sebagai angka mentah agar struktur virtual scroll mudah dibaca. Di kode produksi FinCore, simpan seluruh nilai uang sebagai integer Rupiah (`amountIdr: number`) dan format menggunakan satu instance `Intl.NumberFormat('id-ID', ...)` yang di-reuse di luar fungsi render per baris:

   ```ts
   const idrFormatter = new Intl.NumberFormat('id-ID', {
     style: 'currency',
     currency: 'IDR',
     maximumFractionDigits: 0,
   });

   export function formatRupiah(amountIdr: number): string {
     return idrFormatter.format(amountIdr);
   }
   ```

   Membuat `new Intl.NumberFormat(...)` berulang kali di dalam setiap baris tabel yang sedang di-scroll dapat membuang ratusan milidetik CPU. Mengangkat instance formatter ke tingkat modul menjamin pemformatan tetap konsisten sekaligus ringan.

2. **Hindari CLS pada `@placeholder` dan sediakan `@error` yang actionable:** Berikan `min-height` atau kerangka skeleton pada `@placeholder` agar ketika panel analitik selesai dimuat, tabel mutasi di bawahnya tidak melompat secara mengejutkan. Selalu tambahkan blok `@error` pada blok `@defer` produksi karena pengguna di cabang bisa saja masih membuka tab versi lama saat deployment baru di `portal.fincore.test` baru saja mengganti hash chunk JavaScript.

3. **Jaga konsistensi ukuran baris dan aksesibilitas viewport virtual:** Bila Anda memakai strategi tinggi tetap `itemSize="40"`, kunci juga `height: 40px` serta `overflow: hidden; white-space: nowrap; text-overflow: ellipsis;` di CSS agar satu deskripsi transaksi panjang tidak mendorong tinggi baris menjadi `60px` dan merusak kalkulasi scroll offset. Pastikan tombol pemicu `#loadTrigger` memiliki fokus keyboard yang jelas dan kelola perpindahan fokus secara sopan saat konten `@defer` muncul sehingga operator pengguna pembaca layar langsung mengetahui panel analitik telah siap.

4. **Terapkan prinsip *zero-PII* pada kunci dan isi `TransferState`:** Seluruh rute SSR publik seperti `/kurs-publik/*` harus membatasi cache key dengan format terstruktur bebas identitas pribadi (misalnya `fincore:kurs:USD`). Data pribadi seperti NIK 16 digit, nomor CIF, atau payload maker-checker (`BR-01`) tidak boleh di-serialize ke HTML SSR maupun disimpan pada `TransferState` karena skrip inline HTML dapat ikut terekam dalam logging proxy, cache CDN, atau tangkapan layar audit.

5. **Gunakan pembaruan `signal` yang immutable dan terbatasi:** Ketika aliran data real-time memperbarui daftar mutasi di dalam `CdkVirtualScrollViewport`, hindari memutasi array di tempat. Kembalikan array baru (atau batasi panjang buffer sesuai jendela kerja Modul 11) dan selalu sediakan `trackBy` berbasis ID unik transaksi agar CDK tidak membuang view yang tidak berubah.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Mengoptimalkan ukuran bundle memakai `@defer` tetapi lupa memeriksa grafik chunk hasil `ng build`, atau memasang `CdkVirtualScrollViewport` tanpa memvalidasi jumlah node DOM aktual di tes otomatis. Tanpa verifikasi build dan pengujian DOM nyata, komponen berat sangat mudah diam-diam bocor kembali ke bundle awal sehingga seluruh usaha optimasi tidak memberikan dampak sedikit pun di perangkat pengguna.

### 1. Komponen di dalam `@defer` ikut dipakai secara eager

Kesalahan paling sering terjadi saat memigrasikan dashboard lama adalah menaruh komponen berat di dalam blok `@defer`, tetapi di tempat lain dalam file komponen yang sama masih ada pemanggilan langsung, referensi class di helper runtime, atau impor barrel file yang menyeret modul berat ke bundle utama.

```ts
// SALAH: Panel analitik masih di-render langsung di luar @defer
@Component({
  imports: [AuditSummaryPanelComponent],
  template: `
    <fc-audit-summary-panel [totalRows]="rows().length" />
    @defer (on interaction) {
      <fc-audit-summary-panel [totalRows]="rows().length" />
    }
  `,
})
export class BadDashboardComponent {}
```

**Akibatnya:** Compiler Angular tidak dapat melakukan [Code splitting](../../../05-lampiran/glosarium.md#code-splitting) terhadap `AuditSummaryPanelComponent` karena dibutuhkan secara sinkron sejak render pertama. Ukuran bundle awal tetap membengkak, LCP memburuk, dan `@defer` kehilangan manfaat utamanya.

```ts
// BENAR: Komponen hanya muncul di dalam blok @defer beserta placeholder & error
@Component({
  imports: [AuditSummaryPanelComponent],
  template: `
    <button type="button" #loadBtn>Tampilkan Analitik</button>
    @defer (on interaction(loadBtn); prefetch on idle) {
      <fc-audit-summary-panel [totalRows]="rows().length" />
    } @placeholder {
      <p style="min-height: 72px">Analitik risiko siap dimuat saat dibutuhkan.</p>
    } @loading (minimum 100ms) {
      <p style="min-height: 72px">Memuat panel analitik...</p>
    } @error {
      <p>Gagal memuat panel analitik. Muat ulang halaman untuk mencoba kembali.</p>
    }
  `,
})
export class GoodDashboardComponent {}
```

### 2. Memasang `cdk-virtual-scroll-viewport` tanpa tinggi tetap atau tanpa `trackBy`

Banyak pengembang memindahkan `*ngFor` / `@for` langsung ke `*cdkVirtualFor` tanpa menetapkan tinggi container viewport maupun `trackBy` stabil.

```ts
// SALAH: Viewport tidak punya class tinggi tetap dan tanpa trackBy
@Component({
  imports: [ScrollingModule],
  template: `
    <cdk-virtual-scroll-viewport itemSize="40">
      <div *cdkVirtualFor="let row of rows()">
        {{ row.id }}
      </div>
    </cdk-virtual-scroll-viewport>
  `,
})
export class BadListComponent {}
```

**Akibatnya:** Tanpa tinggi eksplisit pada host viewport (`height: 240px` atau `height: 100%` di dalam flex container terukur), viewport menciut menjadi `0px` sehingga daftar mutasi tampak kosong di layar. Tanpa `trackBy`, setiap kali Signal `rows()` diganti array baru, Angular berisiko menghancurkan dan membuat ulang node DOM baris secara berlebihan sehingga memicu jitter scroll dan lonjakan INP.

```ts
// BENAR: Dimensi viewport dan baris eksplisit, ditambah trackBy berbasis ID stabil
@Component({
  imports: [ScrollingModule],
  template: `
    <cdk-virtual-scroll-viewport itemSize="40" class="fc-viewport">
      <div
        *cdkVirtualFor="let row of rows(); trackBy: trackById"
        class="fc-row"
      >
        {{ row.id }}
      </div>
    </cdk-virtual-scroll-viewport>
  `,
})
export class GoodListComponent {
  trackById(_index: number, item: { readonly id: string }): string {
    return item.id;
  }
}
```

### 3. Menyematkan PII ke kunci atau payload `TransferState` pada rute SSR

Saat mengaktifkan `RenderMode.Server` pada aplikasi perbankan, tim kadang membangun kunci `TransferState` langsung dari identifier pengguna seperti NIK 16 digit agar cache terlihat unik per nasabah.

```ts
// SALAH: NIK 16 digit ikut tertulis terbuka pada HTML hasil SSR (melanggar BR-04)
const key = `fincore:cif:${nikNasabah}`; // misalnya fincore:cif:3171000000000001
```

**Akibatnya:** Seluruh isi kunci dan nilai `TransferState` dicetak ke tag `<script>` di dalam dokumen HTML respons server. Hal ini melanggar kebijakan perlindungan data pribadi (`BR-04`), berpotensi terekam oleh proxy/CDN perantara, dan membuka risiko kebocoran identitas nasabah lewat *view source* maupun alat inspeksi jaringan.

```ts
// BENAR: Validasi dan tolak pola NIK 16 digit, serta batasi SSR hanya untuk data publik
export function createSafeTransferKey(scope: string, entityId: string): string {
  if (/\b\d{16}\b/.test(entityId)) {
    throw new Error('BR-04: Dilarang menyematkan NIK 16 digit ke TransferState key.');
  }
  return `fincore:${scope.trim().toLowerCase()}:${entityId.trim().toUpperCase()}`;
}
```

### 4. Menginstansiasi formatter berat atau menyaring ribuan baris di dalam template

Dalam aplikasi berbasis Signal, godaan umum adalah menaruh helper formatting mahal atau filter array langsung di dalam expression template baris virtual scroll.

```ts
// SALAH: Membuat instance formatter baru setiap kali baris di-render atau di-scroll
formatCell(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
```

**Akibatnya:** Saat operator melakukan scroll cepat melintasi ratusan baris, ratusan objek `Intl.NumberFormat` dibuat dan dibuang kembali oleh garbage collector. Main thread sibuk melakukan alokasi objek sehingga menyebabkan frame drop dan kenaikan *presentation delay* pada metrik INP.

```ts
// BENAR: Simpan satu instance Intl.NumberFormat pada level modul dan memoize data lewat computed()
const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

function formatCell(amount: number): string {
  return idrFormatter.format(amount);
}
```

---

## Di dunia nyata

Di lingkungan operasional perbankan internal seperti FinCore Portal (`portal.fincore.test`), performa frontend bukan sekadar skor kosmetik di alat benchmark. Tim layanan nasabah dan verifikasi cabang sering menjalankan browser bersama aplikasi desktop inti lainnya di komputer dengan RAM terbatas dan prosesor generasi lama. Skenario harian paling berat terjadi pada jam sibuk penutupan kas harian atau tanggal penggajian: seorang checker memeriksa riwayat mutasi enam bulan terakhir yang berisi 5.000 hingga 10.000 baris transaksi sambil membuka antrean persetujuan maker-checker (`BR-01`) pada tab bersebelahan.

Tanpa [Virtualization](../../../05-lampiran/glosarium.md#virtualization), membuka satu tab riwayat mutasi langsung menumbuhkan puluhan ribu node DOM, menyedot ratusan megabita memori, dan membuat setiap ketikan pada kolom filter membeku di atas ambang `500 ms` (`POOR`). Operator yang tidak sabar cenderung mengklik tombol persetujuan dua kali, yang memicu beban tambahan pada audit trail (`BR-04`) dan membutuhkan pengamanan idempotency ketat di sisi server.

Setelah arsitektur Modul 12 diterapkan di lingkungan operasional tersebut, pembagian tanggung jawab menjadi jauh lebih bersih:

- **Halaman publik dan autentikasi (`/panduan`, `/login`):** Di-prerender saat build (`RenderMode.Prerender`) sehingga tampil nyaris instan di awal jam kerja tanpa membebani server aplikasi internal.
- **Informasi kurs publik (`/kurs-publik/*`):** Disajikan dengan `RenderMode.Server`, memakai kunci `TransferState` bebas PII agar data awal langsung terlihat tanpa *double fetch* dan mendukung `withIncrementalHydration()` serta `withEventReplay()` bila pengguna berinteraksi cepat.
- **Portal mutasi dan persetujuan internal (`/transfer`, `/cif/*`):** Tetap berjalan sebagai `RenderMode.Client` di belakang sesi autentikasi aman, mengandalkan `CdkVirtualScrollViewport` (`itemSize="40"`, `trackById`) agar penggunaan node DOM stabil hanya sekitar belasan elemen aktif sepanjang sesi kerja 8 jam.
- **Panel analitik risiko dan ekspor audit:** Dibungkus dalam `@defer (on interaction(loadTrigger); prefetch on idle)` sehingga tidak menambah berat pemuatan pertama bagi operator yang hanya ingin mengecek mutasi cepat, tetapi tetap tersedia seketika ketika checker benar-benar membutuhkannya.

---

## Latihan

Seluruh latihan mandiri berikut memiliki referensi solusi lengkap beserta pengujian Vitest di subfolder `./solusi/`. Kerjakan sendiri terlebih dahulu sebelum membandingkan dengan berkas solusi.

1. **[Dasar] Latihan 1 — Kalkulator virtual window slice (`solusi/latihan-1/`):** Implementasikan fungsi murni `computeVirtualWindow(scrollTopPx, viewportHeightPx, itemHeightPx, totalItems, overscan = 2)` pada `src/virtual-window.ts` yang mengembalikan objek `{ startIndex, endIndex }` untuk menghitung irisan baris yang wajib di-render pada daftar 10.000 mutasi. Verifikasi dengan `test/virtual-window.test.ts` (input `scrollTopPx = 400`, `viewportHeightPx = 240`, `itemHeightPx = 40`, `totalItems = 10000`, `overscan = 2` harus menghasilkan `{ startIndex: 8, endIndex: 18 }`).
   - *Kriteria selesai:* Fungsi menangani clamping batas bawah (`Math.max(0, ...)`) dan batas atas (`Math.min(totalItems, ...)`), `pnpm run typecheck` lulus tanpa error, dan `pnpm test` di `solusi/latihan-1/` hijau.

2. **[Dasar] Latihan 2 — Klasifikator anggaran performa INP (`solusi/latihan-2/`):** Bangun fungsi `classifyInpBudget(inpMs: number): InpRating` pada `src/inp-budget.ts` yang mengembalikan `'GOOD'` untuk `<= 200`, `'NEEDS_IMPROVEMENT'` untuk `<= 500`, dan `'POOR'` untuk nilai di atas `500` sesuai standar Core Web Vitals. Uji kasus batas menggunakan `test/inp-budget.test.ts` (`120`, `350`, `620`).
   - *Kriteria selesai:* Tipe `InpRating` diekspor secara eksplisit sebagai union `'GOOD' | 'NEEDS_IMPROVEMENT' | 'POOR'`, seluruh kasus uji lulus saat menjalankan `pnpm test` di `solusi/latihan-2/`, dan `pnpm run typecheck` bersih.

3. **[Menengah] Latihan 3 — Kebijakan `RenderMode` Hybrid SSR per rute (`solusi/latihan-3/`):** Rancang fungsi `resolveRouteRenderMode(path: string): FinCoreRenderMode` pada `src/ssr-render-mode.ts` yang memetakan `/panduan` dan `/login` ke `'Prerender'`, awalan `/kurs-publik` ke `'Server'`, serta rute operasional sensitif lainnya (seperti `/transfer`) ke `'Client'`. Cocokkan perilaku melalui `test/ssr-render-mode.test.ts`.
   - *Kriteria selesai:* Tipe `FinCoreRenderMode` adalah `'Prerender' | 'Server' | 'Client'`, rute default fail-safe kembali ke `'Client'` agar rute terautentikasi tidak pernah salah di-render di server, serta `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-3/` lulus.

4. **[Tantangan] Latihan 4 — Pembuat kunci `TransferState` aman bebas PII (`solusi/latihan-4/`):** Implementasikan `createSafeTransferKey(scope: string, entityId: string): string` pada `src/transfer-state-key.ts` yang menolak pola NIK 16 digit (`/\b\d{16}\b/`) dengan melempar `Error` berlabel `BR-04`, serta menormalkan kunci publik menjadi format `fincore:<scope-lowercase>:<ENTITY-UPPERCASE>`. Verifikasi menggunakan `test/transfer-state-key.test.ts` (termasuk pengujian input `3171000000000001`).
   - *Kriteria selesai:* Pemanggilan dengan `('kurs', 'usd')` mengembalikan `'fincore:kurs:USD'`, pemanggilan dengan NIK 16 digit melempar error yang cocok dengan `/BR-04/`, serta `pnpm run typecheck` dan `pnpm test` di `solusi/latihan-4/` lulus.

---

## Ringkasan

- Blok `@defer` di Angular 22 melakukan [Code splitting](../../../05-lampiran/glosarium.md#code-splitting) deklaratif pada tingkat template untuk komponen standalone non-kritis, lengkap dengan `@placeholder`, `@loading`, `@error`, dan `prefetch on idle` guna memangkas bundle awal.
- Metrik [Core Web Vitals](../../../05-lampiran/glosarium.md#core-web-vitals) yang paling menentukan pada portal operasional adalah [LCP](../../../05-lampiran/glosarium.md#lcp) (`<= 2,5 detik`), [INP](../../../05-lampiran/glosarium.md#inp) (`<= 200 ms`), dan [CLS](../../../05-lampiran/glosarium.md#cls) (`<= 0,1`).
- `CdkVirtualScrollViewport` bersama `*cdkVirtualFor` menjaga jumlah node DOM tetap konstan (sekitar `visibleCount + 2 * overscan`) pada daftar 5.000–10.000 baris mutasi, asalkan tinggi viewport dan `itemSize` cocok serta `trackBy` memakai ID stabil.
- Arsitektur [Zoneless](../../../05-lampiran/glosarium.md#zoneless) (`provideZonelessChangeDetection()`) dengan `ChangeDetectionStrategy.OnPush` menghapus overhead `Zone.js` sehingga `zone-flags.ts` dan `PreloadAllModules` agresif tidak lagi relevan di Angular 22.
- Hybrid Rendering `@angular/ssr` memisahkan rute statis (`RenderMode.Prerender`), rute publik dinamis (`RenderMode.Server` + `TransferState` + `withIncrementalHydration()` + `withEventReplay()`), dan rute sensitif terautentikasi (`RenderMode.Client`).
- Kunci maupun payload `TransferState` wajib bebas data pribadi seperti NIK 16 digit karena diserialisasi terbuka di dalam dokumen HTML SSR (`BR-04`).
- Di Vitest 5, transisi `@defer` diuji deterministik memakai `DeferBlockBehavior.Manual` dan `fixture.getDeferBlocks()`, dilengkapi polyfill `ResizeObserver` untuk `@angular/cdk/scrolling` di lingkungan `jsdom`.

---

## Referensi resmi

- [Angular Docs · Deferrable Views (@defer)](https://angular.dev/guide/templates/defer)
- [Angular Docs · Server-side and hybrid rendering](https://angular.dev/guide/ssr)
- [Angular Docs · Hydration dan Event Replay](https://angular.dev/guide/hydration)
- [Angular CDK · Scrolling (Virtual Scroll Viewport)](https://material.angular.dev/cdk/scrolling/overview)
- [web.dev · Interaction to Next Paint (INP)](https://web.dev/articles/inp)
- [Vitest Documentation · Guide & API](https://vitest.dev/guide/)

---

## Checkpoint capstone

- [x] Portal mutasi FinCore memakai `@defer` untuk panel non-kritis dan/atau virtual scrolling untuk daftar panjang pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).
- [ ] Seluruh rute publik dan privat pada FinCore Portal telah memiliki kebijakan `RenderMode` yang terverifikasi bebas data PII di `TransferState` (`BR-04`).
- [ ] Pengujian otomatis `pnpm run build` lulus tanpa melanggar batas bundle budget `500kB`/`1MB` serta `pnpm test` memverifikasi transisi `@defer` dan batas node DOM virtual scroll.

---

**Navigasi:** [← Modul 11: Real-time UI & Backpressure](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 13: Autentikasi & Manajemen Sesi →](../../bagian-3-production-ready/13-autentikasi-dan-manajemen-sesi-browser/README.md) · [Silabus](../../../SILABUS.md)
