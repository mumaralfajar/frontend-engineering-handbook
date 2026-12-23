# Modul 02 · Komponen, Komposisi & Control Flow

> **Track:** Angular (TypeScript 6 · Signals/Zoneless) · **Bagian I:** Fondasi framework · **Level:** Pemula · **Estimasi:** ±4 jam
> **Prasyarat:** Memahami project Angular 22 Standalone & Signals dasar (Modul 01).

Modul ini membahas cara merancang kontrak komponen yang ketat dan reaktif menggunakan [Signal input](../../../05-lampiran/glosarium.md#signal-input) (`input()`, `input.required()`), `output()`, dan two-way `model()`, menyusun tata letak UI yang fleksibel melalui [Content projection](../../../05-lampiran/glosarium.md#content-projection) multi-slot (`<ng-content select>`), serta mengendalikan percabangan dan perulangan template dengan built-in control flow (`@if`, `@for ...; track`, `@empty`, `@switch`, `@let`) pada mode [Zoneless](../../../05-lampiran/glosarium.md#zoneless) Angular 22. Seluruh konsep diterapkan pada domain operasional FinCore Portal (`*.fincore.test`).

---

## Tujuan pembelajaran

Setelah menyelesaikan modul ini, Anda mampu:

1. **Merancang** kontrak komponen yang type-safe memakai `input()`, `input.required()`, `output()`, dan `model()` sehingga alur data parent–child tervalidasi oleh TypeScript 6 strict dan `strictTemplates: true`.
2. **Menyusun** komposisi UI modular dengan multi-slot `<ng-content select="...">` dan `ngTemplateOutlet` tanpa menumpuk properti konfigurasi berlebihan.
3. **Mengimplementasikan** built-in control flow (`@if`, `@for ...; track`, `@empty`, `@switch`, `@let`) tanpa `CommonModule` serta memilih kunci `track` yang stabil.
4. **Menjelaskan** alur [Change detection](../../../05-lampiran/glosarium.md#change-detection) lokal saat nilai Signal input atau `model()` berubah pada aplikasi Angular 22 Zoneless berstrategi `OnPush`.
5. **Menguji** rendering daftar, event `output()`, proyeksi konten, dan transisi empty state komponen menggunakan Vitest 5 dan `TestBed`.
6. **Memigrasikan** pola legacy (`@Input()`, `@Output()`, `*ngIf`, `*ngFor`, `*ngSwitch`) secara bertahap menuju sintaks modern Angular 22.

---

## Konsep

### Masalah yang diselesaikan

Pada portal operasional seperti FinCore Portal, hampir setiap halaman mengelola daftar entitas dinamis: nasabah CIF, mutasi rekening harian, antrean persetujuan maker-checker (`BR-01`), hingga jejak audit PII (`BR-04`). Di codebase Angular lama, tiga masalah muncul seiring bertambahnya jumlah komponen.

Pertama, **rapuhnya kontrak data antar-komponen**. Dekorator `@Input()` tradisional bersifat mutabel dan sering memakai assertion longgar (`@Input() account!: AccountSummary;`). Saat properti wajib lupa di-pass, error baru muncul saat runtime sebagai `TypeError`. Karena bukan primitif reaktif, nilai turunan juga terpaksa dihitung di `ngOnChanges` yang rawan salah ketik nama properti string.

Kedua, **komponen monolitik yang penuh cabang peran bisnis**. Kartu rekening sederhana kerap membengkak menampung tombol "Audit CIF", "Setujui", dan "Tolak" lewat belasan boolean input (`showAuditButton`, `canApprove`, `isComplianceView`). Kopling seperti ini membuat setiap penambahan peran baru memaksa perubahan pada komponen presentasional inti.

Ketiga, **overhead dan keterbacaan template**. Direktif struktural lama (`*ngIf`, `*ngFor`, `*ngSwitch`) memerlukan `CommonModule`, memakai microsyntax berbasis `<ng-template>` tersembunyi, dan membuat `trackBy` bersifat opsional. Ketika daftar rekening di-filter atau di-sortir ulang, DOM sering dihancurkan lalu dibangun ulang padahal identitas itemnya sama.

Angular 22 mengatasi ketiganya lewat Signal-based component API (`input()`, `output()`, `model()`), content projection multi-slot, serta built-in control flow yang di-compile pada fase [AOT](../../../05-lampiran/glosarium.md#aot) dan menyatu alami dengan mode Zoneless dan `OnPush`.

### Kontrak komponen reaktif: `input()`, `input.required()`, dan `output()`

Di Angular 22, input komponen adalah [Signal](../../../05-lampiran/glosarium.md#signal) read-only bertipe `InputSignal<T>`, bukan properti class mutabel. Ketika Anda membaca `this.account()`, konsumen seperti template atau `computed()` otomatis terdaftar dalam graf dependensi reaktif.

Terdapat dua varian utama:

- `input<T>(defaultValue)` untuk input opsional bernilai awal eksplisit, atau `input<T>()` untuk tipe `T | undefined`.
- `input.required<T>()` untuk input wajib. Bersama `strictTemplates: true`, compiler langsung menolak build apabila parent lupa mengikat `[account]="acc"`.

Anda juga dapat memakai opsi `alias` (membedakan nama atribut template dari nama properti class, misalnya `input.required<string>({ alias: 'accountCif' })`) dan `transform` (seperti `booleanAttribute` atau `numberAttribute` untuk mengonversi atribut statis HTML). Karena Signal input tidak mengekspos `.set()` atau `.update()`, child secara teknis tidak bisa memutasi data milik parent, sehingga aliran data satu arah (one-way data flow) terjaga ketat.

Satu pertanyaan yang sering muncul saat belajar Signal input adalah: mengapa nilai input tidak boleh dibaca langsung di dalam `constructor` untuk menjalankan logika inisialisasi sekali jalan? Pada saat `constructor` berjalan, binding input dari template parent belum diikat sehingga pembacaan awal bisa gagal atau menghasilkan `undefined` untuk input opsional. Di Angular 22, turunkan semua nilai komputasi memakai `computed()`—Angular menjalankan kalkulasi secara glitch-free dan lazy hanya saat dependensinya berubah—sementara side effect yang memang bergantung pada input sebaiknya diletakkan di `effect()` atau handler event.

```ts
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'fc-balance-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>{{ formattedBalance() }}</p>
    <button type="button" (click)="inspect.emit(cif())">Lihat Mutasi</button>
  `,
})
export class BalanceBannerComponent {
  readonly cif = input.required<string>();
  readonly balanceIdr = input<number>(0);
  readonly inspect = output<string>();

  readonly formattedBalance = computed(() =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(this.balanceIdr())
  );
}
```

Ketika `balanceIdr` berubah di parent, `formattedBalance` otomatis di-invalidasi dan baru dihitung ulang saat template membacanya (lazy evaluation). Berkat sifat glitch-free pada graf Signal Angular, meskipun dua input berubah dalam satu tick yang sama, `computed()` tidak pernah me-render nilai antara yang tidak konsisten. Anda tidak memerlukan `ngOnChanges` atau menyalin nilai input ke properti lokal.

Untuk komunikasi balik ke parent, `output<T>()` menggantikan `@Output() new EventEmitter<T>()`. Output baru ini mengembalikan `OutputRef<T>` ringan tanpa ketergantungan RxJS `Subject` dan dibersihkan otomatis saat komponen di-destroy—tidak ada risiko memory leak akibat lupa memanggil `unsubscribe()`. Anda memancarkan nilai lewat `this.inspect.emit(payload)`, sedangkan parent mendengarkannya dengan `(inspect)="onInspect($event)"`. Jika Anda membutuhkan operator RxJS seperti `debounceTime` atau `distinctUntilChanged`, paket `@angular/core/rxjs-interop` menyediakan `outputFromObservable()` (mengekspos stream sebagai output standar) dan `outputToObservable()` (mengonsumsi output komponen sebagai Observable) agar kontrak luar komponen tetap seragam di seluruh aplikasi. Perlu diingat bahwa `output()` hanya boleh digunakan untuk event keluar; apabila sebuah fitur memerlukan komunikasi dua arah untuk nilai kontrol, gunakan `model()`.

### Two-way binding deklaratif dengan `model()`

Beberapa komponen UI memang dirancang untuk menyinkronkan satu nilai kontrol antara parent dan child, misalnya filter status rekening (`FilterBar`), panel pencarian, atau drawer yang dapat ditutup sendiri. Pola legacy mewajibkan pasangan `@Input() value` dan `@Output() valueChange` yang verbose dan rawan typo sufiks `Change`.

Fungsi `model<T>()` (atau `model.required<T>()`) menyatukan keduanya menjadi `ModelSignal<T>` yang writable. Child membaca nilai lewat `this.statusFilter()` dan mengubahnya via `this.statusFilter.set('FROZEN')`. Parent dapat memakai sintaks `[(statusFilter)]="activeFilter"`, yang di-desugar menjadi `[statusFilter]="activeFilter()"` dan `(statusFilterChange)="activeFilter.set($event)"`.

Keunggulannya, `model()` bekerja baik dalam mode terikat (controlled oleh Signal parent) maupun mode mandiri (uncontrolled internal state) saat komponen dipakai tanpa binding dua arah. Contohnya, saat menulis widget `FilterBar` untuk halaman daftar rekening FinCore, halaman utama dapat mengikat `[(statusFilter)]="activeFilter"`, sementara halaman pratinjau komponen atau unit test terisolasi dapat memanggil `<fc-filter-bar />` tanpa atribut binding apa pun dan widget tetap interaktif menggunakan nilai default `'ALL'`. Perhatikan juga bahwa jika parent mengikat properti biasa yang bukan Signal (misalnya dari komponen legacy), `model()` tetap berjalan dengan memancarkan event `statusFilterChange` secara otomatis.

Namun, batasi `model()` hanya untuk kontrol UI murni yang perubahannya aman terjadi seketika di sisi client. Pada alur transaksi sensitif seperti persetujuan maker-checker (`BR-01`) yang memerlukan pemeriksaan otorisasi, idempotency key, validasi saldo di server, dan pencatatan audit trail (`BR-04`), selalu gunakan pasangan eksplisit `input()` dan `output()` agar child hanya mengirim niat aksi (intent) sementara parent atau facade service memegang kendali penuh apakah perubahan state benar-benar boleh diterapkan. Disiplin ini mencegah munculnya state semu di UI yang tidak sinkron dengan status resmi core banking.

### Komposisi UI dengan content projection multi-slot dan `ngTemplateOutlet`

Komponen UI yang baik menerapkan prinsip Inversion of Control (IoC): shell mengatur struktur semantik, spacing, dan aksesibilitas, sedangkan parent menentukan aksi domain yang disisipkan. Di Angular, peran ini dijalankan oleh `<ng-content>`.

Satu tag `<ng-content />` menangkap semua markup anak secara default. Untuk kartu operasional seperti `fc-account-card` yang menaruh elemen di beberapa lokasi berbeda, gunakan multi-slot content projection berbasis selektor CSS pada atribut `select`:

- Selektor atribut `<ng-content select="[card-actions]" />` paling umum karena tidak menambah elemen wrapper dan mudah diaudit.
- Selektor elemen `<ng-content select="fc-card-footer" />` cocok untuk pola compound component.
- Selektor class `<ng-content select=".card-meta" />` dapat dipakai, tetapi lebih rawan bentrok dengan class styling.
- Tag `<ng-content>` juga mendukung fallback content langsung di antara tag pembuka dan penutupnya, misalnya `<ng-content select="[card-actions]"><span>Tanpa aksi</span></ng-content>`, yang otomatis di-render bila parent tidak mengirim elemen ke slot tersebut.
- Saat parent perlu membungkus elemen proyeksi di dalam container struktural atau komponen helper lain agar tetap cocok dengan selektor slot, Angular menyediakan atribut `ngProjectAs="[card-actions]"` untuk menjaga pemetaan slot tetap rapi tanpa merusak semantik HTML.

Keunggulan utama `<ng-content>` adalah markup yang diproyeksikan dieksekusi di konteks parent, bukan child. Parent dapat langsung mengakses state hak akses `RBAC` atau handler API miliknya pada tombol "Audit CIF" atau "Approve BR-01" tanpa menyuntikkan layanan autentikasi ke dalam `AccountCardComponent`. Konsekuensinya, jumlah dependensi `AccountCardComponent` tetap minimal, waktu pengujian unit menjadi sangat cepat, dan tidak ada risiko kebocoran aturan bisnis lintas fitur.

Kapan Anda perlu `ngTemplateOutlet`? Karena `<ng-content>` bersifat eager (langsung di-instansiasi saat parent di-render meski berada di dalam `@if (false)`) dan hanya me-render satu lokasi slot untuk node yang diberikan, ia tidak cocok bila konten baru boleh dibuat saat kondisi tertentu bernilai benar atau harus diulang per baris dengan konteks data berbeda (seperti sel kustom tabel mutasi atau popover detail nasabah). Dalam kasus itu, parent mendefinisikan `<ng-template #row let-tx let-idx="index">`, lalu child me-render-nya via `ngTemplateOutlet` (`@angular/common`) sambil mengirim objek konteks `{ $implicit: tx, index: idx }`. Pilih `<ng-content>` sebagai default untuk slot struktural tunggal, dan beralih ke `ngTemplateOutlet` ketika membutuhkan lazy rendering, performa lebih hemat untuk konten tersembunyi, atau template dinamis per item.

### Built-in control flow: `@if`, `@for ...; track`, `@empty`, `@switch`, dan `@let`

Angular 22 mengintegrasikan control flow langsung ke parser template tanpa perlu mengimpor `CommonModule` di properti `imports` [Standalone component](../../../05-lampiran/glosarium.md#standalone-component). Blok `@if`, `@for`, `@switch`, dan `@let` di-compile langsung menjadi instruksi minimal pada fase AOT sehingga ukuran bundle lebih hemat dan menghilangkan error "Can't bind to 'ngIf'".

- **`@if` / `@else if` / `@else`:** Menggantikan `*ngIf; else` dan tag `<ng-template>` terpisah yang dulu memaksa pembaca melompat-lompat antar-baris. Sintaks `@if (selectedAccount(); as acc)` menyimpan hasil ekspresi ke variabel lokal sekaligus mempersempit tipe (type narrowing) di bawah `strictTemplates: true` sehingga Anda tidak perlu memakai operator non-null assertion (`!`).
- **`@for ...; track` dan `@empty`:** Ekspresi `track` wajib ditulis karena pada fase AOT Angular mengompilasinya menjadi fungsi pencocokan identitas bagi mesin rekonsiliasi DOM. Saat daftar `filteredAccounts()` berubah atau di-sortir, node DOM berkunci `acc.cif` sama dipertahankan—termasuk fokus keyboard, posisi scroll internal, dan state input sementara—alih-alih dihancurkan lalu dibuat ulang. Enam variabel kontekstual implisit tersedia dan dapat diberi alias (`; let idx = $index; let isEven = $even`): `$index`, `$count`, `$first`, `$last`, `$even`, dan `$odd`. Blok `@empty` tepat setelah `@for` langsung menangani kondisi daftar kosong tanpa mengecek `.length === 0` secara terpisah.
- **`@switch` / `@case` / `@default`:** Menggunakan perbandingan ketat (`===`) tanpa fallthrough implisit sehingga Anda tidak perlu menulis `break`. Pada tipe union `'ACTIVE' | 'FROZEN' | 'PENDING'`, compiler memvalidasi kecocokan tipe setiap `@case` sehingga salah ketik seperti `'AKTIF'` gagal saat compile. Meski `@default` berguna sebagai pengaman data tak terduga dari API eksternal, hindari menyembunyikan status domain yang seharusnya ditangani eksplisit.
- **`@let`:** Mendeklarasikan variabel lokal read-only di scope blok template tempat ia ditulis, misalnya `@let item = account();`. Selain menghindari pembacaan Signal berulang, `@let` memastikan seluruh sub-ekspresi kartu membaca nilai snapshot yang konsisten dalam satu siklus render dan membantu pembaca memahami struktur template lebih cepat. Variabel `@let` tidak dapat di-reassign dari dalam template dan tidak terlihat di luar blok pembungkusnya.

### Alur data dan mental model eksekusi Zoneless

Tanpa `Zone.js`, Angular 22 tidak lagi melakukan monkey-patching terhadap event atau timer browser. Signal dan event template menjadi pemicu langsung penjadwalan pembaruan DOM. Diagram berikut memetakan alur data pada daftar rekening FinCore Portal:

```mermaid
flowchart LR
    P["AppComponent (Parent Container)"]
    S["statusFilter model / accounts signal"]
    C["filteredAccounts computed()"]
    F["@for acc of filteredAccounts; track acc.cif"]
    K["AccountCardComponent (OnPush)"]
    N["ng-content select card-actions"]
    O["selected output()"]

    P --> S
    S -->|"reaktivitas otomatis"| C
    C -->|"rekonsiliasi kunci CIF"| F
    F -->|"input.required() account"| K
    P -->|"proyeksi DOM dari parent"| N
    N --> K
    K -->|"emit(item.cif)"| O
    O -->|"selectedCif.set($event)"| P
```

Saat `accounts.set(...)` atau `statusFilter.set('FROZEN')` dipanggil, Signal menandai `filteredAccounts` sebagai dirty dan memberi tahu scheduler Zoneless untuk memeriksa `AppComponent` saja. Instruksi `@for` merekonsiliasi DOM berdasarkan `acc.cif`, mengirim referensi `AccountSummary` ke tiap `AccountCardComponent`, dan menampilkan `<ng-content select="[card-actions]" />` milik parent. Saat tombol "Pilih CIF" diklik, `selected.emit(item.cif)` memperbarui `selectedCif` di parent sehingga hanya elemen `<p data-testid="selected-cif">` yang diperbarui ulang. Bila tampilan tidak berubah di mode Zoneless, penyebab terseringnya adalah mutasi in-place yang melanggar prinsip [Immutability](../../../05-lampiran/glosarium.md#immutability) dan [Referential equality](../../../05-lampiran/glosarium.md#referential-equality).

### Perbandingan strategi komposisi dan control flow

| Aspek | Pendekatan Legacy | Pendekatan Angular 22 Modern | Alasan Pemilihan di Production |
|---|---|---|---|
| **Input & Output** | `@Input()` / `@Output() EventEmitter` | `input()` / `input.required()` / `output()` / `model()` | Reaktif native di graf Signal, read-only dari child, tanpa overhead RxJS `Subject`, dan tervalidasi saat compile. |
| **Control Flow** | `*ngIf`, `*ngFor; trackBy`, `*ngSwitch` (`CommonModule`) | `@if`, `@for ...; track`, `@empty`, `@switch`, `@let` | Built-in di compiler AOT, bundle lebih ringan, `track` wajib, dan type narrowing lebih akurat. |
| **Komposisi Slot** | Input boolean berlebih (`showBtn`, `label`) | `<ng-content select="...">` & fallback content | Memisahkan kerangka UI dari aturan RBAC di parent dan mencegah ledakan properti input. |
| **Template Berulang Dinamis** | Duplikasi markup atau string HTML | `ngTemplateOutlet` + `TemplateRef` terketik | Mendukung lazy rendering dan konteks per baris tanpa risiko XSS. |

### Legacy Bridge Note

Di dunia industri, Anda tetap akan menemui aplikasi Angular v14–v17 berbasis `NgModule`, `Zone.js`, `@Input()`/`@Output()`, `*ngIf`/`*ngFor`/`*ngSwitch`, `constructor` DI, dan Karma/Jasmine. Anda tidak perlu melakukan rewrite total; migrasikan bertahap per folder memakai skematik resmi Angular CLI:

```powershell
pnpm ng generate @angular/core:control-flow --path=src/app/features/accounts
pnpm ng generate @angular/core:signal-input-migration --path=src/app/features/accounts
pnpm ng generate @angular/core:output-migration --path=src/app/features/accounts
pnpm ng generate @angular/core:inject --path=src/app/features/accounts
```

Interoperabilitas bekerja dua arah: komponen modern ber-`input()` tetap bisa dipakai di template legacy dalam `NgModule`, dan komponen legacy ber-`@Input()` tetap bisa ditempatkan di dalam `@for` modern. Urutan migrasi yang paling aman untuk codebase enterprise adalah: (1) pindahkan template ke built-in control flow karena risikonya paling rendah dan manfaat performanya langsung terasa, (2) ganti `constructor` DI dengan `inject()`, (3) konversi `@Input()` dan `@Output()` ke `input()`/`output()`, (4) pastikan setiap komponen memakai `OnPush` dan update immutable, lalu (5) matikan `Zone.js` serta pindahkan suite pengujian dari Karma/Jasmine ke Vitest 5. Kewaspadaan terbesar muncul saat menonaktifkan `Zone.js`: audit seluruh mutasi array (`items.push(...)`), penggunaan `ngOnChanges`, atau callback asinkron pihak ketiga yang tidak memperbarui Signal maupun memanggil `ChangeDetectorRef.markForCheck()`, lalu jalankan test suite untuk memastikan tidak ada regresi rendering.

---

## Praktik

Bagian ini membedah lab nyata di `./kode/` yang me-render dua rekening fiktif FinCore Portal (`CIF-1001` dan `CIF-1002`) memakai Angular 22.3.3, TypeScript 6.0.3, Vitest 5.1.2, dan mode Zoneless dengan `OnPush`.

### Langkah 1 · Memahami konfigurasi TypeScript 6, Angular CLI, dan Zoneless

Pada `kode/tsconfig.json`, `strict: true` dipadukan dengan `strictTemplates: true`, `strictInputAccessModifiers: true`, dan `strictInjectionParameters: true` di `angularCompilerOptions`, plus `noFallthroughCasesInSwitch: true`, `noImplicitReturns: true`, `noImplicitOverride: true`, dan `noPropertyAccessFromIndexSignature: true`. Konfigurasi ini memastikan kesalahan binding input, pelanggaran akses modifier `protected`/`private`, maupun typo literal `@case` langsung tertangkap pada waktu build—jauh sebelum kode masuk ke environment staging atau production. Sementara itu, `kode/angular.json` menetapkan prefix selector `fc` (`fc-root`, `fc-account-card`) untuk membedakan komponen domain FinCore dari elemen HTML standar, memakai builder `@angular/build:application` dengan budget bundle awal `maximumWarning: "500kB"` dan `maximumError: "1MB"`, serta mengonfigurasi builder test `@angular/build:unit-test` yang menjalankan Vitest 5 secara native dengan `jsdom`.

Berkas `app.config.ts` mengaktifkan Zoneless secara eksplisit dan `main.ts` mem-bootstrap `AppComponent` langsung tanpa `NgModule`:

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

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
```

### Langkah 2 · Merancang `AccountCardComponent` dengan `input.required()`, `output()`, dan `ng-content`

Komponen `kode/src/app/account-card.component.ts` berperan murni sebagai kartu presentasional. Ia mewajibkan `AccountSummary` lewat `input.required()`, memancarkan `cif` lewat `output<string>()`, dan membuka slot aksi tambahan dengan `<ng-content select="[card-actions]" />`:

```ts
// File: src/app/account-card.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

export interface AccountSummary {
  cif: string;
  holderName: string;
  status: 'ACTIVE' | 'FROZEN' | 'PENDING';
  balanceIdr: number;
}

@Component({
  selector: 'fc-account-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article [attr.data-cif]="account().cif">
      @let item = account();
      <h3>{{ item.holderName }} ({{ item.cif }})</h3>
      @switch (item.status) {
        @case ('ACTIVE') { <span data-testid="badge">Aktif</span> }
        @case ('FROZEN') { <span data-testid="badge">Terblokir</span> }
        @default { <span data-testid="badge">Menunggu</span> }
      }
      <p>Saldo: Rp {{ item.balanceIdr }}</p>
      <div class="actions">
        <ng-content select="[card-actions]" />
        <button type="button" (click)="selected.emit(item.cif)">
          Pilih CIF
        </button>
      </div>
    </article>
  `,
})
export class AccountCardComponent {
  readonly account = input.required<AccountSummary>();
  readonly selected = output<string>();
}
```

Modifier `readonly` melindungi referensi Signal dari penimpaan tak sengaja. Deklarasi `@let item = account();` meringkas pembacaan properti di seluruh template `<article>`, sementara `@switch` memetakan status `'ACTIVE'`, `'FROZEN'`, dan `@default` (`'PENDING'`) ke badge UI tanpa `CommonModule`. Sebagai catatan, berkas lab ini mencetak integer mentah `Rp {{ item.balanceIdr }}` agar fokus pada control flow; pada production FinCore Portal, nominal integer Rupiah wajib diformat dengan `Intl.NumberFormat('id-ID', ...)` (lihat Langkah 5).

### Langkah 3 · Menyusun `AppComponent` dengan `model()`, `computed()`, dan control flow modern

Pada `kode/src/app/app.component.ts`, komponen induk menyimpan daftar rekening, filter status bertipe `model()`, CIF terpilih, dan daftar tersaring `computed()`:

```ts
// File: src/app/app.component.ts
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  model,
  signal,
} from '@angular/core';
import {
  AccountCardComponent,
  type AccountSummary,
} from './account-card.component';

@Component({
  selector: 'fc-root',
  imports: [AccountCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>FinCore Daftar Rekening</h1>
      <p data-testid="selected-cif">Terpilih: {{ selectedCif() ?? 'Belum ada' }}</p>

      @if (filteredAccounts().length > 0) {
        @for (acc of filteredAccounts(); track acc.cif) {
          <fc-account-card
            [account]="acc"
            (selected)="selectedCif.set($event)"
          >
            <span card-actions>Audit CIF</span>
          </fc-account-card>
        }
      } @else {
        <p data-testid="empty-state">Tidak ada rekening pada filter ini.</p>
      }
    </main>
  `,
})
export class AppComponent {
  readonly statusFilter = model<'ALL' | 'ACTIVE' | 'FROZEN'>('ALL');
  readonly selectedCif = signal<string | null>(null);
  readonly accounts = signal<AccountSummary[]>([
    { cif: 'CIF-1001', holderName: 'Siti Rahma', status: 'ACTIVE', balanceIdr: 25000000 },
    { cif: 'CIF-1002', holderName: 'Budi Santoso', status: 'FROZEN', balanceIdr: 1200000 },
  ]);

  readonly filteredAccounts = computed(() => {
    const f = this.statusFilter();
    if (f === 'ALL') return this.accounts();
    return this.accounts().filter((a) => a.status === f);
  });
}
```

Array `imports` hanya memuat `AccountCardComponent` tanpa `CommonModule`. Di sini `@if (filteredAccounts().length > 0)` membungkus `@for ...; track acc.cif` — pola tepat saat Anda butuh wrapper (seperti `<table>`) yang hanya muncul jika data ada. Apabila tidak butuh wrapper luar, Anda dapat meringkasnya memakai `@empty` tepat setelah `@for`. Atribut `card-actions` pada `<span>Audit CIF</span>` memproyeksikan elemen langsung ke slot `<ng-content select="[card-actions]" />`.

### Langkah 4 · Menulis pengujian komponen Zoneless dengan Vitest 5

Berkas `kode/src/app/app.component.spec.ts` menguji rendering Zoneless memakai [Vitest](../../../05-lampiran/glosarium.md#vitest) 5. Alih-alih `fixture.detectChanges()` ala `Zone.js`, kita menyertakan `provideZonelessChangeDetection()` dan menunggu `await fixture.whenStable()`:

```ts
// File: src/app/app.component.spec.ts
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('Modul 02 — Signal Inputs, Content Projection & Control Flow', () => {
  it('me-render daftar rekening dengan @for track, @switch, ng-content, dan output()', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    const cards = fixture.nativeElement.querySelectorAll('fc-account-card');
    expect(cards.length).toBe(2);
    expect(cards[0]?.textContent).toContain('Audit CIF');
    expect(cards[0]?.textContent).toContain('Aktif');
    expect(cards[1]?.textContent).toContain('Terblokir');

    const firstBtn = cards[0]?.querySelector('button');
    firstBtn?.click();
    await fixture.whenStable();

    const selected = fixture.nativeElement.querySelector('[data-testid="selected-cif"]');
    expect(selected?.textContent).toContain('CIF-1001');

    fixture.componentInstance.accounts.set([]);
    await fixture.whenStable();
    expect(
      fixture.nativeElement.querySelector('[data-testid="empty-state"]')?.textContent
    ).toContain('Tidak ada rekening');
  });
});
```

Satu pengujian ini memvalidasi jumlah kartu dari `@for`, proyeksi slot `Audit CIF`, label `@switch`, emisi `output()` saat klik tombol, dan transisi ke empty state ketika `accounts.set([])` dijalankan. Mengapa kita memanggil `await fixture.whenStable()` alih-alih `fixture.detectChanges()`? Di mode Zoneless, penjadwalan pembaruan DOM bersifat asinkron dan reaktif terhadap perubahan Signal maupun event DOM. Memakai `fixture.whenStable()` mensimulasikan cara aplikasi benar-benar berjalan di browser sekaligus membantu mendeteksi komponen yang diam-diam masih bergantung pada pemanggilan change detection paksa dari `Zone.js`. Penggunaan atribut `data-testid` pada elemen target (`selected-cif`, `badge`, `empty-state`) juga menjaga suite pengujian tetap stabil meskipun tim desain merombak tata letak class CSS di kemudian hari.

### Langkah 5 · Mengembangkan format Rupiah standar dan `@empty` (ilustrasi ekstensi)

Saat membawa pola ini ke production, format integer Rupiah memakai `Intl.NumberFormat('id-ID', ...)` di dalam `computed()` dan gunakan `@empty` bila tidak ada wrapper di luar daftar. Cuplikan berikut bersifat ilustratif (bukan berkas di `./kode/`):

```ts
// Ilustrasi ekstensi production (bukan bagian dari berkas ./kode/)
private readonly idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

readonly formattedBalance = computed(() =>
  this.idrFormatter.format(this.account().balanceIdr)
);

// @for (acc of filteredAccounts(); track acc.cif) {
//   <fc-account-card [account]="acc" (selected)="selectedCif.set($event)">
//     <a card-actions [href]="'https://audit.fincore.test/cif/' + acc.cif">Audit CIF</a>
//   </fc-account-card>
// } @empty {
//   <p data-testid="empty-state">Tidak ada rekening pada filter ini.</p>
// }
```

Menyimpan instance `Intl.NumberFormat` satu kali jauh lebih hemat dibanding membuatnya ulang pada setiap iterasi render. Domain `audit.fincore.test` digunakan sebagai alamat fiktif agar jelas terpisah dari environment nyata.

### Menjalankan dan menguji

Buka PowerShell di folder `./kode/`, pastikan dependensi siap, lalu jalankan test unit serta skrip verifikasi `uji.ps1`:

```powershell
cd 03-angular/bagian-1-fondasi-framework/02-komponen-komposisi-dan-control-flow/kode
pnpm install
pnpm test
pwsh -NoProfile -File .\uji.ps1
```

Keluaran yang diharapkan bila build Angular, typecheck TypeScript 6, Vitest 5, dan seluruh `solusi/latihan-1..4` lulus:

```text
=== Menguji Modul 02 Angular 22 · Komponen, Komposisi & Control Flow ===
LULUS  [1/7] Node.js v26.x.x dan pnpm 10.x.x
LULUS  [2/7] kode/ (ng build, tsc --noEmit & ng test Vitest)
LULUS  [3/7] solusi/latihan-1..4 (tsc --noEmit & vitest run)
LULUS  [4/7] Header File: di semua berkas kode dan solusi
LULUS  [5/7] Bebas UTF-8 BOM dan byte NUL
LULUS  [6/7] Struktur kode/, pnpm-lock.yaml & solusi/ lengkap
LULUS  [7/7] Signal Inputs, ng-content select & built-in control flow terverifikasi
SEMUA LULUS (7/7 pemeriksaan Modul 02 Angular).
```

Perhatikan bagaimana skrip `uji.ps1` tidak sekadar menjalankan test aplikasi. Pemeriksaan `[1/7]` memvalidasi prasyarat runtime Node.js `>= 26` dan pnpm `>= 10`; `[2/7]` memastikan build production, pemeriksaan tipe TypeScript 6, dan suite Vitest 5 di `./kode/` lulus; `[3/7]` menjalankan typecheck dan unit test pada keempat solusi latihan; `[4/7]` hingga `[6/7]` menjaga konsistensi kualitas repositori (header `File:` yang akurat di baris pertama setiap berkas kode, bebas UTF-8 BOM atau byte NUL, serta kelengkapan `pnpm-lock.yaml`); dan `[7/7]` memastikan komponen utama memang mengimplementasikan `input.required`, `ng-content`, serta `track acc.cif`.

---

## Konvensi & best practice production

> [!IMPORTANT]
> **Di production:** Selalu gunakan kunci identitas unik yang stabil pada ekspresi `track` (seperti `track acc.cif` atau `track tx.id`) dan hindari `track $index` untuk daftar yang dapat di-filter, di-sortir ulang, atau dihapus agar pemetaan state DOM internal tidak tertukar antar-nasabah.

Terapkan konvensi berikut di seluruh codebase Angular 22:

- **Gunakan `readonly` untuk semua Signal API komponen:** Deklarasikan `readonly account = input.required<AccountSummary>()`, `readonly selected = output<string>()`, dan `readonly statusFilter = model(...)` agar referensi Signal tidak pernah tertimpa di dalam method.
- **Aktifkan `strictTemplates` dan `strictInputAccessModifiers`:** Kedua opsi compiler ini menangkap binding yang hilang, tipe yang tidak cocok, serta akses member non-publik langsung saat build CI.
- **Tetapkan `ChangeDetectionStrategy.OnPush` secara eksplisit:** Kontrak ini menegaskan komponen hanya diperbarui saat Signal berubah, input baru masuk, atau event internal dipicu.
- **Pisahkan `input()` + `output()` untuk alur berotorisasi:** Jangan memakai `model()` pada mutasi sensitif seperti persetujuan maker-checker (`BR-01`); biarkan parent atau facade service memvalidasi hak akses, mencatat audit trail (`BR-04`), dan memperbarui state setelah server mengonfirmasi.
- **Standarkan nama slot `<ng-content select>`:** Pakai selektor atribut kebab-case deskriptif (`[card-header]`, `[card-actions]`, `[card-footer]`) lengkap dengan fallback content bila slot opsional.
- **Simpan kalkulasi tampilan di `computed()` dan `@let`:** Hindari memanggil fungsi mahal berulang kali di template; gunakan satu instance `Intl.NumberFormat('id-ID', ...)` untuk format Rupiah integer.
- **Lindungi PII pada atribut DOM:** Jangan pernah meletakkan data sensitif seperti NIK mentah ke dalam atribut `data-*` atau console log sesuai ketentuan [UU PDP](../../../05-lampiran/glosarium.md#uu-pdp) (`BR-04`).
- **Uji berdasarkan kontrak perilaku pengguna:** Di Vitest 5, cari elemen lewat teks, peran semantik (`button`, `article`), atau `data-testid`, bukan selector class CSS styling.

---

## Kesalahan umum (anti-pattern)

> [!WARNING]
> **Jebakan:** Memakai `track $index` pada daftar transaksi atau rekening yang sering berubah urutan membuat Angular salah menempelkan state DOM internal (seperti checkbox pilihan) ke data nasabah berbeda—kesalahan fatal pada layar persetujuan operasional perbankan.

Berikut empat kesalahan umum beserta perbaikannya:

### 1. Memakai `track $index` pada daftar dinamis

**Kode salah:**

```html
@for (acc of filteredAccounts(); track $index) {
  <fc-account-card [account]="acc">
    <input card-actions type="checkbox" [attr.aria-label]="'Pilih ' + acc.cif" />
  </fc-account-card>
}
```

**Akibatnya:** Saat operator mencentang indeks `0` (`CIF-1001`) lalu rekening baru masuk ke indeks `0` (`CIF-1009`), checkbox yang sama tetap tercentang dan kini tampak memilih `CIF-1009`.

**Kode benar:**

```html
@for (acc of filteredAccounts(); track acc.cif) {
  <fc-account-card [account]="acc">
    <input card-actions type="checkbox" [attr.aria-label]="'Pilih ' + acc.cif" />
  </fc-account-card>
} @empty {
  <p data-testid="empty-state">Tidak ada rekening pada filter ini.</p>
}
```

Gunakan `track $index` hanya untuk daftar statis murni yang tidak pernah berubah urutan atau menyimpan state DOM interaktif.

### 2. Memanggil fungsi mahal berulang kali di template

**Kode salah:**

```html
<p>{{ formatBalance(getLatestBalance(account().cif)) }}</p>
<span [class.low]="getLatestBalance(account().cif) < 500000">Status</span>
```

**Akibatnya:** `getLatestBalance()` dijalankan berulang kali setiap siklus render, membuang waktu CPU dan memperburuk responsivitas interaksi (INP).

**Kode benar:**

```ts
readonly latestBalance = computed(() =>
  this.balanceByCif().get(this.account().cif) ?? 0
);
readonly isLowBalance = computed(() => this.latestBalance() < 500000);
```

Panggil `@let balance = latestBalance();` sekali di template agar hasil memoization `computed()` dipakai bersama.

### 3. Memutasi array di dalam Signal secara in-place

**Kode salah:**

```ts
addAccount(next: AccountSummary): void {
  const list = this.accounts();
  list.push(next);
  this.accounts.set(list); // Referensi objek sama (Object.is === true)
}
```

**Akibatnya:** Signal memakai perbandingan referensi `Object.is`, sehingga tidak mendeteksi perubahan dan UI di mode Zoneless tidak pernah di-render ulang.

**Kode benar:**

```ts
addAccount(next: AccountSummary): void {
  this.accounts.update((current) => [...current, next]);
}
```

Selalu kembalikan referensi array atau objek baru agar graf reaktif segera menandai node yang terdampak.

### 4. Memasukkan logika peran bisnis langsung ke kartu generik

**Kode salah:**

```ts
@Component({
  selector: 'fc-account-card',
  template: `
    <div *ngIf="showAudit && userRole === 'AUDITOR'">Audit</div>
    <button *ngIf="userRole === 'CHECKER' && !isMaker">Approve</button>
  `,
})
export class AccountCardComponent {
  readonly account = input.required<AccountSummary>();
  readonly showAudit = input(false);
  readonly userRole = input<'MAKER' | 'CHECKER' | 'AUDITOR'>('MAKER');
  readonly isMaker = input(false);
}
```

**Akibatnya:** Memaksa `CommonModule` hanya demi `*ngIf` sekaligus mengikat kartu presentasional ke aturan `BR-01`. Setiap perubahan peran mengharuskan edit dan uji ulang di seluruh portal.

**Kode benar:** Pertahankan `AccountCardComponent` agnostik terhadap peran dan proyeksikan tombol aksi dari parent memakai `<ng-content select="[card-actions]" />` yang dikendalikan oleh `@if` di container fitur.

---

## Di dunia nyata

Pada operasional FinCore Portal (`portal.fincore.test`), staf cabang setiap hari memantau daftar nasabah CIF, mutasi rekening, dan antrean persetujuan maker-checker (`BR-01`) dalam satu layar padat informasi. Pemisahan tegas antara shell presentasional (`AccountCardComponent`) dan container fitur menjaga kecepatan pengembangan lintas squad: tim design system mengelola kontrak `input.required()`, `output()`, dan slot `<ng-content select="[card-actions]" />`, sementara squad Onboarding CIF, Treasury, dan Compliance masing-masing memproyeksikan aksi "Verifikasi KYC", "Setujui / Tolak", atau tautan log audit PII (`BR-04`) sesuai hak akses `RBAC`.

Di pipeline CI, banyak tim menambahkan pemeriksaan otomatis serupa Latihan 3 dan Latihan 4 untuk menolak duplikasi kunci `track` pada payload API serta memblokir pull request yang masih menulis `*ngIf`/`*ngFor` baru. Disiplin ini membuat bundle awal tetap ringan, menjaga stabilitas DOM saat data berubah dinamis, dan mempermudah adopsi fitur lanjutan seperti SSR maupun `@defer`.

Dari sisi kepatuhan dan keamanan operasional (`BR-04` dan UU PDP), pemisahan komponen shell dan proyeksi aksi juga mempermudah peninjauan keamanan (security review). Auditor dapat memeriksa satu tempat terpusat—container fitur—untuk memastikan data PII seperti NIK atau nomor telepon selalu di-mask sebelum dikirim ke Signal input kartu rekening, serta memastikan tombol akses detail audit hanya di-render bagi peran yang berwenang. Dengan demikian, arsitektur komponen yang bersih bukan sekadar urusan estetika kode, melainkan fondasi langsung bagi reliabilitas, performa, dan kepatuhan regulasi portal perbankan internal.

---

## Latihan

Implementasi referensi dan unit test Vitest 5 tersedia di subfolder `./solusi/`. Kerjakan mandiri terlebih dahulu sebelum membandingkan jawaban:

1. **`[Dasar]` Penyaring Daftar Rekening untuk `@for` (`./solusi/latihan-1/`):**
   Buat fungsi murni `filterAccounts(accounts, status)` di `src/filter-accounts.ts` untuk menyaring `SimpleAccount[]` (`{ cif: string; status: 'ACTIVE' | 'FROZEN' }`) berdasarkan `'ALL' | 'ACTIVE' | 'FROZEN'`. Kembalikan array utuh saat filter `'ALL'`.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `./solusi/latihan-1/` lulus, memastikan `'ALL'` mengembalikan 2 item dan `'FROZEN'` mengembalikan `[ { cif: 'C2', status: 'FROZEN' } ]`.

2. **`[Dasar]` Penentu Label Status `@switch` (`./solusi/latihan-2/`):**
   Implementasikan `resolveStatusBadge(status)` di `src/status-badge.ts` untuk memetakan `'ACTIVE' | 'FROZEN' | 'PENDING'` ke `'Aktif'`, `'Terblokir'`, dan `'Menunggu'` secara exhaustive.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `./solusi/latihan-2/` lulus untuk ketiga status tersebut.

3. **`[Menengah]` Validator Kunci `track` Unik (`./solusi/latihan-3/`):**
   Tulis fungsi generik `assertUniqueTrackKeys<T>(items: T[], keyFn: (item: T) => string): void` di `src/track-validator.ts` memakai `Set<string>` untuk menolak kunci duplikat dengan error `Duplikasi kunci track ditemukan: ${key}`.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `./solusi/latihan-3/` lulus, meloloskan kunci unik (`C1`, `C2`) dan melempar error `/Duplikasi/` untuk kunci ganda (`C1`, `C1`).

4. **`[Tantangan]` Audit Sintaks Control Flow Modern (`./solusi/latihan-4/`):**
   Buat `auditModernTemplateSyntax(template: string): boolean` di `src/template-audit.ts` untuk mendeteksi dan menolak direktif legacy `*ngIf` dan `*ngFor`.
   - *Kriteria selesai:* `pnpm test` dan `pnpm run typecheck` di `./solusi/latihan-4/` lulus, mengembalikan `false` untuk `<div *ngIf="ok"></div>`, `true` untuk `@if (ok()) { <div></div> }`, serta seluruh 7/7 cek `./kode/uji.ps1` lulus.

---

## Ringkasan

- `input()` dan `input.required()` mengubah kontrak input menjadi Signal read-only yang otomatis terhubung ke `computed()` dan tervalidasi oleh `strictTemplates: true`.
- `output()` menyediakan event child-to-parent ringan tanpa RxJS `Subject`; gunakan `model()` hanya untuk kontrol UI two-way, bukan aksi berotorisasi.
- Multi-slot `<ng-content select="...">` memisahkan shell presentasional dari aksi domain dan hak akses `RBAC` di parent.
- Pilih `ngTemplateOutlet` dengan `<ng-template>` saat memerlukan lazy rendering atau template berulang berbasis data per baris.
- Built-in control flow (`@if`, `@for ...; track`, `@empty`, `@switch`, `@let`) di-compile AOT tanpa `CommonModule` dan meningkatkan type narrowing serta efisiensi rekonsiliasi DOM.
- Pada mode Zoneless dan `OnPush`, perbarui Signal secara immutable dan selalu pakai kunci `track` berbasis ID domain unik (seperti `acc.cif`), bukan `$index`.
- Migrasi dari `NgModule`, `Zone.js`, `@Input()`/`@Output()`, dan `*ngIf`/`*ngFor` dapat dilakukan bertahap per fitur via skematik resmi Angular CLI.

---

## Referensi resmi

- [Angular Docs: Accepting data with input properties (`input()`, `input.required()`)](https://angular.dev/guide/components/inputs)
- [Angular Docs: Custom events with outputs (`output()`)](https://angular.dev/guide/components/outputs)
- [Angular Docs: Content projection with `<ng-content>`](https://angular.dev/guide/components/content-projection)
- [Angular Docs: Built-in control flow (`@if`, `@for`, `@switch`)](https://angular.dev/guide/templates/control-flow)
- [Angular Docs: Declaring local template variables with `@let`](https://angular.dev/guide/templates/let-template-variables)
- [Angular Docs: Template type checking (`strictTemplates`)](https://angular.dev/tools/cli/template-typecheck)
- [MDN Web Docs: `Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat)
- [Vitest Docs: Guide & API Reference](https://vitest.dev/guide/)

---

## Checkpoint capstone

- [x] Komponen portal FinCore memakai Signal Inputs (`input()`, `output()`), `<ng-content select>`, serta `@if`/`@for ...; track` tanpa `NgModule` pada [Capstone FinCore Portal Milestone M1](../../capstone-fincore-portal/README.md).
- [ ] Daftar mutasi dan antrean maker-checker (`BR-01`) menggunakan kunci `track` unik berbasis ID domain serta memformat Rupiah via `Intl.NumberFormat('id-ID', ...)`.
- [ ] Slot aksi audit PII (`BR-04`) diproyeksikan dari container berotorisasi `RBAC` tanpa membocorkan logika peran ke kartu generik.

---

**Navigasi:** [← Modul 01: Anatomi Project & Mental Model Rendering](../01-anatomi-project-dan-mental-model-rendering/README.md) · [Modul 03: Reactivity, Lifecycle & Side Effect →](../03-reactivity-lifecycle-dan-side-effect/README.md) · [Silabus](../../../SILABUS.md)
