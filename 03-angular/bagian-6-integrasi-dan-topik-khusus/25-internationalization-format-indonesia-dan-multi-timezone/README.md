# Modul 25 · Internationalization (i18n), Format Indonesia & Multi-Timezone

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian VI:** Integrasi & topik khusus · **Level:** Lanjut · **Estimasi:** ±4 jam  
> **Prasyarat:** Menguasai Angular Signals, ControlValueAccessor, dan aturan integer rupiah (`BR-02`) dari Modul 01–06.

Merancang strategi [i18n](../../../05-lampiran/glosarium.md#i18n) untuk aplikasi enterprise Indonesia menuntut pemisahan tegas antara representasi data kanonis di backend (nominal integer rupiah dan timestamp UTC ISO-8601) dengan lapisan presentasi di browser. Pada modul ini, Anda membandingkan `@angular/localize` (compile-time) dan Transloco (runtime switch), mengonfigurasi `LOCALE_ID: 'id-ID'` beserta `registerLocaleData`, memformat mata uang IDR dan tiga zona waktu nasional (`WIB`, `WITA`, `WIT`) secara deterministik, serta membangun input nominal rupiah berbasis [ControlValueAccessor](../../../05-lampiran/glosarium.md#control-value-accessor) dan [Signal](../../../05-lampiran/glosarium.md#signal) yang aman terhadap aturan bisnis `BR-02` dan `BR-05`.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Memilih dan menjustifikasi strategi [i18n](../../../05-lampiran/glosarium.md#i18n) secara tepat antara `@angular/localize` (compile-time, satu build per bahasa) dan Transloco (runtime JSON lazy-loading) berdasarkan kebutuhan pergantian bahasa, jumlah locale, serta arsitektur deployment.
2. Mengonfigurasi `LOCALE_ID: 'id-ID'`, `registerLocaleData(localeId)`, dan `provideZonelessChangeDetection()` di aplikasi Angular 22 standalone sehingga `CurrencyPipe`, `DatePipe`, dan `DecimalPipe` menggunakan konvensi lokal Indonesia secara konsisten.
3. Merancang layanan pemformatan mata uang IDR (`BR-02`) dan konversi timestamp UTC ISO-8601 ke tiga zona waktu IANA Indonesia (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) memakai API standar `Intl.NumberFormat` dan `Intl.DateTimeFormat` tanpa library pihak ketiga berat.
4. Membangun komponen input nominal rupiah kustom berbasis [ControlValueAccessor](../../../05-lampiran/glosarium.md#control-value-accessor) dan [Signal](../../../05-lampiran/glosarium.md#signal) dalam mode `OnPush` serta Zoneless yang memisahkan tampilan berpemisah ribuan titik (`.`) dari nilai integer murni di `FormControl`.
5. Menguji perilaku locale, batas integer aman, rollover tanggal lintas zona waktu, serta integrasi CVA dengan Vitest 5 secara deterministik dan bebas ketergantungan pada zona waktu sistem operasi mesin pengembang maupun CI.

---

## Konsep

### Masalah yang diselesaikan

Pada **FinCore Portal** (`*.fincore.test`), lokalisasi dan zona waktu adalah kontrak ketepatan data yang memengaruhi validitas transaksi, rekonsiliasi saldo, dan jejak audit. Ada tiga kegagalan klasik yang sering muncul:

1. **Ambiguitas pemisah angka.** Di Indonesia (`id-ID`), titik (`.`) memisahkan ribuan dan koma (`,`) memisahkan desimal; di `en-US`, keduanya terbalik. Memanggil `Number.parseFloat('10.500')` menyusutkan sepuluh ribu lima ratus rupiah menjadi `10.5` tanpa error tipe TypeScript.
2. **Galat floating-point.** Tipe `number` JavaScript memakai IEEE-754 64-bit; pecahan seperti `0.1 + 0.2` menghasilkan `0.30000000000000004` dan angka di atas `Number.MAX_SAFE_INTEGER` kehilangan presisi diam-diam. Aturan `BR-02` mewajibkan nominal Rupiah berupa safe integer non-negatif.
3. **Distorsi waktu lintas pulau.** Cabang Bank Nusantara Digital berada di `WIB` (`UTC+7`), `WITA` (`UTC+8`), dan `WIT` (`UTC+9`). Timestamp `2026-08-17T16:30:00Z` adalah `23:30 WIB` (17 Agustus), `00:30 WITA` (18 Agustus), dan `01:30 WIT` (18 Agustus). Tanpa parameter `timeZone` eksplisit, tanggal bisnis (`business_date`) meleset satu hari (`BR-05`).
4. **Pembengkakan bundle.** Mengimpor library i18n atau Moment.js beserta seluruh locale dunia menghancurkan [bundle budget](../../../05-lampiran/glosarium.md#bundle-budget) di CI dan memperlambat akses cabang.

### Arsitektur i18n Angular 22: `@angular/localize` vs Transloco

Angular 22 menawarkan dua paradigma utama: **compile-time** (`@angular/localize`) dan **runtime** (Transloco).

```mermaid
flowchart LR
    A["Kebutuhan Multi-Bahasa"] --> B{"Ganti Bahasa Tanpa Reload?"}
    B -->|"Tidak (Portal Internal / Build Terpisah)"| C["@angular/localize (Compile-Time, Zero Runtime Overhead)"]
    B -->|"Ya (Preferensi User Dinamis / Tenant)"| D["Transloco (Runtime JSON Lazy-Load per Scope)"]
    C --> E["Bundle Terpisah per Sub-Path (/id/, /en/)"]
    D --> F["Satu Artefak Build + Kamus JSON Dinamis"]
```

**`@angular/localize`** mengganti teks bertanda `i18n` dan `$localize` pada fase [AOT](../../../05-lampiran/glosarium.md#aot) build menjadi bundle statis per bahasa. Keunggulannya adalah zero runtime lookup dan payload minimal — pengguna versi Indonesia tidak pernah mengunduh kamus bahasa Inggris maupun parser terjemahan. Pendekatan ini sangat cocok untuk portal yang di-deploy terpisah di `/id/` dan `/en/` karena CDN dapat meng-cache tiap artefak secara independen. Kekurangannya, menambah bahasa baru atau memperbaiki satu label typo menuntut build ulang CI, dan pergantian bahasa memerlukan reload halaman penuh.

**Transloco** menyimpan kamus sebagai file JSON yang di-fetch saat runtime (`id.json`, `en.json`) per feature scope. Anda cukup memelihara satu artefak build dan pengguna dapat berganti bahasa secara instan tanpa kehilangan isi form yang sedang diketik maupun memutus stream notifikasi. Namun, tim harus mengelola cache HTTP file JSON, fallback bila kamus gagal di-fetch saat jaringan cabang tidak stabil, serta potensi flicker teks sejenak sebelum kamus aktif selesai dimuat.

| Dimensi | `@angular/localize` | Transloco |
| --- | --- | --- |
| Injeksi teks | Build AOT | Runtime via HTTP fetch |
| Ganti bahasa | Reload ke URL locale lain | Instan tanpa reload |
| Overhead JS | Nol lookup engine | Engine + kamus aktif |
| Waktu build CI | Proporsional jumlah locale | Konstan (satu build) |
| Hotfix copywriting | Rebuild & redeploy | Perbarui file JSON/CMS |
| Kasus ideal | ≤ 5 bahasa, switch jarang | > 5 bahasa, multi-tenant dinamis |

Kebijakan pemilihan strategi ini dapat diformalkan sebagai fungsi deterministik (seperti pada Latihan 3): pilih Transloco bila `runtimeLanguageSwitch` bernilai `true` atau jumlah locale melebihi 5; selain itu pilih `@angular/localize`. Aktifkan pula `enableI18nLegacyMessageIdFormat: false` di `tsconfig.json` agar message ID hasil ekstraksi tetap stabil lintas versi compiler dan tidak membatalkan hasil tinjauan tim legal.

### Konfigurasi `LOCALE_ID: 'id-ID'` dan `registerLocaleData`

API browser `Intl` membaca data CLDR bawaan engine JS, sedangkan pipe Angular (`CurrencyPipe`, `DatePipe`, `DecimalPipe`) secara default hanya memuat locale `en-US` agar ukuran bundle tetap ramping. Mengatur `{ provide: LOCALE_ID, useValue: 'id-ID' }` tanpa mendaftarkan datanya memicu runtime error `NG0701`. Karena itu, impor `@angular/common/locales/id` dan panggil `registerLocaleData(localeId)` sebelum `bootstrapApplication`, sekaligus mengaktifkan `provideZonelessChangeDetection()` agar arsitektur murni [Zoneless](../../../05-lampiran/glosarium.md#zoneless):

```ts
import { registerLocaleData } from '@angular/common';
import localeId from '@angular/common/locales/id';
import { type ApplicationConfig, LOCALE_ID, provideZonelessChangeDetection } from '@angular/core';

registerLocaleData(localeId);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: LOCALE_ID, useValue: 'id-ID' },
  ],
};
```

Kita tetap memasangkan [dependency injection](../../../05-lampiran/glosarium.md#dependency-injection) `LOCALE_ID` dengan layanan `Intl` terpusat (`IndonesiaLocaleService`) karena: (1) `DatePipe` memakai offset statis seperti `'+0700'` bukan nama IANA; (2) `CurrencyPipe` diam-diam memformat pecahan seperti `12.5` tanpa menolak pelanggaran `BR-02`; dan (3) satu service murni mudah diuji tanpa template. Jangan lupa menyetel `<html lang="id">` di `src/index.html` untuk pelafalan screen reader WCAG 2.2 AA.

### Representasi uang Rupiah integer (`BR-02`) dan pemisah angka

Di FinCore Portal, nominal operasional disimpan sebagai bilangan bulat Rupiah tanpa sen (`BR-02`), dijaga oleh `Number.isSafeInteger(amount)` (batas aman hingga $2^{53} - 1 = 9.007.199.254.740.991$, lebih dari sembilan kuadriliun rupiah). Pemilihan integer aman ini memberi performa aritmetika native sekaligus kompatibilitas JSON penuh dengan backend Spring Boot tanpa overhead konversi string desimal pada setiap komponen UI. Guard tetap wajib diterapkan pada dua arah: formatting (`Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`) menolak pecahan, `NaN`, `Infinity`, dan angka negatif; sedangkan parsing menolak string yang melampaui safe integer maupun tanda minus pada alur transfer keluar.

```ts
if (!Number.isSafeInteger(amount) || amount < 0) {
  throw new Error('BR-02: Nominal rupiah harus berupa bilangan bulat non-negatif.');
}
```

Saat mem-parse angka lintas locale (misalnya saat staf treasury menempelkan angka dari dokumen eksternal atau spreadsheet internasional), hindari regex hard-coded yang hanya mengasumsikan titik atau koma. Gunakan `formatToParts()` agar token struktural datang langsung dari engine ICU:

```ts
const parts = new Intl.NumberFormat('id-ID').formatToParts(1234.5);
const group = parts.find((p) => p.type === 'group')?.value;     // '.'
const decimal = parts.find((p) => p.type === 'decimal')?.value; // ','
```

Dengan metode ini, `id-ID` selalu mengembalikan `group: '.'` dan `decimal: ','`, `en-US` mengembalikan `group: ','` dan `decimal: '.'`, bahkan locale seperti `fr-FR` yang memakai narrow no-break space (`\u202f`) sebagai pemisah ribuan tetap terdeteksi akurat. Waspadai pula spasi setelah simbol `Rp` yang sering berupa non-breaking space (`\u00a0`), bukan spasi ASCII biasa, sehingga assertion test Vitest sebaiknya memakai regex toleran spasi `/Rp\s*2\.500\.000/`.

### Konversi Multi-Timezone Indonesia (`WIB`, `WITA`, `WIT`) dan `BR-05`

Tiga zona waktu Indonesia tidak menerapkan DST, namun singkatan operasionalnya bukan identifier standar IANA dan tidak dikenali `Intl.DateTimeFormat`:

| Kode | Nama Zona Waktu | Identifier IANA | Offset | Contoh Cabang |
| --- | --- | --- | --- | --- |
| `WIB` | Waktu Indonesia Barat | `Asia/Jakarta` | `+07:00` | Jakarta, Bandung, Surabaya |
| `WITA` | Waktu Indonesia Tengah | `Asia/Makassar` | `+08:00` | Denpasar, Makassar, Balikpapan |
| `WIT` | Waktu Indonesia Timur | `Asia/Jayapura` | `+09:00` | Ambon, Jayapura, Sorong |

```mermaid
sequenceDiagram
    participant API as "Backend Core Banking (UTC)"
    participant Svc as "IndonesiaLocaleService"
    participant Intl as "Intl.DateTimeFormat (IANA)"
    participant UI as "Layar Cabang FinCore"

    API->>Svc: ISO-8601 ("2026-08-17T16:30:00Z")
    Svc->>Svc: Validasi Date.getTime() bukan NaN
    Svc->>Intl: Format dengan timeZone ("Asia/Makassar")
    Intl-->>Svc: "18 Agu 2026, 00.30"
    Svc-->>UI: Tambah label ("18 Agu 2026, 00.30 WITA")
```

Selalu tambahkan label eksplisit (`WIB`/`WITA`/`WIT`) agar supervisor lintas pulau tidak salah membaca waktu kejadian, validasi `Number.isNaN(date.getTime())` agar payload rusak segera gagal keras, dan bedakan `created_at` (dikonversi ke zona cabang) dari `business_date` resmi hasil cutoff backend.

### Pola `ControlValueAccessor` berbasis Signal untuk Input Rupiah

Elemen `<input type="number">` gagal memenuhi standar perbankan karena menolak pemisah ribuan titik, rentan berubah tanpa sengaja akibat scroll wheel mouse, dan menerima karakter ilmiah `'e'` atau tanda minus `'-'`. Solusi Angular 22 adalah membungkus `<input type="text" inputmode="numeric">` dalam komponen [standalone](../../../05-lampiran/glosarium.md#standalone-component) berbasis [ControlValueAccessor](../../../05-lampiran/glosarium.md#control-value-accessor) (CVA) dan [Signal](../../../05-lampiran/glosarium.md#signal):

- **Form model** (`FormControl<number>`) hanya menyimpan integer murni sehingga `Validators.min`, `Validators.max`, perbandingan saldo, dan payload HTTP tetap bersih tanpa fungsi pembersih string tersebar di berbagai service.
- **DOM view** (`displayValue` signal) memformat tampilan dengan titik ribuan (`3.250.000`), sementara `inputmode="numeric"` tetap menampilkan papan ketik angka pada tablet operasional cabang.
- **Integrasi status form** dijalankan melalui `writeValue` (menyaring angka tidak aman ke `0`), `setDisabledState` (memperbarui signal `disabled`), serta `(blur)="onTouched()"` agar status validasi form selalu konsisten.

Pada mode [change detection](../../../05-lampiran/glosarium.md#change-detection) `OnPush` dan Zoneless, menulis `input.value = formatted` secara sinkron di handler `onInput` sangat krusial: ketika pengguna mengetik huruf ilegal seperti `'a'` saat nominal bernilai `1000`, nilai integer hasil parsing tidak berubah sehingga Signal `displayValue()` pun tidak memicu update DOM. Penulisan sinkron tersebut memastikan karakter ilegal langsung terhapus pada frame event yang sama.

### Legacy Bridge Note

Saat memigrasikan aplikasi Angular 10–16 ke Angular 22, empat pola legacy ini paling sering muncul:

1. **`ng2-translate`/`ngx-translate` di `NgModule`:** Ganti `TranslateModule.forRoot` dan nested RxJS `subscribe()` dengan `@angular/localize` atau `provideTransloco(...)` yang reaktif.
2. **Moment.js (`moment-with-locales`):** Hapus dependensi ratusan kilobyte ini dan ganti `moment(utc).tz(...)` dengan `Intl.DateTimeFormat` native di `IndonesiaLocaleService`.
3. **`*ngIf`/`*ngFor` dan `Zone.js`:** Simpan state bahasa atau waktu di `signal()` serta pakai control flow `@if`/`@for` agar UI tetap reaktif tanpa monkey-patching Zone.js.
4. **Untyped `FormGroup` dengan string terformat:** Pindahkan pembersihan string dari puluhan service ke satu komponen CVA bertipe `FormControl<number>` dengan `nonNullable: true`.

---

## Praktik

Seluruh kode praktik di bawah ini diambil langsung dari direktori [`./kode/`](./kode/README.md) pada modul ini. Struktur berkas utama yang akan kita telusuri adalah sebagai berikut:

- `src/index.html` — deklarasi bahasa dokumen `<html lang="id">`.
- `src/main.ts` — titik masuk bootstrap standalone Angular 22.
- `src/app/app.config.ts` — pendaftaran `provideZonelessChangeDetection()`, `registerLocaleData(localeId)`, dan `LOCALE_ID: 'id-ID'`.
- `src/app/core/indonesia-locale.service.ts` — layanan pemformatan IDR (`BR-02`), konversi `WIB`/`WITA`/`WIT` (`BR-05`), dan parser input rupiah aman.
- `src/app/shared/rupiah-input.component.ts` — komponen `ControlValueAccessor` berbasis Signal dan `OnPush`.
- `src/app/app.component.ts` — komponen root yang mengintegrasikan `CurrencyPipe`, `DatePipe`, layanan locale, dan `FormControl<number>`.
- `src/app/app.component.spec.ts` — pengujian otomatis berbasis Vitest 5.

### Langkah 1 · Konfigurasi `LOCALE_ID` dan mode Zoneless di `app.config.ts`

Langkah pertama adalah memastikan dokumen HTML mengidentifikasi bahasa utama aplikasi dengan benar dan konfigurasi bootstrap Angular mendaftarkan locale `id-ID` sebelum komponen pertama di-render.

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore M25 · i18n &amp; Multi-Timezone</title>
    <base href="/" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <fc-root></fc-root>
  </body>
</html>
```

Kemudian, pada `src/app/app.config.ts`, kita memanggil `registerLocaleData(localeId)` untuk memuat tabel lokal `@angular/common/locales/id` sekaligus menyediakan `LOCALE_ID` dan change detection Zoneless:

```ts
// File: src/app/app.config.ts
import { registerLocaleData } from '@angular/common';
import localeId from '@angular/common/locales/id';
import {
  type ApplicationConfig,
  LOCALE_ID,
  provideZonelessChangeDetection,
} from '@angular/core';

registerLocaleData(localeId);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: LOCALE_ID, useValue: 'id-ID' },
  ],
};
```

Terakhir, `src/main.ts` mem-bootstrap `AppComponent` menggunakan `appConfig` tanpa membutuhkan `AppModule` sama sekali:

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

Pastikan pula Anda memeriksa `tsconfig.json` untuk melihat opsi ketat Angular 22 (`strict: true`, `strictTemplates: true`, `enableI18nLegacyMessageIdFormat: false`) dan `angular.json` yang memasang batas budget awal (`maximumWarning: "500kB"`, `maximumError: "1MB"`). Dengan tidak memasang library tanggal besar, bundel awal aplikasi ini akan tetap jauh di bawah ambang peringatan tersebut.

### Langkah 2 · Membangun `IndonesiaLocaleService` untuk IDR (`BR-02`) dan Multi-Timezone (`BR-05`)

Kita memusatkan seluruh logika format mata uang, parsing input, dan konversi zona waktu nasional ke dalam satu service singleton yang dapat di-inject di mana saja lewat `inject(IndonesiaLocaleService)`:

```ts
// File: src/app/core/indonesia-locale.service.ts
import { Injectable } from '@angular/core';

export type IndonesiaTimezone = 'WIB' | 'WITA' | 'WIT';

const ZONE_MAP: Record<IndonesiaTimezone, string> = {
  WIB: 'Asia/Jakarta',
  WITA: 'Asia/Makassar',
  WIT: 'Asia/Jayapura',
};

@Injectable({ providedIn: 'root' })
export class IndonesiaLocaleService {
  formatIdr(amount: number): string {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new Error('BR-02: Nominal rupiah harus berupa bilangan bulat non-negatif.');
    }
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  formatTimezone(isoUtc: string, zone: IndonesiaTimezone): string {
    const date = new Date(isoUtc);
    if (Number.isNaN(date.getTime())) {
      throw new Error('Timestamp ISO-8601 tidak valid.');
    }
    const formatted = new Intl.DateTimeFormat('id-ID', {
      timeZone: ZONE_MAP[zone],
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
    return `${formatted} ${zone}`;
  }

  parseRupiahInput(raw: string): number {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return 0;
    const parsed = Number.parseInt(digits, 10);
    if (!Number.isSafeInteger(parsed)) {
      throw new Error('BR-02: Nominal melebihi batas aman integer.');
    }
    return parsed;
  }
}
```

Perhatikan tiga detail defensif pada kode di atas:

- `ZONE_MAP` memetakan kode bisnis ringkas `'WIB' | 'WITA' | 'WIT'` menjadi nama IANA baku sehingga pemanggil tidak bisa salah ketik string seperti `'Asia/Djakarta'`.
- `hour12: false` memaksa format 24 jam standar operasional perbankan Indonesia agar pukul `00:30` tidak pernah disalahartikan sebagai `12:30 PM`.
- `parseRupiahInput` menyingkirkan seluruh karakter non-digit (`/\D/g`) dan tetap memvalidasi `Number.isSafeInteger(parsed)` untuk menangkal tempelan teks angka raksasa yang melewati batas integer aman JavaScript.

### Langkah 3 · Mengimplementasikan `RupiahInputComponent` dengan `ControlValueAccessor` dan Signal

Sekarang kita membangun komponen input nominal reusable `<fc-rupiah-input>` yang dapat langsung dipasangkan dengan `formControl`, `formControlName`, maupun `ngModel` tanpa mengubah kontrak tipe angka `number` di form induk:

```ts
// File: src/app/shared/rupiah-input.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  forwardRef,
  inject,
  signal,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IndonesiaLocaleService } from '../core/indonesia-locale.service';

@Component({
  selector: 'fc-rupiah-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RupiahInputComponent),
      multi: true,
    },
  ],
  template: `
    <input
      type="text"
      inputmode="numeric"
      aria-label="Nominal Rupiah"
      [disabled]="disabled()"
      [value]="displayValue()"
      (input)="onInput($event)"
      (blur)="onTouched()"
    />
  `,
})
export class RupiahInputComponent implements ControlValueAccessor {
  private readonly locale = inject(IndonesiaLocaleService);
  readonly amount = signal(0);
  readonly displayValue = signal('0');
  readonly disabled = signal(false);

  onChange: (value: number) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    const safe = typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
    this.amount.set(safe);
    this.displayValue.set(new Intl.NumberFormat('id-ID').format(safe));
  }

  registerOnChange(fn: (value: number) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const parsed = this.locale.parseRupiahInput(input.value);
    this.amount.set(parsed);
    const formatted = new Intl.NumberFormat('id-ID').format(parsed);
    this.displayValue.set(formatted);
    input.value = formatted;
    this.onChange(parsed);
  }
}
```

Perhatikan penggunaan `forwardRef(() => RupiahInputComponent)` pada token multi-provider `NG_VALUE_ACCESSOR` karena dekorator `@Component` dievaluasi sebelum deklarasi kelas selesai. Sementara itu, ketiga state tampilan (`amount`, `displayValue`, `disabled`) semuanya berupa `signal()` sehingga metode `writeValue` maupun `setDisabledState` yang dipanggil langsung oleh Angular Forms API otomatis menandai komponen `OnPush` ini untuk di-render ulang pada mode Zoneless.

### Langkah 4 · Merangkai `CurrencyPipe`, `DatePipe`, dan `FormControl` bertipe di `AppComponent`

Pada `src/app/app.component.ts`, kita menampilkan berdampingan hasil pipe bawaan Angular (`CurrencyPipe` dan `DatePipe` yang telah memakai `LOCALE_ID: 'id-ID'`), hasil konversi zona waktu IANA dari `IndonesiaLocaleService`, serta kontrol input `<fc-rupiah-input>` yang terhubung ke `FormControl<number>` bertipe ketat:

```ts
// File: src/app/app.component.ts
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { IndonesiaLocaleService } from './core/indonesia-locale.service';
import { RupiahInputComponent } from './shared/rupiah-input.component';

@Component({
  selector: 'fc-root',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RupiahInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Portal FinCore · i18n &amp; Multi-Timezone</h1>
      <p data-testid="currency-pipe">{{ nominal() | currency: 'IDR' : 'symbol-narrow' : '1.0-0' }}</p>
      <p data-testid="branch-time">{{ locale.formatTimezone(utcTime(), 'WITA') }}</p>
      <p data-testid="date-pipe">{{ utcTime() | date: 'shortTime' : '+0700' }}</p>
      <fc-rupiah-input [formControl]="transferControl" />
    </main>
  `,
})
export class AppComponent {
  readonly locale = inject(IndonesiaLocaleService);
  readonly nominal = signal(1500000);
  readonly utcTime = signal('2026-08-17T16:30:00Z');
  readonly transferControl = new FormControl<number>(1500000, { nonNullable: true });
}
```

Perhatikan bagaimana kita memilih timestamp `'2026-08-17T16:30:00Z'` secara sengaja. Pada pukul 16:30 UTC, ketiga zona waktu Indonesia menghasilkan jam (bahkan tanggal!) yang berbeda jelas: `23` (17 Agustus) di `WIB`, `00` (18 Agustus) di `WITA`, dan `01` (18 Agustus) di `WIT`. Pola nilai uji lintas tengah malam seperti ini sangat efektif menangkap bug offset zona waktu maupun kesalahan penanganan hari.

### Langkah 5 · Menulis unit test Vitest untuk locale, timezone, dan CVA `BR-02`

Angular 22 CLI sudah menggunakan Vitest 5 sebagai test runner bawaan melalui builder `@angular/build:unit-test`. Berkas pengujian di `src/app/app.component.spec.ts` memvalidasi dua kontrak kritis: pendaftaran `LOCALE_ID: 'id-ID'` beserta pemformatan IDR/`WIB`/`WITA`/`WIT`, serta interaksi pengguna nyata pada elemen `<input>` milik `RupiahInputComponent`:

```ts
// File: src/app/app.component.spec.ts
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { IndonesiaLocaleService } from './core/indonesia-locale.service';

describe('Modul 25 · i18n, Format Indonesia & Multi-Timezone', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('mendaftarkan LOCALE_ID id-ID dan memformat IDR serta WIB/WITA/WIT dengan benar', () => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers],
    });

    expect(TestBed.inject(LOCALE_ID)).toBe('id-ID');
    const locale = TestBed.inject(IndonesiaLocaleService);
    expect(locale.formatIdr(2500000)).toMatch(/Rp\s*2\.500\.000/);
    expect(() => locale.formatIdr(12.5)).toThrow(/BR-02/);

    const wib = locale.formatTimezone('2026-08-17T16:30:00Z', 'WIB');
    const wita = locale.formatTimezone('2026-08-17T16:30:00Z', 'WITA');
    const wit = locale.formatTimezone('2026-08-17T16:30:00Z', 'WIT');
    expect(wib).toContain('WIB');
    expect(wib).toContain('23');
    expect(wita).toContain('WITA');
    expect(wita).toContain('00');
    expect(wit).toContain('WIT');
    expect(wit).toContain('01');
  });

  it('menjaga nilai FormControl integer BR-02 saat input rupiah diformat', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [...appConfig.providers],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('1.500.000');

    input.value = 'Rp 3.250.000';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.componentInstance.transferControl.value).toBe(3250000);
    expect(input.value).toBe('3.250.000');
  });
});
```

Perhatikan pola `afterEach(() => TestBed.resetTestingModule())` dan pemakaian `providers: [...appConfig.providers]`. Dengan menyuntikkan `appConfig.providers` yang sama persis dengan runtime aplikasi, test ini sekaligus membuktikan bahwa aplikasi berfungsi penuh dalam mode Zoneless tanpa bantuan Zone.js.

### Menjalankan dan menguji

Buka PowerShell di dalam folder `kode/` modul ini, lalu jalankan pemasangan dependensi, unit test, serta skrip verifikasi menyeluruh `uji.ps1` yang turut menguji seluruh solusi `solusi/latihan-1..4`, header `File:`, encoding UTF-8 bebas BOM, serta struktur berkas wajib:

```powershell
cd 03-angular\bagian-6-integrasi-dan-topik-khusus\25-internationalization-format-indonesia-dan-multi-timezone\kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan dari `pwsh -NoProfile -File .\uji.ps1` (seluruh 7/7 pemeriksaan lulus tanpa error):

```text
=== Menguji Modul 25 Angular (i18n & Multi-Timezone) ===
LULUS  [1/7] Node.js v26.13.0 dan pnpm 10.15.0
Initial chunk files | Names         |  Raw size | Estimated transfer size
main-K6RAQBN2.js    | main          | 179.86 kB |                51.45 kB
styles-WFPIICGJ.css | styles        |  53 bytes |                53 bytes

                    | Initial total | 179.91 kB |                51.50 kB

 RUN  v5.1.2 .../kode

 ✓  fincore-m25  src/app/app.component.spec.ts (2 tests) 67ms

 Test Files  1 passed (1)
      Tests  2 passed (2)
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] LOCALE_ID id-ID & CVA Rupiah BR-02 terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 25 Angular).
```

Perhatikan ukuran initial bundle hasil `ng build` hanya `179.91 kB` raw (estimasi transfer terkompresi `51.50 kB`), jauh di bawah ambang peringatan `500kB` pada `angular.json`. Itu adalah bukti langsung keuntungan memakai API standar `Intl` ketimbang mengimpor library tanggal legacy beserta bundel locale-nya.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jadikan UTC ISO-8601 (`Z` atau offset eksplisit) dan bilangan bulat aman Rupiah (`BR-02`) sebagai satu-satunya format kontrak API, cache instans `Intl.NumberFormat` dan `Intl.DateTimeFormat` di luar loop render, serta wajib jalankan test suite dengan environment variable `TZ=UTC` di CI agar bug ketergantungan zona waktu laptop pengembang langsung terdeteksi sebelum kode di-merge.

Selain aturan inti tersebut, terapkan praktik production berikut pada aplikasi Angular 22 berskala enterprise:

- **Memoisasi formatter `Intl` pada tabel berdensitas tinggi.** Membuat objek `new Intl.NumberFormat('id-ID', ...)` atau `new Intl.DateTimeFormat('id-ID', ...)` memiliki biaya inisialisasi data ICU internal. Memanggilnya sekali di dalam detail transaksi tidak terasa, tetapi mengonstruksinya ulang 1.000 kali per frame saat scrolling virtual table mutasi rekening akan menurunkan frame rate. Simpan formatter yang sudah dikonfigurasi di dalam `Map` berdasarkan kunci `(locale, zone)` atau properti `private readonly` pada `IndonesiaLocaleService`.
- **Gunakan `font-variant-numeric: tabular-nums` pada kolom nominal dan waktu.** Di antarmuka perbankan, angka dengan lebar proporsional membuat kolom mutasi sulit dipindai secara vertikal oleh teller maupun auditor. Properti CSS `tabular-nums` menyamakan lebar setiap digit `0–9` sehingga pemisah ribuan titik (`.`) dan digit paling kanan sejajar rapi antarbaris.
- **Jangan pernah mengganti zona waktu tampilan secara diam-diam dengan jam OS perangkat.** Untuk portal operasional cabang seperti FinCore, sumber kebenaran `branchTimezone` harus berasal dari klaim sesi pengguna atau metadata cabang dari backend (`Asia/Jakarta`, `Asia/Makassar`, atau `Asia/Jayapura`). Bila supervisor kantor pusat di Jakarta sedang meninjau transaksi cabang Jayapura, tampilkan zona waktu cabang beserta opsi tooltip waktu UTC asli untuk kebutuhan rekonsiliasi teknis.
- **Pertimbangkan `aria-live` dan presisi aksesibilitas pada input Rupiah.** Saat komponen `<fc-rupiah-input>` menolak karakter non-digit atau menampilkan pesan error batas transfer (`BR-02`), pastikan label (`aria-label` atau `<label for="...">`) jelas, warna teks error memenuhi rasio kontras WCAG 2.2 AA, dan format angka tetap dapat dibaca secara natural oleh screen reader tanpa duplikasi simbol `Rp`.
- **Stabilitas ekspor CSV dan interoperabilitas Excel.** Banyak pengguna finance mengekspor mutasi dari portal web lalu membukanya di Microsoft Excel regional Indonesia maupun Inggris. Pada ekspor CSV terstruktur, selalu kirim kolom nominal mentah berupa integer tanpa pemisah ribuan maupun simbol `Rp`, serta timestamp dalam ISO-8601 lengkap. Biarkan Excel atau perangkat analisis penerima memformat angka tersebut sesuai pengaturan lokalnya agar tidak muncul kesalahan parsing kolom.
- **Tegakkan `bundle budgets` untuk aset i18n di CI.** Jika kelak tim menambahkan kamus JSON Transloco atau dukungan bahasa tambahan di `@angular/localize`, pasang budget terpisah di `angular.json` dan monitor apakah setiap feature scope benar-benar di-lazy-load sehingga ukuran initial chunk tidak melonjak.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Pada sebagian besar versi Node.js dan Chrome terbaru, `new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).format(date)` menggunakan **titik (`.`)** sebagai pemisah jam dan menit (`15.15`), bukan titik dua (`15:15`), serta pada beberapa versi ICU lama pukul tengah malam dapat diformat sebagai `24.00` alih-alih `00.00` kecuali Anda mengatur `hourCycle: 'h23'` bila ingin jaminan ketat `00–23`. Selain itu, `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' })` kerap menyisipkan non-breaking space (`\u00a0`) setelah `Rp`, sehingga perbandingan string kaku seperti `expect(text).toBe('Rp 2.500.000')` bisa gagal secara tak terduga saat runner CI diperbarui.

Berikut empat anti-pattern yang paling sering memicu insiden produksi di aplikasi finansial Indonesia:

### 1. Memakai `parseFloat` atau angka desimal untuk nominal Rupiah (`BR-02`)

**Kode salah:**

```ts
// SALAH: parseFloat membaca '10.500' (format id-ID) sebagai 10.5 rupiah!
function parseTransferAmount(raw: string): number {
  return Number.parseFloat(raw.replace('Rp', '').trim());
}

const nominal = parseTransferAmount('Rp 10.500'); // Hasil: 10.5
```

**Akibatnya:** Nominal sepuluh ribu lima ratus rupiah terkirim ke server sebagai sepuluh koma lima rupiah. Lebih parah lagi, jika dijumlahkan berulang kali dalam keranjang pembayaran batch, galat representasi IEEE-754 dapat menghasilkan selisih satu rupiah yang menggagalkan validasi keseimbangan jurnal debit-kredit.

**Kode benar:**

```ts
// BENAR: buang non-digit dan validasi batas safe integer sesuai BR-02
function parseTransferAmount(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed.startsWith('-')) {
    throw new Error('BR-02: Nominal tidak boleh negatif.');
  }
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error('BR-02: Nominal melebihi batas aman integer.');
  }
  return parsed;
}
```

### 2. Mengandalkan zona waktu OS browser (`getHours()` / `toLocaleString()`) tanpa IANA `timeZone`

**Kode salah:**

```ts
// SALAH: bergantung pada pengaturan jam komputer pengguna
function formatJamTransaksi(isoUtc: string): string {
  const d = new Date(isoUtc);
  return `${d.getHours()}:${d.getMinutes()}`;
}
```

**Akibatnya:** Pengujian di laptop developer Jakarta menampilkan `23:30`, pengujian di container CI berbasis UTC menampilkan `16:30`, dan staf cabang Jayapura yang kebetulan lupa mengganti zona waktu laptopnya melihat jam transaksi yang meleset dua jam — bahkan tanggal yang keliru saat melewati tengah malam.

**Kode benar:**

```ts
// BENAR: selalu konversi UTC ISO-8601 ke identifier IANA eksplisit
const formatted = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Makassar', // dipetakan dari 'WITA'
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
}).format(new Date(isoUtc));
```

### 3. Mengaktifkan `LOCALE_ID: 'id-ID'` tanpa `registerLocaleData`

**Kode salah:**

```ts
// SALAH: lupa mendaftarkan tabel locale Angular untuk 'id-ID'
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: LOCALE_ID, useValue: 'id-ID' },
  ],
};
```

**Akibatnya:** Proses kompilasi TypeScript maupun `ng build` tetap hijau tanpa error, namun tepat saat pengguna membuka halaman yang memuat `CurrencyPipe` atau `DatePipe`, aplikasi mengalami crash runtime dengan pesan `NG0701: Missing locale data for the locale "id-ID"`.

**Kode benar:**

```ts
// BENAR: selalu pasangkan LOCALE_ID dengan registerLocaleData
import { registerLocaleData } from '@angular/common';
import localeId from '@angular/common/locales/id';

registerLocaleData(localeId);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    { provide: LOCALE_ID, useValue: 'id-ID' },
  ],
};
```

### 4. Menyimpan string terformat di dalam `FormControl` dan menerima karakter negatif diam-diam

**Kode salah:**

```ts
// SALAH: FormControl menyimpan string '1.500.000' bukan integer
const transferForm = new FormGroup({
  amount: new FormControl('1.500.000'),
});

// Di setiap service pemanggil harus membersihkan string manual:
const payload = { amount: Number(transferForm.value.amount?.replaceAll('.', '')) };
```

**Akibatnya:** Validator bawaan `Validators.min()` dan `Validators.max()` berhenti bekerja secara benar pada string berpemisah titik, risiko lupa memanggil `replaceAll` di satu endpoint baru memunculkan `NaN` di request body, serta memicu refactor besar saat skema form berubah. Selain itu, bila parser hanya memakai `.replace(/\D/g, '')` tanpa mengecek tanda minus di awal string (misalnya `-1000`), nilai negatif dari paste pengguna bisa berubah diam-diam menjadi transfer positif `1000`.

**Kode benar:** Gunakan komponen `ControlValueAccessor` bertipe `FormControl<number>` (`nonNullable: true`) seperti `RupiahInputComponent`, dan jika input berasal dari paste bebas di alur keuangan kritis, tolak tanda negatif secara eksplisit (seperti pola pada `solusi/latihan-1/src/rupiah-safe.ts`).

---

## Di dunia nyata

Pada sistem operasional core banking nasional fiktif seperti **FinCore Portal** milik Bank Nusantara Digital (`*.fincore.test`), disiplin i18n, format Rupiah, dan multi-timezone menyentuh hampir setiap alur kerja harian lintas cabang:

- **Rekonsiliasi lintas pulau saat pergantian hari.** Tim operasional di kantor pusat Jakarta (`WIB`) menerima tiket selisih saldo dari cabang Makassar (`WITA`) dan Jayapura (`WIT`) untuk transaksi pembayaran yang terjadi sekitar pukul `16:30 UTC`. Di layar audit portal FinCore, baris mutasi tersebut selalu menampilkan timestamp sesuai `branchTimezone` transaksi (`18 Agu 2026, 00.30 WITA` untuk Makassar, `18 Agu 2026, 01.30 WIT` untuk Jayapura) lengkap dengan atribut tooltip berisi UTC mentah (`2026-08-17T16:30:00Z`) dan `business_date` resmi dari backend. Kebijakan ini menghilangkan perdebatan waktu selama proses investigasi insiden antar-region.
- **Alur persetujuan maker-checker (`BR-01`) bebas ambiguitas nominal.** Ketika seorang teller (`TELLER_MAKER`) mengajukan koreksi jurnal atau transfer bernilai besar melalui form berbasis `<fc-rupiah-input>`, UI menampilkan `250.000.000` dengan `tabular-nums` sehingga nol berlebih mudah terlihat oleh mata manusia, sementara `FormControl<number>` menyimpan integer `250000000`. Saat `SUPERVISOR_CHECKER` membuka antrean persetujuan, ringkasan transaksi di-render dari integer yang sama memakai `IndonesiaLocaleService.formatIdr`, lalu dicatat berdampingan dengan NIK nasabah yang tetap di-mask sesuai aturan `BR-04` (`3171********0001`).
- **Audit eksternal dwibahasa tanpa membebani performa cabang.** Untuk memenuhi kebutuhan auditor regional yang lebih nyaman membaca navigasi dan header tabel dalam bahasa Inggris, tim FinCore mengevaluasi `@angular/localize` dibandingkan Transloco. Karena pergantian bahasa hanya terjadi jarang melalui pemilihan subdomain atau path profil (`/id/` vs `/en/`) dan tidak pernah diminta di tengah input formulir teller, `@angular/localize` dipilih agar setiap cabang dengan koneksi seluler terbatas tetap mendapatkan bundel statis paling kecil tanpa overhead runtime.
- **Validasi copy-paste dari spreadsheet finansial.** Staf treasury kerap menyalin nominal langsung dari file spreadsheet berformat `en-US` (`1,500,000.00`) maupun `id-ID` (`1.500.000`). Dengan mengandalkan `Intl.NumberFormat(locale).formatToParts(1234.5)` saat membangun modul import CSV/Excel, aplikasi dapat mendeteksi pemisah ribuan dan desimal berdasarkan deklarasi locale file sumber, alih-alih menebak secara spekulatif dan mempertaruhkan ketepatan saldo jutaan rupiah.

---

## Latihan

Seluruh latihan mandiri berikut sudah memiliki berkas uji dan solusi referensi di subfolder `solusi/latihan-1/` hingga `solusi/latihan-4/`. Anda dapat mengerjakannya secara bertahap dan memverifikasi hasilnya memakai `pnpm test` di masing-masing folder latihan (atau menjalankan `pwsh -NoProfile -File .\uji.ps1` dari `kode/`).

1. **[Dasar] Latihan 1 · Pemformat & parser Rupiah aman `BR-02` (`solusi/latihan-1/`):**
   Implementasikan `formatRupiahSafe(amount: number): string` dan `parseRupiahInteger(raw: string): number` pada `src/rupiah-safe.ts`. Pastikan `formatRupiahSafe` memformat bilangan bulat ke format mata uang `id-ID` tanpa desimal serta melempar error berawalan `BR-02` bila menerima bilangan pecahan atau negatif. Pastikan pula `parseRupiahInteger` menolak string yang diawali tanda minus (`-`) dan mengembalikan `0` untuk input kosong.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-1/` lulus seluruh assertion pada `test/rupiah-safe.test.ts` (termasuk kasus `formatRupiahSafe(500000)`, penolakan `10.5`, parsing `'Rp 1.250.000'` menjadi `1250000`, serta penolakan `'-1000'`), dan `pnpm run typecheck` bebas error.

2. **[Dasar] Latihan 2 · Konverter multi-timezone cabang Indonesia (`solusi/latihan-2/`):**
   Bangun tipe `IndonesiaZone = 'WIB' | 'WITA' | 'WIT'` dan fungsi `formatBranchTimestamp(isoUtc: string, zone: IndonesiaZone): string` pada `src/branch-timezone.ts`. Petakan setiap kode zona ke nama IANA (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`), validasi timestamp ISO-8601 agar menolak string tidak valid, dan kembalikan waktu 24 jam format `id-ID` yang diakhiri spasi dan kode zona.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-2/` lulus seluruh assertion pada `test/branch-timezone.test.ts` sehingga `'2026-08-17T08:15:00Z'` menghasilkan `'15.15 WIB'`, `'16.15 WITA'`, dan `'17.15 WIT'`, serta `pnpm run typecheck` keluar dengan kode status 0.

3. **[Menengah] Latihan 3 · Selector strategi i18n arsitektural (`solusi/latihan-3/`):**
   Rancang interface `I18nRequirements` (`runtimeLanguageSwitch: boolean` dan `localeCount: number`) serta fungsi murni `selectI18nStrategy(req: I18nRequirements): 'angular-localize' | 'transloco'` pada `src/i18n-strategy.ts`. Gunakan aturan arsitektural: kembalikan `'transloco'` bila aplikasi memerlukan pergantian bahasa saat runtime tanpa reload atau mendukung lebih dari 5 locale; selain itu kembalikan `'angular-localize'`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-3/` lulus seluruh assertion pada `test/i18n-strategy.test.ts` untuk skenario build statis dua bahasa maupun switch runtime dinamis, dan `pnpm run typecheck` lulus tanpa warning TypeScript 6 strict.

4. **[Tantangan] Latihan 4 · Deteksi pemisah ribuan & desimal dinamis (`solusi/latihan-4/`):**
   Implementasikan interface `LocaleSeparators` (`group`, `decimal`) dan fungsi `resolveLocaleNumberSeparator(locale: 'id-ID' | 'en-US'): LocaleSeparators` pada `src/locale-separator.ts` menggunakan `Intl.NumberFormat(locale).formatToParts(1234.5)` tanpa melakukan hard-code kondisi `if (locale === 'id-ID')`. Sebagai tantangan tambahan opsional pada kode latihan lokal Anda, coba tambahkan pengujian untuk memastikan parser CVA mampu menolak tempelan angka melebihi `Number.MAX_SAFE_INTEGER`.
   - *Kriteria selesai:* `pnpm test` di `solusi/latihan-4/` lulus seluruh assertion pada `test/locale-separator.test.ts` (`'id-ID'` mengembalikan `{ group: '.', decimal: ',' }` dan `'en-US'` mengembalikan `{ group: ',', decimal: '.' }`), serta `pwsh -NoProfile -File .\uji.ps1` di folder `kode/` menampilkan `SEMUA LULUS (7/7 pemeriksaan Modul 25 Angular).`

---

## Ringkasan

- Pilih `@angular/localize` (compile-time, zero runtime lookup) untuk portal internal dengan pergantian bahasa jarang dan jumlah locale terbatas (≤ 5); pilih Transloco (runtime JSON lazy-load) ketika pengguna wajib berganti bahasa tanpa reload atau aplikasi mengelola lebih dari 5 bahasa.
- Di Angular 22 Zoneless, `{ provide: LOCALE_ID, useValue: 'id-ID' }` **wajib** selalu dipasangkan dengan `registerLocaleData(localeId)` dari `@angular/common/locales/id` agar pipe bawaan tidak gagal saat runtime dengan error `NG0701`.
- Terapkan pemisahan tegas antara data kanonis dan tampilan: backend serta state model selalu menyimpan uang dalam integer aman Rupiah (`BR-02`, tanpa float dan non-negatif) serta waktu dalam UTC ISO-8601.
- Gunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` dan `Intl.DateTimeFormat('id-ID', { timeZone, hour12: false })` dengan nama IANA (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`) alih-alih bergantung pada jam OS perangkat maupun library besar seperti Moment.js.
- Manfaatkan `formatToParts()` saat Anda harus mengekstrak karakter pemisah ribuan (`group`) dan desimal (`decimal`) lintas locale secara akurat tanpa regex rapuh.
- Bungkus `<input type="text" inputmode="numeric">` dalam komponen `ControlValueAccessor` berbasis Signal (`OnPush` + Zoneless) seperti `RupiahInputComponent` agar UI tetap menampilkan `1.500.000` sementara `FormControl<number>` menjaga nilai integer `1500000`.
- Selalu tuliskan assertion mata uang dengan regex toleran spasi (`/Rp\s*2\.500\.000/`), periksa kasus waktu lintas tengah malam (`WIB`/`WITA`/`WIT`), dan jalankan pengujian dengan `TZ=UTC` di CI agar perilaku lintas mesin konsisten.

