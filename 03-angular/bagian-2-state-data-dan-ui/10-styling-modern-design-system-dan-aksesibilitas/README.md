# Modul 10 · Styling Modern, Design System & Aksesibilitas

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian II:** State, data & UI · **Level:** Menengah · **Estimasi:** ±4 jam  
> **Prasyarat:** Menguasai komponen Angular, control flow, dan SignalStore (Modul 01–09).

Modul ini membedah cara membangun lapisan antarmuka FinCore Portal yang konsisten secara visual, mudah di-theme saat runtime, dan patuh terhadap standar aksesibilitas [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA dengan memadukan [Cascade layers](../../../05-lampiran/glosarium.md#cascade-layers) CSS (`@layer`), [Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) 4.3, [Design tokens](../../../05-lampiran/glosarium.md#design-tokens) Material Design 3 (`--mat-sys-*`), serta Angular CDK (`A11yModule` dan [Focus trap](../../../05-lampiran/glosarium.md#focus-trap)). Selain itu, kita merancang pengujian komponen tahan refactor menggunakan [ComponentHarness](../../../05-lampiran/glosarium.md#component-harness) di atas Angular 22 Zoneless dan Vitest 5 tanpa bergantung pada selector DOM internal.

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. Mengatur prioritas CSS secara deterministik antara reset dasar, Angular Material 22 M3, dan utilitas [Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) 4.3 memakai [Cascade layers](../../../05-lampiran/glosarium.md#cascade-layers) (`@layer base, material, utilities;`) tanpa mengandalkan `!important`.
2. Menerapkan [Design tokens](../../../05-lampiran/glosarium.md#design-tokens) Material 3 berbasis [CSS Custom Properties](../../../05-lampiran/glosarium.md#css-custom-properties) (`--mat-sys-*`) serta memvalidasi rasio kontras warna berdasarkan rumus [Relative luminance](../../../05-lampiran/glosarium.md#relative-luminance) agar memenuhi [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA (`>= 4.5:1` untuk teks normal dan `>= 3.0:1` untuk teks besar).
3. Membangun dialog konfirmasi dan daftar rekening yang sepenuhnya dapat dioperasikan lewat keyboard dengan Angular CDK (`cdkTrapFocus`, `cdkTrapFocusAutoCapture`), atribut [ARIA](../../../05-lampiran/glosarium.md#aria) (`role="dialog"`, `aria-modal`, `aria-labelledby`), serta pola [Roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex).
4. Menulis custom [ComponentHarness](../../../05-lampiran/glosarium.md#component-harness) menggunakan `@angular/cdk/testing` (`TestbedHarnessEnvironment`, `MatButtonHarness`) agar suite pengujian Vitest 5 tetap hijau ketika struktur HTML internal berubah.
5. Mendiagnosis dan memigrasikan pola styling serta pengujian legacy (override `::ng-deep`, mixin `mat.legacy-*`, `NgModule`, `Zone.js`, `ChangeDetectionStrategy.Default`, dan selector `.mdc-*`/`.mat-*`) ke arsitektur Angular 22 M3 modern.

---

## Konsep

### Masalah yang diselesaikan

Pada portal operasional perbankan seperti FinCore Portal (`portal.fincore.test`), antarmuka melayani teller, customer service, dan supervisor sepanjang hari untuk mengelola ribuan nasabah CIF, mutasi, serta persetujuan transaksi bernilai besar (**maker-checker** `BR-01`). Saat aplikasi tumbuh lintas squad, tiga kegagalan klasik paling sering muncul:

1. **Perang spesifisitas CSS.** Saat Angular Material digabung dengan Tailwind CSS 4.3, kelas layout kerap kalah melawan selector bawaan library yang lebih spesifik. Jalan pintas berupa `!important` atau `::ng-deep` membuat stylesheet rapuh sehingga perubahan pada halaman transfer merusak drawer audit PII (`BR-04`).
2. **Antarmuka yang hanya ramah mouse.** Operator cabang bekerja cepat memakai `Tab`, `Enter`, panah, dan `Escape`, sementara sebagian pengguna mengandalkan screen reader atau sensitif terhadap kontras warna. Modal `<div>` tanpa [Focus trap](../../../05-lampiran/glosarium.md#focus-trap) membiarkan fokus bocor ke latar belakang, sedangkan teks abu-abu pucat menyulitkan pembacaan nominal rupiah.
3. **Pengujian UI yang rapuh terhadap refactor.** Test yang mencari `.mdc-button__label` atau `.mat-raised-button > span` menguji markup internal library, bukan perilaku pengguna. Setiap upgrade Angular Material memicu ratusan test merah palsu dan menghambat pemeliharaan.

Modul ini menuntaskan ketiganya melalui pengendalian kaskade `@layer` dan `--mat-sys-*`, kontrak aksesibilitas Angular CDK plus WCAG 2.2 AA, serta abstraksi `ComponentHarness`.

### Cascade layers (`@layer`) dan interaksi dengan Tailwind CSS 4.3

Sebelum adanya [Cascade layers](../../../05-lampiran/glosarium.md#cascade-layers), browser menyelesaikan konflik CSS lewat origin/`!important`, spesifisitas selector, dan urutan penulisan. Komponen library biasanya memakai selector gabungan yang cukup spesifik (misalnya `.mat-mdc-button .mdc-button__label`), sedangkan utility Tailwind sengaja ber-spesifisitas rendah (`.p-4`).

`@layer` menyisipkan tahap prioritas baru **sebelum** spesifisitas dihitung. Aturan di layer yang dideklarasikan belakangan selalu mengalahkan layer lebih awal, tidak peduli seberapa panjang selector di layer awal tersebut. Hanya CSS di luar layer (**unlayered**) yang tetap berada di puncak prioritas normal.

```css
/* Deklarasi urutan layer paling atas di stylesheet global */
@layer base, material, utilities;
```

- **`base`** berisi reset CSS, tipografi dasar, dan nilai awal [CSS Custom Properties](../../../05-lampiran/glosarium.md#css-custom-properties) di `:root`.
- **`material`** menampung gaya Angular Material 22 M3 serta kelas komponen FinCore seperti `.fc-dialog-panel`.
- **`utilities`** menampung utility atomik [Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) 4.3 (`flex`, `gap-3`, `p-4`) atau utility lokal seperti `.fc-gap-3`.

```mermaid
flowchart LR
    A["@layer base (Reset & Token :root)"] --> B["@layer material (Komponen M3 & --mat-sys-*)"]
    B --> C["@layer utilities (Utility Tailwind CSS 4.3)"]
    C --> D["Gaya Unlayered (Hindari di kode aplikasi)"]
    D --> E["Komponen FinCore Aksesibel (WCAG 2.2 AA)"]
```

Prioritas normal mengalir dari kiri ke kanan, namun `!important` membalik urutan tersebut (`!important` di `base` mengalahkan `!important` di `utilities`). Karena itu, hindari `!important` di dalam sistem layer.

Pada proyek produksi dengan Tailwind CSS 4.3 (`@import "tailwindcss";`), deklarasikan `@layer base, material, utilities;` di baris pertama `src/styles.css`, bungkus tema Material 3 dalam `@layer material { ... }`, dan pastikan utility Tailwind berada di `layer(utilities)`. Pada contoh minimal di `kode/`, Tailwind CLI sengaja belum dibundel agar fokus tetap jernih pada mekanisme `@layer` dan token M3; kelas `.fc-gap-3` menempati layer `utilities` yang sama. Hati-hati terhadap CSS pihak ketiga yang unlayered karena satu aturan tanpa `@layer` otomatis mengalahkan seluruh named layer.

### Design tokens Material 3 (`--mat-sys-*`) dan theming runtime

Variabel SCSS statis seperti `$fincore-primary` bekerja baik untuk satu tema tunggal, tetapi memaksa CI mem-build beberapa bundel CSS saat perusahaan membutuhkan **dark mode**, mode **high-contrast**, atau penyesuaian identitas anak usaha.

Material Design 3 di Angular Material 22 memisahkan makna desain dari nilai warna lewat [Design tokens](../../../05-lampiran/glosarium.md#design-tokens) berbasis [CSS Custom Properties](../../../05-lampiran/glosarium.md#css-custom-properties) (`--mat-sys-*`) dalam tiga lapisan: **reference tokens** (palet mentah), **system tokens** (semantik seperti `--mat-sys-primary`, `--mat-sys-on-primary`, `--mat-sys-surface`, `--mat-sys-on-surface`), dan **component tokens** (override lokal yang mewarisi system tokens).

```css
/* Contoh override tema kontras tinggi pada runtime tanpa rebuild */
[data-theme='high-contrast'] {
  --mat-sys-primary: #00334e;
  --mat-sys-on-primary: #ffffff;
  --mat-sys-surface: #ffffff;
  --mat-sys-on-surface: #020617;
}
```

Saat atribut `data-theme="high-contrast"` dipasang pada `<html>`, seluruh komponen M3 dan kelas custom yang membaca `var(--mat-sys-surface)` langsung berubah tanpa rebuild dan tanpa memicu satu siklus Angular change detection pun di mode Zoneless.

### Standar WCAG 2.2 AA, relative luminance, dan rasio kontras

Keterbacaan nominal rupiah dan peringatan otorisasi adalah syarat keselamatan operasional sekaligus kepatuhan [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA. Karena persepsi mata manusia bersifat non-linear dan lebih peka terhadap hijau daripada biru, WCAG mengukur [Relative luminance](../../../05-lampiran/glosarium.md#relative-luminance) ($L$, rentang `0` hingga `1`) dari kanal sRGB yang dinormalisasi (`s = c8 / 255`):

$$
L = 0{,}2126 \cdot R_{\text{lin}} + 0{,}7152 \cdot G_{\text{lin}} + 0{,}0722 \cdot B_{\text{lin}}
$$

Linearisasi memakai ambang `0.03928`: jika $s \le 0{,}03928$, nilainya $s / 12{,}92$; selain itu $((s + 0{,}055) / 1{,}055)^{2{,}4}$. Dari luminance lebih terang ($L_1$) dan lebih gelap ($L_2$), rasio kontras dihitung sebagai $\text{CR} = (L_1 + 0{,}05) / (L_2 + 0{,}05)$.

| Kategori elemen UI | Ambang minimum | Contoh token FinCore |
|---|---|---|
| Teks normal (`< 24px`, atau bold `< 14pt`) | `4.5:1` | `#0b4f6c` di atas `#ffffff` (`8.94:1`, lulus) |
| Teks besar (`>= 24px`, atau bold `>= 14pt`) | `3.0:1` | Judul halaman dan headline KPI |
| Teks sekunder rawan gagal | `4.5:1` | `#94a3b8` di atas `#ffffff` (`2.56:1`, gagal AA) |
| Elemen non-teks (border input, focus ring) | `3.0:1` | Garis fokus tombol & border field form |

Warna `#94a3b8` sering lolos di monitor Retina terang namun nyaris hilang di layar kantor cabang yang silau. Menguji kontras secara otomatis di CI—bersama indikator `:focus-visible`, target klik minimum `24x24px` CSS, serta pasangan ikon/teks bagi status error—mencegah regresi sebelum rilis.

### Aksesibilitas interaktif dengan Angular CDK: Focus trap, ARIA, dan roving tabindex

Dialog konfirmasi pemindahbukuan seperti `TransferConfirmDialogComponent` wajib memenuhi tiga kontrak interaksi sekaligus:

1. **Semantik [ARIA](../../../05-lampiran/glosarium.md#aria).** Kontainer memakai `role="dialog"`, `aria-modal="true"`, dan `aria-labelledby="fc-confirm-title"` yang menunjuk ke `<h2>` agar screen reader langsung membacakan konteks modal dan mengisolasi konten belakang.
2. **Pengurungan fokus ([Focus trap](../../../05-lampiran/glosarium.md#focus-trap)).** Direktif `cdkTrapFocus` menyisipkan anchor fokus tak terlihat di awal dan akhir dialog untuk memutar navigasi `Tab` dan `Shift+Tab` tetap di dalam modal.
3. **Auto-capture fokus.** `[cdkTrapFocusAutoCapture]="true"` menyimpan `document.activeElement`, memindahkan fokus ke dalam dialog saat di-render, lalu mengembalikannya ke tombol pemicu ketika blok `@if` menghancurkan dialog.

```mermaid
sequenceDiagram
    participant U as Operator (Keyboard)
    participant B as Tombol "Buka Konfirmasi"
    participant D as Dialog (cdkTrapFocus)
    participant S as Screen Reader

    U->>B: Tekan Enter / Space
    B->>D: Set dialogOpen = true, render via @if
    D->>D: Simpan activeElement & auto-capture fokus
    D->>S: Umumkan role="dialog" + aria-labelledby
    U->>D: Tekan Tab berulang kali
    Note over D: Fokus berputar di antara Setujui dan Batal
    U->>D: Tekan Enter pada "Setujui Sekarang"
    D->>B: Emit confirmed, dialogOpen = false, kembalikan fokus
```

Untuk kelompok kontrol seperti daftar rekening tujuan atau tab mutasi, pola [Roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex) menjaga hanya satu item aktif ber-`tabindex="0"` sementara lainnya `-1`. Tombol `ArrowDown`/`ArrowUp` memutar fokus secara siklik, dan `Home`/`End` melompat ke ujung daftar (di Angular CDK skala penuh, gunakan `FocusKeyManager` atau `ActiveDescendantKeyManager`). Hindari [Tabindex](../../../05-lampiran/glosarium.md#tabindex) positif dan selalu pilih elemen [Semantic HTML](../../../05-lampiran/glosarium.md#semantic-html) seperti `<button type="button">`.

### Abstraksi pengujian dengan Angular CDK ComponentHarness

Alih-alih memanggil `querySelector('.mdc-button__label')`, [ComponentHarness](../../../05-lampiran/glosarium.md#component-harness) dari `@angular/cdk/testing` membungkus interaksi UI sebagai API berorientasi domain. Setiap harness mewarisi `ComponentHarness`, menetapkan `static hostSelector`, lalu mengekspos method async seperti `openDialog()`, `confirmIfVisible()`, dan `getStatusText()`.

- **`this.locatorFor(...)`** mencari satu elemen/harness anak (misalnya `MatButtonHarness.with({ text: 'Buka Konfirmasi' })`) dan langsung melempar error jelas jika tidak ditemukan.
- **`this.locatorForOptional(...)`** mengembalikan `null` saat elemen belum di-render di balik `@if`.

```ts
// Komposisi harness anak tanpa menyentuh selector internal .mdc-*
private readonly getConfirmButton = this.locatorForOptional(
  MatButtonHarness.with({ text: 'Setujui Sekarang' })
);
```

Di **Angular 22 Zoneless**, `TestbedHarnessEnvironment` otomatis menunggu stabilisasi change detection lokal di setiap aksi harness, sehingga test Vitest 5 berjalan stabil tanpa `fixture.detectChanges()` berulang ataupun `Zone.js` (`fakeAsync`/`tick`). Untuk elemen non-Material, batasi selector pada atribut semantik `[role=...]`, `[data-testid=...]`, atau tag host `fc-`.

### Legacy Bridge Note

Pada codebase perbankan lama (Angular v13–v16) yang bermigrasi ke Angular 22, transisi styling dan state perlu dilakukan bertahap tanpa menghentikan operasional:

| Aspek legacy (Angular v13–v16) | Risiko utama | Padanan modern Angular 22 (FinCore) |
|---|---|---|
| SCSS `::ng-deep .mat-form-field-infix` & `!important` | Selector hancur saat migrasi MDC/M3; style bocor global | `@layer base, material, utilities;` + token `--mat-sys-*` |
| Mixin `mat.legacy-*` & variabel SCSS statis | Tidak bisa ganti tema runtime; bundel CSS membengkak | Material 3 system tokens (CSS Custom Properties) |
| `NgModule` + `ChangeDetectionStrategy.Default` + `Zone.js` | Change detection global lambat; bundle lebih berat | Standalone + `OnPush` + Zoneless |
| `BehaviorSubject` di semua service & NgRx Store klasik | Boilerplate Action/Reducer/Effect tinggi untuk state lokal | Signals (`signal`, `computed`) & `SignalStore` (`@ngrx/signals`) |
| Karma/Jasmine dengan `.mat-raised-button` & `fakeAsync` | Rapuh terhadap upgrade Material dan terikat `Zone.js` | Vitest 5 + `TestbedHarnessEnvironment` & `ComponentHarness` |

Gunakan pendekatan strangler fig: terapkan `@layer` untuk stylesheet baru, migrasikan dialog kritis lebih dulu ke Material 3 + `cdkTrapFocus` + `ComponentHarness`, lalu kunci regresi dengan test kontras WCAG 2.2 AA di CI.

---

## Praktik

Pada bagian praktik ini, kita membedah aplikasi nyata di folder `./kode/` (`fincore-m10-material-cdk-a11y`) yang menjalankan Angular 22.3.3, Angular Material 22.3.3, Angular CDK 22.3.3, TypeScript 6.0.3 (`strict: true`, `strictTemplates: true`), dan Vitest 5.1.2 dalam mode Zoneless. Setiap berkas di dalam `./kode/` sudah dilengkapi header baris pertama `File: ...` untuk memudahkan pelacakan saat review maupun pemeriksaan otomatis di `uji.ps1`.

### Langkah 1 · Konfigurasi Zoneless dan bootstrap aplikasi

Langkah awal memastikan aplikasi berjalan penuh tanpa `Zone.js`. Buka `src/app/app.config.ts` dan `src/main.ts` untuk melihat bagaimana `provideZonelessChangeDetection()` didaftarkan sebagai provider root aplikasi.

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

```ts
// File: src/main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig).catch((err) => {
  console.error('Gagal bootstrap FinCore M10:', err);
});
```

Dengan konfigurasi ini, Angular tidak memuat patch `Zone.js` ke API asinkron browser. Perubahan tampilan sepenuhnya digerakkan oleh Signals dan event DOM lokal, sementara atribut `lang="id"` pada `src/index.html` membantu screen reader memilih pelafalan Indonesia yang akurat.

```html
<!-- File: src/index.html -->
<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>FinCore M10 · Material M3, CDK A11y &amp; ComponentHarness</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <fc-root></fc-root>
  </body>
</html>
```

### Langkah 2 · Mendeklarasikan Cascade layers dan token M3 di stylesheet global

Sekarang perhatikan `src/styles.css`. Baris paling atas menetapkan kontrak urutan layer `@layer base, material, utilities;` sebelum satu pun aturan CSS lain ditulis.

```css
/* File: src/styles.css */
@layer base, material, utilities;

@layer base {
  :root {
    font-family: system-ui, -apple-system, sans-serif;
    --mat-sys-primary: #0b4f6c;
    --mat-sys-on-primary: #ffffff;
    --mat-sys-surface: #f8fafc;
    --mat-sys-on-surface: #0f172a;
  }
}

@layer material {
  .fc-dialog-panel {
    background: var(--mat-sys-surface);
    color: var(--mat-sys-on-surface);
    border: 1px solid #cbd5e1;
    border-radius: 0.75rem;
    padding: 1rem;
  }
}

@layer utilities {
  .fc-gap-3 {
    display: flex;
    gap: 0.75rem;
  }
}
```

Perhatikan beberapa keputusan desain penting di sini:

- Token `--mat-sys-primary` (`#0b4f6c`) dipasangkan dengan `--mat-sys-on-primary` (`#ffffff`), menghasilkan rasio kontras `8.94:1`—jauh melampaui ambang AA `4.5:1`.
- Token `--mat-sys-on-surface` (`#0f172a`) di atas `--mat-sys-surface` (`#f8fafc`) menghasilkan rasio kontras `17.06:1` sehingga sangat jelas dibaca di monitor cabang.
- Kelas `.fc-dialog-panel` ditempatkan di `@layer material`, sedangkan kelas tata letak `.fc-gap-3` berada di `@layer utilities`. Ketika proyek ini diintegrasikan dengan Tailwind CSS 4.3 pada capstone FinCore Portal, utility `flex gap-3` dari Tailwind menempati layer `utilities` yang persis sama sehingga tetap mengalahkan gaya komponen tanpa `!important`.

### Langkah 3 · Membangun dialog konfirmasi aksesibel dengan Angular CDK

Komponen dialog di `src/app/transfer-confirm-dialog.component.ts` menggabungkan `MatButtonModule` dan `A11yModule`. Komponen presentational ini menerima nominal dan rekening tujuan lewat `input.required()`, lalu memancarkan `confirmed` dan `cancelled` lewat `output()`.

```ts
// File: src/app/transfer-confirm-dialog.component.ts
import { A11yModule } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'fc-transfer-confirm-dialog',
  imports: [A11yModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="fc-dialog-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fc-confirm-title"
      cdkTrapFocus
      [cdkTrapFocusAutoCapture]="true"
    >
      <h2 id="fc-confirm-title">Konfirmasi Otorisasi Pemindahbukuan</h2>
      <p data-testid="dialog-summary">
        Nominal: Rp {{ amountIdr() }} · Tujuan: {{ targetAccount() }}
      </p>
      <div class="fc-gap-3">
        <button
          mat-flat-button
          type="button"
          data-testid="confirm-btn"
          (click)="confirmed.emit()"
        >
          Setujui Sekarang
        </button>
        <button
          mat-stroked-button
          type="button"
          data-testid="cancel-btn"
          (click)="cancelled.emit()"
        >
          Batal
        </button>
      </div>
    </section>
  `,
})
export class TransferConfirmDialogComponent {
  readonly amountIdr = input.required<number>();
  readonly targetAccount = input.required<string>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
```

Atribut `cdkTrapFocus` dan `[cdkTrapFocusAutoCapture]="true"` memastikan begitu panel ini muncul di DOM, fokus keyboard langsung berpindah ke dalam dialog dan terkunci di antara tombol **Setujui Sekarang** serta **Batal**. Perhatikan juga bahwa contoh minimal di `kode/` menampilkan angka mentah `Rp {{ amountIdr() }}` untuk menjaga kesederhanaan template latihan; pada aplikasi produksi FinCore (`BR-02`), selalu format integer Rupiah tersebut menggunakan `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amountIdr)` agar pemisah ribuan tampil akurat tanpa risiko floating-point rounding.

### Langkah 4 · Merangkai dialog di root component berbasis Signals

Berkas `src/app/app.component.ts` memegang state lokal `dialogOpen` dan `status` sebagai Signal serta memakai sintaks control flow `@if` bawaan Angular 22.

```ts
// File: src/app/app.component.ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { TransferConfirmDialogComponent } from './transfer-confirm-dialog.component';

@Component({
  selector: 'fc-root',
  imports: [MatButtonModule, TransferConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore M10 · Material M3, CDK A11y &amp; ComponentHarness</h1>
      <p data-testid="auth-status">Status: {{ status() }}</p>
      <button mat-flat-button type="button" (click)="dialogOpen.set(true)">
        Buka Konfirmasi
      </button>

      @if (dialogOpen()) {
        <fc-transfer-confirm-dialog
          [amountIdr]="1500000"
          targetAccount="101-0002-002"
          (confirmed)="onConfirm()"
          (cancelled)="dialogOpen.set(false)"
        />
      }
    </main>
  `,
})
export class AppComponent {
  readonly dialogOpen = signal(false);
  readonly status = signal<'IDLE' | 'APPROVED'>('IDLE');

  onConfirm(): void {
    this.status.set('APPROVED');
    this.dialogOpen.set(false);
  }
}
```

Ketika `dialogOpen()` bernilai `false`, seluruh instance `TransferConfirmDialogComponent` dihancurkan dari DOM sehingga focus trap juga dibersihkan otomatis tanpa kebocoran listener. Ketika operator menekan tombol **Buka Konfirmasi**, `dialogOpen.set(true)` langsung menjadwalkan update lokal di mode Zoneless dan `OnPush`.

### Langkah 5 · Membungkus interaksi UI dengan ComponentHarness

Alih-alih membiarkan file test mengintip class `.mdc-button__label`, kita membuat `TransferConfirmHarness` di `src/app/transfer-confirm.harness.ts`.

```ts
// File: src/app/transfer-confirm.harness.ts
import { ComponentHarness } from '@angular/cdk/testing';
import { MatButtonHarness } from '@angular/material/button/testing';

export class TransferConfirmHarness extends ComponentHarness {
  static hostSelector = 'fc-root';

  private readonly getOpenButton = this.locatorFor(
    MatButtonHarness.with({ text: 'Buka Konfirmasi' })
  );
  private readonly getConfirmButton = this.locatorForOptional(
    MatButtonHarness.with({ text: 'Setujui Sekarang' })
  );
  private readonly getStatusEl = this.locatorFor('[data-testid="auth-status"]');

  async openDialog(): Promise<void> {
    const btn = await this.getOpenButton();
    await btn.click();
  }

  async confirmIfVisible(): Promise<boolean> {
    const btn = await this.getConfirmButton();
    if (!btn) return false;
    await btn.click();
    return true;
  }

  async getStatusText(): Promise<string> {
    const el = await this.getStatusEl();
    return el.text();
  }
}
```

Metode `openDialog()` dan `confirmIfVisible()` menggunakan `MatButtonHarness.with({ text: ... })`, persis seperti cara manusia mengenali tombol berdasarkan label yang terlihat di layar. Apabila suatu saat tombol **Setujui Sekarang** diubah dari `mat-flat-button` menjadi `mat-stroked-button` atau komponen Material versi 23 merombak markup internalnya, harness ini tetap berjalan mulus tanpa satu baris kode test pun perlu disentuh.

### Langkah 6 · Menulis unit test dengan Vitest 5 dan TestbedHarnessEnvironment

Terakhir, `src/app/app.component.spec.ts` mengorkestrasi harness tersebut di dalam lingkungan Vitest 5. Perhatikan bahwa tidak ada satu pun pemanggilan `fixture.detectChanges()` manual di dalam blok pengujian karena `TestbedHarnessEnvironment` menangani siklus stabilisasi secara otomatis.

```ts
// File: src/app/app.component.spec.ts
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';
import { TransferConfirmHarness } from './transfer-confirm.harness';

describe('Modul 10 · Material M3, CDK A11y & ComponentHarness', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('membuka dialog aksesibel (aria-modal) dan menyetujui transaksi melalui ComponentHarness', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    const harness = await TestbedHarnessEnvironment.harnessForFixture(
      fixture,
      TransferConfirmHarness
    );

    expect(await harness.getStatusText()).toContain('IDLE');
    await harness.openDialog();

    const dialogEl = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialogEl?.getAttribute('aria-modal')).toBe('true');

    const clicked = await harness.confirmIfVisible();
    expect(clicked).toBe(true);
    expect(await harness.getStatusText()).toContain('APPROVED');
  });
});
```

### Menjalankan dan menguji

Masuk ke folder `./kode/` menggunakan PowerShell, lalu jalankan perintah instalasi, build produksi, typecheck ketat (`strictTemplates: true`), unit test Vitest, serta skrip verifikasi menyeluruh `uji.ps1` (yang juga memverifikasi `solusi/latihan-1..4`, header `File:`, bebas BOM/NUL, serta keberadaan `ComponentHarness` dan `@layer base, material, utilities`):

```powershell
Set-Location .\kode
pnpm install
pnpm run build
pnpm run typecheck
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran `pnpm test` yang diharapkan pada Vitest 5.1.2 tampak sebagai berikut:

```text
> fincore-m10-material-cdk-a11y@1.0.0 test
> ng test --no-watch --no-progress

Application bundle generation complete. [2.479 seconds]

 RUN  v5.1.2 .../10-styling-modern-design-system-dan-aksesibilitas/kode

 ✓  fincore-m10  src/app/app.component.spec.ts (1 test) 171ms

 Test Files  1 passed (1)
      Tests  1 passed (1)
   Duration  2.17s
```

Dan ketika `pwsh -NoProfile -File .\uji.ps1` selesai dijalankan, seluruh 7 pemeriksaan wajib akan lulus:

```text
=== Menguji Modul 10 Angular (Material M3, CDK A11y & ComponentHarness) ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (typecheck & Vitest)
LULUS  [4/7] Header File: di semua berkas kode
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/ & pnpm-lock.yaml lengkap
LULUS  [7/7] Material M3, CDK A11y & ComponentHarness terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 10 Angular).
```

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Jadikan kepatuhan design system dan aksesibilitas sebagai automated quality gate di pipeline CI, bukan pemeriksaan manual di akhir sprint. Jika satu token warna turun di bawah kontras `4.5:1`, urutan `@layer` berubah, atau test masih menembak `.mdc-*`, pull request wajib gagal.

Terapkan konvensi berikut saat membawa pola Modul 10 ke dalam codebase enterprise FinCore Portal (`*.fincore.test`):

1. **Pusatkan deklarasi `@layer` di satu entry stylesheet.** Pada arsitektur monorepo Nx, hanya aplikasi shell yang boleh mendeklarasikan urutan `@layer base, material, utilities;`. Library `ui/` hanya boleh menambahkan gaya ke dalam `@layer material { ... }` dan dilarang menaruh aturan unlayered yang dapat merusak halaman fitur lain.
2. **Gunakan token semantik, bukan nilai hex mentah.** Di seluruh komponen fitur, larang hardcode kode warna seperti `#0b4f6c` atau `#94a3b8`. Selalu rujuk token `--mat-sys-*` atau alias semantik FinCore (`--fc-status-approved`, `--fc-status-rejected`) yang telah teruji kontrasnya baik di tema terang maupun tema gelap.
3. **Format angka finansial secara deterministik (`BR-02`).** Untuk setiap nominal uang pada dialog konfirmasi maupun tabel mutasi, simpan nilai sebagai integer Rupiah di model Signal/SignalStore dan format saat di-render memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` agar pemisah ribuan (`Rp1.500.000`) konsisten bagi operator cabang tanpa distorsi desimal floating-point.
4. **Pastikan dialog pengungkapan PII (`BR-04`) dan maker-checker (`BR-01`) tuntas secara keyboard.** Setiap modal yang membuka NIK nasabah penuh atau meminta konfirmasi transfer harus mendukung penutupan via `Escape`, mengembalikan fokus ke tombol pemicu saat ditutup, dan mengunci fokus di dalam panel (`cdkTrapFocus`). Bila aksi berisiko tinggi seperti persetujuan transfer di atas batas ambang dijalankan, tambahkan pula alasan yang diumumkan lewat `aria-describedby`.
5. **Terapkan batas selector stabil di ESLint / review.** Semua file `*.harness.ts` dan `*.spec.ts` hanya boleh menggunakan `ComponentHarness`, selector peran `[role=...]`, atribut `[data-testid=...]`, atau host selector berawalan `fc-`. Larang keras `.mdc-`, `.mat-`, dan `::ng-deep` melalui aturan lint statis.
6. **Jaga anggaran ukuran bundle di `angular.json`.** Konfigurasi `budgets` pada `kode/angular.json` menetapkan peringatan di `500kB` dan error keras di `1MB` untuk bundel awal. Import modul Material secara granular (hanya `MatButtonModule`, bukan modul bundel raksasa yang tidak terpakai) agar perubahan design system tidak diam-diam memperlambat waktu muat portal di jaringan kantor cabang yang terbatas.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Di CSS Cascade modern, aturan yang ditulis **di luar** blok `@layer` (unlayered) memiliki prioritas **lebih tinggi** daripada semua named layer, termasuk `@layer utilities` milik Tailwind CSS 4.3. Satu aturan reset unlayered yang tidak sengaja masuk dari library pihak ketiga bisa membatalkan ratusan utility class sekaligus dalam sekejap.

Berikut empat kesalahan nyata yang paling sering ditemui saat audit codebase Angular Material dan Tailwind CSS:

### 1. Menimpa komponen Material dengan `::ng-deep` dan `!important`

Banyak pengembang memaksa styling tombol atau dialog menggunakan `::ng-deep` beserta `!important` saat gaya utility tampak tidak berpengaruh.

```css
/* SALAH: selector internal rapuh, bocor global, dan merusak prioritas @layer */
::ng-deep .fc-dialog-panel .mdc-button__label {
  color: #ffffff !important;
  font-weight: 700 !important;
}
```

**Akibatnya:** Aturan `::ng-deep` menembus View Encapsulation Angular dan bocor secara global ke seluruh rute aplikasi lain. Ketika versi Angular Material diperbarui dan nama class internal `.mdc-button__label` berubah, tampilan langsung rusak tanpa error TypeScript maupun build failure.

```css
/* BENAR: gunakan token M3 dan urutan @layer yang eksplisit */
@layer base, material, utilities;

@layer material {
  .fc-dialog-panel {
    --mat-sys-primary: #0b4f6c;
    --mat-sys-on-primary: #ffffff;
    background: var(--mat-sys-surface);
    color: var(--mat-sys-on-surface);
  }
}
```

### 2. Membangun dialog konfirmasi dari `<div>` biasa tanpa `cdkTrapFocus` dan ARIA

Demi mengejar tenggat sprint, kadang dialog konfirmasi transfer dibuat hanya dengan overlay `<div>` ber-posisi `fixed` tanpa manajemen fokus maupun peran semantik.

```html
<!-- SALAH: tidak ada semantik dialog, tidak mengunci fokus, tidak bisa diakses screen reader -->
<div class="fixed inset-0 bg-black/40">
  <div class="bg-white p-4">
    <div class="font-bold">Konfirmasi Transfer</div>
    <div (click)="confirmed.emit()">Setujui</div>
  </div>
</div>
```

**Akibatnya:** Operator yang menekan `Tab` dapat tanpa sengaja memindahkan fokus ke belakang modal dan menekan tombol hapus atau buat transaksi baru di layar utama. Pengguna screen reader tidak mendapatkan informasi bahwa sebuah modal otorisasi sedang terbuka, dan elemen `<div>` tidak merespons tombol `Enter` atau `Space`.

```html
<!-- BENAR: semantik dialog, focus trap CDK, dan elemen tombol asli -->
<section
  class="fc-dialog-panel"
  role="dialog"
  aria-modal="true"
  aria-labelledby="fc-confirm-title"
  cdkTrapFocus
  [cdkTrapFocusAutoCapture]="true"
>
  <h2 id="fc-confirm-title">Konfirmasi Otorisasi Pemindahbukuan</h2>
  <button mat-flat-button type="button" (click)="confirmed.emit()">
    Setujui Sekarang
  </button>
</section>
```

### 3. Menguji komponen UI lewat class internal `.mdc-*` atau `.mat-*`

Unit test ditulis dengan mengambil elemen DOM terdalam komponen library secara langsung.

```ts
// SALAH: terikat erat pada markup internal Angular Material
const btn = fixture.nativeElement.querySelector('.mat-mdc-button .mdc-button__label');
btn.click();
expect(fixture.nativeElement.textContent).toContain('APPROVED');
```

**Akibatnya:** Refactor ringan pada desain atau upgrade mayor Angular Material akan memecahkan puluhan hingga ratusan file test sekaligus. Di mode Zoneless, memanggil `.click()` mentah pada elemen anak juga berisiko melewatkan pembaruan view bila pengembang lupa memicu stabilisasi change detection.

```ts
// BENAR: gunakan ComponentHarness yang mensimulasikan interaksi pengguna
const harness = await TestbedHarnessEnvironment.harnessForFixture(
  fixture,
  TransferConfirmHarness
);
await harness.openDialog();
expect(await harness.confirmIfVisible()).toBe(true);
expect(await harness.getStatusText()).toContain('APPROVED');
```

### 4. Memakai kontras warna rendah dan `tabindex` positif

Demi tampilan minimalis, label nominal atau teks bantu sering diberi warna abu-abu pucat `#94a3b8` di atas latar putih, lalu pengembang menambahkan `tabindex="1"`, `tabindex="2"` untuk memaksa urutan fokus.

```html
<!-- SALAH: kontras 2.56:1 gagal WCAG 2.2 AA dan tabindex positif merusak urutan fokus alami -->
<p style="color: #94a3b8; background: #ffffff;">Batas nominal Rp100.000.000</p>
<button tabindex="2" type="button">Batal</button>
<button tabindex="1" type="button">Setujui</button>
```

**Akibatnya:** Teks `#94a3b8` di atas `#ffffff` hanya memiliki rasio kontras sekitar `2.56:1` (gagal WCAG 2.2 AA) sehingga sulit dibaca di monitor kantor yang silau. Sementara itu, `tabindex` positif membuat pengguna keyboard melompat-lompat tidak beraturan dan selalu menabrak elemen ber-`tabindex` lebih kecil sebelum elemen normal halaman.

```html
<!-- BENAR: kontras token memenuhi WCAG AA (>= 4.5:1) dan urutan DOM mengikuti urutan logis -->
<p style="color: #0f172a; background: #f8fafc;">Batas nominal Rp100.000.000</p>
<button mat-flat-button type="button">Setujui</button>
<button mat-stroked-button type="button">Batal</button>
```

---

## Di dunia nyata

Bayangkan skenario nyata yang kerap terjadi pada portal operasional internal bank seperti FinCore Portal (`portal.fincore.test`) di Bank Nusantara Digital. Pada satu kuartal, tiga squad internal—Tim Nasabah CIF, Tim Transaksi Cabang, dan Tim Audit Kepatuhan—bekerja paralel pada repositori yang sama. Sebelum tim mengadopsi `@layer` dan `ComponentHarness`, muncul dua insiden yang memperlambat rilis akhir bulan.

Insiden pertama terjadi saat Tim Audit Kepatuhan meng-upgrade patch stylesheet komponen tabel untuk menampilkan badge status PII (`BR-04`). Karena reset CSS pihak ketiga yang ditambahkan bersifat unlayered, tombol persetujuan maker-checker (`BR-01`) di modul Tim Transaksi Cabang mendadak kehilangan padding dan garis fokus keyboard-nya. Di cabang yang banyak mengandalkan pintasan keyboard untuk memproses ratusan antrean pemindahbukuan menjelang cut-off sore, supervisor kesulitan melihat tombol mana yang sedang aktif saat menekan `Tab`. Bug serupa lolos ke staging karena tidak ada test otomatis yang memvalidasi urutan `@layer` maupun rasio kontras token warna.

Insiden kedua muncul dua bulan kemudian ketika tim merencanakan migrasi ke Angular Material 22 M3. Pengembang menyadari ada lebih dari seratus pengujian komponen lama yang memanggil `querySelector('.mat-raised-button > span')` dan `querySelector('.mdc-button__label')`. Upaya upgrade yang seharusnya memakan waktu dua hari membengkak menjadi dua minggu hanya untuk memperbaiki file test yang sebenarnya tidak menguji kegagalan fungsional sama sekali.

Setelah tim menerapkan arsitektur yang dipelajari pada modul ini—menetapkan `@layer base, material, utilities;` di shell root, mengganti hardcode warna ke `--mat-sys-*` dengan unit test kontras WCAG 2.2 AA, mewajibkan `cdkTrapFocus` dan roving tabindex pada dialog serta daftar rekening, dan mengonversi test menjadi `ComponentHarness`—seluruh upgrade minor berikutnya selesai dalam hitungan jam. Lebih penting lagi, keluhan operator cabang tentang fokus keyboard yang "hilang" di balik modal konfirmasi turun drastis karena kontrak aksesibilitas kini dijaga otomatis sejak pull request dibuka.

---

## Latihan

Seluruh latihan mandiri berada di dalam subfolder `./solusi/latihan-1/` hingga `./solusi/latihan-4/`. Setiap folder adalah paket TypeScript 6 + Vitest 5 mandiri lengkap dengan `pnpm-lock.yaml` agar Anda dapat langsung menjalankan `pnpm run typecheck` dan `pnpm test` tanpa menginstal Angular CLI berulang kali. Cobalah mengimplementasikan fungsinya terlebih dahulu sebelum membandingkan dengan solusi referensi.

1. **`[Dasar]` Latihan 1 · Validator Rasio Kontras WCAG 2.2 AA (`./solusi/latihan-1/`)**  
   Implementasikan `relativeLuminance`, `contrastRatio`, dan `isWcagAaContrast` di `src/wcag-contrast.ts` untuk memverifikasi pasangan warna foreground/background token FinCore. Fungsi harus menerapkan linearisasi kanal sRGB (ambang `0.03928`), membulatkan rasio kontras ke dua angka di belakang koma, serta menggunakan batas `4.5:1` untuk teks normal dan `3.0:1` ketika parameter `largeText = true`.
   - *Kriteria selesai:* Di dalam `solusi/latihan-1/`, `pnpm run typecheck` dan `pnpm test` lulus 100%, dengan `contrastRatio('#0b4f6c', '#ffffff')` bernilai lebih besar dari `8`, `isWcagAaContrast('#0b4f6c', '#ffffff')` mengembalikan `true`, dan `isWcagAaContrast('#94a3b8', '#ffffff')` mengembalikan `false`.

2. **`[Dasar]` Latihan 2 · Resolver Urutan CSS `@layer` (`./solusi/latihan-2/`)**  
   Buat tipe `FinCoreLayer` (`'base' | 'material' | 'utilities'`) dan fungsi `isValidLayerPrecedence` di `src/layer-order.ts` yang memeriksa apakah deklarasi urutan layer cocok persis dengan kontrak arsitektur `['base', 'material', 'utilities']`. Helper ini dapat dipakai sebagai guard test di CI untuk mencegah tim membalik urutan layer di stylesheet global.
   - *Kriteria selesai:* Di dalam `solusi/latihan-2/`, `pnpm run typecheck` dan `pnpm test` lulus 100%, menerima `['base', 'material', 'utilities']` (`true`), dan menolak urutan terbalik `['utilities', 'material', 'base']` maupun array dengan panjang tidak sesuai (`false`).

3. **`[Menengah]` Latihan 3 · Roving Tabindex untuk Listbox Aksesibel (`./solusi/latihan-3/`)**  
   Implementasikan tipe `NavKey` (`'ArrowDown' | 'ArrowUp' | 'Home' | 'End'`) serta fungsi `computeNextRovingIndex` di `src/roving-tabindex.ts` untuk menggerakkan fokus keyboard di dalam daftar rekening atau menu approval FinCore. Pastikan daftar kosong (`totalItems <= 0`) mengembalikan `-1`, `ArrowDown` dari indeks terakhir memutar kembali ke `0`, `ArrowUp` dari indeks `0` memutar ke `totalItems - 1`, serta `Home` dan `End` langsung menuju batas awal/akhir.
   - *Kriteria selesai:* Di dalam `solusi/latihan-3/`, `pnpm run typecheck` dan `pnpm test` lulus 100%, serta seluruh kasus uji `ArrowDown`, `ArrowUp`, `Home`, dan `End` di `test/roving-tabindex.test.ts` hijau.

4. **`[Tantangan]` Latihan 4 · Kontrak Selector `ComponentHarness` (`./solusi/latihan-4/`)**  
   Rancang fungsi validator `isStableHarnessSelector` di `src/harness-contract.ts` yang menegakkan kebijakan selector pengujian FinCore. Fungsi wajib mengabaikan spasi tepi (`trim()`), langsung menolak setiap selector yang mengandung class internal `.mdc-` atau `.mat-`, dan hanya menerima selector stabil yang diawali `[data-testid=`, `[role=`, atau tag host domain `fc-`.
   - *Kriteria selesai:* Di dalam `solusi/latihan-4/`, `pnpm run typecheck` dan `pnpm test` lulus 100%, menerima `[data-testid="confirm-btn"]` dan `[role="dialog"]` (`true`), serta menolak `.mdc-button__label` dan `.mat-raised-button` (`false`).

---

## Ringkasan

- Deklarasi `@layer base, material, utilities;` menyelesaikan konflik spesifisitas antara reset CSS, Angular Material 22 M3, dan [Tailwind CSS](../../../05-lampiran/glosarium.md#tailwind-css) 4.3 secara deterministik tanpa perang `!important`.
- Aturan CSS unlayered selalu mengalahkan seluruh named layer normal, sehingga setiap stylesheet komponen maupun library harus ditempatkan dengan disiplin di dalam layer yang tepat.
- [Design tokens](../../../05-lampiran/glosarium.md#design-tokens) Material 3 (`--mat-sys-*`) berbasis [CSS Custom Properties](../../../05-lampiran/glosarium.md#css-custom-properties) memungkinkan pergantian tema (light, dark, high-contrast) secara instan di runtime tanpa rebuild dan tanpa memicu change detection di mode Zoneless.
- Kepatuhan [WCAG](../../../05-lampiran/glosarium.md#wcag) 2.2 AA menuntut perhitungan [Relative luminance](../../../05-lampiran/glosarium.md#relative-luminance) terlinearisasi (`>= 4.5:1` teks normal, `>= 3.0:1` teks besar) serta indikator fokus yang jelas.
- Dialog konfirmasi kritis wajib memakai `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, serta Angular CDK `cdkTrapFocus` dengan `[cdkTrapFocusAutoCapture]="true"` agar fokus keyboard tidak bocor ke belakang modal.
- Daftar item interaktif menggunakan pola [Roving tabindex](../../../05-lampiran/glosarium.md#roving-tabindex) (`ArrowDown`, `ArrowUp`, `Home`, `End`) dan menghindari `tabindex` positif agar urutan fokus tetap alami.
- [ComponentHarness](../../../05-lampiran/glosarium.md#component-harness) bersama `TestbedHarnessEnvironment` menyembunyikan detail DOM internal Material sehingga unit test Vitest 5 tahan refactor dan tersinkronisasi mulus di Angular 22 Zoneless.

---

## Referensi resmi

- [Angular Material 22: Material 3 Theming](https://material.angular.dev/guide/material-3) — panduan resmi system tokens `--mat-sys-*`, kustomisasi tema, dan migrasi dari legacy theming.
- [Angular CDK: Accessibility (A11y)](https://material.angular.dev/cdk/a11y/overview) — dokumentasi resmi `cdkTrapFocus`, `FocusKeyManager`, dan utilitas screen reader Angular CDK.
- [Angular CDK: Component Harnesses](https://material.angular.dev/cdk/test-harnesses/overview) — spesifikasi `ComponentHarness`, `HarnessLoader`, serta `TestbedHarnessEnvironment`.
- [Tailwind CSS: Cascade Layers & Theme Variables](https://tailwindcss.com/docs/styling-with-utility-classes) — penjelasan arsitektur CSS-first dan integrasi `@layer` pada Tailwind CSS 4.
- [W3C WAI: WCAG 2.2 Specification](https://www.w3.org/TR/WCAG22/) — standar resmi rasio kontras, relative luminance, target size, dan aksesibilitas keyboard.
- [MDN Web Docs: `@layer` CSS Cascade Layers](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer) — referensi algoritma prioritas layer dan interaksi dengan gaya unlayered serta `!important`.
- [Vitest Documentation](https://vitest.dev/guide/) — panduan test runner default Angular 22 CLI untuk pengujian unit dan integrasi modern.

---

## Checkpoint capstone

- [x] Komponen dialog konfirmasi FinCore memakai Angular Material 22 M3, Angular CDK A11y (`cdkTrapFocus`, `role="dialog"`, `aria-modal="true"`), dan diuji dengan `ComponentHarness` pada [Capstone FinCore Portal Milestone M2](../../capstone-fincore-portal/README.md).
- [ ] Integrasikan `@layer base, material, utilities;` pada shell FinCore Portal bersama Tailwind CSS 4.3 tanpa aturan unlayered yang menimpa komponen Material.
- [ ] Pastikan seluruh pasangan token warna kustom di FinCore Portal lulus validator kontras WCAG 2.2 AA (`>= 4.5:1`) dan nominal transaksi diformat menggunakan `Intl.NumberFormat('id-ID', ...)` (`BR-02`).

---

**Navigasi:** [← Modul 09: Integrasi API & ACL](../09-integrasi-api-caching-dan-anti-corruption-layer/README.md) · [Bagian II: State, Data & UI](../README.md) · [Modul 11: Real-time UI & Backpressure →](../11-realtime-ui-sse-websocket-dan-backpressure/README.md) · [Silabus](../../../SILABUS.md)
