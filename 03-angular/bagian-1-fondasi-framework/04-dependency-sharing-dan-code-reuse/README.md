# Modul 04 · Dependency Sharing & Code Reuse

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
>
> **Prasyarat:** Memahami Signals, `DestroyRef`, dan komponen Standalone (Modul 01–03).

Pada modul ini kita membangun pola berbagi dependency dan penggunaan ulang kode yang terstruktur di Angular 22 melalui sistem [Dependency injection (DI)](../../../05-lampiran/glosarium.md#dependency-injection) hierarkis (`inject()`, `InjectionToken`, dan resolution modifiers), komposisi perilaku UI lewat `hostDirectives` serta `host` object, dan `Pipe` murni seperti `MaskNikPipe` untuk kepatuhan `BR-04` [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp). Fondasi ini krusial agar puluhan fitur operasional di **FinCore Portal** tetap konsisten, aman, mudah diuji dengan Vitest 5, dan tidak terikat erat satu sama lain.

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda dapat:

1. **Menjelaskan** cara kerja sistem Dependency Injection hierarkis Angular 22 (`EnvironmentInjector`, `ElementInjector`, hingga `NullInjector`) serta peran `inject()` dalam konteks eksekusi yang valid (injection context).
2. **Membedakan** penggunaan `providedIn: 'root'`, `InjectionToken`, factory provider, dan resolution modifiers (`optional`, `self`, `skipSelf`, `host`) untuk skenario konfigurasi global maupun override per cabang.
3. **Membuat** directive reusable menggunakan `host` object dan mengomposisikannya ke komponen Standalone melalui `hostDirectives` (Directive Composition API) tanpa class inheritance yang kaku.
4. **Mengonfigurasi** `Pipe` murni (`pure: true`) seperti `MaskNikPipe` untuk transformasi tampilan data pribadi sensitif (`BR-04`) dan format nominal rupiah tanpa memutasi nilai sumber di state.
5. **Menguji** serta **men-debug** integrasi DI, `hostDirectives`, dan pure `Pipe` pada mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) menggunakan `TestBed` dan Vitest 5, termasuk mencegah runtime error `NG0203`.

## Konsep

### Masalah yang diselesaikan

Saat membangun **FinCore Portal** di domain `fincore.test`, sebuah halaman pencarian nasabah CIF awalnya terasa ringan dikelola. Namun begitu aplikasi berkembang menjadi puluhan modul—mutasi rekening, koreksi jurnal, antrean persetujuan maker-checker (`BR-01`), dan audit trail (`BR-04`)—tiga masalah muncul berulang di hampir setiap layar.

Pertama, **tight coupling dan prop drilling**. Jika komponen membuat `new AuditLogService()` sendiri, setiap layar memegang daftar log terpisah sehingga dashboard audit pusat tidak melihat aktivitas lintas halaman. Sebaliknya, mengoper objek konfigurasi dari akar ke komponen terdalam lewat input membuat template berisik dan rapuh.

Kedua, **class inheritance yang kaku**. Berbagi perilaku pelacakan hover dan klik audit via `extends BaseAuditComponent` cepat mentok karena TypeScript hanya mendukung satu superclass. Begitu komponen butuh perilaku keyboard atau tooltip lain, rantai pewarisan menjadi sulit diubah tanpa merusak subclass.

Ketiga, **duplikasi transformasi tampilan sensitif**. NIK nasabah seperti `3171000000000001` wajib di-mask menjadi `3171********0001` sesuai `BR-04` UU PDP, sedangkan nominal integer rupiah (misalnya `1500000`) harus diformat via `Intl.NumberFormat('id-ID', ...)` tanpa mengubah nilai mentah di model. Jika setiap komponen menyalin logika slicing sendiri, satu kelalaian dapat membocorkan data pribadi ke layar.

Angular mengatasi ketiganya lewat Dependency Injection hierarkis (`inject()` dan `InjectionToken`), Directive Composition API (`hostDirectives` dan `host` object), serta pure `Pipe`.

### Mental model Dependency Injection (DI) dan `inject()`

