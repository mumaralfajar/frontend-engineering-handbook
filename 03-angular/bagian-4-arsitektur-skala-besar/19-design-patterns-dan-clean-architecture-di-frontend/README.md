# Modul 19 · Design Patterns & Clean Architecture di Frontend

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian IV:** Arsitektur skala besar · **Level:** Lanjut · **Estimasi:** ±4 jam  
> **Prasyarat:** Menguasai `InjectionToken`, `SignalStore`, ACL, dan boundaries (Modul 04, 08, 09, 18).

Modul ini membedah cara menerapkan Clean Architecture dan pola desain klasik secara proporsional pada portal **FinCore** berbasis Angular 22: memisahkan aturan bisnis inti dari detail infrastruktur HTTP/storage, memanfaatkan [Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern) lewat [InjectionToken](../../../05-lampiran/glosarium.md#injection-token) (`multi: true`), mengisolasi kontrak API dengan [ACL](../../../05-lampiran/glosarium.md#acl) Adapter, serta merancang [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern) tipis berbasis Signals tanpa jatuh ke perangkap boilerplate berlebihan.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memisahkan model domain murni FinCore (kalkulasi biaya integer Rupiah `BR-02`, aturan maker-checker `BR-01`, dan masking PII `BR-04`) dari detail transport HTTP, DTO eksternal, dan state penyimpanan browser pada layer infrastructure.
2. Merancang dan mengonfigurasi [Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern) menggunakan Angular Dependency Injection lewat `InjectionToken` bertipe array dengan `multi: true` agar penambahan kanal kliring baru mematuhi Open/Closed Principle tanpa memodifikasi komponen UI.
3. Membangun Adapter mapper sebagai [ACL](../../../05-lampiran/glosarium.md#acl) yang memvalidasi invariansi data pada batas sistem (`Number.isInteger` untuk nominal Rupiah dan masking NIK) sebelum data masuk ke state reaktif.
4. Membedakan situasi ketika komponen cukup mengakses `SignalStore` atau Signal lokal secara langsung dibandingkan ketika tim wajib memperkenalkan [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern) tipis sebagai orkestrator lintas service.
5. Mengimplementasikan [Command pattern](../../../05-lampiran/glosarium.md#command-pattern) berbasis salinan immutable untuk mendukung riwayat undo/redo draft otorisasi transaksi.
6. Menguji kolaborasi Strategy, Adapter, dan Facade menggunakan Vitest 5 pada lingkungan Angular Zoneless tanpa bergantung pada mocking berlapis yang rapuh.

---

## Konsep

### Masalah yang diselesaikan

Pada aplikasi kecil berisi dua atau tiga halaman CRUD, meletakkan panggilan `HttpClient`, pemetaan JSON, validasi bisnis, dan state langsung di komponen masih terasa cepat. Namun pada portal operasional seperti **FinCore Portal** (`*.fincore.test`)—yang melayani nasabah CIF, mutasi, persetujuan maker-checker (`BR-01`), dan audit trail PII (`BR-04`)—pendekatan serba menyatu tersebut segera memicu biaya pemeliharaan tinggi.

Tiga gejala klasik menandakan arsitektur mulai runtuh. Pertama, **perubahan skema backend merembet ke puluhan template**: penggantian `amount_idr` atau `tx_ref` mematahkan puluhan file HTML dan test sekaligus. Kedua, **percabangan aturan bisnis tersebar**: logika tarif `BI-FAST`, `RTGS`, dan `SKN` diduplikasi dalam `switch (channel)` di form, ringkasan, dan cetak resi. Satu cabang yang terlewat saat tarif berubah langsung menimbulkan selisih debit di produksi. Ketiga, **komponen sulit di-test terisolasi**: satu test sederhana memaksa developer men-stub router, interceptor, dan logger hanya untuk memverifikasi angka biaya.

Di ekstrem sebaliknya, banyak tim Angular yang pernah menangani backend Java enterprise bereaksi berlebihan dengan mengimpor tujuh hingga sepuluh lapis abstraksi (repository interface, implementasi, use case, interactor, presenter, view model, dan mapper ganda) untuk satu form sederhana. Hasilnya adalah boilerplate berat yang memperlambat delivery tanpa manfaat nyata.

Clean Architecture di frontend hadir untuk **mengelola arah ketergantungan** dan **mengisolasi alasan perubahan**. Layout UI, format lokal, dan kontrak DTO gateway yang sering berubah tidak boleh mencemari aturan bisnis inti.

### Lapisan Clean Architecture secara proporsional di Angular 22

Untuk Angular 22 (Standalone Components, Signals, Zoneless, dan `OnPush` default), tiga lapis konseptual yang sejajar dengan batas arsitektur Modul 18 sudah cukup menjaga domain perbankan tetap aman tanpa boilerplate berlebihan:

1. **Domain layer (`domain/`):** Berisi tipe bisnis murni, kontrak Strategy, dan [pure function](../../../05-lampiran/glosarium.md#pure-function) tanpa ketergantungan ke `HttpClient`, storage, router, atau DOM. Di sinilah aturan `BR-02` dan kalkulasi tarif hidup sehingga mudah di-test cepat di Vitest tanpa `TestBed`.
2. **Infrastructure / ACL layer (`infrastructure/`):** Berisi Adapter, wrapper HTTP, dan parser DTO. Tugasnya menerjemahkan payload eksternal (`CoreTransferDto` `snake_case`) menjadi model domain bersih (`CleanTransferReceipt`) dan menolak data cacat sejak pintu masuk (fail-fast).
3. **Facade & UI layer (`facade/` dan komponen):** Komponen mempresentasikan state dan meneruskan aksi pengguna. Saat satu aksi mengoordinasikan beberapa kolaborator, Facade tipis menjadi titik masuk tunggal yang rapi.

Diagram berikut memperlihatkan alur ketergantungan dan kolaborasi runtime pada alur pengajuan transfer FinCore:

```mermaid
flowchart LR
    UI["AppComponent (OnPush Zoneless)"] --> F["TransferCheckoutFacade"]
    F --> S["TRANSFER_FEE_STRATEGIES (multi: true)"]
    F --> A["CoreTransferAdapter (ACL DTO -> Domain)"]
    S --> B1["BiFastFeeStrategy"]
    S --> B2["RtgsFeeStrategy"]
    S --> B3["SknFeeStrategy"]
    A --> D["CleanTransferReceipt (Domain Model)"]
```

**Arah ketergantungan tidak pernah membalik ke atas.** `BiFastFeeStrategy` tidak tahu komponen pemanggilnya, `CoreTransferAdapter` tidak tahu cara `AppComponent` memformat HTML, dan `TransferCheckoutFacade` hanya bergantung pada token abstraksi `TRANSFER_FEE_STRATEGIES`.

Pada mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) dengan [Signal](../../../05-lampiran/glosarium.md#signal) Angular 22, Facade mengekspos state via `asReadonly()`. Setiap kali state diperbarui setelah Strategy dan Adapter bekerja, Angular menjadwalkan update DOM hanya pada view yang membaca Signal tersebut—tanpa `Zone.js` maupun `markForCheck()` manual.

### Strategy pattern dengan InjectionToken (multi: true)

[Strategy pattern](../../../05-lampiran/glosarium.md#strategy-pattern) memisahkan variasi aturan bisnis berantarmuka seragam ke implementasi terpisah. Di perbankan Indonesia, kanal `BI-FAST`, `RTGS`, dan `SKN` sama-sama menghitung biaya dari nominal integer Rupiah, tetapi aturannya dapat berkembang berbeda (tarif flat, bertingkat, jam kliring, atau bebas biaya nasabah prioritas).

Tanpa Strategy, percabangan `switch (channel)` membengkak lintas banyak file setiap kali ada kanal valas, promo bebas biaya, atau aturan khusus akhir pekan. PR baru rawan menimbulkan merge conflict dan regresi pada kanal lama.

Di Angular, implementasi paling idiomatis adalah interface TypeScript yang dipasangkan dengan [InjectionToken](../../../05-lampiran/glosarium.md#injection-token) beropsi `multi: true`, sehingga injector mengumpulkan seluruh provider terdaftar menjadi `readonly T[]`.

Berikut ilustrasi ringkas bagaimana token dan implementasi kontrak saling terhubung tanpa saling mengenal secara langsung:

```ts
export interface TransferFeeStrategy {
  readonly channel: TransferChannel;
  calculateFeeIdr(amountIdr: number): number;
}

export const TRANSFER_FEE_STRATEGIES = new InjectionToken<
  readonly TransferFeeStrategy[]
>('TRANSFER_FEE_STRATEGIES');
```

Pola ini menghadirkan tiga konsekuensi penting:

- **Open/Closed Principle:** Kanal baru cukup ditambahkan sebagai satu class baru dan satu provider `multi: true` di `app.config.ts` atau konfigurasi route lazy-loaded, tanpa menyentuh Facade maupun komponen.
- **Scoped registration:** Fitur korporasi yang lazy-loaded dapat menambahkan strategi pada `providers` route terkait tanpa memperbesar initial bundle ritel.
- **Trade-off statis:** TypeScript tidak dapat mengecek di waktu kompilasi apakah semua `TransferChannel` sudah punya provider atau ada duplikasi kanal. Karena itu, consumer wajib melempar error eksplisit bila strategi hilang, dan test integrasi harus memverifikasi seluruh kanal ter-resolve.

### Adapter pattern sebagai Anti-Corruption Layer (ACL)

Backend core banking dan ERP lama sering memakai DTO `snake_case` (`tx_ref`, `amount_idr`, `owner_nik`), flag string `'Y'/'N'`, atau nominal desimal. Bila dibiarkan masuk ke Store dan template, seluruh UI menjadi sandera kontrak backend. Adapter sebagai [ACL](../../../05-lampiran/glosarium.md#acl) memutus ketergantungan itu di tepi infrastructure lewat tiga tugas utama:

1. **Normalisasi bentuk:** Mengubah `snake_case` menjadi `camelCase` yang konsisten di codebase (`tx_ref` → `referenceId`).
2. **Validasi invariansi (`BR-02`):** Menolak nominal non-integer lewat `Number.isInteger(...)` sebelum aritmetika dijalankan.
3. **Masking PII sejak awal (`BR-04` / [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp)):** Mengubah NIK 16 digit menjadi `maskedNik` (`3171********0001`) di Adapter—bukan sekadar di template—agar NIK mentah tidak pernah tersimpan di state maupun bocor ke DevTools dan log.

Di produksi berskala besar, Adapter dapat dipadukan dengan [branded type](../../../05-lampiran/glosarium.md#branded-type) atau validator runtime seperti Zod untuk input `unknown`. Di modul ini, validasi `Number.isInteger` eksplisit sudah cukup memperlihatkan batas kontrak tanpa dependency ekstra.

### Facade pattern: orkestrator tipis vs akses SignalStore langsung

Salah satu kebingungan paling umum saat tim baru mengenal [Facade pattern](../../../05-lampiran/glosarium.md#facade-pattern) adalah munculnya aturan kaku: *"Semua komponen dilarang menyuntikkan Store; wajib lewat Facade."* Aturan dogmatis seperti ini justru melahirkan anti-pattern baru bernama **pass-through Facade**—ratusan baris metode yang isinya hanya meneruskan panggilan satu banding satu ke Store tanpa menambah nilai abstraksi sedikit pun.

Untuk mengambil keputusan arsitektural yang matang, gunakan mental model **biaya koordinasi**. Pertanyaan yang tepat bukan *"Apakah ini komponen Angular?"*, melainkan *"Berapa banyak kolaborator yang harus dikoordinasikan oleh satu aksi pengguna?"*

| Skenario fitur di FinCore | Pendekatan tepat | Alasan arsitektural |
|---|---|---|
| Tabel daftar cabang yang hanya membaca dan memfilter satu `BranchStore` lokal | **Akses `SignalStore` langsung** | Tidak ada koordinasi silang. Facade hanya menduplikasi API Store dan menambah lompatan file saat men-debug. |
| Modal pengajuan transfer yang menggabungkan `TRANSFER_FEE_STRATEGIES`, `CoreTransferAdapter`, dan state `lastReceipt` | **Gunakan `Facade` tipis** | Komponen cukup memanggil `facade.submitQuotedTransfer(channel, amount)` tanpa tahu detail lookup Strategy maupun bentuk DTO Adapter. |
| Alur persetujuan maker-checker (`BR-01`) lintas 3 rute (daftar pending, detail mutasi, banner audit) | **Gunakan `Facade` bersama** | Mencegah duplikasi urutan eksekusi dan memastikan invalidasi state berjalan konsisten dari semua titik masuk. |
| Kalkulasi murni yang tidak menyentuh state atau DI (misalnya masking NIK atau rumus biaya statis) | **Pure function biasa** | Tidak memerlukan decorator `@Injectable()`, container DI, maupun lifecycle Angular. |

Pada contoh proyek pendamping modul ini, `TransferCheckoutFacade` sengaja menggunakan `signal()` internal dan mengekspos `asReadonly()` agar fokus pembaca tetap pada pola orkestrasi Strategy + Adapter + Facade tanpa teralihkan oleh API tambahan. Di aplikasi FinCore skala penuh, `Facade` tersebut dapat dengan mudah mengganti penyimpanan internalnya ke [NgRx SignalStore](../../../05-lampiran/glosarium.md#ngrx-signalstore) (`@ngrx/signals`) yang sudah terpasang di `package.json`, sementara seluruh komponen UI pemanggil (`AppComponent` dan puluhan halaman turunannya) tetap tidak mengalami perubahan satu baris pun. Itulah nilai sejati dari encapsulation melalui Facade.

### Command pattern untuk aksi reversible dan draft otorisasi

Portal operasional core banking jarang langsung mengeksekusi transfer begitu petugas menekan satu tombol. Dalam alur maker-checker (`BR-01`), petugas `MAKER` sering menyusun *batch draft*—menambahkan beberapa instruksi transfer ke daftar antrean, mengubah pilihan, atau membatalkan penambahan terakhir sebelum paket draft dikirim ke `CHECKER`. Di sinilah [Command pattern](../../../05-lampiran/glosarium.md#command-pattern) berperan.

Inti Command pattern adalah memperlakukan perubahan state bukan sebagai mutasi sepihak yang menghapus masa lalu, melainkan sebagai transisi yang dapat dilacak dan dikembalikan ke snapshot sebelumnya secara [immutable](../../../05-lampiran/glosarium.md#immutability). Setiap kali pengguna menambah draft baru (`addDraft`), kita menyimpan salinan array sebelumnya ke dalam tumpukan `undoStack`, lalu membentuk array baru (`[...current, id]`). Ketika pengguna memicu `undo()`, kita mengambil snapshot terakhir dari stack dan mengembalikan state ke referensi semula.

Keuntungan utamanya adalah determinisme dan keamanan referensi. Karena array `current` selalu diganti dengan referensi baru (bukan di-mutate via `push`/`pop`), integrasi dengan Signals, `OnPush`, dan `track` di blok `@for` Angular 22 tetap akurat tanpa bug perubahan tak terdeteksi. Selain itu, pola ini menjadi fondasi alami bila kelak tim membutuhkan fitur redo, audit log urutan klik petugas sebelum submit, atau pengiriman batch operasi asinkron ke backend.

### Trade-off jangka panjang dan pemetaan pola

Tidak ada pola desain yang gratis. Setiap lapisan tambahan membawa ongkos kognitif bagi engineer baru yang mencoba menelusuri bug pada jam operasional sibuk. Berikut panduan ringkas untuk menilai manfaat versus biaya jangka panjang setiap pola sebelum memasukkannya ke codebase:

- **Strategy (`InjectionToken` `multi: true`):** Manfaat sangat tinggi saat varian aturan bisnis tumbuh independen dan dikelola tim berbeda; biaya rendah selama jumlah varian terpantau dan ada fallback error eksplisit saat token tidak terpasang.
- **Adapter (ACL):** Hampir selalu wajib di setiap batas sistem eksternal (API REST, WebSocket, `localStorage`, SDK pihak ketiga). Biaya menulis satu fungsi pemetaan jauh lebih murah daripada insiden produksi akibat kebocoran format DTO atau PII mentah.
- **Facade:** Bernilai tinggi ketika mengoordinasikan dua atau lebih kolaborator atau menjadi kontrak stabil lintas banyak rute; berubah menjadi pemborosan jika membungkus satu store tunggal.
- **Command stack:** Tepat untuk editor draft, wizard multi-langkah, atau antrean maker-checker yang membutuhkan undo/redo; berlebihan untuk toggle preferensi UI atau form pencarian sederhana.

### Legacy Bridge Note

Pada codebase Angular legacy, kita kerap menjumpai **`SharedModule` raksasa**, **`NgModule` feature klasik**, serta **inheritance service bertumpuk** ala Java EE (`AbstractBaseService -> BaseApiService -> BaseTransferService -> BiFastTransferService`). Pola pewarisan itu memicu *fragile base class problem* dan penuh constructor `super(...)` yang sebenarnya sudah digantikan oleh `inject()` modern.

Migrasi aman dilakukan bertahap tanpa menghentikan rilis bisnis:

1. **Hentikan inheritance baru:** Gunakan komposisi Strategy via `InjectionToken` `multi: true` untuk variasi bisnis baru.
2. **Ekstrak Adapter:** Pindahkan pemetaan DTO dan sanitasi PII dari `map(...)` RxJS service lama ke class/fungsi Adapter terpisah.
3. **Bungkus dengan Facade tipis:** Saat migrasi ke Standalone + Zoneless, arahkan komponen baru ke Facade sehingga pergantian internal dari `BehaviorSubject` ke `SignalStore` tidak menyentuh UI.
4. **Pecah `SharedModule` per domain:** Ekstrak hanya token, model murni, dan komponen presentasi yang mematuhi boundaries arsitektur.

---

## Praktik

Pada bagian ini, kita menelusuri seluruh file nyata di direktori `./kode/` untuk melihat bagaimana Strategy, Adapter, Facade, dan konfigurasi Zoneless Angular 22 bekerja bersama secara konkret.

### Langkah 1 · Memeriksa konfigurasi proyek dan strictness TypeScript

Sebelum menulis pola desain apa pun, pastikan compiler mengawal kontrak kita seketat mungkin. Pada `tsconfig.json`, mode `strict: true` dipadukan dengan `strictTemplates: true`, `strictInjectionParameters: true`, dan `noImplicitOverride: true` agar kesalahan ketidakcocokan tipe di DI token maupun template HTML tertangkap saat build, bukan di browser nasabah.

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

Sementara itu, `angular.json` memakai builder modern `@angular/build:application` untuk build, `@angular/build:unit-test` yang menjalankan Vitest 5 sebagai test runner resmi, serta bundle budget awal `500kB` (warning) dan `1MB` (error). Pengaturan `packageManager: "pnpm"` memastikan seluruh instalasi di mesin developer maupun CI tetap konsisten dengan `pnpm-lock.yaml` bebas phantom dependency.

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
    "fincore-m19": {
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
              "buildTarget": "fincore-m19:build:production"
            },
            "development": {
              "buildTarget": "fincore-m19:build:development"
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

### Langkah 2 · Mendefinisikan kontrak dan Strategy registry biaya transfer

Lapisan domain menampung definisi kanal transfer, kontrak `TransferFeeStrategy`, token DI `TRANSFER_FEE_STRATEGIES`, serta implementasi konkret untuk tiga kanal pembayaran Indonesia: `BI-FAST` (`2500`), `RTGS` (`30000`), dan `SKN` (`2900`). Perhatikan bahwa ketiga class strategi tidak bergantung pada HTTP, router, ataupun decorator `@Injectable()` karena di-resolve melalui `useClass` pada token `multi: true` di Langkah 3. Mereka tetap menjadi class TypeScript bersih yang mudah di-instansiasi langsung di unit test jika diperlukan.

```ts
// File: src/app/domain/transfer-fee.strategy.ts
import { InjectionToken } from '@angular/core';

export type TransferChannel = 'BI-FAST' | 'RTGS' | 'SKN';

export interface TransferFeeStrategy {
  readonly channel: TransferChannel;
  calculateFeeIdr(amountIdr: number): number;
}

export const TRANSFER_FEE_STRATEGIES = new InjectionToken<
  readonly TransferFeeStrategy[]
>('TRANSFER_FEE_STRATEGIES');

export class BiFastFeeStrategy implements TransferFeeStrategy {
  readonly channel = 'BI-FAST' as const;
  calculateFeeIdr(_amountIdr: number): number {
    return 2500;
  }
}

export class RtgsFeeStrategy implements TransferFeeStrategy {
  readonly channel = 'RTGS' as const;
  calculateFeeIdr(_amountIdr: number): number {
    return 30000;
  }
}

export class SknFeeStrategy implements TransferFeeStrategy {
  readonly channel = 'SKN' as const;
  calculateFeeIdr(_amountIdr: number): number {
    return 2900;
  }
}
```

Penggunaan `as const` pada properti `channel` menjaga tipe literal `'BI-FAST'`, `'RTGS'`, dan `'SKN'` tidak melebar menjadi `string`. Parameter `_amountIdr` sengaja tetap ada pada tanda tangan metode walaupun tarif saat ini flat, karena kanal masa depan atau skema promo nominal tertentu dapat langsung memanfaatkan nilai tersebut tanpa mematahkan kontrak interface.

### Langkah 3 · Mendaftarkan Strategy melalui `multi: true` di `app.config.ts`

Di level root aplikasi, `app.config.ts` mengaktifkan `provideZonelessChangeDetection()` dan mendaftarkan ketiga strategi pada satu token yang sama menggunakan `multi: true`. Apabila satu saja opsi `multi: true` terlupa, Angular akan gagal pada runtime atau menimpa strategi lain menjadi objek tunggal alih-alih array.

```ts
// File: src/app/app.config.ts
import {
  type ApplicationConfig,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  BiFastFeeStrategy,
  RtgsFeeStrategy,
  SknFeeStrategy,
  TRANSFER_FEE_STRATEGIES,
} from './domain/transfer-fee.strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    {
      provide: TRANSFER_FEE_STRATEGIES,
      useClass: BiFastFeeStrategy,
      multi: true,
    },
    {
      provide: TRANSFER_FEE_STRATEGIES,
      useClass: RtgsFeeStrategy,
      multi: true,
    },
    {
      provide: TRANSFER_FEE_STRATEGIES,
      useClass: SknFeeStrategy,
      multi: true,
    },
  ],
};
```

Inilah wujud konkret [IoC](../../../05-lampiran/glosarium.md#ioc) (Inversion of Control) di Angular: konfigurasi aplikasi berperan sebagai *composition root* yang merakit plugin bisnis mana saja yang aktif, sementara domain dan facade tidak terikat secara keras pada daftar class konkret.

### Langkah 4 · Mengisolasi skema core banking dengan `CoreTransferAdapter`

Pada layer infrastructure, `CoreTransferAdapter` menerima `CoreTransferDto` bergaya `snake_case` dari layanan core banking dan mengubahnya menjadi model domain bersih `CleanTransferReceipt`. Validasi `Number.isInteger` pada `amount_idr` dan `fee_idr` menegakkan aturan bisnis `BR-02` secara fail-fast tepat di pintu masuk sistem.

```ts
// File: src/app/infrastructure/core-transfer.adapter.ts
import { Injectable } from '@angular/core';

export interface CoreTransferDto {
  readonly tx_ref: string;
  readonly amount_idr: number;
  readonly fee_idr: number;
}

export interface CleanTransferReceipt {
  readonly referenceId: string;
  readonly totalDebitIdr: number;
}

@Injectable({ providedIn: 'root' })
export class CoreTransferAdapter {
  toDomainReceipt(dto: CoreTransferDto): CleanTransferReceipt {
    if (!Number.isInteger(dto.amount_idr) || !Number.isInteger(dto.fee_idr)) {
      throw new Error('BR-02: Nominal transfer dan biaya wajib integer.');
    }
    return {
      referenceId: dto.tx_ref,
      totalDebitIdr: dto.amount_idr + dto.fee_idr,
    };
  }
}
```

Seluruh properti pada interface DTO maupun domain diberi modifier `readonly` sehingga tidak ada layer di atasnya yang dapat memodifikasi total debit atau nomor referensi secara tidak sengaja setelah Adapter selesai memetakannya.

### Langkah 5 · Mengorkestrasi flow di `TransferCheckoutFacade`

`TransferCheckoutFacade` menyatukan tiga kolaborator: array strategi dari `TRANSFER_FEE_STRATEGIES`, mapper `CoreTransferAdapter`, serta state internal berbasis Signal (`lastReceiptSignal`). State writable tetap bersifat `private`, sedangkan komponen UI hanya memperoleh Signal read-only `lastReceipt`.

```ts
// File: src/app/facade/transfer-checkout.facade.ts
import { Injectable, inject, signal } from '@angular/core';
import {
  TRANSFER_FEE_STRATEGIES,
  type TransferChannel,
} from '../domain/transfer-fee.strategy';
import {
  type CleanTransferReceipt,
  CoreTransferAdapter,
} from '../infrastructure/core-transfer.adapter';

@Injectable({ providedIn: 'root' })
export class TransferCheckoutFacade {
  private readonly strategies = inject(TRANSFER_FEE_STRATEGIES);
  private readonly adapter = inject(CoreTransferAdapter);
  private readonly lastReceiptSignal = signal<CleanTransferReceipt | null>(
    null
  );

  readonly lastReceipt = this.lastReceiptSignal.asReadonly();

  quoteFeeIdr(channel: TransferChannel, amountIdr: number): number {
    const strategy = this.strategies.find((s) => s.channel === channel);
    if (!strategy) {
      throw new Error(`Strategy biaya untuk kanal ${channel} tidak ditemukan.`);
    }
    return strategy.calculateFeeIdr(amountIdr);
  }

  submitQuotedTransfer(channel: TransferChannel, amountIdr: number): void {
    const feeIdr = this.quoteFeeIdr(channel, amountIdr);
    const receipt = this.adapter.toDomainReceipt({
      tx_ref: `FC-${channel}-01`,
      amount_idr: amountIdr,
      fee_idr: feeIdr,
    });
    this.lastReceiptSignal.set(receipt);
  }
}
```

Perhatikan betapa rampingnya metode `submitQuotedTransfer`: tidak ada logika `switch (channel)`, tidak ada manipulasi string NIK, dan tidak ada kode HTTP mentah di dalam Facade. Apabila strategi untuk suatu kanal belum didaftarkan di `app.config.ts` atau konfigurasi test, `quoteFeeIdr` langsung melempar error deskriptif alih-alih mengembalikan `0` atau `undefined` secara diam-diam.

### Langkah 6 · Menyambungkan UI tipis di `AppComponent`

Karena orkestrasi sudah dikemas rapi oleh Facade, `AppComponent` hanya menjadi komponen presentasi yang tipis dengan `ChangeDetectionStrategy.OnPush`. Template memakai control flow modern `@if` dengan alias `as receipt` untuk membaca Signal `facade.lastReceipt()`.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TransferCheckoutFacade } from './facade/transfer-checkout.facade';

@Component({
  selector: 'fc-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M19 · Facade, Strategy &amp; Adapter</h1>
      <button
        type="button"
        (click)="facade.submitQuotedTransfer('BI-FAST', 500000)"
      >
        Kirim BI-FAST
      </button>
      @if (facade.lastReceipt(); as receipt) {
        <p data-testid="receipt">
          {{ receipt.referenceId }} · Total Rp {{ receipt.totalDebitIdr }}
        </p>
      }
    </main>
  `,
})
export class AppComponent {
  readonly facade = inject(TransferCheckoutFacade);
}
```

Catatan penting untuk tampilan produksi: pada kode pendamping minimal di atas, `receipt.totalDebitIdr` di-render langsung sebagai integer mentah agar asersi unit test pada nilai `502500` ringkas. Di UI produksi FinCore Portal, seluruh nominal integer Rupiah wajib diformat hanya di layer presentasi memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`—misalnya `Rp 502.500`—tanpa pernah menyimpan string terformat tersebut ke dalam model domain maupun SignalStore.

### Langkah 7 · Memverifikasi kolaborasi lintas layer dengan Vitest 5

File spec berikut mengonfigurasi `TestBed` dalam mode Zoneless bersama ketiga provider `multi: true`, kemudian menguji sekaligus resolusi ketiga Strategy (`BI-FAST`, `RTGS`, `SKN`) dan pembaruan DOM reaktif setelah `submitQuotedTransfer` dipanggil.

```ts
// File: src/app/app.component.spec.ts
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import {
  BiFastFeeStrategy,
  RtgsFeeStrategy,
  SknFeeStrategy,
  TRANSFER_FEE_STRATEGIES,
} from './domain/transfer-fee.strategy';
import { TransferCheckoutFacade } from './facade/transfer-checkout.facade';

describe('Modul 19 · Strategy InjectionToken multi:true, Adapter & Facade', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: TRANSFER_FEE_STRATEGIES,
          useClass: BiFastFeeStrategy,
          multi: true,
        },
        {
          provide: TRANSFER_FEE_STRATEGIES,
          useClass: RtgsFeeStrategy,
          multi: true,
        },
        {
          provide: TRANSFER_FEE_STRATEGIES,
          useClass: SknFeeStrategy,
          multi: true,
        },
      ],
    }).compileComponents();
  });

  it('meng-inject semua Strategy multi:true dan memetakan total debit lewat Facade + Adapter', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const facade = TestBed.inject(TransferCheckoutFacade);

    expect(facade.quoteFeeIdr('BI-FAST', 100000)).toBe(2500);
    expect(facade.quoteFeeIdr('RTGS', 100000000)).toBe(30000);
    expect(facade.quoteFeeIdr('SKN', 500000)).toBe(2900);

    facade.submitQuotedTransfer('BI-FAST', 500000);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('[data-testid="receipt"]')
        ?.textContent
    ).toContain('502500');
  });
});
```

Perhatikan penggunaan `await fixture.whenStable()` alih-alih `fixture.detectChanges()` berulang kali. Di mode Zoneless Angular 22, `whenStable()` menunggu seluruh pembaruan Signal dan efek rendering selesai terjadwal secara alami—pola pengujian yang paling mendekati perilaku aplikasi nyata di browser nasabah.

### Menjalankan dan menguji

Masuk ke folder `kode/` lalu jalankan instalasi, build, pemeriksaan tipe, pengujian Vitest 5, serta skrip verifikasi menyeluruh modul ini lewat PowerShell:

```powershell
Set-Location .\kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Skrip `uji.ps1` memvalidasi tujuh aspek sekaligus: versi Node.js >= 26 dan pnpm >= 10, kelulusan `kode/`, kelulusan seluruh `solusi/latihan-1..4`, header `File:` pada setiap berkas kode, kebersihan dari UTF-8 BOM dan byte NUL, kelengkapan berkas wajib beserta `pnpm-lock.yaml`, serta keberadaan `TRANSFER_FEE_STRATEGIES` dengan `multi: true` di `app.config.ts`. Keluaran yang diharapkan tampak seperti berikut:

```text
=== Menguji Modul 19 Angular (Design Patterns & Clean Architecture) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] Strategy multi:true, Adapter & Facade terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 19 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jangan pernah menganggap validasi tipe TypeScript sebagai pengganti validasi runtime pada batas sistem. Interface `CoreTransferDto` akan hilang sepenuhnya saat dikompilasi ke JavaScript; seluruh invariant finansial (`BR-02` integer Rupiah) dan keamanan privasi (`BR-04` masking NIK) wajib tetap diverifikasi pada fungsi Adapter ketika data nyata tiba dari API.

Agar Clean Architecture tetap ringkas, tahan banting, dan tidak merosot menjadi birokrasi di proyek nyata, terapkan konvensi tim berikut:

- **Pertahankan arah ketergantungan searah:** File di dalam `domain/` dilarang mengimpor dari `infrastructure/`, `facade/`, atau komponen UI. Tegakkan aturan ini secara otomatis lewat ESLint/Nx boundaries (sebagaimana dibahas di Modul 18) agar batas lapisan tidak hanya hidup di slide presentasi.
- **Gunakan `readonly` secara agresif pada kontrak lintas layer:** Tandai semua properti DTO, model domain, array strategi (`readonly TransferFeeStrategy[]`), dan output Signal (`asReadonly()`) sebagai read-only untuk mencegah mutasi sampingan antar-komponen.
- **Simpan uang dalam integer, format hanya di tampilan:** Simpan seluruh nilai Rupiah sebagai integer (`amountIdr`, `feeIdr`, `totalDebitIdr`) dan tolak pecahan float pada Adapter (`BR-02`). Konversi ke string `Rp 502.500` dilakukan hanya di template atau pipe menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`.
- **Fail-fast pada registrasi Strategy yang hilang atau duplikat:** Saat lookup `this.strategies.find(...)`, lempar error eksplisit bila strategi tidak ditemukan. Untuk aplikasi dengan banyak squad, tambahkan helper boot-time assertion di lingkungan development/test yang memverifikasi tidak ada dua provider `multi: true` mendaftarkan nilai `channel` yang identik.
- **Kemas provider Strategy dalam fungsi helper `provideTransferFeeStrategies()`:** Saat aplikasi membesar dan daftar provider `multi: true` mencapai belasan item, bungkus registrasi ke dalam satu fungsi `provide...()` (selaras pola Angular `provideHttpClient()` dan `provideRouter()`) agar `app.config.ts` tetap terbaca bersih dan mudah digunakan ulang di setup `TestBed`.
- **Hindari `Facade` raksasa (God Facade):** Satu Facade hanya boleh mengorkestrasi satu alur bisnis kohesif (misalnya `TransferCheckoutFacade`, bukan `BankingPortalFacade` dengan 45 metode). Jika sebuah Facade mulai menyuntikkan lebih dari lima dependency, itu sinyal kuat untuk memecahnya berdasarkan fitur atau sub-domain.
- **Cocokkan strategi testing dengan layer:** Domain murni dan Adapter di-test sebagai unit test cepat tanpa `TestBed`; Facade dan komponen di-test melalui integration test Vitest dengan `provideZonelessChangeDetection()` dan token DI nyata (atau fake Strategy sederhana). Hindari mocking internal yang terlalu detail sehingga refactor tanpa perubahan perilaku justru mematahkan test.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Menganggap semakin banyak lapisan dan interface berarti arsitektur semakin "clean". Di Angular, setiap abstraksi tambahan yang tidak menyerap variasi atau melindungi batas sistem hanya menambah ukuran bundle, memperlambat onboarding, dan menciptakan *pass-through boilerplate* yang membuat pelacakan bug dua kali lebih lama.

### 1. Inheritance class service bertumpuk alih-alih komposisi Strategy

Banyak developer memindahkan pola OOP klasik secara mentah ke Angular dengan membangun pohon pewarisan panjang untuk membedakan perilaku kanal pembayaran.

```ts
// Salah: hierarki inheritance rapuh dan mengunci seluruh kanal ke satu base class
export abstract class BaseTransferService {
  protected readonly http = inject(HttpClient);
  protected logAudit(msg: string): void {
    console.log('[AUDIT]', msg);
  }
  abstract calculateFee(amountIdr: number): number;
}

export class BiFastTransferService extends BaseTransferService {
  override calculateFee(): number {
    this.logAudit('BI-FAST');
    return 2500;
  }
}
```

**Akibatnya:** Setiap perubahan kecil pada `BaseTransferService` (misalnya menambah dependency interceptor atau konfigurasi retry) memengaruhi seluruh subclass sekaligus dan memaksa unit test mem-bootstrap `HttpClient` bahkan ketika hanya menguji rumus tarif `2500`.

```ts
// Benar: komposisi lewat kontrak Strategy murni + InjectionToken multi:true
export class BiFastFeeStrategy implements TransferFeeStrategy {
  readonly channel = 'BI-FAST' as const;
  calculateFeeIdr(_amountIdr: number): number {
    return 2500;
  }
}
```

### 2. Arsitektur 7 lapis ala Java EE untuk operasi CRUD sederhana

Menerapkan seluruh diagram backend enterprise pada satu halaman lookup data referensi menyebabkan alur sederhana pecah ke tujuh file berbeda.

```ts
// Salah: rantai pass-through tanpa aturan bisnis atau transformasi nyata
@Injectable({ providedIn: 'root' })
export class BranchInteractor {
  private readonly repo = inject(BRANCH_REPOSITORY_TOKEN);
  execute() {
    return this.repo.getAll();
  }
}

@Injectable({ providedIn: 'root' })
export class BranchFacade {
  private readonly interactor = inject(BranchInteractor);
  loadBranches() {
    return this.interactor.execute();
  }
}
```

**Akibatnya:** Developer baru harus melompati lima file hanya untuk mengetahui endpoint apa yang dipanggil. Tidak ada satu pun logika orkestrasi, validasi, maupun isolasi DTO yang ditambahkan di antara lapisan-lapisan tersebut.

```ts
// Benar: akses Store langsung untuk fitur sederhana tanpa koordinasi silang
@Component({
  selector: 'fc-branch-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (branch of store.items(); track branch.code) {
      <li>{{ branch.name }}</li>
    }
  `,
})
export class BranchListComponent {
  readonly store = inject(BranchStore);
}
```

### 3. Membocorkan DTO mentah dan PII langsung ke template UI

Mengirim objek JSON mentah dari API core banking langsung ke SignalStore dan template komponen membuat seluruh UI rapuh terhadap perubahan kontrak backend dan rawan pelanggaran privasi data (`BR-04`).

```ts
// Salah: UI terikat pada snake_case API dan menyimpan NIK mentah di state
interface RawTransferState {
  tx_ref: string;
  amount_idr: number;
  owner_nik: string;
}
// Di template: <p>{{ state.owner_nik }}</p>
```

**Akibatnya:** Jika backend mengganti `tx_ref` menjadi `referenceNumber`, puluhan template langsung rusak. Lebih fatal lagi, NIK 16 digit tersimpan polos di memori state browser sehingga berisiko bocor ke DevTools, telemetry error, atau tangkapan layar audit (`UU PDP`).

```ts
// Benar: Adapter memvalidasi integer BR-02 dan langsung me-mask NIK BR-04
export function adaptCoreTransferResponse(dto: RawCoreTxDto): DomainTx {
  if (!Number.isInteger(dto.amount_idr)) {
    throw new Error('BR-02: Nominal wajib integer Rupiah.');
  }
  const d = dto.owner_nik.replace(/\D/g, '');
  return {
    reference: dto.ref_no,
    amountIdr: dto.amount_idr,
    maskedNik: `${d.slice(0, 4)}${'*'.repeat(Math.max(0, d.length - 8))}${d.slice(-4)}`,
  };
}
```

### 4. Lupa `multi: true` saat mendaftarkan `InjectionToken` Strategy

Kesalahan halus namun sangat sering terjadi saat menambah strategi kanal baru di `app.config.ts` atau konfigurasi `TestBed` adalah mendaftarkan provider kedua tanpa `multi: true`.

```ts
// Salah: provider kedua menimpa provider pertama dan tipe tidak lagi berupa array
providers: [
  { provide: TRANSFER_FEE_STRATEGIES, useClass: BiFastFeeStrategy },
  { provide: TRANSFER_FEE_STRATEGIES, useClass: RtgsFeeStrategy },
]
```

**Akibatnya:** Saat `TransferCheckoutFacade` memanggil `this.strategies.find(...)`, aplikasi mengalami crash runtime `TypeError: this.strategies.find is not a function` karena nilai yang di-inject adalah instance `RtgsFeeStrategy` tunggal, bukan array strategi.

```ts
// Benar: seluruh entri pada token registry wajib menyertakan multi: true
providers: [
  {
    provide: TRANSFER_FEE_STRATEGIES,
    useClass: BiFastFeeStrategy,
    multi: true,
  },
  {
    provide: TRANSFER_FEE_STRATEGIES,
    useClass: RtgsFeeStrategy,
    multi: true,
  },
]
```

---

## Di dunia nyata

Bayangkan tim Anda memelihara **FinCore Portal** (`portal.fincore.test`), aplikasi operasional internal yang dipakai petugas cabang dan divisi treasury setiap hari kerja. Pada suatu kuartal, tiga perubahan bisnis besar datang hampir bersamaan tanpa bisa ditunda:

1. **Penambahan kanal kliring baru dan penyesuaian tarif:** Regulasi memperbarui skema biaya transaksi antarbank dan manajemen meminta integrasi kanal transfer korporasi baru dengan batas nominal berbeda. Pada codebase lama yang menaruh `switch (channel)` di tujuh komponen, perubahan ini biasanya memakan dua minggu penuh pengembangan dan satu minggu regression testing menyeluruh. Dengan `TRANSFER_FEE_STRATEGIES` berbasis `InjectionToken` `multi: true`, satu tim cukup menambahkan class Strategy baru beserta unit test murni dan satu entri provider di composition root. Risiko mematahkan alur `BI-FAST` atau `SKN` yang sudah berjalan stabil turun drastis karena file lamanya bahkan tidak disentuh.
2. **Migrasi bertahap core banking gateway (`v1` ke `v2`):** Tim backend merilis gateway baru yang mengganti nama field `tx_ref` menjadi `external_id`, memisahkan pajak administrasi dari biaya kanal, dan mengirimkan format tanggal UTC ISO-8601 yang berbeda. Berkat `CoreTransferAdapter` sebagai ACL di layer infrastructure, tim frontend hanya perlu menyesuaikan satu fungsi mapper dan suite kontrak test Adapter. Seluruh SignalStore, Facade, dan puluhan komponen UI FinCore yang menampilkan mutasi serta resi tetap bekerja tanpa menyadari pergantian versi API tersebut.
3. **Antrean otorisasi batch maker-checker (`BR-01`) dan audit trail (`BR-04`):** Petugas `MAKER` di kantor cabang memproses puluhan pengajuan transfer payroll dalam satu sesi. Mereka kerap menambahkan instruksi ke daftar draft lalu menyadari salah pilih nomor rekening pada item terakhir. Dengan Command stack immutable yang diorkestrasi oleh Facade, tombol *Batalkan tambahan terakhir* mengembalikan state draft seketika tanpa mereset form atau memicu request ulang ke server. Di saat yang sama, setiap objek transaksi yang melintasi Adapter sudah menyamarkan NIK nasabah sebelum tersimpan di memori browser, sehingga jika terjadi insiden runtime dan laporan terkirim ke sistem observabilitas, data pribadi sensitif tidak pernah ikut keluar dari perbatasan domain.

Dalam lingkungan multi-squad, pembagian layer yang proporsional ini juga memperjelas **kepemilikan kode** (ownership). Tim platform dan arsitektur menjaga kontrak token domain serta Adapter inti, sedangkan squad fitur bebas merakit halaman operasional baru melalui Facade tanpa harus membuka PR yang saling bertabrakan pada file raksasa yang sama setiap minggu.

---

## Latihan

Seluruh latihan berada di folder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Setiap folder berdiri sendiri dengan `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `src/`, dan `test/` berbasis Vitest 5. Jalankan `pnpm install --frozen-lockfile && pnpm run typecheck && pnpm test` di dalam masing-masing folder untuk memverifikasi hasil kerja Anda.

1. **[Dasar] Registry Strategy Biaya Transfer (`solusi/latihan-1/`):**  
   Implementasikan fungsi murni `resolveTransferFeeIdr(channel)` pada `src/fee-strategy.ts` yang memetakan kanal `BI-FAST` (`2500`), `RTGS` (`30000`), dan `SKN` (`2900`) menggunakan `Record<Channel, number>` dalam integer Rupiah (`BR-02`). Pola lookup ini menunjukkan bagaimana Strategy sederhana tidak selalu membutuhkan class OOP.
   - *Kriteria selesai:* `resolveTransferFeeIdr('BI-FAST') === 2500`, `resolveTransferFeeIdr('RTGS') === 30000`, `resolveTransferFeeIdr('SKN') === 2900`, tidak ada `switch` atau `if/else`, serta `pnpm run typecheck && pnpm test` di `solusi/latihan-1/` lulus tanpa error.

2. **[Menengah] Adapter DTO Core Banking ke Domain (`solusi/latihan-2/`):**  
   Bangun fungsi `adaptCoreTransferResponse(dto)` pada `src/transfer-adapter.ts` yang memetakan `RawCoreTxDto` (`ref_no`, `amount_idr`, `owner_nik`) menjadi `DomainTx` (`reference`, `amountIdr`, `maskedNik`). Terapkan validasi `Number.isInteger(dto.amount_idr)` (`BR-02`) dan masking NIK agar hanya empat digit awal dan empat digit akhir yang terlihat (`BR-04`).
   - *Kriteria selesai:* Input dengan `owner_nik: '3171000000000001'` menghasilkan `maskedNik: '3171********0001'`, nominal desimal melempar error `BR-02`, properti bertipe `readonly`, dan `pnpm run typecheck && pnpm test` di `solusi/latihan-2/` lulus.

3. **[Menengah] Command Pattern Stack Undo (`solusi/latihan-3/`):**  
   Implementasikan `createTransferCommandStack(initialIds)` pada `src/command-stack.ts` dengan metode `getItems()`, `addDraft(id)`, dan `undo()`. Pastikan setiap pembaruan menjaga imutabilitas array dengan menyimpan salinan snapshot sebelum menambah item baru sehingga riwayat draft otorisasi (`BR-01`) dapat dibatalkan secara aman.
   - *Kriteria selesai:* Memanggil `addDraft('TX-2')` setelah inisialisasi `['TX-1']` menghasilkan `['TX-1', 'TX-2']`, panggilan `undo()` pertama mengembalikan `true` dan state kembali ke `['TX-1']`, panggilan `undo()` saat stack kosong mengembalikan `false`, serta `pnpm run typecheck && pnpm test` di `solusi/latihan-3/` lulus.

4. **[Tantangan] Heuristik Kebutuhan Facade (`solusi/latihan-4/`):**  
   Buat fungsi `shouldIntroduceFacade(orchestratedServicesCount, sharedAcrossMultipleRoutes)` pada `src/facade-heuristic.ts` yang menjadi pedoman keputusan arsitektural apakah suatu fitur cukup mengakses Store langsung atau layak diberi Facade. Sebagai tantangan pengayaan mandiri di salinan lokal Anda, perluas aturan tersebut agar dapat menandai kasus *pass-through Facade* dalam audit PR tim FinCore (misalnya dengan memeriksa apakah Facade benar-benar memiliki transformasi atau orkestrasi lintas layer).
   - *Kriteria selesai:* `shouldIntroduceFacade(1, false)` mengembalikan `false`, `shouldIntroduceFacade(2, false)` dan `shouldIntroduceFacade(1, true)` mengembalikan `true`, serta `pnpm run typecheck && pnpm test` di `solusi/latihan-4/` lulus seluruhnya.

---

## Ringkasan

- Clean Architecture di Angular 22 tidak berarti menumpuk tujuh lapis boilerplate ala Java EE; cukup tiga batas yang jelas dan proporsional: **Domain** (aturan murni & kontrak), **Infrastructure/ACL** (Adapter validasi DTO & privasi), serta **Facade/UI** (orkestrasi tipis berbasis Signals).
- **Strategy pattern** dengan `InjectionToken` `multi: true` mematuhi Open/Closed Principle: menambah kanal transfer baru (`BI-FAST`, `RTGS`, `SKN`, atau kanal masa depan) cukup mendaftarkan satu provider baru di composition root tanpa menyentuh Facade maupun komponen UI.
- **Adapter pattern (ACL)** melindungi aplikasi dari perubahan format DTO eksternal sekaligus menegakkan aturan bisnis di pintu masuk: nominal uang wajib integer Rupiah (`BR-02`) dan NIK disamarkan sejak sebelum menyentuh state (`BR-04`).
- **Facade pattern** ideal ketika satu aksi pengguna mengoordinasikan dua atau lebih service/kolaborator atau digunakan lintas banyak rute. Untuk satu store lokal sederhana, akses `SignalStore` secara langsung jauh lebih bersih.
- **Command pattern** berbasis snapshot immutable memungkinkan riwayat undo/redo deterministik pada alur penyusunan draft maker-checker (`BR-01`) sekaligus selaras dengan change detection Zoneless + `OnPush`.
- **Komposisi mengalahkan inheritance:** ganti pohon `BaseTransferService` bertumpuk dengan token DI, pure function, dan Adapter teruji agar codebase tetap lincah dan terhindar dari fragile base class problem.
- Seluruh format tampilan mata uang Rupiah di UI produksi wajib memakai `Intl.NumberFormat('id-ID', ...)` hanya pada lapisan presentasi tanpa mengubah nilai integer yang disimpan di model domain.

---

## Referensi resmi

- [Angular Docs · Dependency Injection & InjectionToken Providers](https://angular.dev/guide/di/dependency-injection-providers)
- [Angular Docs · Zoneless Change Detection](https://angular.dev/guide/zoneless)
- [Angular Docs · Signals Overview](https://angular.dev/guide/signals)
- [NgRx Docs · SignalStore](https://ngrx.io/guide/signals/signal-store)
- [Vitest Documentation](https://vitest.dev/guide/)
- [Refactoring.Guru · Design Patterns (Facade, Strategy, Adapter, Command)](https://refactoring.guru/design-patterns)
- [MDN · `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)

---

## Checkpoint capstone

- [x] Domain FinCore memisahkan model/strategy murni dari infrastructure/adapter dan memakai `Facade` + `InjectionToken` secara proporsional pada [Capstone FinCore Portal Milestone M4](../../capstone-fincore-portal/README.md).
- [ ] Seluruh kanal transfer (`BI-FAST`, `RTGS`, `SKN`) terverifikasi via `TRANSFER_FEE_STRATEGIES` (`multi: true`) dan test Vitest 5 Zoneless berjalan hijau di pipeline lokal (`pwsh -NoProfile -File .\uji.ps1`).
- [ ] Audit PR memastikan tidak ada DTO mentah (`snake_case` atau NIK polos `BR-04`) yang bocor ke SignalStore maupun template komponen FinCore.
- [ ] Keputusan kapan memperkenalkan Facade vs akses `SignalStore` langsung terdokumentasi untuk modul fitur berikutnya tanpa menambahkan inheritance service bertumpuk.

---

**Navigasi:** [← Modul 18: Arsitektur Folder & Boundaries](../18-arsitektur-folder-feature-sliced-design-dan-boundaries/README.md) · [Bagian IV: Arsitektur Skala Besar](../README.md) · [Modul 20: Monorepo & Shared Design System →](../20-monorepo-shared-design-system-dan-tooling/README.md) · [Silabus](../../../SILABUS.md)
