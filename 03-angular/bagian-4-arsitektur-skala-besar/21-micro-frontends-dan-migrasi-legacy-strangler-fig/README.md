# Modul 21 · Micro-Frontends & Migrasi Legacy (Strangler Fig)

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±5 jam  
> **Prasyarat:** Menguasai arsitektur modular, Nx monorepo, dan lazy routing (Modul 05, 18, 20).

Membangun arsitektur [Micro-frontends](../../../05-lampiran/glosarium.md#micro-frontends) modern di ekosistem Angular 22 melalui Native Federation berbasis ES Modules dan Import Maps (ramah esbuild tanpa Webpack), membungkus [Standalone component](../../../05-lampiran/glosarium.md#standalone-component) sebagai [Web Components](../../../05-lampiran/glosarium.md#web-components) memakai `@angular/elements` (`createCustomElement`) agar dapat di-embed di aplikasi host non-Angular, serta menjalankan strategi migrasi [Strangler fig](../../../05-lampiran/glosarium.md#strangler-fig) dari portal legacy perbankan menuju Angular 22 tanpa big-bang rewrite.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Menjelaskan cara kerja Native Federation berbasis standar ES Modules dan Import Maps (`remoteEntry.json`) sebagai pengganti [Module federation](../../../05-lampiran/glosarium.md#module-federation) berbasis Webpack di era esbuild Angular 22.
2. Membedakan trade-off teknis antara komposisi build-time di monorepo Nx, runtime composition Native Federation, dan integrasi lintas framework melalui `@angular/elements` serta Custom Elements W3C.
3. Membungkus komponen Angular Standalone berbasis Signals dan Zoneless menjadi Custom Element (`<fc-cif-quick-card>`) memakai `createCustomElement` untuk di-embed ke halaman legacy JSP, ASP.NET WebForms, atau AngularJS.
4. Merancang strategi routing [Strangler fig](../../../05-lampiran/glosarium.md#strangler-fig) berbasis awalan rute dan allowlist cabang canary (`JKT-01`, `BDG-03`) lengkap dengan mekanisme rollback yang aman bagi operasional cabang.
5. Mengevaluasi risiko operasional jangka panjang dari shared dependency semver, duplikasi bundle, kebocoran styling global, serta implikasi kepatuhan maker-checker (`BR-01`) dan perlindungan PII (`BR-04`) pada batas antar micro-frontend.
6. Menguji resolusi manifest Native Federation, logika routing Strangler Fig, dan perilaku DOM Custom Element secara terisolasi menggunakan Vitest 5 pada mode Zoneless.

---

## Konsep

### Masalah yang diselesaikan

Saat portal operasional seperti FinCore Portal melewati puluhan fitur dan dikerjakan banyak squad, muncul dua hambatan klasik. Pertama, friksi rilis: tim CIF, Mutasi, Maker-Checker, dan Laporan terikat pada satu build dan satu jadwal freeze, sehingga bug kecil pada ekspor laporan dapat menahan patch keamanan di layar CIF. Kedua, beban legacy: portal core banking berusia sepuluh tahun berbasis JSP, ASP.NET WebForms, atau AngularJS tidak mungkin dimatikan lewat big-bang rewrite tanpa mengganggu operasional cabang atau tertinggal dari perubahan regulasi OJK dan UU PDP.

Micro-frontends dan pola Strangler Fig menyelesaikan keduanya secara bertahap. Micro-frontends memecah aplikasi menjadi unit yang dapat di-build dan di-deploy independen oleh squad domain, sedangkan Strangler Fig mengganti portal lama layar demi layar di balik satu boundary routing. Tanpa desain batas yang tegas, keduanya hanya memindahkan kerumitan menjadi distributed monolith yang lebih lambat dan sulit di-debug.

### Mental model: komposisi build-time vs runtime dan batas otonomi tim

Bedakan dua dimensi arsitektur: batas kode saat pengembangan dan waktu penyatuan saat eksekusi browser. Pada Modul 20, Nx monorepo menerapkan komposisi build-time: library `feature`, `data-access`, `ui`, dan `util` dipisah secara ketat, tetapi tetap di-bundle menjadi satu aplikasi host ber-lazy loading.

Komposisi runtime melangkah lebih jauh dengan menunda penggabungan kode hingga aplikasi berjalan di browser. Squad Laporan dapat menaikkan versi `fincore-report-remote` ke CDN (`https://cdn.fincore.test/mfe/report/remoteEntry.json`) tanpa memicu build ulang shell utama. Tabel berikut membandingkan tiga strategi utama di ekosistem Angular 22.

| Pendekatan | Waktu komposisi | Otonomi deploy | Isolasi versi Angular | Beban operasional | Kasus ideal |
|---|---|---|---|---|---|
| Nx Monorepo + Lazy Routes | Build-time | Terpadu per rilis shell | Satu versi workspace | Rendah–sedang | Mayoritas portal multi-squad pada satu stack Angular 22 |
| Native Federation (ESM + Import Maps) | Runtime | Independen per remote | Mayor sama untuk singleton | Sedang–tinggi | Domain besar dengan jadwal rilis terpisah |
| Web Components (`@angular/elements`) | Runtime via DOM | Independen per widget | Penuh (lintas stack/versi) | Sedang | Widget Angular 22 di dalam portal JSP/AngularJS |

Jangan memilih komposisi runtime semata-mata karena tren. Jika seluruh tim memakai Angular 22 dan rilis dari monorepo masih lancar, aturan `@nx/enforce-module-boundaries` sudah mencukupi tanpa overhead manifest runtime, kegagalan jaringan parsial, maupun duplikasi dependency.

### Evolusi dari Webpack Module Federation ke Native Federation (ESM + Import Maps)

Sebelumnya, micro-frontends di Angular bergantung pada Webpack Module Federation yang menyuntikkan runtime loader proprietary lewat `remoteEntry.js`. Ketika Angular beralih ke builder `@angular/build:application` berbasis esbuild dengan output ES Modules (ESM) standar, plugin Webpack menjadi penghalang migrasi dan menghambat adopsi Vitest 5.

**Native Federation** melepaskan federasi dari bundler tertentu menggunakan standar web terbuka: **ESM** dan **Import Maps**. Remote yang di-compile esbuild menerbitkan metadata `remoteEntry.json` berisi daftar modul yang di-expose beserta lokasi shared dependency. Shell membaca manifest federasi, membangun Import Map dinamis, lalu mengarahkan `import('@angular/core')` di shell maupun remote ke satu URL ESM yang sama.

```mermaid
flowchart LR
    A["Shell Host Angular 22 (esbuild ESM)"] -->|"Baca registry"| B["Federation Manifest (remoteEntry.json)"]
    B -->|"Petakan bare specifier"| C["Browser Import Map Runtime"]
    C -->|"Singleton @angular/core 22.x"| D["Shared ESM Chunks (CDN)"]
    C -->|"Dynamic import()"| E["Remote CIF (fincore-cif-remote)"]
    C -->|"Dynamic import()"| F["Remote Report (fincore-report-remote)"]
    E -->|"Mount ke Route Outlet"| A
    F -->|"Mount ke Route Outlet"| A
```

Pemisahan ini memberi tiga keuntungan nyata: output `remoteEntry.json` dan ESM mudah di-cache oleh CDN standar tanpa loader proprietary, kontrak tetap bertahan bila bundler berganti, serta URL HTTPS eksplisit memungkinkan audit CSP (`script-src` dan `connect-src`) tanpa membuka `'unsafe-eval'`. Contoh pemetaan manifest runtime (`*.fincore.test`):

```ts
const manifest: Record<string, string> = {
  'fincore-cif-remote': 'https://cdn.fincore.test/mfe/cif/remoteEntry.json',
  'fincore-report-remote': 'https://cdn.fincore.test/mfe/report/remoteEntry.json',
};

const entryUrl = manifest['fincore-cif-remote'];
```

Dengan indirection ini, shell tidak meng-hardcode URL CDN ke kode rute; perpindahan staging ke production atau pengalihan canary cukup mengubah manifest runtime.

### Kontrak shared dependencies, semver singleton, dan isolasi Zoneless

Berbagi dependency inti sebagai singleton mencegah browser mengunduh salinan ganda `@angular/core` atau `@angular/router`, tetapi membawa konsekuensi keras: **Angular tidak mendukung dua singleton inti yang saling menimpa injector pada satu pohon komponen**. Apabila remote membundel salinan `@angular/core` sendiri (apalagi beda mayor), token DI seperti `EnvironmentInjector` atau `HttpClient` dari shell gagal dikenali.

Dalam mode **Zoneless** (`provideZonelessChangeDetection()`), disiplin ini makin krusial. Tanpa monkey-patching Zone.js, render ulang dipicu deterministik oleh Signals, `markForCheck()`, atau event Angular. Salinan scheduler `signal()` yang terduplikasi akan memutus sinkronisasi pembaruan state host menuju komponen remote. Terapkan tiga aturan semver di CI:

1. **Toleransi patch/minor dalam mayor sama:** Shell `22.3.3` dan remote `22.1.0` tetap aman berbagi singleton selama fitur baru minor diuji.
2. **Blokir beda mayor pada singleton:** Remote Angular `21.x` dilarang berbagi `@angular/core` dengan shell `22.x`; isolasi penuh via Web Component atau boundary rute reverse proxy.
3. **Batasi daftar shared library:** Cukup bagikan inti framework (`@angular/core`, `@angular/common`, `@angular/router`, `rxjs`). Utility kecil sebaiknya di-bundle lokal per remote guna mencegah dependency lockstep lintas squad.

### Strategi isolasi dan embedding dengan `@angular/elements` (Web Components)

Saat berhadapan dengan portal legacy JSP, ASP.NET WebForms, atau AngularJS 1.x, kita kerap perlu menyisipkan satu fitur Angular 22 ke dalam halaman lama tanpa memigrasikan seluruh layar. Paket `@angular/elements` menyelesaikan kebutuhan ini lewat `createCustomElement()`, yang membungkus komponen Standalone menjadi Custom Element W3C (`customElements.define('fc-cif-quick-card', elementCtor)`):

```html
<fc-cif-quick-card cif="CIF-9901" status="TERVERIFIKASI"></fc-cif-quick-card>
```

Host legacy tidak perlu mengenal decorator, Signals, atau DI Angular. Kontrak integrasinya murni HTML dan DOM:

- **Atribut HTML string untuk input:** Atribut otomatis terhubung ke signal `input()`. Untuk nominal uang (`BR-02`), kirim string integer Rupiah lalu format di dalam komponen memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })`.
- **`CustomEvent` untuk output:** Aksi keluar dipancarkan sebagai `CustomEvent` standar agar dapat ditangkap vanilla JS, jQuery, atau AngularJS lewat `addEventListener`.
- **Nama tag W3C ber-prefix:** Nama tag wajib kebab-case huruf kecil dengan minimal satu tanda hubung (`fc-cif-quick-card`) agar bebas tabrakan dengan tag standar HTML maupun widget pihak ketiga.

Terkait CSS, `ViewEncapsulation.Emulated` ringan namun bisa ditembus rule global agresif dari CSS legacy (`!important`). Saat bentrokan tak terhindarkan, gunakan `ViewEncapsulation.ShadowDom` sambil meneruskan design token melalui CSS Custom Properties (`--fc-color-primary`) serta memverifikasi fokus keyboard dan overlay dialog.

> [!NOTE]
> Pada mode Zoneless Angular 22, pastikan injector yang diberikan ke `createCustomElement()` berasal dari aplikasi yang menyertakan `provideZonelessChangeDetection()`. Signal `input()` akan otomatis menjadwalkan render ulang ketika atribut DOM diubah oleh host legacy.

### Arsitektur migrasi Strangler Fig: reverse proxy, routing per cabang canary, dan rollback

Pola [Strangler fig](../../../05-lampiran/glosarium.md#strangler-fig) menempatkan lapisan perutean (reverse proxy Nginx/Envoy atau service router di shell) di depan portal legacy dan Angular 22 pada satu domain `portal.fincore.test`. Setiap request dievaluasi berdasarkan dua kriteria: (1) **awalan rute termigrasi** seperti `/cif` dan `/mutations` (sementara `/legacy-gl` tetap di sistem lama), serta (2) **allowlist cabang canary** seperti `JKT-01` dan `BDG-03` agar risiko rilis awal terbatas pada cabang pilot.

```mermaid
sequenceDiagram
    participant U as Teller Cabang (portal.fincore.test)
    participant P as Strangler Router / Reverse Proxy
    participant L as Portal Legacy (JSP / AngularJS)
    participant N as Shell Angular 22 (Native Federation)

    U->>P: Request /cif?branch=JKT-01
    P->>P: Cek prefix /cif dan allowlist JKT-01
    alt Rute termigrasi dan cabang canary
        P->>N: Arahkan trafik ke Angular 22
        N-->>U: Render layar CIF modern (Zoneless)
    else Rute belum siap atau cabang non-canary
        P->>L: Arahkan trafik ke Portal Legacy
        L-->>U: Render halaman lama (+ widget fc-cif-quick-card)
    end