---

## Referensi resmi

- [Angular Docs: Internationalization (i18n)](https://angular.dev/guide/i18n) — panduan resmi ekstraksi pesan `$localize`, konfigurasi XLIFF, dan kompilasi multi-locale `@angular/localize`.
- [Angular API: `registerLocaleData`](https://angular.dev/api/common/registerLocaleData) — referensi resmi pendaftaran data locale untuk `CurrencyPipe`, `DatePipe`, `DecimalPipe`, dan `PercentPipe`.
- [Angular API: `ControlValueAccessor`](https://angular.dev/api/forms/ControlValueAccessor) — kontrak resmi jembatan komponen input kustom dengan Reactive Forms maupun Signal Forms.
- [MDN Web Docs: `Intl.DateTimeFormat` & `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl) — spesifikasi standar internasionalisasi bawaan JavaScript termasuk `formatToParts` dan dukungan zona waktu IANA.
- [MDN Web Docs: `Number.isSafeInteger`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isSafeInteger) — panduan batas presisi integer aman IEEE-754 untuk pencegahan galat nominal finansial.

---

## Checkpoint capstone

- [x] `LOCALE_ID: 'id-ID'`, `registerLocaleData(localeId)`, input rupiah CVA aman `BR-02`, serta tampilan multi-timezone cabang `WIB`/`WITA`/`WIT` (`BR-05`) terpasang di [Capstone FinCore Portal Milestone M5](../../capstone-fincore-portal/README.md).
- [ ] Seluruh test unit locale, zona waktu lintas tengah malam, serta skenario paste angka pada `RupiahInputComponent` telah Anda verifikasi ulang dengan `pwsh -NoProfile -File .\uji.ps1` di lingkungan lokal Anda (`TZ=UTC`).

---

**Navigasi:** [← Modul 24: Hosting, CDN Caching & PWA](../../bagian-5-devops-dan-operasi/24-hosting-cdn-caching-dan-pwa-offline-first/README.md) · [Bagian VI: Integrasi & Topik Khusus](../README.md) · [Modul 26: Integrasi AI/LLM, RAG UI & MCP →](../26-integrasi-ai-llm-di-frontend-streaming-rag-ui-dan-mcp/README.md) · [Silabus](../../../SILABUS.md)