Prinsip inti DI adalah [Inversion of Control (IoC)](../../../05-lampiran/glosarium.md#ioc): komponen tidak membuat dependency sendiri, melainkan mendeklarasikan kontrak yang dibutuhkan lalu container injector menyerahkan instansinya saat runtime. Manfaat terbesarnya terasa saat pengujian karena provider produksi bisa ditukar dengan stub lokal tanpa menyentuh logika komponen.

Di Angular 22, fungsi `inject()` menggantikan constructor parameter injection panjang. Ada tiga alasan praktis di balik pilihan ini: inferensi tipe TypeScript otomatis tanpa mengulang anotasi, kemampuan membuat fungsi helper reusable yang memanggil `inject()` secara internal tanpa boilerplate `super(...)`, serta keseragaman pola antara class komponen/directive dan fungsi seperti route guard (`CanMatchFn`), resolver, atau HTTP interceptor.

Syarat terpenting yang wajib diingat: **`inject()` hanya boleh berjalan di dalam injection context**, yaitu jendela sinkron ketika Angular mengikat eksekusi ke injector aktif:

- Field initializer pada `@Component`, `@Directive`, `@Pipe`, atau `@Injectable`.
- Tubuh `constructor` class tersebut.
- Fungsi `factory` pada `InjectionToken`, `useFactory` provider, serta `provideAppInitializer`.
- Fungsi route guard, resolver, dan HTTP interceptor fungsional.
- Callback di dalam `runInInjectionContext(injector, () => { ... })`.

Di luar konteks itu—seperti di dalam `setTimeout`, `.subscribe(...)`, `Promise.then(...)`, atau method klik—injector aktif sudah dilepas dari call stack sehingga `inject()` melempar error runtime `NG0203`. Minta seluruh dependency secara deklaratif saat objek dibangun, simpan ke properti `readonly`, lalu pakai referensi itu di callback asinkron.

```typescript
// Pseudo-code, tidak untuk dijalankan
import { Directive, inject } from '@angular/core';
import { AuditLogService } from './fincore.tokens';

@Directive({ selector: '[fcExample]' })
export class ExampleDirective {
  // Sah: berada di field initializer (injection context)
  private readonly audit = inject(AuditLogService);

  handleApprove(): void {
    // Aman: memakai referensi hasil injeksi awal
    this.audit.record('approve:triggered');
  }
}
```

### Hierarki injector dan resolution modifiers

Tidak semua dependency layak menjadi singleton global. Di FinCore Portal, `AuditLogService` harus satu instansi agar seluruh log terkumpul terpusat, tetapi layar kantor wilayah tertentu bisa saja meng-override `FINCORE_CONFIG` atau menambahkan `OPTIONAL_AUDIT_PREFIX` khusus tanpa memengaruhi modul lain. Untuk kebutuhan ini, Angular memiliki dua hierarki injector:

1. **`EnvironmentInjector`:** mengelola provider aplikasi, environment, dan route. Puncaknya `NullInjector`, diikuti platform injector, root injector (`providedIn: 'root'` dan `appConfig.providers`), serta injector turunan untuk lazy route.
2. **`ElementInjector`:** terbentuk per elemen DOM yang memuat komponen atau directive. Properti `providers` terlihat oleh komponen, template, dan konten `<ng-content>`, sedangkan `viewProviders` hanya terlihat oleh view internal komponen.

Saat `inject(TOKEN)` dipanggil, Angular mencari dari `ElementInjector` komponen tersebut naik ke parent, lalu melompat ke `EnvironmentInjector` route, root injector, platform, hingga `NullInjector`. Begitu token ditemukan, pencarian berhenti sehingga injector lebih dekat selalu meng-override injector lebih atas. Jika tidak ditemukan sampai puncak, Angular melempar error `NG0201`—kecuali perilaku itu diubah oleh resolution modifiers:

| Modifier | Perilaku resolusi | Kasus di FinCore Portal |
|---|---|---|
| `{ optional: true }` | Mengembalikan `null` alih-alih melempar `NG0201` saat token absen. | Membaca `OPTIONAL_AUDIT_PREFIX` dengan fallback `'DEFAULT'`. |
| `{ self: true }` | Hanya memeriksa `ElementInjector` elemen saat ini. | Memastikan directive memakai state lokal di host yang sama. |
| `{ skipSelf: true }` | Melewati injector saat ini dan mencari mulai parent ke atas. | Wrapper cabang membaca `FINCORE_CONFIG` induk lalu menggabungkannya. |
| `{ host: true }` | Membatasi pencarian hingga host element view komponen terkait. | Directive form mencegah kebocoran controller dari ancestor luar. |

```mermaid
flowchart TD
    A["AppComponent: inject(TOKEN)"] --> B["ElementInjector Komponen Anak"]
    B -->|"tidak ada, naik"| C["ElementInjector Komponen Induk"]
    C -->|"tidak ada, lompat"| D["EnvironmentInjector (Route / Lazy Feature)"]
    D -->|"tidak ada, naik"| E["Root EnvironmentInjector (providedIn: 'root')"]
    E -->|"tidak ada, naik"| F["Platform Injector"]
    F -->|"tidak ada, naik"| G["NullInjector (throw NG0201 atau null jika optional)"]
```

Opsi ini bisa digabung, misalnya `inject(OPTIONAL_AUDIT_PREFIX, { optional: true, skipSelf: true })`. Saat `{ optional: true }` dipakai dengan `strict: true`, TypeScript otomatis memberi tipe kembalian `T | null` sehingga Anda terdorong menangani fallback seperti `?? 'DEFAULT'`.

### `InjectionToken`, `providedIn: 'root'`, dan tree-shaking

Karena `interface` dan `type` TypeScript hilang saat di-compile menjadi JavaScript (type erasure), kita tidak bisa memanggil `inject(FinCoreConfig)`. [InjectionToken](../../../05-lampiran/glosarium.md#injection-token) menjadi kunci runtime unik sekaligus pembawa kontrak generic `<T>` pada waktu compile.

Token dengan `providedIn: 'root'` dan fungsi `factory` mendukung [tree-shaking](../../../05-lampiran/glosarium.md#tree-shaking): bila tidak ada satu pun konsumen yang meng-inject-nya, konfigurasi default ikut dibuang dari bundle produksi. Sebaliknya, token bare tanpa `providedIn` seperti `OPTIONAL_AUDIT_PREFIX` ditujukan untuk pemakaian bersama `{ optional: true }` atau registrasi eksplisit via factory provider.

```typescript
// Pseudo-code, tidak untuk dijalankan
import { InjectionToken, makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

export interface FinCoreConfig {
  portalDomain: string;
  maskPiiByDefault: boolean;
}

export const FINCORE_CONFIG = new InjectionToken<FinCoreConfig>('FINCORE_CONFIG', {
  providedIn: 'root',
  factory: () => ({ portalDomain: 'fincore.test', maskPiiByDefault: true }),
});

export function provideFinCore(config: FinCoreConfig): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: FINCORE_CONFIG, useValue: config }]);
}
```

Membungkus token dalam fungsi `provideFinCore(...)` berbasis `makeEnvironmentProviders` menyembunyikan detail wiring token dari pemanggil sekaligus mencegah developer mendaftarkan provider global secara keliru di `providers` komponen. Untuk skenario khusus, provider juga mendukung `useClass` (tukar implementasi class saat test), `useFactory` (buat nilai dinamis lewat `inject()`), dan `useExisting` (alias ke token singleton lain). Adapun service class seperti `AuditLogService` memakai `@Injectable({ providedIn: 'root' })` agar tetap singleton sekaligus ramah tree-shaking.

### Directive Composition API (`hostDirectives`) dan `host` object

Perilaku lintas komponen seperti tracking hover audit, penanda atribut `data-hovered`, atau shortcut aksesibilitas sebaiknya dibangun lewat komposisi, bukan class inheritance. Angular 22 menyediakan dua fitur untuk ini: **`host` object** dan **`hostDirectives`**.

`host` object di dalam metadata `@Directive` atau `@Component` mendeklarasikan binding atribut (`'[attr.data-hovered]': 'hovered()'`) serta event listener (`'(mouseenter)': 'onEnter()'`) secara terpusat. Semua ekspresinya diperiksa oleh `strictTemplates: true` dan otomatis dibersihkan saat elemen dihancurkan tanpa decorator `@HostListener` atau `@HostBinding` lama.

`hostDirectives` lalu menempelkan directive Standalone lain langsung ke host element komponen pada waktu compile. Input dan output directive tidak bocor otomatis ke API komponen host kecuali diekspos eksplisit via `{ directive, inputs, outputs }`. Karena `AuditHoverDirective` berbagi injector yang sama dengan `AppComponent`, keduanya menerima instansi singleton `AuditLogService` yang identik. Bila perilaku hanya dibutuhkan di satu tombol di dalam template (bukan host komponen), impor directive di `imports` dan pasang atribut `[fcAuditHover]` pada elemen tersebut.

```mermaid
flowchart LR
    A["AuditLogService (providedIn: 'root')"] -->|"inject()"| B["AuditHoverDirective (host object)"]
    B -->|"hostDirectives"| C["AppComponent (fc-root)"]
    D["FINCORE_CONFIG (InjectionToken)"] -->|"inject()"| C
    E["MaskNikPipe (pure: true)"] -->|"template pipe"| C
```

### Pure Pipe untuk transformasi tampilan yang deterministik

Format tampilan seperti masking NIK (`BR-04`), konversi tanggal UTC ke `Asia/Jakarta`, atau format integer rupiah (`Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 })`) sangat cocok diletakkan di **`Pipe` murni (`pure: true`)**. Layaknya [pure function](../../../05-lampiran/glosarium.md#pure-function), pure `Pipe` bersifat deterministik tanpa efek samping dan tidak memutasi data sumber.

Berdasarkan [referential equality](../../../05-lampiran/glosarium.md#referential-equality), Angular hanya memanggil ulang `transform()` ketika nilai input berubah. Pada tabel mutasi besar di mode Zoneless dan `OnPush`, optimasi ini menghemat CPU ketika state lain (misalnya `hovered` atau jumlah log audit) berubah. Gunakan `computed()` jika nilai turunan dibutuhkan di logika TypeScript, dan gunakan pure `Pipe` ketika transformasi murni bersifat presentasi di banyak template. Hindari menyuntikkan service ber-state dinamis ke dalam pure `Pipe` karena perubahan internal service tidak memicu evaluasi ulang template.

### Legacy Bridge Note

Di codebase Angular klasik (v8–v16), Anda masih akan menjumpai `NgModule`, `Zone.js`, dan decorator lama. Tabel ini membantu memetakan padanannya tanpa harus melakukan rewrite sekaligus:

| Aspek | Pola Legacy | Pola Modern (Angular 22) |
|---|---|---|
| Konsumsi DI | `constructor(@Optional() @SkipSelf() private audit?: AuditService)` | `readonly audit = inject(AuditLogService, { optional: true, skipSelf: true });` |
| Konfigurasi global | `FinCoreModule.forRoot(config)` | `provideFinCore(config)` + `makeEnvironmentProviders` |
| Registrasi | `@NgModule({ declarations: [MaskNikPipe, AuditHoverDirective] })` | Standalone default (`imports` / `hostDirectives`) |
| Binding host | `@HostListener` & `@HostBinding` | `host: { ... }` object |
| Berbagi perilaku | `extends BaseAuditComponent` | `hostDirectives: [AuditHoverDirective]` |
| Deteksi perubahan | [NgZone / Zone.js](../../../05-lampiran/glosarium.md#ngzone) global | Zoneless + Signal + [Change detection](../../../05-lampiran/glosarium.md#change-detection) `OnPush` |

## Praktik

Pada bagian praktik ini kita membedah proyek lab nyata di folder [`kode/`](kode/README.md) yang memodelkan skenario **FinCore Portal** menggunakan Angular `22.3.3`, TypeScript `6.0.3`, dan Vitest `5.1.2` dalam mode Zoneless. Kita berjalan bertahap dari konfigurasi dasar, token dan service DI, pure pipe `MaskNikPipe`, directive `AuditHoverDirective`, komponen host `AppComponent`, hingga pengujian unit dengan `TestBed`.

### Langkah 1 · Memahami konfigurasi project dan Zoneless bootstrap

Sebelum menulis token dan komponen, kita periksa terlebih dahulu versi dependency dan opsi compiler ketat yang aktif di proyek lab. File `kode/package.json` menetapkan `@angular/core` dan `@angular/common` di `22.3.3`, `@angular/cli` dan `@angular/build` di `22.3.1`, `typescript` di `6.0.3`, serta `vitest` di `5.1.2`:

```json
{
  "name": "fincore-m04-di-directives-pipes",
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

Selanjutnya, file `kode/tsconfig.json` mengaktifkan seluruh pemeriksaan ketat termasuk `strictTemplates: true`, `strictInjectionParameters: true`, dan `strictInputAccessModifiers: true`. Pengaturan inilah yang memastikan tipe `InjectionToken`, opsi `{ optional: true }`, dan argumen `Pipe` diverifikasi sejak waktu compile:

```json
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
  }
}
```

Untuk fondasi runtime Zoneless, `app.config.ts` mendaftarkan `provideZonelessChangeDetection()`, lalu `src/main.ts` mem-bootstrap `AppComponent` bersama konfigurasi tersebut tanpa `NgModule` maupun `Zone.js`. Berikut berkas `kode/src/app/app.config.ts`, `kode/src/main.ts`, `kode/src/index.html`, dan `kode/src/styles.css` apa adanya:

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

```typescript
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore Portal · Modul 04 DI, Directives & Pipes</title>
    <base href="/" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <fc-root></fc-root>
  </body>
</html>
```

```css
/* File: src/styles.css */
body {
  font-family: system-ui, -apple-system, sans-serif;
  margin: 0;
  padding: 1.5rem;
}
```

Perhatikan bahwa di `angular.json`, prefix selector proyek ini adalah `fc` sehingga root component memakai selector `<fc-root></fc-root>`. Seluruh gaya minimal CSS diletakkan di `src/styles.css` tanpa runtime styling library tambahan.

### Langkah 2 · Mendefinisikan `InjectionToken` dan `AuditLogService`

Sekarang kita lihat berkas inti Dependency Injection di `kode/src/app/fincore.tokens.ts`. File ini mendemonstrasikan tiga pola sekaligus: `InjectionToken` dengan nilai default tree-shakeable (`FINCORE_CONFIG`), `InjectionToken` bare yang sengaja tidak punya nilai bawaan untuk menguji modifier `{ optional: true }` (`OPTIONAL_AUDIT_PREFIX`), dan singleton service reaktif berbasis Signal (`AuditLogService`).

```typescript
// File: src/app/fincore.tokens.ts
import { Injectable, InjectionToken, signal } from '@angular/core';

export interface FinCoreConfig {
  portalDomain: string;
  maskPiiByDefault: boolean;
}

export const FINCORE_CONFIG = new InjectionToken<FinCoreConfig>('FINCORE_CONFIG', {
  providedIn: 'root',
  factory: () => ({
    portalDomain: 'fincore.test',
    maskPiiByDefault: true,
  }),
});

export const OPTIONAL_AUDIT_PREFIX = new InjectionToken<string>('OPTIONAL_AUDIT_PREFIX');

@Injectable({ providedIn: 'root' })
export class AuditLogService {
  readonly entries = signal<string[]>([]);

  record(event: string): void {
    this.entries.update((list) => [...list, event]);
  }
}
```

Cermati metode `record(event)` pada `AuditLogService`. Kita memperbarui signal `entries` secara immutable memakai spread `[...list, event]` alih-alih `list.push(event)`. Mengapa? Karena pada mode Zoneless dan Signals, pembaruan referensi array baru memastikan seluruh konsumen reaktif (seperti `audit.entries().length` di template `AppComponent`) menerima notifikasi perubahan dengan akurat. Selain itu, perhatikan `portalDomain` memakai domain fiktif `'fincore.test'` sesuai aturan isolasi data uji.

### Langkah 3 · Membuat pure `MaskNikPipe` untuk kepatuhan `BR-04`

Langkah berikutnya adalah mengisolasi logika masking NIK 16 digit ke dalam pure `Pipe` Standalone di `kode/src/app/mask-nik.pipe.ts`. Karena `pure: true`, Angular menjamin fungsi `transform()` hanya dijalankan kembali saat string input `nik` berubah nilainya.

```typescript
// File: src/app/mask-nik.pipe.ts
import { Pipe, type PipeTransform } from '@angular/core';

@Pipe({
  name: 'maskNik',
  pure: true,
})
export class MaskNikPipe implements PipeTransform {
  transform(nik: string): string {
    const clean = nik.trim();
    if (clean.length < 8) return clean;
    const head = clean.slice(0, 4);
    const tail = clean.slice(-4);
    return `${head}${'*'.repeat(clean.length - 8)}${tail}`;
  }
}
```

Lihat cara implementasi ini menangani kasus tepi secara defensif tanpa memutasi nilai asli:

- `nik.trim()` membersihkan spasi liar di awal atau akhir string sehingga panjang karakter yang dihitung tidak meleset.
- Penjaga `if (clean.length < 8) return clean;` mencegah `clean.length - 8` menghasilkan angka negatif yang akan melempar `RangeError` pada `'*'.repeat(...)`.
- Untuk NIK standar 16 digit `'3171000000000001'`, `head` mengambil `'3171'`, `tail` mengambil `'0001'`, dan bagian tengah diisi 8 karakter bintang sehingga output menjadi `'3171********0001'`.

### Langkah 4 · Menyusun `AuditHoverDirective` dengan `host` object

Selanjutnya kita buat directive reusable `AuditHoverDirective` di `kode/src/app/audit-hover.directive.ts`. Directive ini tidak merender DOM baru; ia hanya menambahkan kemampuan observasi hover dan pencatatan audit ke elemen mana pun yang memakainya—baik lewat selector atribut `[fcAuditHover]` maupun lewat `hostDirectives`.

```typescript
// File: src/app/audit-hover.directive.ts
import { Directive, inject, signal } from '@angular/core';
import { AuditLogService } from './fincore.tokens';

@Directive({
  selector: '[fcAuditHover]',
  host: {
    '[attr.data-hovered]': 'hovered()',
    '(mouseenter)': 'onEnter()',
    '(mouseleave)': 'onLeave()',
  },
})
export class AuditHoverDirective {
  private readonly audit = inject(AuditLogService);
  readonly hovered = signal(false);

  onEnter(): void {
    this.hovered.set(true);
    this.audit.record('hover:cif-row');
  }

  onLeave(): void {
    this.hovered.set(false);
  }
}
```

Perhatikan bagaimana `AuditHoverDirective` memanggil `inject(AuditLogService)` langsung di field initializer (injection context yang valid) dan menyimpan status hover dalam signal `hovered`. Saat event `mouseenter` terjadi pada host element, `this.hovered.set(true)` memberi tahu Angular Zoneless untuk memperbarui atribut `data-hovered="true"` di DOM sekaligus mencatat string `'hover:cif-row'` ke `AuditLogService`—semua tanpa satu baris `@HostListener` atau `@HostBinding` pun.

### Langkah 5 · Merangkai `AppComponent` dengan `inject()`, `hostDirectives`, dan `MaskNikPipe`

Kini seluruh potongan tadi kita satukan di `kode/src/app/app.component.ts`. Komponen ini bertindak sebagai komponen akar `fc-root` sekaligus host bagi `AuditHoverDirective`.

```typescript
// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { AuditHoverDirective } from './audit-hover.directive';
import {
  AuditLogService,
  FINCORE_CONFIG,
  OPTIONAL_AUDIT_PREFIX,
} from './fincore.tokens';
import { MaskNikPipe } from './mask-nik.pipe';

@Component({
  selector: 'fc-root',
  imports: [MaskNikPipe],
  hostDirectives: [AuditHoverDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore DI &amp; UU PDP Masking ({{ config.portalDomain }})</h1>
      <p data-testid="masked-nik">NIK Nasabah: {{ nik() | maskNik }}</p>
      <p data-testid="prefix">Audit Prefix: {{ prefix }}</p>
      <p data-testid="audit-count">Log tercatat: {{ audit.entries().length }}</p>
    </main>
  `,
})
export class AppComponent {
  readonly config = inject(FINCORE_CONFIG);
  readonly audit = inject(AuditLogService);
  readonly prefix = inject(OPTIONAL_AUDIT_PREFIX, { optional: true }) ?? 'DEFAULT';
  readonly nik = signal('3171000000000001');
}
```

Beberapa hal penting yang perlu diperhatikan dari kode di atas:

- `imports: [MaskNikPipe]` cukup mencantumkan pipe yang benar-benar dipakai di template. `AuditHoverDirective` **tidak perlu** dimasukkan ke `imports` karena sudah dipasang melalui `hostDirectives: [AuditHoverDirective]`.
- `inject(OPTIONAL_AUDIT_PREFIX, { optional: true }) ?? 'DEFAULT'` memanfaatkan narrowing tipe otomatis (`string | null` menjadi `string`) dan menjaga komponen tetap tangguh saat token opsional tidak disediakan.
- Nilai NIK mentah `'3171000000000001'` tetap utuh di signal `nik`, sementara DOM hanya menerima hasil masking `{{ nik() | maskNik }}`.
- `changeDetection: ChangeDetectionStrategy.OnPush` menegaskan bahwa komponen ini hanya diperiksa ulang ketika signal atau input yang dibacanya berubah.

### Langkah 6 · Menulis unit test dengan Vitest 5 dan `TestBed`

Untuk memastikan seluruh kontrak DI, `MaskNikPipe`, dan `hostDirectives` bekerja benar di mode Zoneless, kita periksa berkas pengujian `kode/src/app/app.component.spec.ts`:

```typescript
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 04 — DI inject(), hostDirectives & MaskNikPipe', () => {
  it('menyuntikkan token, menerapkan MaskNikPipe BR-04, dan menjalankan hostDirectives', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    const nikEl = fixture.nativeElement.querySelector('[data-testid="masked-nik"]');
    const prefixEl = fixture.nativeElement.querySelector('[data-testid="prefix"]');
    expect(nikEl?.textContent).toContain('3171********0001');
    expect(prefixEl?.textContent).toContain('DEFAULT');

    fixture.nativeElement.dispatchEvent(new MouseEvent('mouseenter'));
    await fixture.whenStable();

    expect(fixture.nativeElement.getAttribute('data-hovered')).toBe('true');
    expect(fixture.componentInstance.audit.entries()).toEqual(['hover:cif-row']);
  });
});
```

Perhatikan pemakaian `await fixture.whenStable()` pada lingkungan pengujian Zoneless alih-alih bergantung pada tick `Zone.js`. Setelah event `MouseEvent('mouseenter')` dikirim ke `fixture.nativeElement`, `whenStable()` menunggu siklus penjadwalan perubahan Angular selesai sehingga kita dapat memverifikasi dua efek sekaligus: perubahan atribut DOM `data-hovered="true"` dari `host` object directive serta pencatatan event `'hover:cif-row'` ke instansi singleton `AuditLogService` yang sama.

### Menjalankan dan menguji

Pastikan Anda memakai Node.js `>= 26` dan pnpm `>= 10`. Dari folder `03-angular/bagian-1-fondasi-framework/04-dependency-sharing-dan-code-reuse/kode`, jalankan perintah PowerShell berikut secara berurutan:

```powershell
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` akan memeriksa versi Node.js dan pnpm, menjalankan `ng build`, `tsc --noEmit`, dan `ng test --no-watch --no-progress` di `kode/`, menguji seluruh `solusi/latihan-1..4`, memeriksa header `File:` di semua berkas sumber, memvalidasi tidak adanya UTF-8 BOM maupun byte NUL, serta memastikan fitur inti (`hostDirectives`, `optional: true`, dan `maskNik`) terpasang. Keluaran yang diharapkan kurang lebih sebagai berikut:

```text
=== Menguji Modul 04 Angular 22 · DI, Directives & Pure Pipes ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
Initial chunk files | Names         |  Raw size | Estimated transfer size
main-7JPYFOPQ.js    | main          | 103.14 kB |                31.07 kB
styles-WGQOMEGA.css | styles        |  77 bytes |                77 bytes

                    | Initial total | 103.21 kB |                31.14 kB

 ✓  fincore-m04  src/app/app.component.spec.ts (1 test) 36ms
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] inject(), InjectionToken, hostDirectives & MaskNikPipe terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 04 Angular).
```

## Konvensi & best practice production

Ketika modul dan fitur di aplikasi enterprise bertumbuh melampaui satu tim kecil, konsistensi pola DI dan penggunaan ulang kode menentukan apakah codebase tetap ringan dirawat atau berubah menjadi benang kusut yang penuh bug tersembunyi. Berikut konvensi yang umum ditegakkan tim frontend Angular profesional:

- **Gunakan `@Injectable({ providedIn: 'root' })` sebagai default untuk service.** Mendaftarkan service secara global via `providedIn: 'root'` menjamin perilaku singleton sekaligus mempertahankan dukungan tree-shaking otomatis. Hanya batasi scope ke route `providers` atau komponen `providers` ketika state service memang *harus* dihancurkan begitu pengguna meninggalkan layar tersebut (misalnya wizard multi-langkah atau state filter sementara per tab).
- **Ekspos konfigurasi library melalui fungsi `provide*()` berbasis `makeEnvironmentProviders`.** Alih-alih meminta tim lain mengimpor token mentah, bungkus konfigurasi dalam helper bertipe aman seperti `provideFinCoreConfig(options)`. Pendekatan ini mempermudah evolusi internal token di masa depan tanpa memicu breaking change di ratusan file pemanggil.
- **Hindari `inject()` di utility non-Angular tanpa kontrak eksplisit.** Fungsi logika bisnis murni seperti `maskNik(nik)` sebaiknya menerima input sebagai parameter biasa, bukan memanggil `inject()`. Hal ini memungkinkan fungsi tersebut diuji langsung dengan Vitest dalam hitungan milidetik tanpa perlu membangun `TestBed`.
- **Utamakan `hostDirectives` dan `host` object untuk perilaku lintas komponen.** Selalu tanyakan apakah sebuah class induk benar-benar merepresentasikan hubungan "adalah sebuah" (is-a). Jika hanya "memiliki perilaku" (has-a) seperti tracking hover, tooltip, atau shortcut keyboard, pilih directive komposisional.
- **Waspadai [barrel file](../../../05-lampiran/glosarium.md#barrel-file) berlebihan saat berbagi token dan service.** File `index.ts` yang mengekspor ulang seluruh token, directive, pipe, dan komponen dalam satu bundel besar rawan memicu [circular dependency](../../../05-lampiran/glosarium.md#circular-dependency) serta menyulitkan bundler mengeliminasi kode mati. Pisahkan ekspor per domain atau gunakan path impor langsung yang jelas.
- **Jaga kemurnian data sensitif dan presisi uang.** Simpan nilai uang dalam integer rupiah (bukan float), format hanya di layer tampilan via `Intl.NumberFormat('id-ID', ...)`, dan terapkan masking NIK (`BR-04`) secara default di setiap titik tampilan tabel maupun daftar sebelum pengguna mengajukan alasan pengungkapan data.

> [!IMPORTANT]
> **Di production:** Selalu gunakan `@Injectable({ providedIn: 'root' })` untuk service stateless maupun audit log pusat agar tree-shaking dan konsistensi singleton berjalan optimal, serta jadikan masking data pribadi (`MaskNikPipe`) sebagai tampilan default sebelum alur pengungkapan ber-alasan (`BR-04`) dieksekusi di backend. Jangan pernah mencatat NIK mentah, nomor rekening penuh, atau token autentikasi ke `AuditLogService` maupun `console.log`.

## Kesalahan umum (anti-pattern)

Berikut empat kesalahan yang paling sering ditemui ketika developer mulai menggunakan `inject()`, hierarki injector, `hostDirectives`, dan `Pipe` di proyek Angular 22.

### 1. Memanggil `inject()` di luar injection context

Kesalahan ini paling sering muncul saat developer menganggap `inject()` bisa dipanggil di mana saja layaknya helper statis biasa—misalnya di dalam callback `setTimeout`, `.subscribe()`, atau method klik tombol.

```typescript
// Pseudo-code, tidak untuk dijalankan (salah)
@Component({
  selector: 'fc-broken',
  template: `<button (click)="save()">Simpan</button>`,
})
export class BrokenComponent {
  save(): void {
    setTimeout(() => {
      const audit = inject(AuditLogService);
      audit.record('save:clicked');
    }, 50);
  }
}
```

Akibatnya: Aplikasi tidak gagal saat compile TypeScript, tetapi melempar runtime exception `NG0203: inject() must be called from an injection context` begitu pengguna mengklik tombol Simpan dan callback `setTimeout` dieksekusi.

```typescript
// Pseudo-code, tidak untuk dijalankan (benar)
@Component({
  selector: 'fc-safe',
  template: `<button (click)="save()">Simpan</button>`,
})
export class SafeComponent {
  private readonly audit = inject(AuditLogService);

  save(): void {
    setTimeout(() => {
      this.audit.record('save:clicked');
    }, 50);
  }
}
```

> [!WARNING]
> **Jebakan:** Memanggil `inject()` di dalam callback asinkron (`setTimeout`, `subscribe`, `Promise.then`) atau method event handler klik akan melempar runtime error `NG0203` karena call stack sudah keluar dari injection context Angular. Selalu panggil `inject()` di field initializer class, `constructor`, factory provider, atau bungkus sementara dengan `runInInjectionContext` bila memang mengorkestrasi fungsi dinamis di luar constructor.

### 2. Mengubah Pipe menjadi `pure: false` atau melakukan mutasi di dalam `transform()`

Ketika tampilan sebuah pipe tidak ikut terbarui setelah developer memodifikasi isi array/objek secara in-place (misalnya `rows.push(newRow)`), jalan pintas yang kerap diambil adalah mengganti metadata menjadi `pure: false`.

```typescript
// Pseudo-code, tidak untuk dijalankan (salah)
@Pipe({
  name: 'maskNik',
  pure: false,
})
export class ImpureMaskNikPipe implements PipeTransform {
  transform(nik: string): string {
    console.log('recompute mask', nik);
    return `${nik.slice(0, 4)}********${nik.slice(-4)}`;
  }
}
```

Akibatnya: Method `transform()` dipanggil ulang terus-menerus pada setiap siklus pemeriksaan view meskipun nilai `nik` tidak berubah. Pada tabel mutasi atau daftar CIF berisi ratusan baris, komputasi berulang (terlebih bila disertai pembuatan objek baru atau formatting `Intl.NumberFormat` ulang di tiap baris) akan menggerus performa UI dan responsivitas interaksi pengguna.

```typescript
// File: src/app/mask-nik.pipe.ts (benar)
import { Pipe, type PipeTransform } from '@angular/core';

@Pipe({
  name: 'maskNik',
  pure: true,
})
export class MaskNikPipe implements PipeTransform {
  transform(nik: string): string {
    const clean = nik.trim();
    if (clean.length < 8) return clean;
    const head = clean.slice(0, 4);
    const tail = clean.slice(-4);
    return `${head}${'*'.repeat(clean.length - 8)}${tail}`;
  }
}
```

Pastikan pula Anda selalu memperbarui Signal array atau objek secara immutable (membuat referensi baru) agar `pure: true` bekerja akurat.

### 3. Mendaftarkan ulang service singleton di `providers` komponen tanpa sengaja

Kadang developer baru menambahkan `providers: [AuditLogService]` di metadata `@Component` agar yakin service tersebut "tersedia" bagi komponen, padahal service itu sudah memakai `@Injectable({ providedIn: 'root' })`.

```typescript
// Pseudo-code, tidak untuk dijalankan (salah)
@Component({
  selector: 'fc-approval-panel',
  providers: [AuditLogService],
  template: `<button (click)="approve()">Setujui</button>`,
})
export class ApprovalPanelComponent {
  private readonly audit = inject(AuditLogService);
  approve(): void {
    this.audit.record('approve:ok');
  }
}
```

Akibatnya: Karena aturan resolusi `ElementInjector` memeriksa komponen sendiri terlebih dahulu sebelum naik ke root, `ApprovalPanelComponent` menerima instansi terpisah milik lokal dirinya sendiri. Event `'approve:ok'` masuk ke array lokal dan **tidak pernah muncul** di dashboard audit pusat yang membaca singleton `AuditLogService` di root injector—silent bug yang sulit dilacak di produksi.

```typescript
// Pseudo-code, tidak untuk dijalankan (benar)
@Component({
  selector: 'fc-approval-panel',
  template: `<button (click)="approve()">Setujui</button>`,
})
export class ApprovalPanelComponent {
  private readonly audit = inject(AuditLogService);
  approve(): void {
    this.audit.record('approve:ok');
  }
}
```

Cukup hapus `providers: [AuditLogService]` kecuali Anda memang secara eksplisit menginginkan instance lokal yang terisolasi dari aplikasi utama.

### 4. Menggunakan pewarisan class komponen untuk berbagi perilaku DOM

Ketika beberapa komponen membutuhkan tracking hover dan pencatatan audit yang sama, pewarisan class sering terlihat ringkas di minggu pertama namun menyulitkan di bulan berikutnya.

```typescript
// Pseudo-code, tidak untuk dijalankan (salah)
@Directive()
export abstract class BaseAuditHoverComponent {
  protected readonly audit = inject(AuditLogService);
  readonly hovered = signal(false);
  onEnter(): void {
    this.hovered.set(true);
    this.audit.record('hover:row');
  }
}

@Component({ selector: 'fc-cif-card', template: `...` })
export class CifCardComponent extends BaseAuditHoverComponent {}
```

Akibatnya: Setiap komponen yang ingin memakai tracking hover tidak lagi bisa mewarisi class lain. Selain itu, binding event DOM (`mouseenter`/`mouseleave`) harus disalin ulang ke metadata `host` atau template di setiap subclass, dan konflik nama properti seperti `hovered` mudah terjadi tanpa sengaja saat fitur bertambah.

```typescript
// File: src/app/app.component.ts (ringkas, benar)
@Component({
  selector: 'fc-root',
  imports: [MaskNikPipe],
  hostDirectives: [AuditHoverDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `...`,
})
export class AppComponent {
  // Tidak perlu extends class induk; perilaku menempel via komposisi
}
```

## Di dunia nyata

Pada sistem operasional perbankan dan ERP internal berskala besar—seperti arsitektur yang kita simulasikan pada **FinCore Portal** (`*.fincore.test`)—ratusan layar dikerjakan oleh beberapa squad secara paralel. Satu squad menangani pencarian dan pemutakhiran data nasabah CIF, squad lain mengelola antrean persetujuan maker-checker (`BR-01`), sementara tim platform menjaga design system, telemetri audit, dan utilitas kepatuhan regulasi (`BR-04` UU PDP).

Dalam skenario tersebut, ketiga mekanisme di modul ini menjadi tulang punggung kontrak antar-tim:

- **Pemisahan konfigurasi lintas environment lewat `InjectionToken` dan factory `provide*()`.** Tim platform mendefinisikan token seperti `FINCORE_CONFIG` atau token `CLOCK` (untuk memformat `business_date` UTC ke `Asia/Jakarta`/`Asia/Makassar`/`Asia/Jayapura` secara deterministik saat test). Saat container Docker yang sama dipromosikan dari lingkungan UAT ke production, aplikasi cukup membaca runtime config saat bootstrap lalu menyuntikkannya ke provider tanpa membangun ulang bundle.
- **Override lokal berbasis hierarki injector.** Beberapa unit bisnis—misalnya divisi audit internal atau cabang layanan prioritas—terkadang membutuhkan prefix log atau kebijakan timeout berbeda. Melalui lazy route `providers` dan resolution modifier seperti `{ optional: true, skipSelf: true }`, tim fitur dapat meng-override perilaku di satu subtree rute tanpa memodifikasi service singleton global yang dipakai modul lain.
- **Pemasangan kontrol kepatuhan melalui `hostDirectives`.** Daripada mengandalkan setiap engineer mengingat untuk memanggil `audit.record(...)` di setiap tombol sensitif, tim platform menyediakan directive teruji seperti `AuditHoverDirective` atau directive pelacakan akses PII. Komponen tombol atau kartu CIF cukup mencantumkannya di `hostDirectives`, sehingga pelacakan akses dan atribut `data-*` untuk pengujian E2E seragam di seluruh portal.
- **Masking default dengan pure `Pipe`.** Pada industri jasa keuangan yang diawasi UU PDP, tim audit memeriksa apakah NIK tertutup secara bawaan di layar daftar. Meletakkan logika masking pada `MaskNikPipe` terpusat memudahkan review keamanan dan pemindaian otomatis pola `| maskNik` di pipeline CI.

## Latihan

Seluruh latihan berada di subfolder [`solusi/`](solusi/) dengan project TypeScript 6 dan Vitest 5 mandiri. Kerjakan dari tingkat `[Dasar]` hingga `[Tantangan]`, lalu bandingkan implementasi Anda dan jalankan `pnpm test` di tiap folder latihan.

1. **[Dasar] Latihan 1 — Masking NIK Sesuai UU PDP `BR-04` (`solusi/latihan-1/`):**
   Buat fungsi murni `maskNik(nik: string): string` di `src/mask-nik.ts` yang membersihkan spasi tepi, mempertahankan input bila panjangnya kurang dari 8 karakter, dan menyembunyikan seluruh digit tengah dengan karakter `*` sambil menyisakan 4 digit awal dan 4 digit akhir (contoh: `'3171000000000001'` menjadi `'3171********0001'`). Pastikan fungsi ini tidak membutuhkan `TestBed` agar dapat dipakai ulang oleh `MaskNikPipe` maupun utilitas backend/BFF.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-1/` lulus tanpa error, memverifikasi bahwa `'3171000000000001'` menghasilkan `'3171********0001'`.

2. **[Dasar] Latihan 2 — `InjectionToken` & Provider Factory (`solusi/latihan-2/`):**
   Buat interface `FinCorePortalOptions` (berisi properti `domain: string`), token `PORTAL_OPTIONS` bertipe `InjectionToken<FinCorePortalOptions>`, dan fungsi helper `provideFinCoreConfig(options: FinCorePortalOptions): Provider` di `src/config-provider.ts` yang mengembalikan objek `ValueProvider` (`{ provide: PORTAL_OPTIONS, useValue: options }`). Rasakan bagaimana pembungkusan provider factory menyembunyikan detail wiring token dari pemanggil.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-2/` lulus, memastikan `provider.provide` mereferensikan `PORTAL_OPTIONS` dan `provider.useValue.domain` bernilai `'fincore.test'`.

3. **[Menengah] Latihan 3 — Pencari Hierarki Injector dengan `optional` (`solusi/latihan-3/`):**
   Buat fungsi generic `resolveOptionalValue<T>(lookup: () => T | null, fallback: T): T` di `src/optional-resolver.ts` yang merepresentasikan pola konsumsi `inject(TOKEN, { optional: true }) ?? fallback`. Pastikan nilai non-null dari `lookup` dikembalikan apa adanya, sedangkan hasil `null` jatuh kembali ke `fallback` secara type-safe.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-3/` lulus, memverifikasi kasus `lookup` mengembalikan `null` (menghasilkan `'DEFAULT'`) maupun `'CUSTOM'` (menghasilkan `'CUSTOM'`).

4. **[Tantangan] Latihan 4 — Validator Konteks `inject()` (`solusi/latihan-4/`):**
   Buat fungsi analisis statis sederhana `auditInjectUsage(source: string): boolean` di `src/inject-context-audit.ts` yang mendeteksi anti-pattern pemanggilan `inject(` di dalam callback `setTimeout(` atau `subscribe(`. Fungsi mengembalikan `false` jika ditemukan pola terlarang tersebut dan `true` jika pemanggilan `inject()` dilakukan aman di luar kedua callback asinkron itu (seperti di field initializer `private readonly svc = inject(Service);`).
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `solusi/latihan-4/` lulus, menolak contoh `'setTimeout(() => inject(Service), 10)'` dan meloloskan `'private readonly svc = inject(Service);'`.

## Ringkasan

- **Dependency Injection (`inject()` & hierarki injector)** memisahkan komponen dari pembuatan dependency sendiri melalui `ElementInjector` dan `EnvironmentInjector` hingga `NullInjector`, menjaga arsitektur FinCore Portal tetap modular dan mudah diuji.
- **Injection context bersifat ketat:** `inject()` hanya boleh dipanggil secara sinkron pada field initializer, `constructor`, factory provider, fungsi guard/interceptor, atau `runInInjectionContext`; memanggilnya di callback asinkron memicu error runtime `NG0203`.
- **Resolution modifiers (`optional`, `self`, `skipSelf`, `host`)** mengendalikan arah dan batas pencarian token, misalnya `{ optional: true } ?? 'DEFAULT'` untuk konfigurasi non-wajib atau `{ skipSelf: true }` untuk menghindari shadowing melingkar.
- **`InjectionToken` dan `@Injectable({ providedIn: 'root' })`** menggantikan keterbatasan type erasure interface TypeScript saat runtime sekaligus menjaga bundle akhir tetap ramping berkat tree-shaking otomatis.
- **Directive Composition API (`hostDirectives`) dan `host` object** memungkinkan kita berbagi perilaku DOM dan audit secara komposisional tanpa jebakan class inheritance maupun decorator `@HostListener`/`@HostBinding` lama.
- **Pure `Pipe` (`pure: true`)** seperti `MaskNikPipe` memusatkan transformasi tampilan yang deterministik dan patuh `BR-04` UU PDP tanpa memutasi nilai asli di state serta efisien di bawah mode Zoneless/`OnPush`.
- **Pengujian Zoneless dengan Vitest 5** memakai `TestBed` bersama `provideZonelessChangeDetection()` dan `await fixture.whenStable()` untuk memverifikasi hasil DOM maupun state singleton secara deterministik.

## Referensi resmi

- [Angular Docs: Dependency Injection](https://angular.dev/guide/di)
- [Angular Docs: Directive Composition API (`hostDirectives`)](https://angular.dev/guide/directives/directive-composition-api)
- [Angular Docs: Pipes](https://angular.dev/guide/templates/pipes)
- [TypeScript Handbook: Generics & Type Erasure](https://www.typescriptlang.org/docs/handbook/2/generics.html)
- [Vitest Docs: Guide](https://vitest.dev/guide/)

## Checkpoint capstone

Terapkan konsep modul ini pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md):

- [x] Seluruh service menggunakan `inject()` DI modern dan masking NIK (`BR-04`) tersedia sebagai pure Pipe di [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).
- [x] Directive pelacakan hover/audit disusun dengan `host` object dan dipasang secara komposisional memakai `hostDirectives` tanpa pewarisan class komponen.
- [ ] Pastikan seluruh layar pencarian CIF dan persetujuan maker-checker (`BR-01`) di milestone lanjutan tetap memisahkan logika format Rupiah (`Intl.NumberFormat('id-ID', ...)`) dan masking PII ke pure Pipe/helper terpusat yang teruji di Vitest.

---

**Navigasi:** [← Modul 03: Reactivity, Lifecycle & Side Effect](../03-reactivity-lifecycle-dan-side-effect/README.md) · [Modul 05: Routing & Navigasi →](../05-routing-dan-navigasi/README.md) · [Silabus](../../../SILABUS.md)