```

Cabang non-canary tetap menggunakan portal legacy sekaligus dapat mencicipi fitur baru lewat `<fc-cif-quick-card>`. Saat terjadi regresi di `JKT-01`, rollback tidak membutuhkan rebuild container: cukup hapus `'JKT-01'` dari allowlist sehingga trafik kembali ke portal legacy dalam hitungan detik. Pada produksi, pastikan pencocokan prefix memeriksa batas segmen path (agar `/cif` tidak menangkap `/cif-archive`), menormalisasi trailing slash, dan membuang query string sebelum evaluasi.

### Sinkronisasi autentikasi, otorisasi maker-checker (`BR-01`), audit PII (`BR-04`), dan observabilitas

Integrasi paling sensitif saat berpindah antara legacy dan Angular 22 adalah keamanan sesi:

- **`BR-01` (Maker-Checker):** Shell dan portal legacy wajib membaca satu sumber kebenaran sesi (cookie `HttpOnly` + `SameSite` berbasis BFF di `fincore.test`) agar identitas `MAKER` dan `CHECKER` konsisten dan selalu diverifikasi ulang di backend.
- **`BR-04` (Perlindungan PII):** Jangan menaruh NIK mentah atau saldo penuh di atribut HTML Custom Element karena mudah bocor ke log DOM dan ekstensi browser. Kirimkan hanya referensi `cif="CIF-9901"`; pengungkapan PII penuh wajib melewati endpoint BFF yang ter-audit.
- **Observabilitas per remote:** Tempelkan atribut `mfe.name`, `mfe.version`, dan `traceparent` pada span OpenTelemetry serta laporan error agar sumber insiden cepat terisolasi.

### Kapan TIDAK memakai micro-frontends (trade-off jangka panjang)

Tahan diri dari adopsi micro-frontends bila salah satu kondisi ini dominan: tim masih kecil (4–8 engineer) dan kesulitan merawat satu pipeline; request waterfall manifest → `remoteEntry.json` → chunk memperlambat jaringan cabang; belum ada design system bersama untuk menjaga konsistensi UX/aksesibilitas; atau dua fitur masih berbagi state reaktif rapat yang seharusnya tetap satu bounded context.

### Legacy Bridge Note

Enam pola legacy klasik berikut perlu dipetakan sebelum mengekstrak modul ke Native Federation atau Custom Element:

- **Webpack Module Federation (Angular 12–16):** Terkunci pada plugin Webpack dan keselarasan versi `@angular/core` yang kaku sehingga rawan `NullInjectorError`. Native Federation (Import Maps) dan `@angular/elements` memberi batas isolasi yang lebih bersih di Angular 22.
- **`SharedModule` raksasa & `NgModule` klasik:** Memicu pembengkakan bundle saat dipecah ke remote. Pecah dahulu menjadi [Standalone component](../../../05-lampiran/glosarium.md#standalone-component) ramping di library Nx kecil.
- **Inheritance class service bertumpuk:** Hierarki `BaseHttpService` → `BaseCrudService` → `BaseBankingService` menyulitkan isolasi remote dan unit testing. Ganti dengan komposisi fungsi murni dan `inject()`.
- **Angular CLI multi-app tanpa Nx boundaries:** Import relatif lintas proyek di `projects/` meruntuhkan batas domain. Tegakkan `@nx/enforce-module-boundaries` sebelum memisahkan deploy runtime.
- **`environment.prod.ts` bake-in rahasia/URL statis:** Memaksa rebuild tiap environment. Pindahkan URL manifest ke runtime config (`/config.json` Modul 22) dan jangan simpan secret di frontend.
- **`@angular/service-worker` konfigurasi default:** Cache default dapat menahan `remoteEntry.json` usang di browser teller. Terapkan strategi `freshness` atau kecualikan berkas manifest dari prefetch statis.

---

## Praktik

Pada bagian ini kita menelusuri implementasi nyata di direktori `./kode/` untuk membangun fondasi mini FinCore Portal Modul 21: registry manifest Native Federation berbasis ESM, layanan routing Strangler Fig berbasis rute dan allowlist cabang canary, komponen Standalone berbasis Signal `input()`, registrasi Custom Element melalui `@angular/elements` di atas Angular 22 Zoneless, serta pengujian otomatis menggunakan Vitest 5.

Struktur berkas utama di dalam `kode/` adalah sebagai berikut:

- `kode/src/app/core/native-federation.manifest.ts` — registry URL remote ESM (`remoteEntry.json`) dan fungsi resolver yang fail-fast bila remote tidak dikenal.
- `kode/src/app/core/strangler-router.service.ts` — service Angular `providedIn: 'root'` penentu target runtime (`ANGULAR_22` vs `LEGACY_HOST`).
- `kode/src/app/widgets/cif-quick-card.component.ts` — komponen Standalone `OnPush` dengan Signal `input()` yang siap dibungkus menjadi Custom Element.
- `kode/src/app/app.config.ts` & `kode/src/app/app.component.ts` — konfigurasi Zoneless dan metode pendaftaran `createCustomElement()`.
- `kode/src/app/app.component.spec.ts` — pengujian Vitest 5 atas ketiga kemampuan di atas.

### Langkah 1 · Menyiapkan manifest Native Federation berbasis ESM

Kita mulai dari kontrak pemetaan remote di `src/app/core/native-federation.manifest.ts`. File ini mendefinisikan tipe `FederationManifest` serta objek `FINCORE_FEDERATION_MANIFEST` yang memetakan nama logis remote menuju URL `remoteEntry.json`. Perhatikan bahwa kode contoh verbatim di `kode/` menggunakan hostname internal `cdn.fincore.internal`; pada skenario dokumentasi dan domain demo publik di luar kode verbatim, kita menggunakan domain fiktif `*.fincore.test`.

```ts
// File: src/app/core/native-federation.manifest.ts
export type FederationManifest = Record<string, string>;

export const FINCORE_FEDERATION_MANIFEST: FederationManifest = {
  'fincore-cif-remote': 'https://cdn.fincore.internal/mfe/cif/remoteEntry.json',
  'fincore-report-remote':
    'https://cdn.fincore.internal/mfe/report/remoteEntry.json',
};

export function resolveFederationEntry(
  manifest: FederationManifest,
  remoteName: string
): string {
  const entry = manifest[remoteName];
  if (!entry) {
    throw new Error(`Remote Native Federation "${remoteName}" tidak terdaftar.`);
  }
  return entry;
}
```

Fungsi `resolveFederationEntry()` menerapkan prinsip fail-fast: jika ada konfigurasi rute atau modul yang meminta remote tak terdaftar, aplikasi langsung melempar `Error` eksplisit dengan nama remote yang jelas alih-alih melempar `undefined` diam-diam ke fungsi `import()` dinamis. Pesan error eksplisit semacam ini sangat memudahkan penelusuran insiden di observability ketika sebuah remote lupa didaftarkan pada environment baru.

### Langkah 2 · Mengimplementasikan layanan routing Strangler Fig per rute dan cabang canary

Selanjutnya, kita merancang mekanisme keputusan Strangler Fig di `src/app/core/strangler-router.service.ts`. Service ini menggunakan dekorator `@Injectable({ providedIn: 'root' })` sehingga dapat di-inject langsung ke komponen atau route guard di mana saja tanpa perlu mendaftarkannya pada `NgModule`.

```ts
// File: src/app/core/strangler-router.service.ts
import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class StranglerRouterService {
  private readonly migratedPrefixes = ['/cif', '/mutations'] as const;
  private readonly canaryBranches = new Set(['JKT-01', 'BDG-03']);

  resolveRuntimeTarget(
    routePath: string,
    branchCode: string
  ): 'ANGULAR_22' | 'LEGACY_HOST' {
    const isRouteReady = this.migratedPrefixes.some((p) =>
      routePath.startsWith(p)
    );
    if (isRouteReady && this.canaryBranches.has(branchCode)) {
      return 'ANGULAR_22';
    }
    return 'LEGACY_HOST';
  }
}
```

Ada dua detail penting pada implementasi ringkas ini. Pertama, `canaryBranches` memakai `Set` sehingga pengecekan keanggotaan cabang berlangsung dalam waktu konstan `O(1)`. Kedua, union literal `'ANGULAR_22' | 'LEGACY_HOST'` membuat TypeScript 6 `strict: true` memeriksa kelengkapan percabangan di pemanggilnya. Pada produksi, kedua daftar idealnya berasal dari runtime config atau feature flag server agar perubahan canary tidak membutuhkan rebuild.

### Langkah 3 · Membangun komponen widget Standalone dengan signal `input()`

Untuk skenario embedding ke dalam portal legacy JSP atau AngularJS, kita membuat komponen kartu ringkas nasabah CIF di `src/app/widgets/cif-quick-card.component.ts`. Perhatikan bahwa komponen ini tidak menggunakan decorator `@Input()` klasik, melainkan API modern Signal `input()`, serta mengaktifkan `ChangeDetectionStrategy.OnPush`.

```ts
// File: src/app/widgets/cif-quick-card.component.ts
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'fc-cif-quick-card-inner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article data-testid="cif-quick-card">
      <strong>CIF: {{ cif() }}</strong>
      <span>Status: {{ status() }}</span>
    </article>
  `,
})
export class CifQuickCardComponent {
  readonly cif = input('CIF-000');
  readonly status = input('TERVERIFIKASI');
}
```

Mengapa selector internalnya diberi nama `fc-cif-quick-card-inner`, berbeda dari tag Custom Element `fc-cif-quick-card` yang nanti didaftarkan? Ini adalah praktik cerdas untuk menghindari konflik selector apabila komponen yang sama kebetulan juga digunakan langsung di dalam template Angular biasa di samping penggunaannya sebagai Custom Element. Penggunaan atribut `data-testid="cif-quick-card"` pun mempermudah pengujian E2E Playwright tanpa bergantung pada kelas CSS styling.

### Langkah 4 · Mengonfigurasi aplikasi Zoneless dan mendaftarkan Custom Element via `createCustomElement`

Pastikan konfigurasi bootstrap aplikasi di `src/app/app.config.ts` mengaktifkan mode Zoneless penuh:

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

Entry point `src/main.ts`, host HTML `src/index.html`, dan stylesheet dasar `src/styles.css` melengkapi shell minimal tersebut:

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => {
  console.error('Gagal bootstrap FinCore M21:', err);
});
```

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore M21 · Native Federation &amp; Strangler Fig</title>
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

Sekarang kita periksa `src/app/app.component.ts` tempat `StranglerRouterService` di-inject dan komponen `CifQuickCardComponent` dibungkus menggunakan `createCustomElement()` dari `@angular/elements`:

```ts
// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  inject,
} from '@angular/core';
import { createCustomElement } from '@angular/elements';
import { StranglerRouterService } from './core/strangler-router.service';
import { CifQuickCardComponent } from './widgets/cif-quick-card.component';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M21 · Native Federation &amp; Strangler Fig</h1>
      <p data-testid="route-target">
        Target /cif (JKT-01): {{ strangler.resolveRuntimeTarget('/cif', 'JKT-01') }}
      </p>
    </main>
  `,
})
export class AppComponent {
  readonly strangler = inject(StranglerRouterService);
  private readonly injector = inject(Injector);

  registerCifCustomElement(tagName = 'fc-cif-quick-card'): void {
    if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
      const elementCtor = createCustomElement(CifQuickCardComponent, {
        injector: this.injector,
      });
      customElements.define(tagName, elementCtor);
    }
  }
}
```

Dua guard defensif di baris `typeof customElements !== 'undefined' && !customElements.get(tagName)` wajib Anda pahami. Pengecekan pertama mencegah error referensi saat aplikasi suatu saat dievaluasi di lingkungan SSR (server-side rendering) atau runtime Node.js tanpa DOM. Pengecekan kedua mencegah `NotSupportedError` bawaan browser apabila `registerCifCustomElement()` dipanggil lebih dari sekali dalam satu siklus hidup dokumen atau di antara beberapa suite unit test.

### Langkah 5 · Mengonfigurasi TypeScript 6 strict, Angular CLI, dan `package.json`

Seluruh konfigurasi project menggunakan Angular 22 (`@angular/core`, `@angular/elements`, `@angular/build` berbasis esbuild), TypeScript 6.0.3 strict, dan Vitest 5.1.2 sebagai test runner default Angular CLI. Berikut isi `package.json` di direktori `kode/`:

```json
// File: package.json
{
  "name": "fincore-m21-mfe-strangler",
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
    "@angular/elements": "22.3.3",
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

Konfigurasi compiler strict TypeScript 6 dan template checking Angular berada di `tsconfig.json`:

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

Sementara itu, `angular.json` mengaktifkan builder `@angular/build:application` untuk build esbuild beserta budget awal `500kB` (warning) dan `1MB` (error), serta `@angular/build:unit-test` yang menjalankan Vitest 5 secara native:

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
    "fincore-m21": {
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
              "buildTarget": "fincore-m21:build:production"
            },
            "development": {
              "buildTarget": "fincore-m21:build:development"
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

### Langkah 6 · Menulis unit test Vitest 5 untuk manifest, Strangler Fig, dan DOM Custom Element

Pengujian di `src/app/app.component.spec.ts` memvalidasi seluruh alur integrasi sekaligus pada lingkungan `jsdom` dengan mode Zoneless aktif:

```ts
// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import {
  FINCORE_FEDERATION_MANIFEST,
  resolveFederationEntry,
} from './core/native-federation.manifest';
import { StranglerRouterService } from './core/strangler-router.service';

describe('Modul 21 · Native Federation, @angular/elements & Strangler Fig', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('mendaftarkan Custom Element @angular/elements, membaca manifest Native Federation, dan mengarahkan Strangler Fig', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const strangler = TestBed.inject(StranglerRouterService);
    await fixture.whenStable();

    expect(
      resolveFederationEntry(FINCORE_FEDERATION_MANIFEST, 'fincore-cif-remote')
    ).toContain('remoteEntry.json');

    expect(strangler.resolveRuntimeTarget('/cif', 'JKT-01')).toBe('ANGULAR_22');
    expect(strangler.resolveRuntimeTarget('/legacy-gl', 'JKT-01')).toBe(
      'LEGACY_HOST'
    );

    const tag = 'fc-cif-quick-card';
    fixture.componentInstance.registerCifCustomElement(tag);
    expect(customElements.get(tag)).toBeDefined();

    const el = document.createElement(tag);
    el.setAttribute('cif', 'CIF-9901');
    document.body.appendChild(el);
    expect(el.textContent).toContain('CIF-9901');
    el.remove();
  });
});
```

Perhatikan pemanggilan `await fixture.whenStable()` sebelum asersi, serta pembersihan node dengan `el.remove()` di akhir test agar tidak mencemari DOM suite pengujian lain. Pengujian ini juga membuktikan bahwa `setAttribute('cif', 'CIF-9901')` langsung terhubung ke signal `input()` di dalam `CifQuickCardComponent` ketika Custom Element di-mount ke `document.body`.

### Menjalankan dan menguji

Masuk ke folder `kode/` menggunakan PowerShell, pasang dependency, jalankan build, typecheck, unit test Vitest, dan skrip verifikasi lengkap `uji.ps1` yang turut memeriksa keempat folder `solusi/latihan-1..4/`:

```powershell
Set-Location .\03-angular\bagian-4-arsitektur-skala-besar\21-micro-frontends-dan-migrasi-legacy-strangler-fig\kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `uji.ps1` (contoh keluaran pada Node.js >= 26 dan pnpm >= 10):

```text
=== Menguji Modul 21 Angular (Native Federation, @angular/elements & Strangler Fig) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] Native Federation, @angular/elements & Strangler Fig terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 21 Angular).
```

Apabila salah satu langkah gagal di lingkungan Anda, pastikan versi Node.js minimal 26 dan `pnpm` minimal 10 sudah aktif di `PATH`, serta pastikan tidak ada berkas yang tersimpan dengan encoding UTF-8 BOM.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah mengizinkan aplikasi shell me-load URL remote Native Federation sembarangan tanpa validasi protokol `https://`, allowlist origin tepercaya, dan header cache yang memisahkan manifest dinamis dari chunk immutable yang di-hash. Satu URL manifest yang tercemar atau di-cache usang oleh proxy cabang dapat mengambil alih eksekusi JavaScript seluruh sesi operasional bank sekaligus.

Agar arsitektur micro-frontends dan migrasi Strangler Fig tetap stabil saat dioperasikan oleh banyak tim selama bertahun-tahun, terapkan konvensi production berikut secara konsisten:

- **Pisahkan kebijakan caching manifest dan artefak chunk:** Berkas `federation.manifest.json` dan `remoteEntry.json` harus disajikan dengan `Cache-Control: no-cache` atau TTL singkat disertai validasi ETag agar rollback remote berlaku cepat. Sebaliknya, chunk JavaScript hasil build esbuild dengan content hash (`outputHashing: "all"`) wajib disajikan dengan `Cache-Control: public, max-age=31536000, immutable`.
- **Terapkan allowlist domain dan CSP ketat:** Seluruh URL remote harus berasal dari domain CDN resmi internal (`https://cdn.fincore.test`) dan tercantum eksplisit pada direktif CSP `script-src` serta `connect-src`. Bila Service Worker dipakai untuk dukungan offline cabang, kecualikan berkas manifest federasi dari strategi cache-first agar pembaruan canary tidak tertahan di browser teller.
- **Standarisasi kontrak event dan prefix widget:** Semua Custom Element milik FinCore Portal wajib memakai prefix `fc-` dengan nama kebab-case (misal `fc-cif-quick-card`). Semua `CustomEvent` keluar yang melintasi boundary widget harus diberi nama ber-namespace (`fc:cif-selected`) serta payload minimal tanpa objek internal framework.
- **Pisahkan konfigurasi runtime dari artefak build:** Jangan menyimpan URL manifest remote per environment atau rahasia operasional di `environment.prod.ts`. Suntikkan URL manifest dan daftar allowlist cabang melalui `/config.json` saat aplikasi di-bootstrap (selaras dengan pola `provideAppInitializer` pada Modul 22) sehingga satu image container yang sama dapat dipromosikan dari staging ke production.
- **Jaga kepatuhan bisnis `BR-01`, `BR-02`, dan `BR-04` di seluruh boundary:** Pastikan identitas maker dan checker divalidasi oleh backend yang membaca sesi BFF terpusat (`BR-01`). Format nominal transaksi di widget Custom Element hanya memakai integer Rupiah yang diformat dengan `Intl.NumberFormat('id-ID', ...)` (`BR-02`). Larang keras pengiriman NIK penuh, nomor rekening tak ter-mask, atau token autentikasi melalui atribut HTML DOM (`BR-04`).
- **Sediakan circuit breaker dan fallback UI per remote:** Jika `fincore-report-remote` gagal di-fetch akibat gangguan CDN parsial atau mismatch versi, shell tidak boleh ikut blank (white screen). Tangkap error saat dynamic import, kirim telemetri beserta `mfe.name` dan `mfe.version`, lalu tampilkan fallback UI informatif atau tawarkan tautan sementara menuju rute portal legacy.
- **Tegakkan pengujian kontrak dan observability lintas squad:** Selain unit test internal, setiap remote harus menjalani smoke test di CI yang memverifikasi kompatibilitas versi mayor `@angular/core`, validitas skema `remoteEntry.json`, dan tidak adanya pelanggaran boundary Nx. Sertakan juga atribut `mfe.name`, `mfe.version`, dan `traceparent` pada span OpenTelemetry agar tim SRE dapat mengisolasi insiden dalam hitungan menit.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menganggap micro-frontends otomatis membuat arsitektur "lebih bersih" hanya dengan memisahkan repositori. Jika dua aplikasi terpisah masih saling mengandalkan state DOM tersembunyi, URL hardcode, CSS global tanpa isolasi, dan upgrade serentak setiap minggu, Anda justru menciptakan distributed monolith yang biaya debugging-nya jauh lebih mahal daripada satu monorepo Angular 22.

### 1. Mendaftarkan Custom Element tanpa guard dan menggunakan nama tag tidak valid

**Kode salah:**

```ts
// Tanpa pengecekan duplikasi dan nama tag tanpa tanda hubung
const elementCtor = createCustomElement(CifQuickCardComponent, {
  injector: this.injector,
});
customElements.define('CifQuickCard', elementCtor);
```

**Akibatnya:** Browser langsung melempar `SyntaxError` karena spesifikasi W3C melarang huruf kapital dan mewajibkan tanda hubung (`-`) pada nama Custom Element. Bahkan jika namanya sudah valid (`fc-cif-quick-card`), pemanggilan ulang `customElements.define()` saat navigasi ulang, hot reload, atau eksekusi test Vitest kedua akan memicu `NotSupportedError: This name has already been used with this registry` dan menghentikan inisialisasi fitur.

**Kode benar:**

```ts
registerCifCustomElement(tagName = 'fc-cif-quick-card'): void {
  if (!/^[a-z][a-z0-9]*-[a-z0-9-]+$/.test(tagName)) {
    throw new Error(`Nama Custom Element tidak valid: ${tagName}`);
  }
  if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
    const elementCtor = createCustomElement(CifQuickCardComponent, {
      injector: this.injector,
    });
    customElements.define(tagName, elementCtor);
  }
}
```

### 2. Mengirim data PII mentah (`BR-04`) melalui atribut HTML Custom Element

**Kode salah:**

```html
<!-- Anti-pattern: PII sensitif terekspos terang-terangan di DOM -->
<fc-cif-quick-card
  cif="CIF-9901"
  nik="3171000000000001"
  balance="250000000.50"
></fc-cif-quick-card>
```

**Akibatnya:** Atribut HTML terekspos penuh di DevTools, snapshot session replay, log error frontend, dan dapat dibaca oleh script pihak ketiga atau ekstensi browser di komputer cabang. Selain melanggar `BR-04` dan prinsip minimalisasi data UU PDP, penggunaan angka desimal `250000000.50` juga berisiko memicu bug pembulatan floating-point (`BR-02`).

**Kode benar:**

```html
<!-- Hanya kirimkan referensi non-PII; widget me-fetch data ter-mask lewat BFF -->
<fc-cif-quick-card cif="CIF-9901" status="TERVERIFIKASI"></fc-cif-quick-card>
```

Di dalam widget Angular 22, data sensitif seperti NIK diterima dalam bentuk sudah di-mask (`3171********0001`) dari endpoint BFF yang memeriksa otorisasi pengguna, dan setiap nominal integer Rupiah diformat di sisi tampilan via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })`.

### 3. Pencocokan awalan rute Strangler Fig yang terlalu longgar

**Kode salah:**

```ts
resolveRuntimeTarget(routePath: string, branchCode: string) {
  if (routePath.startsWith('/cif') && this.canaryBranches.has(branchCode)) {
    return 'ANGULAR_22';
  }
  return 'LEGACY_HOST';
}
```

**Akibatnya:** Saat ada rute portal lama bernama `/cif-archive` atau `/cif-audit-pdf` yang belum dimigrasi, kondisi `startsWith('/cif')` tetap bernilai `true`. Teller di cabang canary `JKT-01` akan diarahkan ke aplikasi Angular 22 dan menerima halaman 404 pada saat proses audit penting berlangsung.

**Kode benar:**

```ts
function matchesRoutePrefix(routePath: string, prefix: string): boolean {
  const cleanPath = routePath.split(/[?#]/)[0] ?? '';
  return cleanPath === prefix || cleanPath.startsWith(`${prefix}/`);
}

resolveRuntimeTarget(routePath: string, branchCode: string): 'ANGULAR_22' | 'LEGACY_HOST' {
  const migratedPrefixes = ['/cif', '/mutations'] as const;
  const isRouteReady = migratedPrefixes.some((p) => matchesRoutePrefix(routePath, p));
  return isRouteReady && this.canaryBranches.has(branchCode)
    ? 'ANGULAR_22'
    : 'LEGACY_HOST';
}
```

### 4. Mengabaikan validasi protokol HTTPS dan kompatibilitas mayor shared dependency

**Kode salah:**

```ts
export function loadRemoteUnsafe(
  manifest: Record<string, string>,
  name: string,
  shellAngularVersion: string,
  remoteAngularVersion: string
): string {
  // Tidak memvalidasi HTTPS maupun kecocokan versi mayor
  return manifest[name] ?? '';
}
```

**Akibatnya:** Remote yang secara tidak sengaja dikonfigurasi dengan URL `http://` membuka celah downgrade dan man-in-the-middle (MITM) di jaringan cabang, sekaligus dapat diblokir browser sebagai mixed content. Sementara itu, absennya pemeriksaan versi mayor memungkinkan remote Angular `21.x` masuk ke shell Angular `22.x`, menyebabkan bentrokan token DI singleton dan error runtime `NullInjectorError` yang sulit direproduksi secara lokal.

**Kode benar:**

```ts
export function assertSafeRemoteConfig(
  manifest: Record<string, string>,
  name: string,
  shellAngularVersion: string,
  remoteAngularVersion: string
): string {
  const url = manifest[name];
  if (!url || !url.startsWith('https://')) {
    throw new Error(`URL remote "${name}" wajib ada dan menggunakan HTTPS.`);
  }
  const shellMajor = shellAngularVersion.replace(/^[^\d]*/, '').split('.')[0];
  const remoteMajor = remoteAngularVersion.replace(/^[^\d]*/, '').split('.')[0];
  if (!shellMajor || shellMajor !== remoteMajor) {
    throw new Error(
      `Ketidakcocokan mayor Angular: shell=${shellAngularVersion}, remote=${remoteAngularVersion}`
    );
  }
  return url;
}
```

---

## Di dunia nyata

Bayangkan skenario ilustratif di **Bank Nusantara Digital** (bank fiktif untuk keperluan pembelajaran) yang mengoperasikan **FinCore Portal** pada domain internal `portal.fincore.test`. Portal operasional lama yang dibangun hampir sepuluh tahun lalu berbasis server-side JSP dan sebagian modul AngularJS 1.x melayani sekitar 180 layar harian: mulai dari pencarian nasabah CIF, pembukaan rekening, mutasi kas, jurnal buku besar, hingga persetujuan transaksi bernilai besar di atas ambang kewenangan teller—misalnya transaksi `new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(50_000_000)` (`Rp50.000.000`) yang wajib melewati alur dual control maker-checker (`BR-01`).

Manajemen awalnya sempat mempertimbangkan proyek penulisan ulang total selama 18 bulan. Namun, tim arsitektur menolak pendekatan big-bang tersebut setelah menghitung risiko operasional: setiap perubahan regulasi BI/OJK dan pelaporan UU PDP tetap harus dikerjakan di sistem lama secara paralel, dan memigrasikan 180 layar sekaligus dalam satu cutover memperbesar peluang gangguan layanan nasional pada jam sibuk tutup buku harian.

Sebagai gantinya, tim menjalankan roadmap migrasi Strangler Fig bertahap selama empat fase dengan bantuan Native Federation dan `@angular/elements`:

| Fase | Ruang lingkup migrasi | Pola arsitektur | Target cabang / cohort | Kriteria keluar (exit gate) |
|---|---|---|---|---|
| Fase 0 · Fondasi | Reverse proxy Strangler Fig, BFF cookie terpusat, Nx boundaries, design token CSS bersama | Infrastruktur + runtime config | Seluruh trafik tetap di legacy | Zero downtime pada proxy pass-through; `traceparent` mengalir lintas host |
| Fase 1 · Widget cepat | Ringkasan status CIF & alert kepatuhan PII di dalam layar legacy | `@angular/elements` (`<fc-cif-quick-card>`) | Seluruh cabang untuk read-only widget | Tidak ada kebocoran CSS global; zero error DOM di telemetry 14 hari |
| Fase 2 · Rute pilot | Modul `/cif` dan `/mutations` yang memiliki batas domain jelas | Shell Angular 22 + Strangler Router | Canary `JKT-01` dan `BDG-03` | Error rate < 0,1%, p95 waktu muat layar <= portal lama, feedback teller positif |
| Fase 3 · Ekspansi & remote | Pemisahan `fincore-report-remote` agar squad Laporan dapat deploy mandiri | Native Federation ESM + Import Maps | Gelombang 10% → 50% → 100% cabang | CI memeriksa kompatibilitas mayor Angular & rollback remote < 2 menit |

Selama Fase 2 dan Fase 3, tim keamanan memastikan bahwa sesi BFF berbagi identitas yang sama antara portal legacy dan shell Angular 22 sehingga aturan `BR-01` (maker-checker) tidak pernah bisa dilewati dengan berpindah tab antara halaman lama dan baru. Sementara itu, mekanisme rollback Strangler Fig diuji langsung dalam simulasi game day kuartalan: tim SRE melepas kode cabang `BDG-03` dari allowlist dan memastikan trafik langsung kembali ke portal JSP lama dalam waktu kurang dari satu menit tanpa memutus antrean teller yang sedang berjalan.

Setelah seluruh rute bertrafik tinggi selesai dipindahkan ke Angular 22, barulah layar legacy berfrekuensi rendah (seperti laporan rekonsiliasi tahunan lama) dievaluasi: sebagian dimigrasikan ke `fincore-report-remote`, dan sebagian lainnya dibiarkan terisolasi di belakang proxy hingga sistem akuntansi belakangnya sendiri dipensiunkan. Pendekatan yang tenang dan terukur ini menghemat biaya operasional dibanding penulisan ulang total sekaligus menjaga kepatuhan perbankan tetap utuh di setiap rilis mingguan.

---

## Latihan

Seluruh latihan di bawah ini dilengkapi proyek TypeScript 6 + Vitest 5 mandiri di folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Kerjakan masing-masing sesuai kontrak fungsi dan jalankan pengujian Vitest di direktori terkait sebelum membandingkan dengan solusi referensi.

1. **[Dasar] Resolver Import Map Native Federation** (`solusi/latihan-1/`)
   Implementasikan fungsi `resolveFederationRemote(manifest: Record<string, string>, remoteName: string): string | null` pada `src/federation-manifest.ts`. Fungsi harus mengembalikan URL entry point remote hanya jika remote terdaftar di `manifest` dan URL-nya diawali `https://`; untuk remote tak dikenal atau URL non-HTTPS, kembalikan `null`. Verifikasi memakai `test/federation-manifest.test.ts`.
   - *Kriteria selesai:* Perintah `pnpm run typecheck && pnpm test` di `solusi/latihan-1/` lulus 100%, menerima URL `https://cdn.fincore.internal/cif/remoteEntry.json`, menolak URL `http://` dengan `null`, dan menolak nama remote tak terdaftar dengan `null`.

2. **[Menengah] Pemeriksa Kompatibilitas Shared Dependency** (`solusi/latihan-2/`)
   Implementasikan fungsi `isCompatibleSharedDep(shellVersion: string, remoteVersion: string): boolean` pada `src/shared-semver.ts`. Fungsi mengekstrak angka versi mayor dari string semver (abaikan prefiks simbol rentang seperti `^` atau `~` di awal string), lalu memastikan shell dan remote berbagi versi mayor yang sama dan tidak kosong. Uji dengan `test/shared-semver.test.ts`.
   - *Kriteria selesai:* Perintah `pnpm run typecheck && pnpm test` di `solusi/latihan-2/` lulus 100%, mengembalikan `true` untuk pasangan `('22.3.3', '22.1.0')` dan `false` untuk pasangan beda mayor `('22.3.3', '21.0.0')`.

3. **[Menengah] Matcher Routing Strangler Fig** (`solusi/latihan-3/`)
   Implementasikan fungsi `resolveStranglerTarget(routePath: string, migratedPrefixes: readonly string[], canaryBranches: readonly string[], branchCode: string): 'MODERN_NG' | 'LEGACY'` pada `src/strangler-target.ts`. Fungsi mengembalikan `'MODERN_NG'` hanya jika `routePath` cocok dengan salah satu awalan di `migratedPrefixes` dan `branchCode` termasuk di dalam `canaryBranches`; selain itu kembalikan `'LEGACY'`. Verifikasi dengan `test/strangler-target.test.ts`.
   - *Kriteria selesai:* Perintah `pnpm run typecheck && pnpm test` di `solusi/latihan-3/` lulus 100%, mengembalikan `'MODERN_NG'` untuk `('/cif/search', ['/cif'], ['JKT-01'], 'JKT-01')` dan `'LEGACY'` untuk cabang non-canary `SBY-02`.

4. **[Dasar] Validator Tag Custom Element W3C** (`solusi/latihan-4/`)
   Implementasikan fungsi `isValidCustomElementTag(tag: string): boolean` pada `src/custom-element-tag.ts` agar memvalidasi nama tag Custom Element `@angular/elements` sesuai pola kebab-case berawalan huruf kecil dan wajib mengandung minimal satu tanda hubung (`-`). Sebagai perluasan tantangan opsional di luar test bawaan, Anda dapat mempelajari daftar reserved tag name dalam spesifikasi W3C HTML (seperti `annotation-xml` atau `font-face`) dan menambahkan validasi penolakan prefix non-`fc-`. Verifikasi dengan `test/custom-element-tag.test.ts`.
   - *Kriteria selesai:* Perintah `pnpm run typecheck && pnpm test` di `solusi/latihan-4/` lulus 100%, mengembalikan `true` untuk `'fc-cif-quick-card'`, serta `false` untuk `'cifcard'` (tanpa tanda hubung) dan `'Fc-Card'` (mengandung huruf kapital).

Untuk menjalankan seluruh latihan sekaligus dari PowerShell, Anda dapat menggunakan loop singkat berikut:

```powershell
1..4 | ForEach-Object {
  Push-Location "..\solusi\latihan-$_"
  try {
    pnpm install --frozen-lockfile --silent
    pnpm run typecheck
    pnpm test
  } finally {
    Pop-Location
  }
}
```

---

## Ringkasan

- Gunakan komposisi build-time di monorepo Nx sebagai pilihan default selama seluruh squad memakai versi Angular yang sama dan jadwal rilis terpadu belum menjadi hambatan utama.
- **Native Federation** menggantikan ketergantungan Webpack Module Federation pada Angular 22 dengan memanfaatkan standar browser terbuka: ES Modules hasil build esbuild, metadata `remoteEntry.json`, dan Import Maps di runtime.
- Disiplin **shared dependency singleton** pada versi mayor yang cocok sangat krusial di Angular 22 Zoneless; beda versi mayor berisiko memecahkan DI injector atau scheduler Signals sehingga lebih aman di-isolasi via Web Components atau reverse proxy penuh.
- `@angular/elements` (`createCustomElement`) memungkinkan komponen Standalone modern di-embed mulus ke portal legacy JSP, ASP.NET WebForms, atau AngularJS dengan kontrak HTML standar: atribut string, signal `input()`, `CustomEvent`, dan nama tag kebab-case ber-prefix (`fc-*`).
- Pola **Strangler Fig** menggeser trafik portal perbankan secara bertahap berdasarkan awalan rute yang sudah siap dan allowlist cabang canary (`JKT-01`, `BDG-03`), sehingga tim dapat melakukan rollback cepat tanpa menghentikan operasional cabang.
- Selalu selaraskan kepatuhan perbankan di seluruh batas micro-frontend: otorisasi maker-checker berbasis sesi BFF terpusat (`BR-01`), nominal integer Rupiah via `Intl.NumberFormat('id-ID', ...)` (`BR-02`), serta larangan menaruh data PII mentah di atribut HTML DOM (`BR-04`).
- Validasi HTTPS, kebijakan caching manifest `no-cache` vs chunk immutable, observability berlabel `mfe.name`/`mfe.version`, dan pengujian otomatis Vitest 5 adalah prasyarat wajib sebelum menjalankan micro-frontends di produksi.

---

## Referensi resmi

- [Angular Docs · Angular Elements Overview](https://angular.dev/guide/elements)
- [Angular Docs · Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [Angular Docs · Signals Overview](https://angular.dev/guide/signals)
- [MDN Web Docs · Using Custom Elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements)
- [MDN Web Docs · HTML Import Maps](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/script/type/importmap)
- [Nx Docs · Enforce Module Boundaries](https://nx.dev/features/enforce-module-boundaries)
- [Module Federation Official Docs](https://module-federation.io/)
- [Angular Architects · Micro Frontends with Modern Angular & Angular Elements](https://www.angulararchitects.io/en/blog/micro-frontends-with-modern-angular-part-2-multi-version-and-multi-framework-solutions-with-angular-elements-and-web-components/)

---

## Checkpoint capstone

- [x] Ekstraksi modul opsional Native Federation / Web Component FinCore siap diuji pada [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).
- [ ] Manifest remote HTTPS, allowlist cabang canary (`JKT-01`, `BDG-03`), dan guard `customElements.get(tagName)` sudah lulus seluruh unit test Vitest 5 serta `uji.ps1` (7/7).
- [ ] Tidak ada atribut DOM widget yang memuat NIK mentah (`BR-04`) dan seluruh keputusan otorisasi maker-checker (`BR-01`) tetap diverifikasi ulang oleh backend.

---

**Navigasi:** [← Modul 20: Monorepo & Shared Design System](../20-monorepo-shared-design-system-dan-tooling/README.md) · [Bagian IV: Arsitektur Skala Besar](../README.md) · [Modul 22: Containerization & Docker →](../../bagian-5-devops-dan-operasi/22-containerization-multistage-docker-dan-runtime-config/README.md) · [Silabus](../../../SILABUS.md)
